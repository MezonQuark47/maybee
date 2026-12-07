"use client";

import Link from "next/link";
import { useState } from "react";

import { ParentGate } from "@/components/parent/ParentGate";
import { Button, Card, EmptyState, Pill } from "@/components/ui";
import { MaybeeError } from "@/lib/maybee/errors";
import { countdown, useMaybee, useNow } from "@/lib/maybee/hooks";
import { QUESTION_MAX } from "@/lib/maybee/policy";
import { yesChance } from "@/lib/maybee/rules";
import { backend } from "@/lib/maybee/backend";
import { familyTemplates } from "@/lib/maybee/templates";
import { Category, type Market } from "@/lib/maybee/types";

const toInput = (ts: number) => {
  const d = new Date(ts * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromInput = (v: string) => Math.floor(new Date(v).getTime() / 1000);

function CreateFamilyQuestion({ parent }: { parent: string }) {
  const [start] = useState(() => Math.floor(Date.now() / 1000));
  const [question, setQuestion] = useState("");
  const [close, setClose] = useState(toInput(start + 3_600));
  const [resolve, setResolve] = useState(toInput(start + 2 * 3_600));
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setError(null);
    const closeTs = fromInput(close);
    const resolveAfterTs = fromInput(resolve);
    if (!Number.isFinite(closeTs) || !Number.isFinite(resolveAfterTs)) return setError("Pick both times first.");
    if (closeTs <= Math.floor(Date.now() / 1000) + 60) return setError("Guesses should close at least a minute from now.");
    if (resolveAfterTs < closeTs) return setError("You can only answer after guesses close.");
    try {
      await backend.createMarket(parent, "family", {
        category: Category.Family,
        question: question.trim(),
        closeTs,
        resolveAfterTs,
        source: { kind: "manual" },
      });
      setQuestion("");
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch (e) {
      setError(e instanceof MaybeeError || e instanceof Error ? e.message : "Something went wrong");
    }
  };

  return (
    <Card className="p-7">
      <h2 className="font-display text-2xl font-bold">Ask a family question 🏠</h2>
      <p className="text-sm text-ink-soft">Only your kids can see it. You decide the answer when the time comes.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {familyTemplates(start).map((t) => (
          <button
            key={t.question}
            type="button"
            onClick={() => {
              setQuestion(t.question);
              setClose(toInput(t.closeTs));
              setResolve(toInput(t.resolveAfterTs));
            }}
            className="rounded-full bg-white/70 px-3 py-1.5 text-sm font-bold shadow-[inset_0_0_0_1px_rgba(51,38,29,0.1)] transition duration-300 hover:-translate-y-0.5 hover:bg-honey-soft"
          >
            {t.question}
          </button>
        ))}
      </div>
      <label className="label mt-5" htmlFor="q">
        Question
      </label>
      <input
        id="q"
        className="input"
        maxLength={QUESTION_MAX}
        placeholder="Will we go to the park on Sunday?"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="close">
            Guesses close
          </label>
          <input id="close" type="datetime-local" className="input" value={close} onChange={(e) => setClose(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="resolve">
            You answer after
          </label>
          <input id="resolve" type="datetime-local" className="input" value={resolve} onChange={(e) => setResolve(e.target.value)} />
        </div>
      </div>
      {error && <p className="mt-4 rounded-2xl bg-no-soft px-4 py-3 text-sm font-bold text-no-deep">{error}</p>}
      <Button className="mt-5" disabled={!question.trim()} onClick={submit}>
        {done ? "Added ✓" : "Add question"}
      </Button>
    </Card>
  );
}

function FamilyMarketRow({ parent, market, now }: { parent: string; market: Market; now: number }) {
  const [evidence, setEvidence] = useState("");
  const canResolve = market.status === "open" && now >= market.resolveAfterTs;
  const chance = yesChance(market);
  return (
    <li className="panel px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <div className="font-display text-lg leading-tight font-bold">{market.question}</div>
          <div className="mt-1 text-sm text-ink-soft">
            YES {chance}% · NO {100 - chance}% ·{" "}
            {market.status === "open"
              ? now < market.closeTs
                ? `closes in ${countdown(market.closeTs, now)}`
                : canResolve
                  ? "ready for your answer"
                  : `answer after ${countdown(market.resolveAfterTs, now)}`
              : market.status}
          </div>
        </div>
        {market.status === "resolved" && (
          <Pill className={market.outcome ? "bg-yes-soft text-yes-deep" : "bg-no-soft text-no-deep"}>
            {market.outcome ? "YES" : "NO"}
          </Pill>
        )}
      </div>
      {market.status === "open" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {canResolve && (
            <>
              <input
                className="input max-w-xs py-2 text-sm"
                placeholder="Optional note or link"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
              />
              <Button tone="yes" className="px-4 py-2 text-sm" onClick={() => backend.resolveManual(parent, market.id, true, evidence || null)}>
                It happened: YES
              </Button>
              <Button tone="no" className="px-4 py-2 text-sm" onClick={() => backend.resolveManual(parent, market.id, false, evidence || null)}>
                It didn&apos;t: NO
              </Button>
            </>
          )}
          <Button tone="ghost" className="px-4 py-2 text-sm" onClick={() => backend.cancelMarket(parent, market.id)}>
            Cancel & refund
          </Button>
        </div>
      )}
    </li>
  );
}

function FamilyMarkets({ parent }: { parent: string }) {
  const state = useMaybee();
  const now = useNow(5_000);
  const markets = Object.values(state.markets)
    .filter((m) => m.scope.kind === "family" && m.scope.parent === parent)
    .sort((a, b) => b.createdAt - a.createdAt);
  const open = markets.filter((m) => m.status === "open");
  const done = markets.filter((m) => m.status !== "open");

  return (
    <div className="space-y-8 pt-4">
      <Link href="/parent" className="text-sm font-bold text-grape">
        ← Your family
      </Link>
      <h1 className="font-display text-5xl font-bold">Family questions</h1>
      <div className="grid gap-8 lg:grid-cols-2">
        <CreateFamilyQuestion parent={parent} />
        <Card className="p-7">
          <h2 className="font-display text-2xl font-bold">Open questions</h2>
          {open.length === 0 ? (
            <div className="mt-4">
              <EmptyState emoji="🍕" title="No family questions yet" body="Start with a fun one, like Friday's dinner." />
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {open.map((m) => (
                <FamilyMarketRow key={m.id} parent={parent} market={m} now={now} />
              ))}
            </ul>
          )}
        </Card>
      </div>
      {done.length > 0 && (
        <Card className="p-7">
          <h2 className="font-display text-2xl font-bold">Finished</h2>
          <ul className="mt-4 space-y-3">
            {done.slice(0, 8).map((m) => (
              <FamilyMarketRow key={m.id} parent={parent} market={m} now={now} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

export default function ParentMarketsPage() {
  return <ParentGate>{(parent) => <FamilyMarkets parent={parent} />}</ParentGate>;
}
