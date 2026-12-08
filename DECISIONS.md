# Decisions

Choices made where the spec was impossible, ambiguous or needed a simpler path. Newest last.

1. **Name: Maybee.** The working title "Hunchling" became "Maybee" (maybe + bee). A bee mascot fits kids and "maybe" is what probability means. The Anchor program is `maybee`.

2. **Website first, chain second.** The web app runs on a local demo store (`app/src/lib/maybee/store.ts`) that mirrors the program's instructions one-to-one: same accounts, same checks, same error codes. The devnet client will implement the same operations, so every screen works in both modes. The rule engine (`rules.ts`) is shared by the store and by the app's pre-flight checks.

3. **Pyth without Hermes.** The public Hermes endpoint returns `401 unauthorized` (it now needs a key). Pyth's sponsored push accounts (`PriceUpdateV2`, shard 0) exist and update on devnet, so the app and the program read them directly. No posting step is needed, and "Check result" stays permissionless. Checked on 2026-12-07:
   - Available: EUR/USD, XAU/USD, XAG/USD, SOL/USD and BTC/USD (`app/src/lib/maybee/feeds.ts`).
   - USD/TRY has no devnet push account, so it is not offered.

4. **Price questions settle on weekdays.** The spec example "gold above $X on Sunday" became "on Friday at 18:00". FX and metal feeds do not update on weekends, so a Sunday deadline could never meet `max_age_secs`.

5. **Pyth settlement window.** A price question settles on a Pyth price published inside `[resolve_after_ts, resolve_after_ts + max_age_secs]`. The window is 5 minutes for SOL and BTC, and 1 hour for FX and metals: their devnet push accounts were seen going more than 20 minutes without an update. `resolve_by_pyth` stays permissionless, but nobody can wait for a better price. If nobody settles inside the window, anyone may cancel after twice the window, and every stake is refunded. The robot (`resolver/robot.mjs`) does both on time.
   - The first version accepted any fresh price after the deadline. That let a participant wait for a favourable moment, so it was replaced by this window and the program upgraded on devnet.
   - Questions created before the upgrade keep their stored window (120 s or 900 s).

6. **Personal goals count for stats, not for gambling limits.** A missed goal adds a loss and resets the streak. It does not trigger the loss cooldown and does not count toward the weekly loss cap, so kids are not punished for trying.

7. **More refusal codes and request kinds.**
   - Added `SideAlreadyChosen`, `AmountTooSmall`, `AllowanceNotReady` and `WrongFamily`.
   - `LimitKind` gained `EndCooldown` and `ExtendHours`, so every refusal except "paused" and "closed" can offer "Ask my parent".

8. **One position per child per market.** A child can add points to the same side, up to the per-question limit, but cannot switch sides.

9. **Local demo conveniences.** The local store has two shortcuts that do not exist on devnet, where the curator comes from the program config and parent actions always need a connected wallet:
   - "Try the local demo" creates a throwaway parent key without a wallet.
   - "Make me the demo curator" lets any wallet act as curator.

10. **Same-day weather demo questions** ("today's highest temperature") resolve from Open-Meteo's daily value for today. That value can still move until the day ends; it is accepted so resolution can be filmed live. Regular weather questions resolve the day after their date.

11. **Wallets via Wallet Standard.** Solflare and Phantom are detected by `@solana/wallet-adapter-react` without wallet-specific adapter packages.

12. **Next.js 16 with `cacheComponents`.** On dynamic routes, hooks that read runtime URL data (`usePathname`, `useParams`) run inside `<Suspense>` boundaries.

13. **Toolchain.**
    - Anchor 1.2.2, the latest stable. Its TS client is now `@anchor-lang/core`.
    - Agave 4.4.2 and platform-tools v1.57, built inside WSL Ubuntu.
    - Tests are Rust LiteSVM tests: 26 tests covering every refusal rule, the price window and the security fixes of decision 23. They run with `cargo test` and need no validator.

