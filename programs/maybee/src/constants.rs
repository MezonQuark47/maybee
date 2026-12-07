pub const CONFIG_SEED: &[u8] = b"config";
pub const PARENT_SEED: &[u8] = b"parent";
pub const CHILD_SEED: &[u8] = b"child";
pub const MARKET_SEED: &[u8] = b"market";
pub const POSITION_SEED: &[u8] = b"position";
pub const LIMIT_REQUEST_SEED: &[u8] = b"limit_req";

pub const MAX_CHILDREN: u8 = 8;
pub const NICKNAME_MAX_CHARS: usize = 24;
pub const NICKNAME_MAX_BYTES: usize = 48;
pub const QUESTION_MAX_CHARS: usize = 140;
pub const QUESTION_MAX_BYTES: usize = 280;
pub const GOAL_TITLE_MAX_CHARS: usize = 60;
pub const EVIDENCE_MAX_BYTES: usize = 200;

/// Play points each market starts with on both sides, owned by nobody.
pub const DEFAULT_SEED: u64 = 100;
pub const MAX_MATCH_BPS: u16 = 50_000;

pub const DAY_SECONDS: i64 = 86_400;
pub const WEEK_SECONDS: i64 = 604_800;

pub const CATEGORY_COUNT: u8 = 8;
pub const CAT_FAMILY: u8 = 6;
pub const CAT_GOALS: u8 = 7;

pub const LIMIT_ENABLE_CATEGORY: u8 = 0;
pub const LIMIT_MAX_STAKE: u8 = 1;
pub const LIMIT_WEEKLY_CAP: u8 = 2;
pub const LIMIT_MAX_OPEN: u8 = 3;
pub const LIMIT_END_COOLDOWN: u8 = 4;
pub const LIMIT_EXTEND_HOURS: u8 = 5;

pub const REQUEST_PENDING: u8 = 0;
pub const REQUEST_APPROVED: u8 = 1;
pub const REQUEST_DENIED: u8 = 2;

pub const COMPARATOR_ABOVE: u8 = 0;
pub const COMPARATOR_BELOW: u8 = 1;
