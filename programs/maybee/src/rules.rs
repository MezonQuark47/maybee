//! Parent rules and payout math. The web app runs the same checks before it
//! sends a transaction, so kids get a friendly explanation instead of an error.

use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::MaybeeError;
use crate::state::*;

pub fn week_index(ts: i64) -> u64 {
    (ts.max(0) / WEEK_SECONDS) as u64
}

/// Resets the weekly counters lazily when a new week starts.
pub fn roll_week(stats: &mut Stats, ts: i64) {
    let week = week_index(ts);
    if stats.week_index != week {
        stats.week_index = week;
        stats.week_at_risk = 0;
        stats.week_lost = 0;
    }
}

pub fn local_hour(ts: i64, utc_offset_minutes: i16) -> u8 {
    ((ts + i64::from(utc_offset_minutes) * 60).rem_euclid(DAY_SECONDS) / 3_600) as u8
}

pub fn within_hours(hour: u8, start: u8, end: u8) -> bool {
    if start == end {
        true
    } else if start < end {
        hour >= start && hour < end
    } else {
        hour >= start || hour < end
    }
}

pub fn is_allowed(mask: u16, category: u8) -> bool {
    category < 16 && mask & (1u16 << category) != 0
}

pub fn is_goal(market: &Market) -> bool {
    matches!(market.scope, Scope::Goal { .. })
}

pub fn validate_policy(p: &Policy) -> Result<()> {
    require!(p.allowed_hours_start < 24 && p.allowed_hours_end <= 24, MaybeeError::InvalidInput);
    require!(p.refund_on_fail_bps <= 10_000, MaybeeError::InvalidInput);
    require!(p.cooldown_after_losses >= 1 && p.max_open_positions >= 1, MaybeeError::InvalidInput);
    require!(p.max_stake_per_market >= 1, MaybeeError::InvalidInput);
    require!((-14 * 60..=14 * 60).contains(&p.utc_offset_minutes), MaybeeError::InvalidInput);
    require!(p.allowed_categories < (1u16 << CATEGORY_COUNT), MaybeeError::InvalidInput);
    Ok(())
}

pub fn check_text(text: &str, max_chars: usize, max_bytes: usize) -> Result<()> {
    require!(!text.trim().is_empty(), MaybeeError::InvalidInput);
    require!(text.chars().count() <= max_chars && text.len() <= max_bytes, MaybeeError::TextTooLong);
    Ok(())
}

/// Every rule from the parent's policy, in the order the app explains them.
pub fn check_prediction(
    child: &ChildProfile,
    child_key: &Pubkey,
    market: &Market,
    existing: Option<(bool, u64)>,
    side: bool,
    amount: u64,
    ts: i64,
) -> Result<()> {
    let p = &child.policy;
    let mut stats = child.stats;
    roll_week(&mut stats, ts);

    require!(child.active, MaybeeError::ChildPaused);
    require!(market.status == MarketStatus::Open && ts < market.close_ts, MaybeeError::MarketClosed);

    match &market.scope {
        Scope::Global => {}
        Scope::Family { parent } => require_keys_eq!(*parent, child.parent, MaybeeError::WrongFamily),
        Scope::Goal { child: owner, .. } => {
            require_keys_eq!(*owner, *child_key, MaybeeError::NotYourGoal);
            require!(side, MaybeeError::GoalYesOnly);
            // The stake is fixed when the goal is proposed. The parent approved a bonus on that
            // amount, so adding points later would grow the bonus without the parent's say.
            return err!(MaybeeError::GoalStakeLocked);
        }
    }

    require!(is_allowed(p.allowed_categories, market.category), MaybeeError::CategoryNotAllowed);
    require!(
        within_hours(local_hour(ts, p.utc_offset_minutes), p.allowed_hours_start, p.allowed_hours_end),
        MaybeeError::OutsideAllowedHours
    );
    require!(ts >= stats.cooldown_until, MaybeeError::CoolingDown);
    require!(amount >= 1, MaybeeError::AmountTooSmall);

    if let Some((existing_side, _)) = existing {
        require!(existing_side == side, MaybeeError::SideAlreadyChosen);
    }
    let total = existing.map(|(_, a)| a).unwrap_or(0).checked_add(amount).ok_or(MaybeeError::MathOverflow)?;
    require!(total <= p.max_stake_per_market, MaybeeError::StakeTooHigh);
    if existing.is_none() {
        require!(stats.open_positions < p.max_open_positions, MaybeeError::TooManyOpenPredictions);
    }
    // Goal stakes are not "at risk" in the gambling sense (see DECISIONS.md).
    if !is_goal(market) {
        let week_total = stats
            .week_at_risk
            .checked_add(stats.week_lost)
            .and_then(|v| v.checked_add(amount))
            .ok_or(MaybeeError::MathOverflow)?;
        require!(week_total <= p.weekly_loss_cap, MaybeeError::WeeklyLossCapReached);
    }
    require!(child.points >= amount, MaybeeError::InsufficientPoints);
    Ok(())
}

