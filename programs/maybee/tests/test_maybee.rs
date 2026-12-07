//! Maybee program tests on LiteSVM: happy paths for every instruction and one
//! test per parent rule, so each refusal is proven to be enforced on-chain.

use {
    anchor_lang::{
        prelude::Pubkey,
        solana_program::{instruction::Instruction, system_program},
        AccountDeserialize, InstructionData, ToAccountMetas,
    },
    litesvm::LiteSVM,
    maybee::{ChildProfile, CreateMarketParams, LimitRequest, Market, MarketStatus, Policy, ResolutionSource},
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

const BASE_TS: i64 = 1_796_634_000; // 2026-12-07 12:00 in Turkey (UTC+3)
const NIGHT_TS: i64 = 1_796_673_600; // 2026-12-07 23:00 in Turkey
const SOL: u64 = 1_000_000_000;

// Error codes: 6000 + index in MaybeeError.
const CATEGORY_NOT_ALLOWED: u32 = 6000;
const STAKE_TOO_HIGH: u32 = 6001;
const WEEKLY_LOSS_CAP: u32 = 6002;
const TOO_MANY_OPEN: u32 = 6003;
const COOLING_DOWN: u32 = 6004;
const OUTSIDE_HOURS: u32 = 6005;
const CHILD_PAUSED: u32 = 6006;
const GOAL_YES_ONLY: u32 = 6009;
const WRONG_FAMILY: u32 = 6011;
const NOT_CHILD_SIGNER: u32 = 6015;
const UNAUTHORIZED: u32 = 6016;
const PYTH_STALE: u32 = 6026;
const PYTH_WINDOW_MISSED: u32 = 6030;
const PYTH_NOT_SPONSORED: u32 = 6031;
const GOAL_STAKE_LOCKED: u32 = 6032;

const CAT_SPACE: u8 = 1;
const CAT_SPORTS: u8 = 4;
const CAT_MONEY: u8 = 5;
const CAT_FAMILY: u8 = 6;

const PYTH_RECEIVER: Pubkey = anchor_lang::pubkey!("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");
const PYTH_PUSH_ORACLE: Pubkey = anchor_lang::pubkey!("pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT");
const SOL_FEED: [u8; 32] = [
    0xef, 0x0d, 0x8b, 0x6f, 0xda, 0x2c, 0xeb, 0xa4, 0x1d, 0xa1, 0x5d, 0x40, 0x95, 0xd1, 0xda, 0x39, 0x2a, 0x0d, 0x2f,
    0x8e, 0xd0, 0xc6, 0xc7, 0xbc, 0x0f, 0x4c, 0xfa, 0xc8, 0xc2, 0x80, 0xb5, 0x6d,
];

struct Env {
    svm: LiteSVM,
    admin: Keypair,
    curator: Keypair,
    resolver: Keypair,
    parent: Keypair,
    kid: Keypair,
    child: Pubkey,
}

fn pda(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &maybee::id()).0
}
fn config_pda() -> Pubkey {
    pda(&[b"config"])
}
fn parent_pda(parent: &Pubkey) -> Pubkey {
    pda(&[b"parent", parent.as_ref()])
}
fn child_pda(parent: &Pubkey, index: u8) -> Pubkey {
    pda(&[b"child", parent.as_ref(), &[index]])
}
fn market_pda(id: u64) -> Pubkey {
    pda(&[b"market", &id.to_le_bytes()])
}
fn position_pda(market: &Pubkey, child: &Pubkey) -> Pubkey {
    pda(&[b"position", market.as_ref(), child.as_ref()])
}
fn limit_pda(child: &Pubkey, nonce: u32) -> Pubkey {
    pda(&[b"limit_req", child.as_ref(), &nonce.to_le_bytes()])
}

fn default_policy() -> Policy {
    Policy {
        // Weather, Space, Animals, Movies, Family, Goals on; Sports and Money off.
        allowed_categories: 0b1100_1111,
        max_stake_per_market: 20,
        weekly_loss_cap: 100,
        max_open_positions: 5,
        cooldown_after_losses: 3,
        cooldown_seconds: 86_400,
        allowed_hours_start: 7,
        allowed_hours_end: 21,
        utc_offset_minutes: 180,
        weekly_allowance: 50,
        refund_on_fail_bps: 5_000,
    }
}

