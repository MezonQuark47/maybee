//! Maybee: a play-points prediction market for kids where every rule a parent
//! sets is enforced on-chain. Points live inside each child profile and can
//! never be transferred, bought or cashed out.

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod pyth;
pub mod rules;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("6Xj8LgtBeTzALR5pABgjBiqdFNhi8pRf5bkva6CGEsWA");

#[program]
pub mod maybee {
    use super::*;

    // --- Setup ---------------------------------------------------------------

    pub fn initialize_config(ctx: Context<InitializeConfig>, curator: Pubkey, resolver: Pubkey) -> Result<()> {
        crate::instructions::admin::handle_initialize_config(ctx, curator, resolver)
    }

    pub fn set_config(ctx: Context<SetConfig>, curator: Pubkey, resolver: Pubkey, paused: bool) -> Result<()> {
        crate::instructions::admin::handle_set_config(ctx, curator, resolver, paused)
    }

    pub fn register_parent(ctx: Context<RegisterParent>) -> Result<()> {
        crate::instructions::admin::handle_register_parent(ctx)
    }

    // --- Child management (parent signs) ---------------------------------------

    pub fn create_child(
        ctx: Context<CreateChild>,
        nickname: String,
        avatar_id: u8,
        policy: Policy,
        starting_points: u64,
        fee_lamports: u64,
    ) -> Result<()> {
        crate::instructions::parent::handle_create_child(ctx, nickname, avatar_id, policy, starting_points, fee_lamports)
    }

    pub fn update_policy(ctx: Context<ManageChild>, policy: Policy) -> Result<()> {
        crate::instructions::parent::handle_update_policy(ctx, policy)
    }

    pub fn set_child_active(ctx: Context<ManageChild>, active: bool) -> Result<()> {
        crate::instructions::parent::handle_set_child_active(ctx, active)
    }

    pub fn grant_points(ctx: Context<ManageChild>, amount: u64) -> Result<()> {
        crate::instructions::parent::handle_grant_points(ctx, amount)
    }

    pub fn rotate_child_signer(ctx: Context<RotateChildSigner>, fee_lamports: u64) -> Result<()> {
        crate::instructions::parent::handle_rotate_child_signer(ctx, fee_lamports)
    }

    pub fn top_up_child_fees(ctx: Context<TopUpChildFees>, lamports: u64) -> Result<()> {
        crate::instructions::parent::handle_top_up_child_fees(ctx, lamports)
    }

    pub fn respond_limit_request(ctx: Context<RespondLimitRequest>, approve: bool) -> Result<()> {
        crate::instructions::parent::handle_respond_limit_request(ctx, approve)
    }

    // --- Child actions (child signer signs) -------------------------------------

    pub fn claim_allowance(ctx: Context<ClaimAllowance>) -> Result<()> {
        crate::instructions::child::handle_claim_allowance(ctx)
    }

    pub fn request_limit_change(
        ctx: Context<RequestLimitChange>,
        kind: u8,
        requested_value: u64,
        reason_code: u8,
    ) -> Result<()> {
        crate::instructions::child::handle_request_limit_change(ctx, kind, requested_value, reason_code)
    }

    // --- Markets --------------------------------------------------------------

    pub fn create_market(ctx: Context<CreateMarket>, params: CreateMarketParams) -> Result<()> {
        crate::instructions::markets::handle_create_market(ctx, params)
    }

    pub fn place_prediction(ctx: Context<PlacePrediction>, side: bool, amount: u64) -> Result<()> {
        crate::instructions::markets::handle_place_prediction(ctx, side, amount)
    }

    pub fn cancel_market(ctx: Context<CancelMarket>) -> Result<()> {
        crate::instructions::markets::handle_cancel_market(ctx)
    }

    pub fn resolve_manual(ctx: Context<ResolveMarket>, outcome: bool, evidence_uri: String) -> Result<()> {
        crate::instructions::markets::handle_resolve_manual(ctx, outcome, evidence_uri)
    }

    pub fn resolve_by_resolver(ctx: Context<ResolveMarket>, outcome: bool, evidence_uri: String) -> Result<()> {
        crate::instructions::markets::handle_resolve_by_resolver(ctx, outcome, evidence_uri)
    }

    pub fn resolve_by_pyth(ctx: Context<ResolveByPyth>) -> Result<()> {
        crate::instructions::markets::handle_resolve_by_pyth(ctx)
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        crate::instructions::markets::handle_claim(ctx)
    }

    // --- Personal Goals ---------------------------------------------------------

    pub fn propose_goal(ctx: Context<ProposeGoal>, title: String, deadline: i64, stake: u64) -> Result<()> {
        crate::instructions::goals::handle_propose_goal(ctx, title, deadline, stake)
    }

    pub fn approve_goal(ctx: Context<ParentGoal>, match_bps: u16) -> Result<()> {
        crate::instructions::goals::handle_approve_goal(ctx, match_bps)
    }

    pub fn reject_goal(ctx: Context<RejectGoal>) -> Result<()> {
        crate::instructions::goals::handle_reject_goal(ctx)
    }

    pub fn resolve_goal(ctx: Context<ParentGoal>, achieved: bool, note_uri: String) -> Result<()> {
        crate::instructions::goals::handle_resolve_goal(ctx, achieved, note_uri)
    }
}
