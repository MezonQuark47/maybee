# Maybee 🐝

**A play-points prediction game where kids learn probability, patience and goal-setting, and every rule their parent sets is enforced on-chain by a Solana program, so not even the app can bypass it.**

Built for the Solana Foundation "Perps and Prediction Markets" hackathon. It runs on **Solana devnet** at zero cost and uses points only: no tokens, no money, ever.

- **Live app: [maybeee.vercel.app](https://maybeee.vercel.app)** (Solana devnet)
- Program (devnet): [`6Xj8LgtBeTzALR5pABgjBiqdFNhi8pRf5bkva6CGEsWA`](https://explorer.solana.com/address/6Xj8LgtBeTzALR5pABgjBiqdFNhi8pRf5bkva6CGEsWA?cluster=devnet)
- Stack: Anchor 1.2.2 (Rust), Next.js 16 + Tailwind 4, `@anchor-lang/core`, Solana wallet adapter, Pyth on-chain price accounts, Open-Meteo
- Design: one picture book under a living sky.
  - The landing page is the book: its pages turn as you scroll, and the sky behind it moves from morning to evening.
  - The app's pages share its paper, ink and watercolour. Their sky follows the local clock and turns to night at a kid's bedtime.

## For judges: try it in two minutes

- **Kid zone:** open [maybeee.vercel.app/join](https://maybeee.vercel.app/join) and pick a kid from our demo family. The PIN is shown on the PIN pad while Maybee is being judged; kids normally keep it to themselves.
  - 🦉 **Little Owl** (PIN 5678) can play any time.
  - 🦊 **Captain Honey** (PIN 1234) keeps play hours (07:00 to 23:00, Istanbul time), so at night you will meet bedtime, a rule the Solana program enforces.
- **Parent side:** open **For parents** and choose "Try it on devnet without a wallet". The app makes a throwaway devnet key, funds it, and every action you take is a real transaction. Create a kid, then open its invite to play as that kid.
- Set `NEXT_PUBLIC_MAYBEE_JUDGE_MODE=off` to hide the demo kids and PINs after judging.

## Screenshots

| The storybook landing page | Chapter three: rules a grown-up sets |
|---|---|
| ![Storybook landing page](docs/screenshots/01-landing.jpg) | ![The rules chapter of the book](docs/screenshots/02-story.jpg) |
| **Kid zone: story cards that tilt toward you** | **Bedtime: play hours, enforced on-chain** |
| ![Kid zone](docs/screenshots/03-kid-zone.jpg) | ![Bedtime in the kid zone](docs/screenshots/04-bedtime.jpg) |

![The family book: parents see every kid, guess and request, over a living meadow](docs/screenshots/05-family.jpg)

## The problem (30 seconds)

Kids grow up surrounded by guessing games built to keep them playing, and parents get no say in the rules. Prediction can also be a great teacher. It shows probability, it rewards patience, and it turns goals into something you back with effort. What's missing is a version where **the parent sets the boundaries and the boundaries actually hold.**

## How it works

**For parents** (Solflare or Phantom on devnet, or "try it on devnet without a wallet")
1. Create a child: a nickname, an animal avatar, a 4 to 6 digit PIN, starting points and a policy. This sends `create_child` plus 0.05 devnet SOL for the kid's fees.
2. Pick the topics:
   - Weather 🌦️, Space 🚀, Animals 🐾, Movies 🎬, Family 🏠 and Goals 🎯 are on by default.
   - Sports ⚽ and Money & Prices 💰 are off by default.
3. Set the limits:
   - points per question and a weekly points-at-risk cap;
   - how many guesses can be open at once;
   - a break after N losses in a row;
   - play hours;
   - a weekly allowance and the refund for missed goals.
4. Approve or deny "Ask my parent" requests with one tap. Approve goals with a 0x to 2x bonus.
5. Ask family questions about everyday life and money sense: yes/no ones ("Will Captain Honey study for 3 hours on Saturday?", "Will our grocery bill this week be smaller than last week's?") or "pick one" ones where the options are family members ("Who will read the most books this week?"). One tap on the winner settles every option.

**For kids** (no wallet, no sign-up)
1. Open the invite link or QR code from a parent and type the PIN. The kid's key was created in the parent's browser, is encrypted with the PIN (PBKDF2 250k plus AES-GCM) and lives in the URL `#fragment`, so no server ever sees it.
2. Guess YES or NO with a few points: "If you're right, you get about X points." The odds move as others guess, using parimutuel pools with a house seed.
3. When a rule says no, Maybee explains why and offers **Ask my parent**, with a reason picked from a fixed list.
4. Propose personal goals ("I will read 20 minutes on 5 days"), back them with points and earn the parent's bonus.
5. A family question leads the list each week ("This week's family pick"), and the others are spread between the rest.

## Why Solana

- **Parental rules are enforced by the program, not an app server.** `place_prediction` checks topics, stake caps, weekly caps, open guesses, the loss cooldown, play hours and family scope, each with its own error code.
- **Trustless results.** Money & Prices questions settle from Pyth `PriceUpdateV2` accounts on devnet. `resolve_by_pyth` is permissionless, so even the kid can press "Check result". The price must come from the feed's sponsored Pyth account and be published in a fixed window right after the deadline, so nobody can wait for a better one or bring a hand-picked update. If the window is missed, anyone can cancel the question and every stake comes back.
- **Kid-sized actions are practical.** A 5-point guess is a real transaction that costs a fraction of a cent.
- **Wallet-native parents** sign with Solflare or Phantom.

## Safety

- Points only. They are a `u64` inside the child profile, with no transfers, purchases or cash-out.
- No personal data: a nickname and an avatar id. No chat, no photos, no free text between kids. Goal titles are filtered on the client.
- Kids exist only if a parent creates them, and only the child key the parent registered can act for that child.
- Parents see every guess, goal and request.

## Run it locally (5 commands)

```bash
cd app && npm install            # web app dependencies
cp ../.env.example .env.local    # optional: a Helius devnet RPC
npm run dev                      # http://localhost:3000
node ../scripts/seed.mjs         # (optional, needs the deployer key) config, questions, a demo family
node ../resolver/robot.mjs       # (optional, needs the resolver key) settles weather and price questions
```

A fresh clone talks to the deployed devnet program right away. Connect Solflare or Phantom (set to devnet) to act as a parent. The "try it without a wallet" button and the weather "Check result" need the server keys below. Invites made on localhost point to the live site, which runs the same program, so a kid's phone can open them.

Keys live in `keys/` (git-ignored):

- `deployer.json`: admin, curator and upgrade authority. Used only by the scripts.
- `resolver.json`: the robot.
- `faucet.json`: funds wallet-less parents through `/api/fund`.
- `demo-parent.json`: the seeded demo family.

On a host such as Vercel, the server reads `MAYBEE_RESOLVER_SECRET` and `MAYBEE_FAUCET_SECRET` instead.

The robot also runs on GitHub Actions (`.github/workflows/robot.yml`): one pass every 10 minutes, so weather and price questions settle on time even when nobody has the app open. It needs the repository secret `MAYBEE_RESOLVER_SECRET`.

To build and test the program (WSL or Linux, with Anchor 1.2.2 and Agave 4.x):

```bash
anchor build && cargo test -p maybee
```

## Tests

`programs/maybee/tests/test_maybee.rs` has 26 LiteSVM tests, all passing:

- **Happy paths:**
  - create a child (key registered, fee sent);
  - predict, resolve and claim, with the parimutuel payout including the seed (`10 * 210 / 110 = 19`);
  - the NO side winning;
  - a cancelled market refunding every stake;
  - the weekly allowance once per week.
- **One test per rule:**
  - category off, stake too high, weekly cap, too many open guesses;
  - cooldown after losses, outside play hours (clock moved to 23:00), paused child;
  - a NO bet on your own goal, another family's question;
  - a stranger key acting as a child, a child calling parent-only instructions.
- **Goals:** achieved with a 2x match, missed with a 50% refund (no cooldown), rejected with the stake returned, and no extra points once approved.
- **Requests:** "Ask my parent" approved and denied.
- **Pyth:**
  - a fresh price settles, signed by a random wallet;
  - a price from before the deadline is refused, and so is one from after the settlement window;
  - a missed window lets anyone cancel, and the stake is refunded;
  - accounts not owned by the Pyth receiver are refused;
  - a self-posted price account is refused, even with a real price from the window.
- **Weather:** only the robot key can settle weather questions.

## Repo layout

```
/programs/maybee   Anchor program (rules.rs = every parent rule, pyth.rs = on-chain price check)
/app               Next.js app: storybook landing (/), parent dashboard, kid zone, curator studio, /api/fund, /api/resolve-weather
/resolver          robot.mjs: settles weather questions (Open-Meteo, resolver key) and price questions (Pyth) on time
/.github           workflows/robot.yml: runs the robot every 10 minutes
/scripts           seed.mjs (devnet setup + demo family), curator.mjs (list/resolve/cancel), wsl-build.sh
/docs              architecture.md (diagram), demo-script.md (3-minute video plan), submission.md (form text)
DECISIONS.md       choices made along the way
```

See [docs/architecture.md](docs/architecture.md) for the diagram and where each rule is enforced.

## License

MIT, see [LICENSE](LICENSE).