fn set_time(svm: &mut LiteSVM, ts: i64) {
    let mut clock = svm.get_sysvar::<solana_clock::Clock>();
    clock.unix_timestamp = ts;
    svm.set_sysvar::<solana_clock::Clock>(&clock);
}

fn send(svm: &mut LiteSVM, ixs: &[Instruction], payer: &Keypair, signers: &[&Keypair]) -> Result<(), String> {
    svm.expire_blockhash();
    let blockhash = svm.latest_blockhash();
    let msg = Message::new_with_blockhash(ixs, Some(&payer.pubkey()), &blockhash);
    let mut all: Vec<&Keypair> = vec![payer];
    for s in signers {
        if s.pubkey() != payer.pubkey() {
            all.push(s);
        }
    }
    let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(msg), &all).map_err(|e| e.to_string())?;
    svm.send_transaction(tx).map(|_| ()).map_err(|e| format!("{:?}", e.err))
}

fn expect_code(res: Result<(), String>, code: u32) {
    let err = res.expect_err("transaction should have failed");
    assert!(err.contains(&format!("Custom({code})")), "expected Custom({code}), got {err}");
}

fn ix<D: InstructionData, A: ToAccountMetas>(data: D, accounts: A) -> Instruction {
    Instruction::new_with_bytes(maybee::id(), &data.data(), accounts.to_account_metas(None))
}

fn load<T: AccountDeserialize>(svm: &LiteSVM, address: &Pubkey) -> T {
    let account = svm.get_account(address).expect("account exists");
    T::try_deserialize(&mut account.data.as_slice()).expect("deserializes")
}

fn child_state(env: &Env) -> ChildProfile {
    load(&env.svm, &env.child)
}

fn register_parent(svm: &mut LiteSVM, parent: &Keypair) {
    let i = ix(
        maybee::instruction::RegisterParent {},
        maybee::accounts::RegisterParent {
            parent: parent.pubkey(),
            parent_profile: parent_pda(&parent.pubkey()),
            system_program: system_program::ID,
        },
    );
    send(svm, &[i], parent, &[]).unwrap();
}

fn create_child(svm: &mut LiteSVM, parent: &Keypair, kid: &Pubkey, index: u8, policy: Policy) -> Pubkey {
    let child = child_pda(&parent.pubkey(), index);
    let i = ix(
        maybee::instruction::CreateChild {
            nickname: "Captain Honey".into(),
            avatar_id: 1,
            policy,
            starting_points: 100,
            fee_lamports: SOL / 20,
        },
        maybee::accounts::CreateChild {
            parent: parent.pubkey(),
            parent_profile: parent_pda(&parent.pubkey()),
            child_profile: child,
            child_signer: *kid,
            system_program: system_program::ID,
        },
    );
    send(svm, &[i], parent, &[]).unwrap();
    child
}

fn setup() -> Env {
    let mut svm = LiteSVM::new();
    let bytes = include_bytes!(concat!(env!("CARGO_TARGET_TMPDIR"), "/../deploy/maybee.so"));
    svm.add_program(maybee::id(), bytes).unwrap();
    set_time(&mut svm, BASE_TS);

    let (admin, curator, resolver, parent, kid) =
        (Keypair::new(), Keypair::new(), Keypair::new(), Keypair::new(), Keypair::new());
    for k in [&admin, &curator, &resolver, &parent] {
        svm.airdrop(&k.pubkey(), 10 * SOL).unwrap();
    }
    let init = ix(
        maybee::instruction::InitializeConfig { curator: curator.pubkey(), resolver: resolver.pubkey() },
        maybee::accounts::InitializeConfig {
            admin: admin.pubkey(),
            config: config_pda(),
            system_program: system_program::ID,
        },
    );
    send(&mut svm, &[init], &admin, &[]).unwrap();
    register_parent(&mut svm, &parent);
    let child = create_child(&mut svm, &parent, &kid.pubkey(), 0, default_policy());
    Env { svm, admin, curator, resolver, parent, kid, child }
}

fn next_market_id(env: &Env) -> u64 {
    load::<maybee::Config>(&env.svm, &config_pda()).market_count
}

