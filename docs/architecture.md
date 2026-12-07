# Architecture

```mermaid
flowchart LR
  subgraph Parent["Parent (Solflare / Phantom)"]
    PW[Parent wallet]
  end
  subgraph Kid["Kid device (no wallet)"]
    KK["Child key<br/>PIN-encrypted in IndexedDB"]
  end
  subgraph App["Next.js app (Vercel)"]
    UI[Parent + Kid UI]
    RULES["Rule engine<br/>(same checks as the program)"]
    FUND["/api/fund<br/>devnet SOL for wallet-less tries"]
    WX["/api/resolve-weather"]
  end
  subgraph Solana["Solana devnet"]
    P["Maybee program<br/>6Xj8…EsWA"]
    PY["Pyth PriceUpdateV2 accounts<br/>(sponsored push feeds)"]
  end
  BOT["Maybee robot<br/>resolver/robot.mjs"]
  OM[(Open-Meteo)]

  PW -- create_child, update_policy,<br/>approve_goal, respond_limit_request --> P
  KK -- place_prediction, propose_goal,<br/>request_limit_change, claim --> P
  UI --> RULES
  UI -- "Check result" (anyone) --> P
  P -- reads price --> PY
  BOT -- resolve_by_resolver,<br/>resolve_by_pyth on time --> P
  WX -- resolve_by_resolver --> P
  BOT --> OM
  WX --> OM
  FUND -- transfer --> PW
```

## Accounts (PDAs)

| Account | Seeds | Holds |
|---|---|---|
| `Config` | `["config"]` | admin, curator, weather resolver key, market counter, pause flag |
| `ParentProfile` | `["parent", parent]` | child count (max 8) |
| `ChildProfile` | `["child", parent, index]` | child signer, nickname, avatar, **points**, policy, stats |
| `Market` | `["market", id]` | scope (global / family / goal), category, question, timing, resolution source, YES/NO pools with seed, status, outcome, evidence |
| `Position` | `["position", market, child]` | side and amount; closed on claim, so the rent goes back to the kid |
| `LimitRequest` | `["limit_req", child, nonce]` | kind, requested value, fixed reason code, status |

## Where each rule is enforced

`place_prediction` runs every check in `programs/maybee/src/rules.rs`. They run in the same order as the app's friendly explanations:

1. The child is active (`ChildPaused`).
2. The market is open (`MarketClosed`).
3. The scope fits: the question belongs to the child's family (`WrongFamily`), and on goals only the owner can back it, with YES (`NotYourGoal`, `GoalYesOnly`).
4. The category is allowed (`CategoryNotAllowed`).
5. Local play hours (`OutsideAllowedHours`).
6. The cooldown after losses (`CoolingDown`).
7. The stake: at least 1 point (`AmountTooSmall`), the same side as an existing guess (`SideAlreadyChosen`), at most the per-question limit (`StakeTooHigh`).
8. The open-guess count (`TooManyOpenPredictions`).
9. The weekly points-at-risk cap (`WeeklyLossCapReached`).
10. The balance (`InsufficientPoints`).

Points are a `u64` inside `ChildProfile`. No instruction moves points out of a child profile except staking into a market and getting paid back by `claim`.

## Resolution

- **Manual**: the curator settles global questions, and the owning parent settles family questions. Both attach an evidence link.
- **Weather robot**: only the `resolver` key in `Config` can call `resolve_by_resolver`. It uses Open-Meteo, and the request URL is stored as evidence.
- **Pyth**: `resolve_by_pyth` is permissionless. Before it compares the price with the threshold, it checks:
  - the account is owned by the Pyth receiver;
  - the `PriceUpdateV2` discriminator;
  - full verification;
  - the feed id and exponent;
  - the price was published inside the settlement window: after the deadline, and at most `max_age_secs` later. The window is 5 minutes for SOL and BTC, and 1 hour for FX and metals, whose devnet feeds update less often. Nobody can wait for a better price.
- **Missed window**: if nobody settles a price question in its window, anyone can cancel it after twice the window, and every stake is refunded. The robot does both on time, but it is not trusted for either.
