//! Markets: create, predict, cancel, resolve (manual, weather robot, Pyth), claim.

use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::MaybeeError;
use crate::events::*;
use crate::pyth::{read_price_update, sponsored_feed_address};
use crate::rules::*;
use crate::state::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct CreateMarketParams {
    pub category: u8,
    pub question: String,
    pub close_ts: i64,
    pub resolve_after_ts: i64,
    pub source: ResolutionSource,
    /// false = Global (curator only), true = Family (the creator's own kids).
    pub family: bool,
}

#[derive(Accounts)]
pub struct CreateMarket<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    /// Required for Family markets: the creator's parent profile.
    #[account(seeds = [PARENT_SEED, creator.key().as_ref()], bump = parent_profile.bump)]
    pub parent_profile: Option<Account<'info, ParentProfile>>,
    #[account(
        init,
        payer = creator,
        space = 8 + Market::INIT_SPACE,
        seeds = [MARKET_SEED, &config.market_count.to_le_bytes()],
        bump
    )]
    pub market: Account<'info, Market>,
    pub system_program: Program<'info, System>,
}

fn validate_source(source: &ResolutionSource) -> Result<()> {
    match source {
        ResolutionSource::Manual => Ok(()),
        ResolutionSource::Resolver { metric, comparator, .. } => {
            require!(*metric <= 3 && *comparator <= COMPARATOR_BELOW, MaybeeError::InvalidInput);
            Ok(())
        }
        ResolutionSource::Pyth { comparator, max_age_secs, .. } => {
            require!(*comparator <= COMPARATOR_BELOW && *max_age_secs > 0, MaybeeError::InvalidInput);
            Ok(())
        }
    }
}

pub fn handle_create_market(ctx: Context<CreateMarket>, params: CreateMarketParams) -> Result<()> {
    let ts = Clock::get()?.unix_timestamp;
    let creator = ctx.accounts.creator.key();
    require!(!ctx.accounts.config.paused, MaybeeError::ProgramPaused);
    check_text(&params.question, QUESTION_MAX_CHARS, QUESTION_MAX_BYTES)?;
    require!(params.close_ts > ts && params.resolve_after_ts >= params.close_ts, MaybeeError::InvalidInput);
    require!(params.category < CATEGORY_COUNT && params.category != CAT_GOALS, MaybeeError::InvalidInput);
    validate_source(&params.source)?;

    let scope = if params.family {
        require!(ctx.accounts.parent_profile.is_some(), MaybeeError::Unauthorized);
        require!(params.category == CAT_FAMILY, MaybeeError::InvalidInput);
        require!(params.source == ResolutionSource::Manual, MaybeeError::WrongSource);
        Scope::Family { parent: creator }
    } else {
        require_keys_eq!(creator, ctx.accounts.config.curator, MaybeeError::Unauthorized);
        require!(params.category != CAT_FAMILY, MaybeeError::InvalidInput);
        Scope::Global
    };

    let id = ctx.accounts.config.market_count;
    ctx.accounts.config.market_count = id.checked_add(1).ok_or(MaybeeError::MathOverflow)?;
    let market = &mut ctx.accounts.market;
    market.id = id;
    market.creator = creator;
    market.scope = scope;
    market.category = params.category;
    market.question = params.question;
    market.close_ts = params.close_ts;
    market.resolve_after_ts = params.resolve_after_ts;
    market.source = params.source;
    market.seed_yes = DEFAULT_SEED;
    market.seed_no = DEFAULT_SEED;
    market.yes_pool = DEFAULT_SEED;
    market.no_pool = DEFAULT_SEED;
    market.status = MarketStatus::Open;
    market.outcome = None;
    market.evidence_uri = String::new();
    market.goal_stake = 0;
    market.match_bps = 0;
    market.created_at = ts;
    market.bump = ctx.bumps.market;
    Ok(())
}

#[derive(Accounts)]
pub struct PlacePrediction<'info> {
    #[account(mut)]
    pub child_signer: Signer<'info>,
    #[account(
        mut,
        seeds = [CHILD_SEED, child_profile.parent.as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        constraint = child_profile.child_signer == child_signer.key() @ MaybeeError::NotChildSigner
    )]
    pub child_profile: Account<'info, ChildProfile>,
    #[account(mut, seeds = [MARKET_SEED, &market.id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
    #[account(
        init_if_needed,
        payer = child_signer,
        space = 8 + Position::INIT_SPACE,
        seeds = [POSITION_SEED, market.key().as_ref(), child_profile.key().as_ref()],
        bump
    )]
    pub position: Account<'info, Position>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