fn create_market_as(env: &mut Env, creator_is_parent: bool, category: u8, source: ResolutionSource) -> Pubkey {
    let id = next_market_id(env);
    let market = market_pda(id);
    let creator = if creator_is_parent { env.parent.insecure_clone() } else { env.curator.insecure_clone() };
    let i = ix(
        maybee::instruction::CreateMarket {
            params: CreateMarketParams {
                category,
                question: "Will it happen?".into(),
                close_ts: BASE_TS + 3_600,
                resolve_after_ts: BASE_TS + 7_200,
                source,
                family: creator_is_parent,
            },
        },
        maybee::accounts::CreateMarket {
            creator: creator.pubkey(),
            config: config_pda(),
            parent_profile: if creator_is_parent { Some(parent_pda(&creator.pubkey())) } else { None },
            market,
            system_program: system_program::ID,
        },
    );
    send(&mut env.svm, &[i], &creator, &[]).unwrap();
    market
}

fn global_market(env: &mut Env, category: u8) -> Pubkey {
    create_market_as(env, false, category, ResolutionSource::Manual)
}

fn predict_as(env: &mut Env, signer: &Keypair, market: Pubkey, side: bool, amount: u64) -> Result<(), String> {
    let i = ix(
        maybee::instruction::PlacePrediction { side, amount },
        maybee::accounts::PlacePrediction {
            child_signer: signer.pubkey(),
            child_profile: env.child,
            market,
            position: position_pda(&market, &env.child),
            config: config_pda(),
            system_program: system_program::ID,
        },
    );
    send(&mut env.svm, &[i], signer, &[])
}

fn predict(env: &mut Env, market: Pubkey, side: bool, amount: u64) -> Result<(), String> {
    let kid = env.kid.insecure_clone();
    predict_as(env, &kid, market, side, amount)
}

fn resolve_manual(env: &mut Env, resolver: &Keypair, market: Pubkey, outcome: bool) -> Result<(), String> {
    let i = ix(
        maybee::instruction::ResolveManual { outcome, evidence_uri: "https://example.org/result".into() },
        maybee::accounts::ResolveMarket { resolver: resolver.pubkey(), config: config_pda(), market },
    );
    send(&mut env.svm, &[i], resolver, &[])
}

fn claim(env: &mut Env, market: Pubkey) -> Result<(), String> {
    let payer = env.admin.insecure_clone();
    let i = ix(
        maybee::instruction::Claim {},
        maybee::accounts::Claim {
            market,
            child_profile: env.child,
            position: position_pda(&market, &env.child),
            child_signer: env.kid.pubkey(),
        },
    );
    send(&mut env.svm, &[i], &payer, &[])
}

fn update_policy(env: &mut Env, policy: Policy) {
    let parent = env.parent.insecure_clone();
    let i = ix(
        maybee::instruction::UpdatePolicy { policy },
        maybee::accounts::ManageChild { parent: parent.pubkey(), child_profile: env.child },
    );
    send(&mut env.svm, &[i], &parent, &[]).unwrap();
}

fn propose_goal(env: &mut Env, stake: u64) -> Pubkey {
    let id = next_market_id(env);
    let market = market_pda(id);
    let kid = env.kid.insecure_clone();
    let i = ix(
        maybee::instruction::ProposeGoal { title: "I will read 20 minutes on 5 days".into(), deadline: BASE_TS + 600, stake },
        maybee::accounts::ProposeGoal {
            child_signer: kid.pubkey(),
            child_profile: env.child,
            config: config_pda(),
            market,
            position: position_pda(&market, &env.child),
            system_program: system_program::ID,
        },
    );
    send(&mut env.svm, &[i], &kid, &[]).unwrap();
    market
}

fn parent_goal(env: &mut Env, data: impl InstructionData, market: Pubkey) -> Result<(), String> {
    let parent = env.parent.insecure_clone();
    let i = ix(data, maybee::accounts::ParentGoal { parent: parent.pubkey(), market });
    send(&mut env.svm, &[i], &parent, &[])
}

// --- Happy paths -----------------------------------------------------------------

#[test]
fn create_child_registers_signer_and_funds_fees() {
    let env = setup();
    let child = child_state(&env);
    assert_eq!(child.parent, env.parent.pubkey());
    assert_eq!(child.child_signer, env.kid.pubkey());
    assert_eq!(child.points, 100);
    assert!(child.active);
    assert_eq!(env.svm.get_balance(&env.kid.pubkey()).unwrap(), SOL / 20);
}

