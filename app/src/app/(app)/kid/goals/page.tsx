"use client";

import { useState } from "react";

import { KidShell } from "@/components/kid/KidShell";
import { RefusalModal, type Refusal } from "@/components/kid/RefusalModal";
import { Button, Card, EmptyState, Pill, Stepper } from "@/components/ui";
import { MaybeeError } from "@/lib/maybee/errors";
import { countdown, useMaybee, useNow } from "@/lib/maybee/hooks";
import { GOAL_TITLE_MAX } from "@/lib/maybee/policy";
import { assertCanProposeGoal } from "@/lib/maybee/rules";
import { backend } from "@/lib/maybee/backend";
import { GOAL_TEMPLATES } from "@/lib/maybee/templates";
import type { ChildProfile, Market } from "@/lib/maybee/types";

// Tiny client-side filter for custom goal titles (English and Turkish).
const BLOCKED = ["stupid", "idiot", "hate", "kill", "dumb", "salak", "aptal", "gerizekal", "lan", "mal "];
const isClean = (text: string) => !BLOCKED.some((w) => text.toLowerCase().includes(w));

const DEADLINES = [
  { label: "In 5 minutes (try it)", seconds: 5 * 60 },
  { label: "Tomorrow", seconds: 86_400 },
  { label: "In 3 days", seconds: 3 * 86_400 },
  { label: "In a week", seconds: 7 * 86_400 },
];

function ProposeGoal({ child, signer, onRefusal }: { child: ChildProfile; signer: string; onRefusal: (r: Refusal) => void }) {
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState(DEADLINES[3].seconds);
  const [stake, setStake] = useState(Math.min(10, child.policy.maxStakePerMarket));
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const maxStake = Math.max(1, Math.min(child.policy.maxStakePerMarket, child.points));

  const submit = async () => {
    setProblem(null);
    if (!isClean(title)) {
      setProblem("Let's use kind words for goals!");
      return;
    }
    setBusy(true);
    try {
      const now = Math.floor(Date.now() / 1000);
      assertCanProposeGoal(child, stake, now);
      await backend.proposeGoal(signer, child.id, title, now + deadline, stake);
      setTitle("");
      setSent(true);
      setTimeout(() => setSent(false), 2500);
    } catch (e) {
      if (e instanceof MaybeeError && e.code !== "InvalidInput") onRefusal({ code: e.code, params: e.params, attempt: { amount: stake } });
      else setProblem(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-7">
      <h2 className="font-display text-3xl font-bold">Set a new goal 🎯</h2>
      <p className="text-ink-soft">Back yourself with points. If you make it, you get them back, plus a bonus if your parent adds one!</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {GOAL_TEMPLATES.map((g) => (
          <button
            key={g.title}
            type="button"
            onClick={() => setTitle(g.title)}
            className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-bold transition ${
              title === g.title ? "border-honey-deep bg-honey-soft" : "border-line bg-paper hover:bg-cream"
            }`}
          >
            <span className="text-2xl">{g.emoji}</span>
            {g.title}
          </button>
        ))}
      </div>
      <label className="label mt-5" htmlFor="goal">
        Or write your own
      </label>
      <input
        id="goal"
        className="input text-lg"
        maxLength={GOAL_TITLE_MAX}
        value={title}
        placeholder="I will…"
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="mt-1 text-right text-xs font-bold text-muted">
        {title.length}/{GOAL_TITLE_MAX}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEADLINES.map((d) => (
          <button
            key={d.label}
            type="button"
            onClick={() => setDeadline(d.seconds)}
            className={`rounded-full border-2 px-4 py-2 text-sm font-bold ${
              deadline === d.seconds ? "border-ink bg-ink text-white" : "border-line bg-paper"
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-dashed border-line-strong bg-paper px-5 py-4">
        <span className="font-display text-lg font-bold">Points to back it</span>
        <Stepper value={Math.min(stake, maxStake)} min={1} max={maxStake} onChange={setStake} />
      </div>
      {problem && <p className="mt-3 font-bold text-no-deep">{problem}</p>}
      <Button className="mt-5 text-lg" disabled={!title.trim() || busy} onClick={submit}>
        {sent ? "Sent to your parent ✓" : busy ? "Sending…" : "Ask my parent to approve"}
      </Button>
    </Card>
  );
}

function GoalItem({ m, now }: { m: Market; now: number }) {
  return (
    <li className="rounded-xl border-2 border-dashed border-line-strong bg-paper px-5 py-4">
      <div className="font-display text-lg leading-tight font-bold">{m.question}</div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold text-ink-soft">
        <span>{m.goalStake} points</span>
        {m.status === "pendingApproval" && <Pill className="bg-grape-soft text-grape-deep">Waiting for your parent</Pill>}
        {m.status === "open" && (
          <>
            {m.matchBps > 0 && <Pill className="bg-yes-soft text-yes-deep">Bonus {m.matchBps / 10_000}x</Pill>}
            <Pill className="bg-paper text-ink">
              {now < m.resolveAfterTs ? `⏱ ${countdown(m.resolveAfterTs, now)}` : "Your parent will check soon"}
            </Pill>
          </>
        )}
        {m.status === "resolved" && (
          <Pill className={m.outcome ? "bg-yes-soft text-yes-deep" : "bg-no-soft text-no-deep"}>
            {m.outcome ? "Achieved! 🎉" : "Not this time"}
          </Pill>
        )}
        {m.status === "cancelled" && <Pill className="bg-paper text-muted">Not approved, points returned</Pill>}
      </div>
    </li>
  );
}

function KidGoals({ child, signer }: { child: ChildProfile; signer: string }) {
  const state = useMaybee();
  const now = useNow(1_000);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const goals = Object.values(state.markets)
    .filter((m) => m.scope.kind === "goal" && m.scope.child === child.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const active = goals.filter((m) => m.status === "pendingApproval" || m.status === "open");
  const finished = goals.filter((m) => m.status === "resolved" || m.status === "cancelled");

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <ProposeGoal child={child} signer={signer} onRefusal={setRefusal} />
        <Card className="p-7">
          <h2 className="font-display text-2xl font-bold">My goals</h2>
          {active.length === 0 ? (
            <div className="mt-4">
              <EmptyState emoji="🌱" title="No goals yet" body="Pick one on the left and ask your parent." />
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {active.map((m) => (
                <GoalItem key={m.id} m={m} now={now} />
              ))}
            </ul>
          )}
          {finished.length > 0 && (
            <>
              <h3 className="mt-6 font-display text-xl font-bold">Finished</h3>
              <ul className="mt-3 space-y-3">
                {finished.slice(0, 6).map((m) => (
                  <GoalItem key={m.id} m={m} now={now} />
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
      <RefusalModal refusal={refusal} child={child} signer={signer} onClose={() => setRefusal(null)} />
    </>
  );
}

export default function KidGoalsPage() {
  return <KidShell>{(ctx) => <KidGoals {...ctx} />}</KidShell>;
}