pub fn handle_place_prediction(ctx: Context<PlacePrediction>, side: bool, amount: u64) -> Result<()> {
    require!(!ctx.accounts.config.paused, MaybeeError::ProgramPaused);
    let ts = Clock::get()?.unix_timestamp;
    let child_key = ctx.accounts.child_profile.key();
    let market_key = ctx.accounts.market.key();
    let position = &mut ctx.accounts.position;
    let existing = if position.amount > 0 { Some((position.side, position.amount)) } else { None };

    check_prediction(&ctx.accounts.child_profile, &child_key, &ctx.accounts.market, existing, side, amount, ts)?;

    let goal = is_goal(&ctx.accounts.market);
    let child = &mut ctx.accounts.child_profile;
    roll_week(&mut child.stats, ts);
    child.points = child.points.checked_sub(amount).ok_or(MaybeeError::InsufficientPoints)?;
    if !goal {
        child.stats.week_at_risk = child.stats.week_at_risk.checked_add(amount).ok_or(MaybeeError::MathOverflow)?;
    }
    if existing.is_none() {
        child.stats.open_positions = child.stats.open_positions.saturating_add(1);
        position.market = market_key;
        position.child = child_key;
        position.side = side;
        position.placed_at = ts;
        position.bump = ctx.bumps.position;
    }
    position.amount = position.amount.checked_add(amount).ok_or(MaybeeError::MathOverflow)?;

    let market = &mut ctx.accounts.market;
    if side {
        market.yes_pool = market.yes_pool.checked_add(amount).ok_or(MaybeeError::MathOverflow)?;
    } else {
        market.no_pool = market.no_pool.checked_add(amount).ok_or(MaybeeError::MathOverflow)?;
    }
    if goal {
        market.goal_stake = market.goal_stake.checked_add(amount).ok_or(MaybeeError::MathOverflow)?;
    }
    emit!(PredictionPlaced { child: child_key, market: market_key, side, amount });
    Ok(())
}

#[derive(Accounts)]
pub struct CancelMarket<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [MARKET_SEED, &market.id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
}

/// Creator (or curator for global markets) cancels; every stake is refunded through `claim`.
pub fn handle_cancel_market(ctx: Context<CancelMarket>) -> Result<()> {
    let ts = Clock::get()?.unix_timestamp;
    let authority = ctx.accounts.authority.key();
    let market = &mut ctx.accounts.market;
    // A price question that nobody settled in its window can never settle any more
    // (the price account has moved on), so anyone may cancel it and every stake comes back.
    let missed_price_window = match &market.source {
        ResolutionSource::Pyth { max_age_secs, .. } => {
            ts > market.resolve_after_ts.saturating_add(2 * i64::from(*max_age_secs))
        }
        _ => false,
    };
    let allowed = missed_price_window
        || match &market.scope {
            Scope::Global => authority == ctx.accounts.config.curator || authority == market.creator,
            Scope::Family { parent } => authority == *parent,
            Scope::Goal { .. } => false, // goals use reject_goal
        };
    require!(allowed, MaybeeError::Unauthorized);
    require!(market.status == MarketStatus::Open, MaybeeError::WrongStatus);
    market.status = MarketStatus::Cancelled;
    emit!(MarketCancelled { market: market.key() });
    Ok(())
}

fn set_outcome(market: &mut Market, outcome: bool, evidence_uri: String, ts: i64) -> Result<()> {
    require!(market.status == MarketStatus::Open, MaybeeError::WrongStatus);
    require!(ts >= market.resolve_after_ts, MaybeeError::TooEarly);
    require!(evidence_uri.len() <= EVIDENCE_MAX_BYTES, MaybeeError::TextTooLong);
    market.status = MarketStatus::Resolved;
    market.outcome = Some(outcome);
    market.evidence_uri = evidence_uri;
    Ok(())
}

#[derive(Accounts)]
pub struct ResolveMarket<'info> {
    pub resolver: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [MARKET_SEED, &market.id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
}