#[test]
fn predict_resolve_claim_pays_parimutuel_with_seed() {
    let mut env = setup();
    let market = global_market(&mut env, CAT_SPACE);
    predict(&mut env, market, true, 10).unwrap();
    let m: Market = load(&env.svm, &market);
    assert_eq!((m.yes_pool, m.no_pool), (110, 100));
    assert_eq!(child_state(&env).points, 90);

    set_time(&mut env.svm, BASE_TS + 7_200);
    let curator = env.curator.insecure_clone();
    resolve_manual(&mut env, &curator, market, true).unwrap();
    claim(&mut env, market).unwrap();
    // 10 * 210 / 110 = 19 (rounded down)
    let child = child_state(&env);
    assert_eq!(child.points, 109);
    assert_eq!((child.stats.wins, child.stats.current_streak, child.stats.open_positions), (1, 1, 0));
    assert!(env.svm.get_account(&position_pda(&market, &env.child)).map_or(true, |a| a.lamports == 0));
}

#[test]
fn losing_side_gets_nothing_and_winning_no_side_is_paid() {
    let mut env = setup();
    let market = global_market(&mut env, CAT_SPACE);
    predict(&mut env, market, false, 20).unwrap();
    set_time(&mut env.svm, BASE_TS + 7_200);
    let curator = env.curator.insecure_clone();
    resolve_manual(&mut env, &curator, market, false).unwrap();
    claim(&mut env, market).unwrap();
    // 20 * 220 / 120 = 36
    assert_eq!(child_state(&env).points, 80 + 36);
}

#[test]
fn cancelled_market_refunds_stake() {
    let mut env = setup();
    let market = global_market(&mut env, CAT_SPACE);
    predict(&mut env, market, true, 15).unwrap();
    let curator = env.curator.insecure_clone();
    let i = ix(
        maybee::instruction::CancelMarket {},
        maybee::accounts::CancelMarket { authority: curator.pubkey(), config: config_pda(), market },
    );
    send(&mut env.svm, &[i], &curator, &[]).unwrap();
    claim(&mut env, market).unwrap();
    assert_eq!(child_state(&env).points, 100);
}

#[test]
fn weekly_allowance_once_per_week() {
    let mut env = setup();
    let kid = env.kid.insecure_clone();
    let i = || {
        ix(
            maybee::instruction::ClaimAllowance {},
            maybee::accounts::ClaimAllowance { child_signer: kid.pubkey(), child_profile: env.child },
        )
    };
    send(&mut env.svm, &[i()], &kid, &[]).unwrap();
    assert_eq!(child_state(&env).points, 150);
    expect_code(send(&mut env.svm, &[i()], &kid, &[]), 6014);
    set_time(&mut env.svm, BASE_TS + 7 * 86_400);
    send(&mut env.svm, &[i()], &kid, &[]).unwrap();
    assert_eq!(child_state(&env).points, 200);
}

// --- Refusals: one test per rule ---------------------------------------------------

#[test]
fn refuses_disabled_category() {
    let mut env = setup();
    let market = global_market(&mut env, CAT_SPORTS);
    expect_code(predict(&mut env, market, true, 5), CATEGORY_NOT_ALLOWED);
}

#[test]
fn refuses_stake_above_limit() {
    let mut env = setup();
    let market = global_market(&mut env, CAT_SPACE);
    expect_code(predict(&mut env, market, true, 21), STAKE_TOO_HIGH);
}

#[test]
fn refuses_past_weekly_cap() {
    let mut env = setup();
    update_policy(&mut env, Policy { weekly_loss_cap: 15, ..default_policy() });
    let a = global_market(&mut env, CAT_SPACE);
    let b = global_market(&mut env, CAT_SPACE);
    predict(&mut env, a, true, 10).unwrap();
    expect_code(predict(&mut env, b, true, 10), WEEKLY_LOSS_CAP);
}

#[test]
fn refuses_too_many_open_predictions() {
    let mut env = setup();
    update_policy(&mut env, Policy { max_open_positions: 1, ..default_policy() });
    let a = global_market(&mut env, CAT_SPACE);
    let b = global_market(&mut env, CAT_SPACE);
    predict(&mut env, a, true, 5).unwrap();
    expect_code(predict(&mut env, b, true, 5), TOO_MANY_OPEN);
}

#[test]
fn cooldown_after_losses_in_a_row() {
    let mut env = setup();
    update_policy(&mut env, Policy { cooldown_after_losses: 1, ..default_policy() });
    let a = global_market(&mut env, CAT_SPACE);
    predict(&mut env, a, false, 5).unwrap();
    set_time(&mut env.svm, BASE_TS + 7_200);
    let curator = env.curator.insecure_clone();
    resolve_manual(&mut env, &curator, a, true).unwrap();
    claim(&mut env, a).unwrap();
    assert!(child_state(&env).stats.cooldown_until > BASE_TS + 7_200);
    let later = global_market_at(&mut env, CAT_SPACE, BASE_TS + 7_200);
    expect_code(predict(&mut env, later, true, 5), COOLING_DOWN);
}

