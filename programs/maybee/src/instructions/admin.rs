use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::MaybeeError;
use crate::state::*;

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

pub fn handle_initialize_config(ctx: Context<InitializeConfig>, curator: Pubkey, resolver: Pubkey) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.curator = curator;
    config.resolver = resolver;
    config.market_count = 0;
    config.paused = false;
    config.bump = ctx.bumps.config;
    Ok(())
}

#[derive(Accounts)]
pub struct SetConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ MaybeeError::Unauthorized)]
    pub config: Account<'info, Config>,
}

pub fn handle_set_config(ctx: Context<SetConfig>, curator: Pubkey, resolver: Pubkey, paused: bool) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.curator = curator;
    config.resolver = resolver;
    config.paused = paused;
    Ok(())
}

#[derive(Accounts)]
pub struct RegisterParent<'info> {
    #[account(mut)]
    pub parent: Signer<'info>,
    #[account(
        init,
        payer = parent,
        space = 8 + ParentProfile::INIT_SPACE,
        seeds = [PARENT_SEED, parent.key().as_ref()],
        bump
    )]
    pub parent_profile: Account<'info, ParentProfile>,
    pub system_program: Program<'info, System>,
}

pub fn handle_register_parent(ctx: Context<RegisterParent>) -> Result<()> {
    let profile = &mut ctx.accounts.parent_profile;
    profile.parent = ctx.accounts.parent.key();
    profile.child_count = 0;
    profile.created_at = Clock::get()?.unix_timestamp;
    profile.bump = ctx.bumps.parent_profile;
    Ok(())
}