14. **Our own Pyth reader on-chain.** `programs/maybee/src/pyth.rs` checks the `PriceUpdateV2` account directly, instead of depending on `pyth-solana-receiver-sdk`. This avoids Anchor version conflicts. It checks:
    - the account is the feed's sponsored push account (Pyth push oracle PDA, shard 0), so nobody can bring a self-posted update (decision 23);
    - the owner is the Pyth receiver program;
    - the discriminator, verified against devnet data;
    - full verification level;
    - the feed id and exponent;
    - the price was published inside the settlement window (decision 5).

15. **Keys on devnet.**
    - The admin and curator is the deployer key.
    - The weather robot (`resolver`) has its own key.
    - The web app reads the robot key on the server only (`/api/resolve-weather`), never in the browser.

16. **"Try it on devnet without a wallet".** A throwaway parent key is created in the browser, and `/api/fund` sends it 0.3 devnet SOL. Judges can try the whole parent flow with real transactions and no wallet. A connected Solflare or Phantom always takes precedence. The SOL comes from a separate faucet key with a small balance (`keys/faucet.json`), so the server never holds the deployer, curator or upgrade-authority key.

17. **One RPC call per refresh.** The public devnet RPC rate-limits `getProgramAccounts` hard (429s). The client fetches all program accounts in one call every 12 s and decodes them by discriminator. Anchor's TS `Program` camel-cases account names, so the coder is called with `childProfile`, not `ChildProfile`.

18. **Activity feed from accounts.** The parent's feed is rebuilt from account timestamps (positions, goals, requests, children) instead of parsing transaction logs, which would need many more RPC calls. A kid's settled history is kept on that kid's device, because positions are closed (rent refunded) on claim.

19. **On-chain IDL not uploaded yet.** `anchor deploy` deployed the program, but its Program Metadata (IDL) step failed: WSL interop ran the Windows `npx`. The app bundles the IDL, so nothing depends on it.

20. **Seed kids' play hours.** The seeded demo kids may play until 23:00, so filming works in the evening. New kids default to 07:00 to 21:00.

21. **One picture book under a living sky.**
    - **One look for the landing page and the app**, so opening the app feels like turning the page, not switching products. A first version gave the app its own sky theme (DynaPuff and Lexend), and it felt like a different product.
    - **Shared materials:**
      - type: Fraunces, Literata and Gochi Hand;
      - surfaces: paper and grain, ink-edged cards with a printed shadow;
      - details: stamped buttons, sticky notes, stamps and a margin-line diary;
      - drawing: watercolour washes and outlined clouds, made with shared SVG filters.
    - **The landing page** (`/`) is the book.
      - Its pages turn in 3D as you scroll through four chapters.
      - The sky behind it moves with the story: morning for the question, a rainy afternoon, golden hour for the rules, evening for the answer.
      - Its last page opens into the same sky the app uses.
    - **Every app page** has a watercolour sky painted at the top that follows the family's local clock. Outside the play hours a parent set, the kid zone turns to night with a bedtime page, so the play-hours rule is something kids can see.
    - **Scroll effects** come from a small hook that writes progress to CSS variables. There is no animation library, and reduced motion shows every scene finished.
    - **App pages** sit in the `app/(app)` route group, which carries the header. URLs are unchanged.

22. **Curator page on devnet.**
    - Only the curator key from the program config can add or settle global questions.
    - Everyone else sees that key and a read-only list of global questions, plus the permissionless actions: "Check result", and returning points after a missed price window.
    - The local-demo shortcuts ("make me the curator", "reset") only appear in local mode.