fn global_market_at(env: &mut Env, category: u8, now: i64) -> Pubkey {
    let id = next_market_id(env);
    let market = market_pda(id);
    let curator = env.curator.insecure_clone();
    let i = ix(
        maybee::instruction::CreateMarket {
            params: CreateMarketParams {
                category,
                question: "Will it happen later?".into(),
                close_ts: now + 3_600,
                resolve_after_ts: now + 7_200,
                source: ResolutionSource::Manual,
                family: false,
            },
        },
        maybee::accounts::CreateMarket {
            creator: curator.pubkey(),
            config: config_pda(),
            parent_profile: None,
            market,
            system_program: system_program::ID,
        },
    );
    send(&mut env.svm, &[i], &curator, &[]).unwrap();
    market
}

#[test]
fn refuses_outside_allowed_hours() {
    let mut env = setup();
    let market = global_market_at(&mut env, CAT_SPACE, NIGHT_TS - 600);
    set_time(&mut env.svm, NIGHT_TS);
    expect_code(predict(&mut env, market, true, 5), OUTSIDE_HOURS);
}

#[test]
fn refuses_paused_child() {
    let mut env = setup();
    let parent = env.parent.insecure_clone();
    let i = ix(
        maybee::instruction::SetChildActive { active: false },
        maybee::accounts::ManageChild { parent: parent.pubkey(), child_profile: env.child },
    );
    send(&mut env.svm, &[i], &parent, &[]).unwrap();
    let market = global_market(&mut env, CAT_SPACE);
    expect_code(predict(&mut env, market, true, 5), CHILD_PAUSED);
}

#[test]
fn refuses_no_bet_on_own_goal() {
    let mut env = setup();
    let goal = propose_goal(&mut env, 10);
    parent_goal(&mut env, maybee::instruction::ApproveGoal { match_bps: 10_000 }, goal).unwrap();
    expect_code(predict(&mut env, goal, false, 5), GOAL_YES_ONLY);
}

#[test]
fn goal_stake_cannot_grow_after_approval() {
    let mut env = setup();
    let goal = propose_goal(&mut env, 10);
    parent_goal(&mut env, maybee::instruction::ApproveGoal { match_bps: 20_000 }, goal).unwrap();
    // More points would grow the 2x bonus the parent approved for 10 points.
    expect_code(predict(&mut env, goal, true, 5), GOAL_STAKE_LOCKED);
    assert_eq!(child_state(&env).points, 90);
    let m: Market = load(&env.svm, &goal);
    assert_eq!(m.goal_stake, 10);
}

#[test]
fn refuses_other_familys_question() {
    let mut env = setup();
    let other = Keypair::new();
    env.svm.airdrop(&other.pubkey(), 5 * SOL).unwrap();
    register_parent(&mut env.svm, &other);
    let id = next_market_id(&env);
    let market = market_pda(id);
    let i = ix(
        maybee::instruction::CreateMarket {
            params: CreateMarketParams {
                category: CAT_FAMILY,
                question: "Will we have pizza on Friday?".into(),
                close_ts: BASE_TS + 3_600,
                resolve_after_ts: BASE_TS + 7_200,
                source: ResolutionSource::Manual,
                family: true,
            },
        },
        maybee::accounts::CreateMarket {
            creator: other.pubkey(),
            config: config_pda(),
            parent_profile: Some(parent_pda(&other.pubkey())),
            market,
            system_program: system_program::ID,
        },
    );
    send(&mut env.svm, &[i], &other, &[]).unwrap();
    expect_code(predict(&mut env, market, true, 5), WRONG_FAMILY);
}

#[test]
fn refuses_stranger_acting_as_child() {
    let mut env = setup();
    let stranger = Keypair::new();
    env.svm.airdrop(&stranger.pubkey(), SOL).unwrap();
    let market = global_market(&mut env, CAT_SPACE);
    expect_code(predict_as(&mut env, &stranger, market, true, 5), NOT_CHILD_SIGNER);
}

