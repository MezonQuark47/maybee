//! Instructions only the child's registered device key can sign.

use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::MaybeeError;
use crate::events::*;
use crate::state::*;

#[derive(Accounts)]
pub struct ClaimAllowance<'info> {
    pub child_signer: Signer<'info>,
    #[account(
        mut,
        seeds = [CHILD_SEED, child_profile.parent.as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        constraint = child_profile.child_signer == child_signer.key() @ MaybeeError::NotChildSigner
    )]
    pub child_profile: Account<'info, ChildProfile>,
}

pub fn handle_claim_allowance(ctx: Context<ClaimAllowance>) -> Result<()> {
    let ts = Clock::get()?.unix_timestamp;
    let child = &mut ctx.accounts.child_profile;
    require!(child.active, MaybeeError::ChildPaused);
    let last = child.stats.last_allowance_ts;
    require!(last == 0 || ts >= last + 7 * DAY_SECONDS, MaybeeError::AllowanceNotReady);
    child.points = child.points.checked_add(child.policy.weekly_allowance).ok_or(MaybeeError::MathOverflow)?;
    child.stats.last_allowance_ts = ts;
    Ok(())
}

#[derive(Accounts)]
pub struct RequestLimitChange<'info> {
    #[account(mut)]
    pub child_signer: Signer<'info>,
    #[account(
        mut,
        seeds = [CHILD_SEED, child_profile.parent.as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        constraint = child_profile.child_signer == child_signer.key() @ MaybeeError::NotChildSigner
    )]
    pub child_profile: Account<'info, ChildProfile>,
    #[account(
        init,
        payer = child_signer,
        space = 8 + LimitRequest::INIT_SPACE,
        seeds = [LIMIT_REQUEST_SEED, child_profile.key().as_ref(), &child_profile.limit_nonce.to_le_bytes()],
        bump
    )]
    pub limit_request: Account<'info, LimitRequest>,
    pub system_program: Program<'info, System>,
}

/// "Ask my parent". The reason is a code from a fixed list, never free text.
pub fn handle_request_limit_change(
    ctx: Context<RequestLimitChange>,
    kind: u8,
    requested_value: u64,
    reason_code: u8,
) -> Result<()> {
    require!(kind <= LIMIT_EXTEND_HOURS, MaybeeError::InvalidInput);
    require!(reason_code < 16, MaybeeError::InvalidInput);
    let child = &mut ctx.accounts.child_profile;
    let request = &mut ctx.accounts.limit_request;
    request.child = child.key();
    request.nonce = child.limit_nonce;
    request.kind = kind;
    request.requested_value = requested_value;
    request.reason_code = reason_code;
    request.status = REQUEST_PENDING;
    request.created_at = Clock::get()?.unix_timestamp;
    request.bump = ctx.bumps.limit_request;
    child.limit_nonce = child.limit_nonce.checked_add(1).ok_or(MaybeeError::MathOverflow)?;
    emit!(LimitRequested { child: child.key(), request: request.key(), kind, requested_value });
    Ok(())
}