/// Curator for Global manual markets; the owning parent for Family markets.
pub fn handle_resolve_manual(ctx: Context<ResolveMarket>, outcome: bool, evidence_uri: String) -> Result<()> {
    let resolver = ctx.accounts.resolver.key();
    let ts = Clock::get()?.unix_timestamp;
    let market = &mut ctx.accounts.market;
    require!(market.source == ResolutionSource::Manual, MaybeeError::WrongSource);
    let allowed = match &market.scope {
        Scope::Global => resolver == ctx.accounts.config.curator,
        Scope::Family { parent } => resolver == *parent,
        Scope::Goal { .. } => false, // goals use resolve_goal
    };
    require!(allowed, MaybeeError::Unauthorized);
    set_outcome(market, outcome, evidence_uri, ts)?;
    emit!(MarketResolved { market: market.key(), outcome });
    Ok(())
}

/// The weather robot's key resolves Resolver markets, with the Open-Meteo request as evidence.
pub fn handle_resolve_by_resolver(ctx: Context<ResolveMarket>, outcome: bool, evidence_uri: String) -> Result<()> {
    require_keys_eq!(ctx.accounts.resolver.key(), ctx.accounts.config.resolver, MaybeeError::Unauthorized);
    let ts = Clock::get()?.unix_timestamp;
    let market = &mut ctx.accounts.market;
    require!(matches!(market.source, ResolutionSource::Resolver { .. }), MaybeeError::WrongSource);
    set_outcome(market, outcome, evidence_uri, ts)?;
    emit!(MarketResolved { market: market.key(), outcome });
    Ok(())
}

#[derive(Accounts)]
pub struct ResolveByPyth<'info> {
    #[account(mut, seeds = [MARKET_SEED, &market.id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
    /// CHECK: The feed's sponsored Pyth `PriceUpdateV2` account; address, owner, discriminator,
    /// verification and feed are checked in the handler.
    pub price_update: UncheckedAccount<'info>,
}

/// Permissionless: anyone, even a kid, can settle a price question once a fresh price exists.
pub fn handle_resolve_by_pyth(ctx: Context<ResolveByPyth>) -> Result<()> {
    let ts = Clock::get()?.unix_timestamp;
    let market = &mut ctx.accounts.market;
    let ResolutionSource::Pyth { feed_id, threshold, expo, comparator, max_age_secs } = market.source.clone() else {
        return err!(MaybeeError::WrongSource);
    };
    require_keys_eq!(
        ctx.accounts.price_update.key(),
        sponsored_feed_address(&feed_id),
        MaybeeError::PythNotSponsoredFeed
    );
    let price = read_price_update(&ctx.accounts.price_update.to_account_info())?;
    require!(price.feed_id == feed_id, MaybeeError::PythWrongFeed);
    require!(price.expo == expo, MaybeeError::PythWrongFeed);
    // The settlement price must be published inside [deadline, deadline + window]. Nobody can
    // wait for a better price later, and a price from before the deadline never counts.
    require!(price.publish_time >= market.resolve_after_ts, MaybeeError::PythStale);
    require!(
        price.publish_time <= market.resolve_after_ts.saturating_add(i64::from(max_age_secs)),
        MaybeeError::PythWindowMissed
    );
    let outcome = if comparator == COMPARATOR_ABOVE { price.price > threshold } else { price.price < threshold };
    let evidence = format!("pyth:{}:{}e{}@{}", ctx.accounts.price_update.key(), price.price, price.expo, price.publish_time);
    set_outcome(market, outcome, evidence, ts)?;
    emit!(MarketResolved { market: market.key(), outcome });
    Ok(())
}

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(seeds = [MARKET_SEED, &market.id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [CHILD_SEED, child_profile.parent.as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump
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

/// Anyone can call; the points always go to the position's child.
pub fn handle_claim(ctx: Context<Claim>) -> Result<()> {
    let ts = Clock::get()?.unix_timestamp;
    let market = &ctx.accounts.market;
    let position = &ctx.accounts.position;
    let child = &mut ctx.accounts.child_profile;
    let payout = settled_payout(market, position, child.policy.refund_on_fail_bps)?;
    apply_claim_stats(child, market, position, ts);
    child.points = child.points.checked_add(payout).ok_or(MaybeeError::MathOverflow)?;
    emit!(Claimed { child: child.key(), market: market.key(), payout });
    Ok(())
}