#[test]
fn child_cannot_call_parent_instructions() {
    let mut env = setup();
    let kid = env.kid.insecure_clone();
    let i = ix(
        maybee::instruction::UpdatePolicy { policy: Policy { max_stake_per_market: 500, ..default_policy() } },
        maybee::accounts::ManageChild { parent: kid.pubkey(), child_profile: env.child },
    );
    assert!(send(&mut env.svm, &[i], &kid, &[]).is_err());
    let i = ix(
        maybee::instruction::GrantPoints { amount: 1_000 },
        maybee::accounts::ManageChild { parent: kid.pubkey(), child_profile: env.child },
    );
    assert!(send(&mut env.svm, &[i], &kid, &[]).is_err());
    assert_eq!(child_state(&env).points, 100);
}

// --- Goals ---------------------------------------------------------------------

#[test]
fn goal_achieved_pays_stake_plus_match() {
    let mut env = setup();
    let goal = propose_goal(&mut env, 10);
    assert_eq!(child_state(&env).points, 90);
    parent_goal(&mut env, maybee::instruction::ApproveGoal { match_bps: 20_000 }, goal).unwrap();
    set_time(&mut env.svm, BASE_TS + 600);
    parent_goal(&mut env, maybee::instruction::ResolveGoal { achieved: true, note_uri: "Great job!".into() }, goal).unwrap();
    claim(&mut env, goal).unwrap();
    assert_eq!(child_state(&env).points, 90 + 10 + 20);
}

#[test]
fn goal_missed_refunds_parent_share() {
    let mut env = setup();
    let goal = propose_goal(&mut env, 10);
    parent_goal(&mut env, maybee::instruction::ApproveGoal { match_bps: 10_000 }, goal).unwrap();
    set_time(&mut env.svm, BASE_TS + 600);
    parent_goal(&mut env, maybee::instruction::ResolveGoal { achieved: false, note_uri: String::new() }, goal).unwrap();
    claim(&mut env, goal).unwrap();
    let child = child_state(&env);
    assert_eq!(child.points, 90 + 5);
    // A missed goal never starts the loss cooldown.
    assert_eq!(child.stats.cooldown_until, 0);
}

#[test]
fn rejected_goal_returns_stake() {
    let mut env = setup();
    let goal = propose_goal(&mut env, 10);
    let parent = env.parent.insecure_clone();
    let i = ix(
        maybee::instruction::RejectGoal {},
        maybee::accounts::RejectGoal {
            parent: parent.pubkey(),
            market: goal,
            child_profile: env.child,
            position: position_pda(&goal, &env.child),
            child_signer: env.kid.pubkey(),
        },
    );
    send(&mut env.svm, &[i], &parent, &[]).unwrap();
    let m: Market = load(&env.svm, &goal);
    assert_eq!(m.status, MarketStatus::Cancelled);
    assert_eq!(child_state(&env).points, 100);
}

// --- Ask my parent -------------------------------------------------------------------

fn request(env: &mut Env, kind: u8, value: u64) -> Pubkey {
    let nonce = child_state(env).limit_nonce;
    let address = limit_pda(&env.child, nonce);
    let kid = env.kid.insecure_clone();
    let i = ix(
        maybee::instruction::RequestLimitChange { kind, requested_value: value, reason_code: 0 },
        maybee::accounts::RequestLimitChange {
            child_signer: kid.pubkey(),
            child_profile: env.child,
            limit_request: address,
            system_program: system_program::ID,
        },
    );
    send(&mut env.svm, &[i], &kid, &[]).unwrap();
    address
}

fn respond(env: &mut Env, request: Pubkey, approve: bool) {
    let parent = env.parent.insecure_clone();
    let i = ix(
        maybee::instruction::RespondLimitRequest { approve },
        maybee::accounts::RespondLimitRequest { parent: parent.pubkey(), child_profile: env.child, limit_request: request },
    );
    send(&mut env.svm, &[i], &parent, &[]).unwrap();
}

#[test]
fn limit_request_approve_and_deny() {
    let mut env = setup();
    let sports = request(&mut env, 0, u64::from(CAT_SPORTS));
    respond(&mut env, sports, true);
    assert_ne!(child_state(&env).policy.allowed_categories & (1 << CAT_SPORTS), 0);
    assert_eq!(load::<LimitRequest>(&env.svm, &sports).status, 1);

    let bigger = request(&mut env, 1, 50);
    respond(&mut env, bigger, false);
    assert_eq!(child_state(&env).policy.max_stake_per_market, 20);
    assert_eq!(load::<LimitRequest>(&env.svm, &bigger).status, 2);
}

