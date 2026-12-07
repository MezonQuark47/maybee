use anchor_lang::prelude::*;

/// Global settings: who curates global questions and which key is the weather robot.
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub curator: Pubkey,
    pub resolver: Pubkey,
    pub market_count: u64,
    pub paused: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct ParentProfile {
    pub parent: Pubkey,
    pub child_count: u8,
    pub created_at: i64,
    pub bump: u8,
}

/// Rules a parent sets for one child. Only the parent can change them.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub struct Policy {
    /// Bit i set = category i allowed.
    pub allowed_categories: u16,
    pub max_stake_per_market: u64,
    /// Points at risk plus points lost in one week must stay at or below this.
    pub weekly_loss_cap: u64,
    pub max_open_positions: u8,
    /// This many losses in a row start a cooldown.
    pub cooldown_after_losses: u8,
    pub cooldown_seconds: u32,
    pub allowed_hours_start: u8,
    pub allowed_hours_end: u8,
    pub utc_offset_minutes: i16,
    pub weekly_allowance: u64,
    pub refund_on_fail_bps: u16,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, PartialEq, Eq, InitSpace, Debug)]
pub struct Stats {
    pub wins: u32,
    pub losses: u32,
    pub current_streak: u32,
    pub best_streak: u32,
    pub consecutive_losses: u8,
    pub cooldown_until: i64,
    pub open_positions: u8,
    pub week_index: u64,
    pub week_at_risk: u64,
    pub week_lost: u64,
    pub last_allowance_ts: i64,
}

/// A child exists only because a parent created it: PDA ["child", parent, index].
#[account]
#[derive(InitSpace)]
pub struct ChildProfile {
    pub parent: Pubkey,
    /// The device key created by the parent's app. Only this key can act for the child.
    pub child_signer: Pubkey,
    pub index: u8,
    #[max_len(48)]
    pub nickname: String,
    pub avatar_id: u8,
    /// Play points. They can never be transferred, bought or cashed out.
    pub points: u64,
    pub active: bool,
    pub policy: Policy,
    pub stats: Stats,
    pub limit_nonce: u32,
    pub created_at: i64,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, InitSpace, Debug)]
pub enum Scope {
    Global,
    Family { parent: Pubkey },
    Goal { parent: Pubkey, child: Pubkey },
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, InitSpace, Debug)]
pub enum ResolutionSource {
    Manual,
    /// Weather robot (Open-Meteo). `comparator`: 0 = above, 1 = below.
    Resolver {
        location_lat_e4: i32,
        location_lon_e4: i32,
        metric: u8,
        threshold_e2: i32,
        comparator: u8,
        date: i64,
    },
    /// Pyth price feed. `threshold` is in the feed's integer units (price * 10^-expo).
    Pyth {
        feed_id: [u8; 32],
        threshold: i64,
        expo: i32,
        comparator: u8,
        /// Settlement window: the price must be published within this many seconds after
        /// `resolve_after_ts`. If nobody settles in time, anyone may cancel (refunds).
        max_age_secs: u32,
    },
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum MarketStatus {
    PendingApproval,
    Open,
    Resolved,
    Cancelled,
}

/// A YES/NO question with parimutuel pools. Seeds give odds before anyone predicts.
#[account]
#[derive(InitSpace)]
pub struct Market {
    pub id: u64,
    pub creator: Pubkey,
    pub scope: Scope,
    pub category: u8,
    #[max_len(280)]
    pub question: String,
    pub close_ts: i64,
    pub resolve_after_ts: i64,
    pub source: ResolutionSource,
    pub seed_yes: u64,
    pub seed_no: u64,
    pub yes_pool: u64,
    pub no_pool: u64,
    pub status: MarketStatus,
    pub outcome: Option<bool>,
    #[max_len(200)]
    pub evidence_uri: String,
    /// Personal Goals only.
    pub goal_stake: u64,
    pub match_bps: u16,
    pub created_at: i64,
    pub bump: u8,
}

/// One child's stake in one market: PDA ["position", market, child_profile].
#[account]
#[derive(InitSpace)]
pub struct Position {
    pub market: Pubkey,
    pub child: Pubkey,
    pub side: bool,
    pub amount: u64,
    pub placed_at: i64,
    pub bump: u8,
}

/// "Ask my parent": PDA ["limit_req", child_profile, nonce].
#[account]
#[derive(InitSpace)]
pub struct LimitRequest {
    pub child: Pubkey,
    pub nonce: u32,
    pub kind: u8,
    pub requested_value: u64,
    pub reason_code: u8,
    /// 0 = pending, 1 = approved, 2 = denied.
    pub status: u8,
    pub created_at: i64,
    pub bump: u8,
}