pub fn check_goal_proposal(child: &ChildProfile, stake: u64, ts: i64) -> Result<()> {
    let p = &child.policy;
    let mut stats = child.stats;
    roll_week(&mut stats, ts);
    require!(child.active, MaybeeError::ChildPaused);
    require!(is_allowed(p.allowed_categories, CAT_GOALS), MaybeeError::CategoryNotAllowed);
    require!(stake >= 1, MaybeeError::AmountTooSmall);
    require!(stake <= p.max_stake_per_market, MaybeeError::StakeTooHigh);
    require!(stats.open_positions < p.max_open_positions, MaybeeError::TooManyOpenPredictions);
    require!(child.points >= stake, MaybeeError::InsufficientPoints);
    Ok(())
}

/// Parimutuel payout: amount * (yes_pool + no_pool) / winning_pool, rounded down.
/// Goals pay stake + bonus when achieved, or the parent's refund share when not.
pub fn settled_payout(market: &Market, position: &Position, refund_on_fail_bps: u16) -> Result<u64> {
    match market.status {
        MarketStatus::Cancelled => Ok(position.amount),
        MarketStatus::Resolved => {
            let outcome = market.outcome.ok_or(MaybeeError::WrongStatus)?;
            let amount = u128::from(position.amount);
            let payout = if is_goal(market) {
                if outcome {
                    amount + amount * u128::from(market.match_bps) / 10_000
                } else {
                    amount * u128::from(refund_on_fail_bps) / 10_000
                }
            } else if position.side != outcome {
                0
            } else {
                let winning = u128::from(if outcome { market.yes_pool } else { market.no_pool });
                let total = u128::from(market.yes_pool) + u128::from(market.no_pool);
                if winning == 0 {
                    0
                } else {
                    amount * total / winning
                }
            };
            u64::try_from(payout).map_err(|_| error!(MaybeeError::MathOverflow))
        }
        _ => err!(MaybeeError::WrongStatus),
    }
}

/// Wins, streaks, the loss cooldown and weekly accounting after a claim.
pub fn apply_claim_stats(child: &mut ChildProfile, market: &Market, position: &Position, ts: i64) {
    let goal = is_goal(market);
    let policy = child.policy;
    let stats = &mut child.stats;
    roll_week(stats, ts);
    stats.open_positions = stats.open_positions.saturating_sub(1);
    if !goal && week_index(position.placed_at) == stats.week_index {
        stats.week_at_risk = stats.week_at_risk.saturating_sub(position.amount);
    }
    if market.status == MarketStatus::Cancelled {
        return;
    }
    let won = if goal { market.outcome == Some(true) } else { market.outcome == Some(position.side) };
    if won {
        stats.wins = stats.wins.saturating_add(1);
        stats.current_streak = stats.current_streak.saturating_add(1);
        stats.best_streak = stats.best_streak.max(stats.current_streak);
        stats.consecutive_losses = 0;
        return;
    }
    stats.losses = stats.losses.saturating_add(1);
    stats.current_streak = 0;
    // A missed goal never triggers the gambling-style cooldown or weekly cap.
    if goal {
        return;
    }
    stats.week_lost = stats.week_lost.saturating_add(position.amount);
    stats.consecutive_losses = stats.consecutive_losses.saturating_add(1);
    if stats.consecutive_losses >= policy.cooldown_after_losses {
        stats.cooldown_until = ts.saturating_add(i64::from(policy.cooldown_seconds));
        stats.consecutive_losses = 0;
    }
}

/// Applies an approved "Ask my parent" request to the child's policy.
pub fn apply_limit(child: &mut ChildProfile, kind: u8, value: u64) -> Result<()> {
    let p = &mut child.policy;
    match kind {
        LIMIT_ENABLE_CATEGORY => {
            let category = u8::try_from(value).map_err(|_| error!(MaybeeError::InvalidInput))?;
            require!(category < CATEGORY_COUNT, MaybeeError::InvalidInput);
            p.allowed_categories |= 1u16 << category;
        }
        LIMIT_MAX_STAKE => {
            require!(value >= 1, MaybeeError::InvalidInput);
            p.max_stake_per_market = value;
        }
        LIMIT_WEEKLY_CAP => p.weekly_loss_cap = value,
        LIMIT_MAX_OPEN => {
            p.max_open_positions = u8::try_from(value.clamp(1, 50)).map_err(|_| error!(MaybeeError::InvalidInput))?;
        }
        LIMIT_END_COOLDOWN => {
            child.stats.cooldown_until = 0;
            child.stats.consecutive_losses = 0;
        }
        LIMIT_EXTEND_HOURS => {
            p.allowed_hours_end = u8::try_from(value.min(24)).map_err(|_| error!(MaybeeError::InvalidInput))?;
        }
        _ => return err!(MaybeeError::InvalidInput),
    }
    Ok(())
}