// --- Pyth -------------------------------------------------------------------------

/// The sponsored push account of a feed (shard 0), as on devnet.
fn sponsored(feed: &[u8; 32]) -> Pubkey {
    Pubkey::find_program_address(&[&0u16.to_le_bytes(), feed], &PYTH_PUSH_ORACLE).0
}

/// Writes a PriceUpdateV2 account owned by the Pyth receiver, like the sponsored devnet feeds.
fn set_price(env: &mut Env, address: Pubkey, price: i64, publish_time: i64) {
    let mut data = vec![34u8, 241, 35, 99, 157, 126, 244, 205];
    data.extend_from_slice(&[0u8; 32]); // write authority
    data.push(1); // verification level: Full
    data.extend_from_slice(&SOL_FEED);
    data.extend_from_slice(&price.to_le_bytes());
    data.extend_from_slice(&1_000_000u64.to_le_bytes()); // confidence
    data.extend_from_slice(&(-8i32).to_le_bytes());
    data.extend_from_slice(&publish_time.to_le_bytes());
    data.extend_from_slice(&publish_time.to_le_bytes()); // prev publish time
    data.extend_from_slice(&price.to_le_bytes()); // ema price
    data.extend_from_slice(&1_000_000u64.to_le_bytes()); // ema conf
    data.extend_from_slice(&0u64.to_le_bytes()); // posted slot
    data.push(0);
    let account = solana_account::Account {
        lamports: 2_000_000,
        data,
        owner: PYTH_RECEIVER,
        executable: false,
        rent_epoch: 0,
    };
    env.svm.set_account(address, account).unwrap();
}

#[test]
fn pyth_resolution_is_permissionless_and_checks_freshness() {
    let mut env = setup();
    update_policy(&mut env, Policy { allowed_categories: default_policy().allowed_categories | (1 << CAT_MONEY), ..default_policy() });
    let source = ResolutionSource::Pyth {
        feed_id: SOL_FEED,
        threshold: 6_100_000_000, // $61.00 with expo -8
        expo: -8,
        comparator: 0,
        max_age_secs: 120,
    };
    let market = create_market_as(&mut env, false, CAT_MONEY, source);
    predict(&mut env, market, true, 10).unwrap();

    let price_account = sponsored(&SOL_FEED);
    let anyone = Keypair::new();
    env.svm.airdrop(&anyone.pubkey(), SOL).unwrap();
    let resolve = |market: Pubkey| {
        ix(
            maybee::instruction::ResolveByPyth {},
            maybee::accounts::ResolveByPyth { market, price_update: price_account },
        )
    };

    // The deadline is BASE_TS + 7_200 and the settlement window is 120 s.
    // A price from before the deadline is refused.
    set_time(&mut env.svm, BASE_TS + 7_300);
    set_price(&mut env, price_account, 6_200_000_000, BASE_TS + 7_100);
    expect_code(send(&mut env.svm, &[resolve(market)], &anyone, &[]), PYTH_STALE);

    // So is a price from after the window: nobody can wait for a better one.
    set_price(&mut env, price_account, 6_200_000_000, BASE_TS + 7_321);
    expect_code(send(&mut env.svm, &[resolve(market)], &anyone, &[]), PYTH_WINDOW_MISSED);

    // A price inside the window settles it, signed by a random wallet.
    set_price(&mut env, price_account, 6_200_000_000, BASE_TS + 7_250);
    send(&mut env.svm, &[resolve(market)], &anyone, &[]).unwrap();
    let m: Market = load(&env.svm, &market);
    assert_eq!(m.status, MarketStatus::Resolved);
    assert_eq!(m.outcome, Some(true));
    claim(&mut env, market).unwrap();
    assert_eq!(child_state(&env).points, 90 + 19);
}

