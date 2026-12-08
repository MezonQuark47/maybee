# Hackathon submission draft

Fill in the three links, then paste the sections into the submission form.

- **Live app:** _(Vercel URL)_
- **Repository:** _(GitHub URL)_
- **Demo video:** _(3 minutes, see demo-script.md)_
- **Program (devnet):** https://explorer.solana.com/address/6Xj8LgtBeTzALR5pABgjBiqdFNhi8pRf5bkva6CGEsWA?cluster=devnet

## Name

Maybee 🐝

## Tagline

A kids' prediction game where every parent rule is enforced on-chain.

## Short description

Maybee is a play-points prediction market for kids. A parent creates a kid account and sets the rules: topics, points per question, a weekly cap, a break after losses, and play hours. The Solana program checks every rule on every guess. Results settle trustlessly from Pyth prices or a weather robot. No real money, ever.

## The problem

Kids grow up surrounded by guessing games built to keep them playing, and parents get no say in the rules. Predicting can be a great teacher: it shows probability, it rewards patience, and it turns goals into something you back with effort. What's missing is a version where the parent sets the boundaries and the boundaries actually hold, even against the app itself.

## How it works

- **Parents**, with Solflare or Phantom on devnet or wallet-less with a funded burner key:
  - create a kid with a nickname, an animal and a PIN;
  - switch topics on and off;
  - set limits;
  - answer "Ask my parent" requests with one tap;
  - back personal goals with a 0x to 2x bonus.
- **Kids** have no wallet and no sign-up:
  - They open the parent's invite, which carries a PIN-encrypted key in the URL fragment.
  - They guess YES or NO with points on parimutuel pools with seeded liquidity, and see live odds and the payout they'd get.
  - When a rule says no, they get a friendly explanation and can ask a parent.
- **Results:**
  - Price questions settle permissionlessly from Pyth `PriceUpdateV2` accounts. The price must come from the feed's sponsored Pyth account, inside a fixed window right after the deadline, so nobody can wait for a better one or bring a hand-picked update. A missed window means a full refund.
  - Weather questions are settled by a robot key using Open-Meteo, with the request URL stored on-chain as evidence.
  - Family questions are settled by the parent. "Pick one" questions ("Who will read the most books this week?") are one YES/NO question per option, created together and settled in a single transaction when the parent names the winner.

## Why Solana

- **Guardrails a server can't bypass.** `place_prediction` runs every parent rule, and each refusal has its own error code. The app explains the same rules in kid language before a transaction is sent.
- **Trustless settlement.** Pyth prices are read directly on-chain, and "Check result" can be pressed by anyone, including the kid.
- **Kid-sized actions.** A 5-point guess is a real transaction that costs a fraction of a cent.
- **Wallet-native parents.** Parents sign with Solflare or Phantom, and every action shows a devnet explorer link.

## How judges can try it

Live app: https://maybeee.vercel.app (Solana devnet)


- Kid zone: pick a demo kid on the join page. The PIN is shown there during judging: Little Owl (5678) can play any time, and Captain Honey (1234) keeps play hours, so at night you meet bedtime.
- Parent side: "Try it on devnet without a wallet" creates a funded devnet key, so every parent action is a real transaction.

## What's built

- **Anchor 1.2.2 program on devnet.**
  - 23 instructions.
  - 26 LiteSVM tests: one for every refusal rule, plus goals, requests, the Pyth window, refunds and two attack cases.
  - An attacker review (DECISIONS.md #23) fixed two program issues and hardened the faucet, PIN entry and framing.
- **Next.js 16 web app** with three areas:
  - a parent dashboard;
  - the kid zone;
  - a curator studio.
- **A robot** that settles weather and price questions on time.
- **A seed script** that sets up a demo family and questions.

## What's next

- A Turkish locale and a mobile layout.
- Classroom mode, where a teacher acts as the parent.
- Optional human verification for parent accounts.
