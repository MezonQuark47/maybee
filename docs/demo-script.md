# Demo video (3 minutes)

Before filming:

- Run `node scripts/seed.mjs --quick` about 8 minutes before the "Pyth" scene. It creates fresh weather and SOL price questions that close within minutes.
- Open two windows: a parent window (connected wallet, or "Try without a wallet") and a kid window (an invite link from the seed).
- Keep the explorer link from the transaction toast ready to show that each action is a real devnet transaction.

| Time | Scene | What to show |
|---|---|---|
| 0:00 to 0:20 | **Problem** | Kids are surrounded by guessing games built to keep them playing, and parents get no say in the rules. Prediction can teach probability, patience and goals, but only if the parent's limits actually hold. |
| 0:20 to 0:50 | **Parent sets up** | The parent connects Solflare (devnet) and creates "Captain Honey" with a nickname, an animal and a PIN. The invite QR appears. Topics and limits are toggled with big switches. A toast shows that each change is a devnet transaction. |
| 0:50 to 1:20 | **Kid joins and predicts** | The kid opens the invite, types the PIN and sees today's questions. They guess YES on a weather question ("If you're right you get about 9 points") and on a Money & Prices question. |
| 1:20 to 1:45 | **Rules hold** | The kid tries a Sports question (off), or more than the per-question limit, and gets a friendly refusal. They tap "Ask my parent" and pick a reason. The parent approves with one tap, and the topic unlocks. |
| 1:45 to 2:15 | **Personal goal** | The kid proposes "Read 20 minutes on 5 days" and backs it with points. The parent approves it with a 2x match. |
| 2:15 to 2:40 | **Trustless result** | After the deadline the kid presses "Check result". The program reads the Pyth SOL/USD account on devnet and settles the question; the kid collects the points and the streak updates. Show the transaction on the explorer. The weather robot settles the weather question from Open-Meteo. |
| 2:40 to 3:00 | **Why Solana, what's next** | The program enforces the rules, not an app server. Pyth gives trustless results, and fractions of a cent per action make kid-sized play possible. Next: Turkish locale, mobile layout, school classrooms. |