#[test]
fn missed_pyth_window_lets_anyone_cancel_for_refunds() {
    let mut env = setup();
    update_policy(&mut env, Policy { allowed_categories: default_policy().allowed_categories | (1 << CAT_MONEY), ..default_policy() });
    let source = ResolutionSource::Pyth { feed_id: SOL_FEED, threshold: 1, expo: -8, comparator: 0, max_age_secs: 120 };
    let market = create_market_as(&mut env, false, CAT_MONEY, source);
    predict(&mut env, market, true, 10).unwrap();
    assert_eq!(child_state(&env).points, 90);

    let anyone = Keypair::new();
    env.svm.airdrop(&anyone.pubkey(), SOL).unwrap();
    let cancel = ix(
        maybee::instruction::CancelMarket {},
        maybee::accounts::CancelMarket { authority: anyone.pubkey(), config: config_pda(), market },
    );

    // While a settlement price could still exist (deadline + 2 x window), only the curator may cancel.
    set_time(&mut env.svm, BASE_TS + 7_200 + 240);
    expect_code(send(&mut env.svm, &[cancel.clone()], &anyone, &[]), UNAUTHORIZED);

    // After that, anyone can cancel, and the stake comes back on claim.
    set_time(&mut env.svm, BASE_TS + 7_200 + 241);
    send(&mut env.svm, &[cancel], &anyone, &[]).unwrap();
    let m: Market = load(&env.svm, &market);
    assert_eq!(m.status, MarketStatus::Cancelled);
    claim(&mut env, market).unwrap();
    assert_eq!(child_state(&env).points, 100);
}

#[test]
fn pyth_refuses_a_self_posted_price_account() {
    let mut env = setup();
    let source = ResolutionSource::Pyth { feed_id: SOL_FEED, threshold: 1, expo: -8, comparator: 0, max_age_secs: 120 };
    let market = create_market_as(&mut env, false, CAT_MONEY, source);
    set_time(&mut env.svm, BASE_TS + 7_300);
    // A real, verified price from inside the window, but posted to an account of the caller's own:
    // they could have picked whichever price in the window suits them.
    let own_account = Pubkey::new_unique();
    set_price(&mut env, own_account, 6_200_000_000, BASE_TS + 7_250);
    let anyone = Keypair::new();
    env.svm.airdrop(&anyone.pubkey(), SOL).unwrap();
    let i = ix(maybee::instruction::ResolveByPyth {}, maybee::accounts::ResolveByPyth { market, price_update: own_account });
    expect_code(send(&mut env.svm, &[i], &anyone, &[]), PYTH_NOT_SPONSORED);
}

#[test]
fn pyth_rejects_accounts_not_owned_by_the_receiver() {
    let mut env = setup();
    let source = ResolutionSource::Pyth { feed_id: SOL_FEED, threshold: 1, expo: -8, comparator: 0, max_age_secs: 120 };
    let market = create_market_as(&mut env, false, CAT_MONEY, source);
    set_time(&mut env.svm, BASE_TS + 7_300);
    let fake = sponsored(&SOL_FEED);
    let mut data = vec![34u8, 241, 35, 99, 157, 126, 244, 205];
    data.resize(134, 0);
    env.svm
        .set_account(fake, solana_account::Account { lamports: 2_000_000, data, owner: Pubkey::new_unique(), executable: false, rent_epoch: 0 })
        .unwrap();
    let anyone = Keypair::new();
    env.svm.airdrop(&anyone.pubkey(), SOL).unwrap();
    let i = ix(maybee::instruction::ResolveByPyth {}, maybee::accounts::ResolveByPyth { market, price_update: fake });
    assert!(send(&mut env.svm, &[i], &anyone, &[]).is_err());
}

#[test]
fn resolver_key_settles_weather_markets_only() {
    let mut env = setup();
    let source = ResolutionSource::Resolver {
        location_lat_e4: 410_082,
        location_lon_e4: 289_784,
        metric: 0,
        threshold_e2: 800,
        comparator: 0,
        date: BASE_TS,
    };
    let market = create_market_as(&mut env, false, 0, source);
    set_time(&mut env.svm, BASE_TS + 7_200);
    let resolver = env.resolver.insecure_clone();
    let curator = env.curator.insecure_clone();
    // The curator cannot use the weather path, and the robot cannot fake a manual market.
    let by = |signer: &Keypair, m: Pubkey| {
        ix(
            maybee::instruction::ResolveByResolver { outcome: false, evidence_uri: "https://api.open-meteo.com/v1/forecast".into() },
            maybee::accounts::ResolveMarket { resolver: signer.pubkey(), config: config_pda(), market: m },
        )
    };
    assert!(send(&mut env.svm, &[by(&curator, market)], &curator, &[]).is_err());
    send(&mut env.svm, &[by(&resolver, market)], &resolver, &[]).unwrap();
    assert_eq!(load::<Market>(&env.svm, &market).outcome, Some(false));
    let _ = &env.admin;
}
