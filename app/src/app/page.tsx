import Link from "next/link";

import { Bee } from "@/components/Bee";

const STEPS = [
  {
    emoji: "🛡️",
    title: "Parents set the rules",
    body: "Pick the topics, the points per question, a weekly limit and play hours. The rules are stored on-chain for each child.",
    tint: "bg-grape-soft",
  },
  {
    emoji: "🤔",
    title: "Kids make a guess",
    body: "Yes or no, with a few play points. The odds move as others guess, so kids see probability in action.",
    tint: "bg-honey-soft",
  },
  {
    emoji: "🎉",
    title: "Results come in",
    body: "A weather robot, Pyth price feeds or a parent settles each question. Right guesses grow points and streaks.",
    tint: "bg-yes-soft",
  },
];

const WHY_SOLANA = [
  {
    emoji: "📜",
    title: "Rules live in the program",
    body: "Topic lists, stake caps, weekly limits, cooldowns and hours are checked by the Solana program. Not even the Maybee app can skip them.",
  },
  {
    emoji: "📈",
    title: "Trustless results",
    body: "Money & Prices questions settle from a Pyth price account on-chain. Anyone, even a kid, can press “Check result”.",
  },
  {
    emoji: "🪶",
    title: "Kid-sized actions",
    body: "A 5-point guess is a real transaction that costs a fraction of a cent, so tiny, frequent actions are practical.",
  },
  {
    emoji: "👛",
    title: "Wallet-native parents",
    body: "Parents sign in with Solflare or Phantom. Kids never install a wallet: their key is made by the parent and locked with a PIN.",
  },
];

const SAFETY = [
  "Points only: no tokens, no transfers, no cash-out, ever",
  "No personal data: a nickname and an animal avatar",
  "No chat, no photos, no free text between kids",
  "Kids can only exist if a parent creates them",
  "Parents see every guess, goal and request",
];

export default function Home() {
  return (
    <div className="space-y-24">
      {/* Hero */}
      <section className="grid items-center gap-12 pt-6 pb-16 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="rise rise-1 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-ink-soft shadow-sm">
            For families · on Solana devnet
          </p>
          <h1 className="rise rise-2 mt-5 font-display text-6xl leading-[0.95] font-extrabold">
            Little guesses.
            <br />
            <span className="relative inline-block">
              Big lessons.
              <svg viewBox="0 0 300 18" className="absolute -bottom-3 left-0 w-full" aria-hidden>
                <path d="M4 12c60-8 120-10 180-6s80 4 112-2" stroke="#ffc53d" strokeWidth="8" fill="none" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="rise rise-3 mt-8 max-w-xl text-lg text-ink-soft">
            Maybee is a play-points prediction game where kids learn probability, patience and goal-setting.
            Parents choose the topics and the limits, and{" "}
            <strong className="text-ink">a Solana program enforces every rule</strong>, so not even the app can
            bypass them.
          </p>
          <div className="rise rise-4 mt-8 flex flex-wrap gap-4">
            <Link href="/parent" className="btn btn-honey text-lg">
              I&apos;m a parent →
            </Link>
            <Link href="/join" className="btn btn-ghost text-lg">
              I have an invite 🐝
            </Link>
          </div>
          <ul className="rise rise-5 mt-8 flex flex-wrap gap-2 text-sm">
            {["Points only, never money", "Parents see everything", "No chat, no photos"].map((t) => (
              <li key={t} className="rounded-full bg-white px-3 py-1.5 font-extrabold text-ink-soft shadow-sm">
                ✓ {t}
              </li>
            ))}
          </ul>
        </div>

        {/* Sample question card */}
        <div className="rise rise-3 relative">
          <Bee size={92} floating className="absolute -top-14 right-6 z-10" />
          <div className="card rotate-[1.5deg] p-7">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-sky-soft px-3 py-1 text-sm font-extrabold">🌦️ Weather</span>
              <span className="text-sm font-extrabold text-muted">⏱ closes in 2d 4h</span>
            </div>
            <h3 className="mt-4 font-display text-3xl leading-tight font-extrabold">
              Will it snow in Istanbul on Dec 20?
            </h3>
            <div className="mt-5">
              <div className="flex justify-between text-sm font-extrabold">
                <span className="text-yes-deep">YES 38%</span>
                <span className="text-no-deep">NO 62%</span>
              </div>
              <div className="mt-1.5 flex h-4 overflow-hidden rounded-full bg-no-soft">
                <div className="h-full w-[38%] rounded-full bg-yes" />
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <span className="btn btn-yes py-4 text-xl">YES</span>
              <span className="btn btn-no py-4 text-xl">NO</span>
            </div>
            <p className="mt-5 rounded-2xl bg-honey-soft px-4 py-3 text-center font-extrabold">
              If you&apos;re right with 10 points, you get about <span className="text-honey-deep">26 points</span> 🍯
            </p>
          </div>
          <div className="card absolute -bottom-28 -left-10 max-w-[230px] -rotate-3 bg-grape-soft p-4 text-sm">
            <div className="font-display text-base font-extrabold">Mom&apos;s rules 🛡️</div>
            <ul className="mt-1 space-y-0.5 font-bold text-ink-soft">
              <li>Max 20 points per question</li>
              <li>Sports: off</li>
              <li>Play 07:00 to 21:00</li>
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-center font-display text-4xl font-extrabold">How it works</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="card p-7">
              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ${s.tint}`}>{s.emoji}</div>
              <div className="mt-4 text-xs font-extrabold uppercase tracking-wider text-muted">Step {i + 1}</div>
              <h3 className="font-display text-2xl font-extrabold">{s.title}</h3>
              <p className="mt-2 text-ink-soft">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Explainable refusals */}
      <section className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-4xl font-extrabold">When a rule says no, Maybee explains why</h2>
          <p className="mt-4 text-lg text-ink-soft">
            Every limit maps to its own on-chain error and a kind message. Kids can tap{" "}
            <strong className="text-ink">Ask my parent</strong> to send a request from a fixed list of reasons, and
            parents approve or deny with one tap.
          </p>
        </div>
        <div className="card mx-auto w-full max-w-md p-7 text-center">
          <div className="text-5xl">🧮</div>
          <h3 className="mt-2 font-display text-2xl font-extrabold">That&apos;s a bit much</h3>
          <p className="mt-1 text-ink-soft">Your limit is 20 points per question. Try a smaller amount!</p>
          <div className="mt-5 flex justify-center gap-3">
            <span className="btn btn-ghost">OK</span>
            <span className="btn btn-grape">Ask my parent 💌</span>
          </div>
        </div>
      </section>

      {/* Why Solana */}
      <section>
        <h2 className="text-center font-display text-4xl font-extrabold">Why it belongs on Solana</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_SOLANA.map((w) => (
            <div key={w.title} className="card p-6">
              <div className="text-3xl">{w.emoji}</div>
              <h3 className="mt-3 font-display text-xl font-extrabold">{w.title}</h3>
              <p className="mt-2 text-sm text-ink-soft">{w.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety */}
      <section className="card grid gap-8 bg-yes-soft p-10 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="font-display text-4xl font-extrabold">Safe by design</h2>
          <p className="mt-3 text-ink-soft">
            Maybee is a learning game, not a casino. There are no coins to buy and nothing to cash out.
          </p>
        </div>
        <ul className="grid gap-3">
          {SAFETY.map((s) => (
            <li key={s} className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3 font-bold">
              <span className="text-yes-deep">✓</span> {s}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