23. **Attacker review (2026-12-08).** We tried to break Maybee as a kid, a stranger and a bot would.
    - **Fixed in the program** (upgraded on devnet at slot 530619969, two new tests):
      - A kid could add points to a goal after the parent approved it, which grew the parent's bonus without their say. A goal's stake is now fixed at proposal (`GoalStakeLocked`).
      - Anyone may post a verified Pyth update to an account of their own, so a caller could pick whichever price inside the settlement window suited them. Only the feed's sponsored push account now settles a question (`PythNotSponsoredFeed`). That account only moves forward, and the robot settles as soon as a price lands in the window.
    - **Fixed in the app:**
      - The faucet could be drained with fresh keys: it now allows one top-up per address every 10 minutes, four per IP every 6 hours and 40 an hour overall, only from our own pages.
      - A 4-digit PIN could be guessed in the browser: after 5 wrong tries the pad waits 30 s, doubling up to 15 minutes.
      - Pages refuse to load in a frame (`frame-ancestors 'none'`), so a hidden page cannot trick a wallet-less parent, whose actions sign without a popup, into clicking "Approve".
      - Buttons lock while their transaction runs, so a double click can no longer grant points twice.
      - Malformed invite links are refused. A huge PBKDF2 count could otherwise freeze the kid's browser.
      - The weather robot settles one question at a time and has a per-IP limit.
      - New kids get the parent's own time zone. Before, every kid got UTC+3, so a parent in New York saw "bedtime" in the afternoon.
    - **Known limits, by design or left for later:**
      - Streaks and the loss break count in the order a kid collects results. A kid who collects a win first can reset the run of losses. The weekly limit and the open-guesses cap still hold.
      - Within the window, someone who pushes a fresh verified update into the sponsored account can still choose the moment. The full fix is "the first price at or after the deadline" (Pyth's `prev_publish_time`), which needs a Hermes key on devnet (decision 3).
      - The invite link is the kid's key, protected by the PIN. Anyone holding the link can try PINs offline, so parents should share it privately, the way they would share a password.
      - The client reads every program account each refresh. At scale this becomes filtered reads or an indexer.
      - The wallet-less test parent key sits unencrypted in the browser. On a shared family device a kid could open the parent pages, so the app says to connect a wallet there; a wallet asks for its own password before signing.
      - `initialize_config` is first-come on a fresh deployment. On devnet it was initialized at deploy time.

24. **"Pick one" family questions without a program change.**
    - Families wanted questions like "Who will read the most books this week?", with family members as the options.
    - The program only knows YES/NO questions, so a pick-one question is one YES/NO question per option, created together, with texts that share a stem: `Who will read the most books this week? · Little Owl`. Multi-outcome markets on Polymarket are built the same way.
    - Picking an option is a YES on that option's question, so every parent rule (topics, caps, play hours) applies unchanged. The app groups the questions back into one card by family, stem and times.
    - The parent names the winner with one tap: the winner's question settles YES and every other option NO, all in one transaction, so a pick-one question is never half settled. Creating the options is batched the same way.
    - Each option keeps its own seeded pool, so a right pick pays like a YES/NO question (about double), not like long odds. For kids that keeps the numbers small and easy to follow.
    - The kid zone puts one family question first ("This week's family pick") and spreads the others through the list, so family life sits next to weather and prices.

25. **Judge mode: demo kids with their PINs on show.**
    - A judge cannot reach the kid zone without an invite, and a kid's invite plus PIN is that kid's key. So during judging the join page offers the demo family's kids, Captain Honey and Little Owl, and the PIN pad shows their PIN on a note that says kids normally type it themselves.
    - Their invites (PIN-encrypted keys) live in `app/src/lib/maybee/judge.ts`. Before publishing them we checked each one against the chain: decrypted with its PIN, its key matches the registered child signer. They are devnet play-points accounts made for trying the app, so publishing them is a choice, not a leak.
    - Little Owl plays any time (play hours 0 to 24), so a judge in any time zone can guess. Captain Honey keeps 07:00 to 23:00, so bedtime is there to see.
    - A kid created in this browser also gets its PIN shown on the pad, for a judge who made one a minute ago.
    - `NEXT_PUBLIC_MAYBEE_JUDGE_MODE=off` hides all of it.

26. **Invites made on a local dev server open on the live site.**
    - An invite is opened on the kid's own device, which can't reach the parent's `localhost`. So the link and QR code of an invite made on localhost point to maybeee.vercel.app, which runs the same program on devnet and knows the new kid. "Open the invite here" stays on the current site.
    - On the live site, invites always used its own address. An app set to another program, or to the in-browser demo store, keeps the current address too.
