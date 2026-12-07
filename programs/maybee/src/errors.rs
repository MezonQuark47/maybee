use anchor_lang::prelude::*;

/// Kid-facing refusals come first (the app maps each to a friendly message),
/// then authorization and validation errors.
#[error_code]
pub enum MaybeeError {
    #[msg("This topic isn't turned on yet")]
    CategoryNotAllowed,
    #[msg("Stake is above the per-question limit")]
    StakeTooHigh,
    #[msg("Weekly points-at-risk limit reached")]
    WeeklyLossCapReached,
    #[msg("Too many open predictions")]
    TooManyOpenPredictions,
    #[msg("Cooling down after losses")]
    CoolingDown,
    #[msg("Predictions are outside the allowed hours")]
    OutsideAllowedHours,
    #[msg("This child account is paused")]
    ChildPaused,
    #[msg("Not enough points")]
    InsufficientPoints,
    #[msg("This question is closed")]
    MarketClosed,
    #[msg("Goals can only be backed with YES")]
    GoalYesOnly,
    #[msg("Only the child who set this goal can back it")]
    NotYourGoal,
    #[msg("This question belongs to another family")]
    WrongFamily,
    #[msg("Already predicted the other side of this question")]
    SideAlreadyChosen,
    #[msg("Pick at least 1 point")]
    AmountTooSmall,
    #[msg("The weekly allowance is not ready yet")]
    AllowanceNotReady,
    #[msg("Signer is not this child's registered key")]
    NotChildSigner,
    #[msg("Not authorized")]
    Unauthorized,
    #[msg("Invalid input")]
    InvalidInput,
    #[msg("Text is too long")]
    TextTooLong,
    #[msg("A family can have at most 8 children")]
    TooManyChildren,
    #[msg("The market is not in the right state for this")]
    WrongStatus,
    #[msg("Wrong resolution source for this instruction")]
    WrongSource,
    #[msg("Too early to resolve")]
    TooEarly,
    #[msg("Invalid Pyth price account")]
    PythInvalidAccount,
    #[msg("The Pyth price update is for another feed")]
    PythWrongFeed,
    #[msg("The Pyth price update is not fully verified")]
    PythNotVerified,
    #[msg("The Pyth price was published before the deadline")]
    PythStale,
    #[msg("This request is not pending")]
    RequestNotPending,
    #[msg("Maybee is paused")]
    ProgramPaused,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("The Pyth price was published after the settlement window")]
    PythWindowMissed,
    #[msg("Only the feed's sponsored Pyth price account can settle a question")]
    PythNotSponsoredFeed,
    #[msg("A goal's points are set when it is proposed")]
    GoalStakeLocked,
}
