//! Personal Goals: the child proposes and backs a goal with YES points,
//! the parent approves (with an optional bonus) and later decides the result.

use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::MaybeeError;
use crate::events::*;
use crate::rules::*;
use crate::state::*;

#[derive(Accounts)]
pub struct ProposeGoal<'info> {
    #[account(mut)]
    pub child_signer: Signer<'info>,
    #[account(
        mut,
        seeds = [CHILD_SEED, child_profile.parent.as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        constraint = child_profile.child_signer == child_signer.key() @ MaybeeError::NotChildSigner
    )]
    pub child_profile: Account<'info, ChildProfile>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = child_signer,
        space = 8 + Market::INIT_SPACE,
        seeds = [MARKET_SEED, &config.market_count.to_le_bytes()],
        bump
    )]
    pub market: Account<'info, Market>,
    #[account(
        init,
        payer = child_signer,
        space = 8 + Position::INIT_SPACE,
        seeds = [POSITION_SEED, market.key().as_ref(), child_profile.key().as_ref()],
        bump
    )]
    pub position: Account<'info, Position>,
    pub system_program: Program<'info, System>,
}

/// The stake is locked right away; the goal waits for the parent's approval.
pub fn handle_propose_goal(ctx: Context<ProposeGoal>, title: String, deadline: i64, stake: u64) -> Result<()> {
    require!(!ctx.accounts.config.paused, MaybeeError::ProgramPaused);
    let ts = Clock::get()?.unix_timestamp;
    check_text(&title, GOAL_TITLE_MAX_CHARS, QUESTION_MAX_BYTES)?;
    require!(deadline > ts, MaybeeError::InvalidInput);
    check_goal_proposal(&ctx.accounts.child_profile, stake, ts)?;

    let child_key = ctx.accounts.child_profile.key();
    let market_key = ctx.accounts.market.key();
    let child = &mut ctx.accounts.child_profile;
    roll_week(&mut child.stats, ts);
    child.points = child.points.checked_sub(stake).ok_or(MaybeeError::InsufficientPoints)?;
    child.stats.open_positions = child.stats.open_positions.saturating_add(1);
    let parent = child.parent;

    let id = ctx.accounts.config.market_count;
    ctx.accounts.config.market_count = id.checked_add(1).ok_or(MaybeeError::MathOverflow)?;
    let market = &mut ctx.accounts.market;
    market.id = id;
    market.creator = ctx.accounts.child_signer.key();
    market.scope = Scope::Goal { parent, child: child_key };
    market.category = CAT_GOALS;
    market.question = title;
    market.close_ts = deadline;
    market.resolve_after_ts = deadline;
    market.source = ResolutionSource::Manual;
    market.seed_yes = 0;
    market.seed_no = 0;
    market.yes_pool = stake;
    market.no_pool = 0;
    market.status = MarketStatus::PendingApproval;
    market.outcome = None;
    market.evidence_uri = String::new();
    market.goal_stake = stake;
    market.match_bps = 0;
    market.created_at = ts;
    market.bump = ctx.bumps.market;

    let position = &mut ctx.accounts.position;
    position.market = market_key;
    position.child = child_key;
    position.side = true;
    position.amount = stake;
    position.placed_at = ts;
    position.bump = ctx.bumps.position;

    emit!(GoalProposed { child: child_key, market: market_key, stake });
    Ok(())
}

#[derive(Accounts)]
pub struct ParentGoal<'info> {
    pub parent: Signer<'info>,
    #[account(mut, seeds = [MARKET_SEED, &market.id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
}

fn require_goal_parent(market: &Market, parent: &Pubkey) -> Result<()> {
    match &market.scope {
        Scope::Goal { parent: owner, .. } => {
            require_keys_eq!(*owner, *parent, MaybeeError::Unauthorized);
            Ok(())
        }
        _ => err!(MaybeeError::WrongSource),
    }
}

/// `match_bps = 10000` means the parent adds 1x the stake as a bonus if achieved.
pub fn handle_approve_goal(ctx: Context<ParentGoal>, match_bps: u16) -> Result<()> {
    let market = &mut ctx.accounts.market;
    require_goal_parent(market, &ctx.accounts.parent.key())?;
    require!(market.status == MarketStatus::PendingApproval, MaybeeError::WrongStatus);
    require!(match_bps <= MAX_MATCH_BPS, MaybeeError::InvalidInput);
    market.match_bps = match_bps;
    market.status = MarketStatus::Open;
    emit!(GoalApproved { market: market.key(), match_bps });
    Ok(())
}

pub fn handle_resolve_goal(ctx: Context<ParentGoal>, achieved: bool, note_uri: String) -> Result<()> {
    let ts = Clock::get()?.unix_timestamp;
    let market = &mut ctx.accounts.market;
    require_goal_parent(market, &ctx.accounts.parent.key())?;
    require!(market.status == MarketStatus::Open, MaybeeError::WrongStatus);
    require!(ts >= market.resolve_after_ts, MaybeeError::TooEarly);
    require!(note_uri.len() <= EVIDENCE_MAX_BYTES, MaybeeError::TextTooLong);
    market.status = MarketStatus::Resolved;
    market.outcome = Some(achieved);
    market.evidence_uri = note_uri;
    emit!(GoalResolved { market: market.key(), achieved });
    Ok(())
}

#[derive(Accounts)]
pub struct RejectGoal<'info> {
    pub parent: Signer<'info>,
    #[account(mut, seeds = [MARKET_SEED, &market.id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [CHILD_SEED, parent.key().as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        has_one = parent @ MaybeeError::Unauthorized
    )]
    pub child_profile: Account<'info, ChildProfile>,
    #[account(
        mut,
        close = child_signer,
        seeds = [POSITION_SEED, market.key().as_ref(), child_profile.key().as_ref()],
        bump = position.bump
    )]
    pub position: Account<'info, Position>,
    /// CHECK: Gets the position's rent back; must be the child's registered key.
    #[account(mut, address = child_profile.child_signer @ MaybeeError::NotChildSigner)]
    pub child_signer: UncheckedAccount<'info>,
}

/// Not approved: the goal is cancelled and the locked stake goes straight back.
pub fn handle_reject_goal(ctx: Context<RejectGoal>) -> Result<()> {
    let child_key = ctx.accounts.child_profile.key();
    let market = &mut ctx.accounts.market;
    require_goal_parent(market, &ctx.accounts.parent.key())?;
    require!(market.scope == Scope::Goal { parent: ctx.accounts.parent.key(), child: child_key }, MaybeeError::Unauthorized);
    require!(market.status == MarketStatus::PendingApproval, MaybeeError::WrongStatus);
    market.status = MarketStatus::Cancelled;

    let refund = ctx.accounts.position.amount;
    let child = &mut ctx.accounts.child_profile;
    child.points = child.points.checked_add(refund).ok_or(MaybeeError::MathOverflow)?;
    child.stats.open_positions = child.stats.open_positions.saturating_sub(1);
    emit!(MarketCancelled { market: market.key() });
    Ok(())
}
