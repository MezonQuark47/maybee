//! Instructions only the parent can sign.

use anchor_lang::prelude::*;
use anchor_lang::system_program;

use crate::constants::*;
use crate::errors::MaybeeError;
use crate::events::*;
use crate::rules::*;
use crate::state::*;

fn send_lamports<'info>(from: &Signer<'info>, to: &UncheckedAccount<'info>, lamports: u64) -> Result<()> {
    if lamports == 0 {
        return Ok(());
    }
    system_program::transfer(
        CpiContext::new(
            system_program::ID,
            system_program::Transfer { from: from.to_account_info(), to: to.to_account_info() },
        ),
        lamports,
    )
}

#[derive(Accounts)]
pub struct CreateChild<'info> {
    #[account(mut)]
    pub parent: Signer<'info>,
    #[account(
        mut,
        seeds = [PARENT_SEED, parent.key().as_ref()],
        bump = parent_profile.bump,
        has_one = parent @ MaybeeError::Unauthorized
    )]
    pub parent_profile: Account<'info, ParentProfile>,
    #[account(
        init,
        payer = parent,
        space = 8 + ChildProfile::INIT_SPACE,
        seeds = [CHILD_SEED, parent.key().as_ref(), &parent_profile.child_count.to_le_bytes()],
        bump
    )]
    pub child_profile: Account<'info, ChildProfile>,
    /// CHECK: The child's new device key, created in the parent's browser. It only receives lamports for fees.
    #[account(mut)]
    pub child_signer: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handle_create_child(
    ctx: Context<CreateChild>,
    nickname: String,
    avatar_id: u8,
    policy: Policy,
    starting_points: u64,
    fee_lamports: u64,
) -> Result<()> {
    check_text(&nickname, NICKNAME_MAX_CHARS, NICKNAME_MAX_BYTES)?;
    validate_policy(&policy)?;
    let parent_key = ctx.accounts.parent.key();
    let child_signer = ctx.accounts.child_signer.key();
    require_keys_neq!(child_signer, parent_key, MaybeeError::InvalidInput);
    require!(ctx.accounts.parent_profile.child_count < MAX_CHILDREN, MaybeeError::TooManyChildren);

    let ts = Clock::get()?.unix_timestamp;
    let child = &mut ctx.accounts.child_profile;
    child.parent = parent_key;
    child.child_signer = child_signer;
    child.index = ctx.accounts.parent_profile.child_count;
    child.nickname = nickname.clone();
    child.avatar_id = avatar_id;
    child.points = starting_points;
    child.active = true;
    child.policy = policy;
    child.stats = Stats { week_index: week_index(ts), ..Stats::default() };
    child.limit_nonce = 0;
    child.created_at = ts;
    child.bump = ctx.bumps.child_profile;
    let child_key = child.key();
    ctx.accounts.parent_profile.child_count += 1;

    send_lamports(&ctx.accounts.parent, &ctx.accounts.child_signer, fee_lamports)?;
    emit!(ChildCreated { parent: parent_key, child: child_key, nickname, starting_points });
    Ok(())
}

/// Parent-only access to one child profile.
#[derive(Accounts)]
pub struct ManageChild<'info> {
    pub parent: Signer<'info>,
    #[account(
        mut,
        seeds = [CHILD_SEED, parent.key().as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        has_one = parent @ MaybeeError::Unauthorized
    )]
    pub child_profile: Account<'info, ChildProfile>,
}

pub fn handle_update_policy(ctx: Context<ManageChild>, policy: Policy) -> Result<()> {
    validate_policy(&policy)?;
    let child = &mut ctx.accounts.child_profile;
    child.policy = policy;
    emit!(PolicyUpdated { parent: ctx.accounts.parent.key(), child: child.key() });
    Ok(())
}

pub fn handle_set_child_active(ctx: Context<ManageChild>, active: bool) -> Result<()> {
    ctx.accounts.child_profile.active = active;
    Ok(())
}

pub fn handle_grant_points(ctx: Context<ManageChild>, amount: u64) -> Result<()> {
    require!(amount >= 1, MaybeeError::InvalidInput);
    let child = &mut ctx.accounts.child_profile;
    child.points = child.points.checked_add(amount).ok_or(MaybeeError::MathOverflow)?;
    Ok(())
}

/// Lost device: register a new key (the old one stops working) and fund it.
#[derive(Accounts)]
pub struct RotateChildSigner<'info> {
    #[account(mut)]
    pub parent: Signer<'info>,
    #[account(
        mut,
        seeds = [CHILD_SEED, parent.key().as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        has_one = parent @ MaybeeError::Unauthorized
    )]
    pub child_profile: Account<'info, ChildProfile>,
    /// CHECK: The new device key. It only receives lamports for fees.
    #[account(mut)]
    pub new_signer: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handle_rotate_child_signer(ctx: Context<RotateChildSigner>, fee_lamports: u64) -> Result<()> {
    let new_signer = ctx.accounts.new_signer.key();
    require_keys_neq!(new_signer, ctx.accounts.parent.key(), MaybeeError::InvalidInput);
    ctx.accounts.child_profile.child_signer = new_signer;
    send_lamports(&ctx.accounts.parent, &ctx.accounts.new_signer, fee_lamports)
}

#[derive(Accounts)]
pub struct TopUpChildFees<'info> {
    #[account(mut)]
    pub parent: Signer<'info>,
    #[account(
        seeds = [CHILD_SEED, parent.key().as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        has_one = parent @ MaybeeError::Unauthorized
    )]
    pub child_profile: Account<'info, ChildProfile>,
    /// CHECK: Must be the child's registered device key.
    #[account(mut, address = child_profile.child_signer @ MaybeeError::NotChildSigner)]
    pub child_signer: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handle_top_up_child_fees(ctx: Context<TopUpChildFees>, lamports: u64) -> Result<()> {
    require!(lamports > 0, MaybeeError::InvalidInput);
    send_lamports(&ctx.accounts.parent, &ctx.accounts.child_signer, lamports)
}

#[derive(Accounts)]
pub struct RespondLimitRequest<'info> {
    pub parent: Signer<'info>,
    #[account(
        mut,
        seeds = [CHILD_SEED, parent.key().as_ref(), &child_profile.index.to_le_bytes()],
        bump = child_profile.bump,
        has_one = parent @ MaybeeError::Unauthorized
    )]
    pub child_profile: Account<'info, ChildProfile>,
    #[account(
        mut,
        seeds = [LIMIT_REQUEST_SEED, child_profile.key().as_ref(), &limit_request.nonce.to_le_bytes()],
        bump = limit_request.bump,
        constraint = limit_request.child == child_profile.key() @ MaybeeError::Unauthorized
    )]
    pub limit_request: Account<'info, LimitRequest>,
}

pub fn handle_respond_limit_request(ctx: Context<RespondLimitRequest>, approve: bool) -> Result<()> {
    let request = &mut ctx.accounts.limit_request;
    require!(request.status == REQUEST_PENDING, MaybeeError::RequestNotPending);
    if approve {
        apply_limit(&mut ctx.accounts.child_profile, request.kind, request.requested_value)?;
    }
    request.status = if approve { REQUEST_APPROVED } else { REQUEST_DENIED };
    emit!(LimitResponded {
        child: ctx.accounts.child_profile.key(),
        request: request.key(),
        approved: approve,
    });
    Ok(())
}
