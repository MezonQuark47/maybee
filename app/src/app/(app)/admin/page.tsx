"use client";

import { useState } from "react";

import { WalletButton, useParentKey } from "@/components/parent/ParentGate";
import { Button, Card, Pill } from "@/components/ui";
import { categoryInfo } from "@/lib/maybee/categories";
import { countdown, useHydrated, useMaybee, useNow } from "@/lib/maybee/hooks";
import { readPythPrice } from "@/lib/maybee/oracles";
import { canCheckResult, checkResult, missedPriceWindow, returnPoints } from "@/lib/maybee/resolve";
import { yesChance } from "@/lib/maybee/rules";
import { backend, NETWORK } from "@/lib/maybee/backend";
import { globalTemplates, sourceLabel, type MarketDraft } from "@/lib/maybee/templates";
import type { Market } from "@/lib/maybee/types";

function TemplatePicker({ curator, now }: { curator: string; now: number }) {
  const [added, setAdded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = async (draft: MarketDraft) => {
    setError(null);
    try {
      // Price questions use a threshold near the live devnet price.
      let d = draft;
      if (draft.source.kind === "pyth" && draft.question.includes("in 10 minutes")) {
        const p = await readPythPrice(draft.source.feedId);
        const live = Math.round(p.value * 10 ** p.expo);
        d = {
          ...draft,
          question: `Will 1 SOL be worth more than $${live} in 10 minutes?`,
          source: { ...draft.source, threshold: Math.round(live * 10 ** -p.expo) },
        };
      }
      await backend.createMarket(curator, "global", d);
      setAdded(d.question);
      setTimeout(() => setAdded(null), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add");
    }
  };

  return (
    <Card className="p-7">
      <h2 className="font-display text-2xl font-bold">Add a question for everyone</h2>
      <p className="text-sm text-ink-soft">Templates from the content plan, with fresh times. Fast ones close in minutes for live demos.</p>
      <ul className="mt-4 max-h-[460px] space-y-2 overflow-y-auto pr-1">
        {globalTemplates(now).map((t) => (
          <li key={t.question} className="flex items-center gap-3 rounded-xl border-2 border-dashed border-line-strong bg-paper px-4 py-3">
            <span className="text-xl">{categoryInfo(t.category).emoji}</span>
            <span className="flex-1 text-sm font-bold">
              {t.question}
              <span className="block text-xs text-muted">
                {sourceLabel(t.source)} · closes in {countdown(t.closeTs, now)}
              </span>
            </span>
            <Button tone="ghost" className="px-3 py-2 text-sm" onClick={() => add(t)}>
              Add
            </Button>
          </li>
        ))}
      </ul>
      {added && <p className="mt-3 text-sm font-bold text-yes-deep">Added: {added}</p>}
      {error && <p className="mt-3 text-sm font-bold text-no-deep">{error}</p>}
    </Card>
  );
}

/** One global question. Without a curator key it is read-only, except the checks anyone may run. */
function GlobalMarketRow({ curator, m, now }: { curator: string | null; m: Market; now: number }) {
  const [evidence, setEvidence] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const due = now >= m.resolveAfterTs;

  const attempt = (action: () => Promise<unknown>) => async () => {
    setBusy(true);
    setNote(null);
    try {
      await action();
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };
  const run = attempt(() => checkResult(m));
  const giveBack = attempt(() => returnPoints(m));

  return (
    <li className="rounded-xl border-2 border-dashed border-line-strong bg-paper px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="text-xl">{categoryInfo(m.category).emoji}</span>
        <div className="flex-1">
          <div className="font-bold">{m.question}</div>
          <div className="text-xs font-bold text-muted">
            #{m.id} · {sourceLabel(m.source)} · YES {yesChance(m)}% · pools {m.yesPool}/{m.noPool} ·{" "}
            {m.status === "open" ? (now < m.closeTs ? `closes in ${countdown(m.closeTs, now)}` : due ? "due" : `resolves in ${countdown(m.resolveAfterTs, now)}`) : m.status}
          </div>
          {m.evidenceUri && <div className="mt-1 break-all text-xs text-grape-deep">evidence: {m.evidenceUri}</div>}
        </div>
        {m.status === "resolved" && (
          <Pill className={m.outcome ? "bg-yes-soft text-yes-deep" : "bg-no-soft text-no-deep"}>{m.outcome ? "YES" : "NO"}</Pill>
        )}
      </div>
      {m.status === "open" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {curator && m.source.kind === "manual" && due && (
            <>
              <input
                className="input max-w-sm py-2 text-sm"
                placeholder="Evidence URL"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
              />
              <Button tone="yes" className="px-3 py-2 text-sm" onClick={() => backend.resolveManual(curator, m.id, true, evidence || null)}>
                YES
              </Button>
              <Button tone="no" className="px-3 py-2 text-sm" onClick={() => backend.resolveManual(curator, m.id, false, evidence || null)}>
                NO
              </Button>
            </>
          )}
          {canCheckResult(m, now) && (
            <Button tone="grape" className="px-3 py-2 text-sm" disabled={busy} onClick={run}>
              {m.source.kind === "pyth" ? "🔍 Check Pyth result" : "🤖 Run weather robot"}
            </Button>
          )}
          {missedPriceWindow(m, now) && (
            <Button tone="ghost" className="px-3 py-2 text-sm" disabled={busy} onClick={giveBack}>
              ↩️ Price window missed: return everyone&apos;s points
            </Button>
          )}
          {curator && (
            <Button tone="ghost" className="px-3 py-2 text-sm" onClick={() => backend.cancelMarket(curator, m.id)}>
              Cancel
            </Button>
          )}
        </div>
      )}
      {note && <p className="mt-2 text-xs font-bold text-no-deep">{note}</p>}
    </li>
  );
}

function ResetButton() {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <div className="flex gap-2">
      <Button tone="ghost" onClick={() => setArmed(false)}>
        Keep it
      </Button>
      <Button
        tone="no"
        onClick={() => {
          backend.reset();
          setArmed(false);
        }}
      >
        Yes, reset everything
      </Button>
    </div>
  ) : (
    <Button tone="no" onClick={() => setArmed(true)}>
      Reset demo
    </Button>
  );
}

const shortKey = (key: string | null) => (key ? `${key.slice(0, 4)}…${key.slice(-4)}` : "not set");

export default function AdminPage() {
  const hydrated = useHydrated();
  const wallet = useParentKey();
  const state = useMaybee();
  const now = useNow(2_000);

  if (!hydrated) return <div className="h-64" />;

  const curator = state.config.curator;
  const isCurator = !!wallet && wallet === curator;
  const markets = Object.values(state.markets)
    .filter((m) => m.scope.kind === "global")
    .sort((a, b) => Number(a.status !== "open") - Number(b.status !== "open") || a.closeTs - b.closeTs);

  return (
    <div className="space-y-8 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-muted">Curator</p>
          <h1 className="font-display text-5xl font-bold">Question studio</h1>
        </div>
        <WalletButton />
      </div>

      {isCurator && wallet ? (
        <div className="grid gap-8 xl:grid-cols-[1fr_1.4fr]">
          <TemplatePicker curator={wallet} now={now} />
          <Card className="p-7">
            <h2 className="font-display text-2xl font-bold">Global questions</h2>
            <ul className="mt-4 max-h-[620px] space-y-3 overflow-y-auto pr-1">
              {markets.map((m) => (
                <GlobalMarketRow key={m.id} curator={wallet} m={m} now={now} />
              ))}
            </ul>
          </Card>
        </div>
      ) : (
        <>
          <Card className="flex flex-wrap items-center gap-4 p-7">
            <div className="flex-1">
              <div className="font-display text-xl font-bold">
                {wallet ? "This wallet is not the curator" : "You're looking around as a guest"}
              </div>
              <p className="text-sm text-ink-soft">
                {NETWORK === "local"
                  ? "In this local demo you can make the connected wallet the curator."
                  : `On devnet the curator is the key in the program config (${shortKey(curator)}). It adds global questions and settles the ones a grown-up decides. Anyone can check automatic results below.`}
              </p>
            </div>
            {NETWORK === "local" && wallet && (
              <Button onClick={() => backend.becomeCurator(wallet)}>Make me the demo curator</Button>
            )}
          </Card>
          <Card className="p-7">
            <h2 className="font-display text-2xl font-bold">Global questions</h2>
            <ul className="mt-4 space-y-3">
              {markets.map((m) => (
                <GlobalMarketRow key={m.id} curator={null} m={m} now={now} />
              ))}
            </ul>
          </Card>
        </>
      )}

      {NETWORK === "local" && (
        <Card className="flex flex-wrap items-center gap-4 bg-no-soft p-6">
          <div className="flex-1">
            <div className="font-display text-lg font-bold">Demo data</div>
            <p className="text-sm text-ink-soft">Everything in this local demo lives in this browser. Reset to start over with fresh questions.</p>
          </div>
          <ResetButton />
        </Card>
      )}
    </div>
  );
}
