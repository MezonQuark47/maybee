use anchor_lang::prelude::*;

// Events feed the parent's activity timeline.

#[event]
pub struct ChildCreated {
    pub parent: Pubkey,
    pub child: Pubkey,
    pub nickname: String,
    pub starting_points: u64,
}

#[event]
pub struct PolicyUpdated {
    pub parent: Pubkey,
    pub child: Pubkey,
}

#[event]
pub struct PredictionPlaced {
    pub child: Pubkey,
    pub market: Pubkey,
    pub side: bool,
    pub amount: u64,
}

#[event]
pub struct MarketResolved {
    pub market: Pubkey,
    pub outcome: bool,
}

#[event]
pub struct MarketCancelled {
    pub market: Pubkey,
}

#[event]
pub struct Claimed {
    pub child: Pubkey,
    pub market: Pubkey,
    pub payout: u64,
}

#[event]
pub struct GoalProposed {
    pub child: Pubkey,
    pub market: Pubkey,
    pub stake: u64,
}

#[event]
pub struct GoalApproved {
    pub market: Pubkey,
    pub match_bps: u16,
}

#[event]
pub struct GoalResolved {
    pub market: Pubkey,
    pub achieved: bool,
}

#[event]
pub struct LimitRequested {
    pub child: Pubkey,
    pub request: Pubkey,
    pub kind: u8,
    pub requested_value: u64,
}

#[event]
pub struct LimitResponded {
    pub child: Pubkey,
    pub request: Pubkey,
    pub approved: bool,
}
