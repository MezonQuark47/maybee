"use client";

import Link from "next/link";
import { useState } from "react";

import { ParentGate } from "@/components/parent/ParentGate";
import { Button, Card, EmptyState, Pill } from "@/components/ui";
import { backend } from "@/lib/maybee/backend";
import {
  CHOICE_MAX_OPTIONS,
  CHOICE_MIN_OPTIONS,
  CHOICE_OPTION_MAX,
  CHOICE_SEPARATOR,
  choiceQuestion,
  choiceWinner,
  groupChoices,
  groupStatus,
  pickedPoints,
  type ChoiceGroup,
} from "@/lib/maybee/choices";
import { MaybeeError } from "@/lib/maybee/errors";
import { countdown, useMaybee, useNow } from "@/lib/maybee/hooks";
import { QUESTION_MAX } from "@/lib/maybee/policy";
import { yesChance } from "@/lib/maybee/rules";
import { familyTemplates } from "@/lib/maybee/templates";
import { Category, type Market } from "@/lib/maybee/types";

const toInput = (ts: number) => {
  const d = new Date(ts * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromInput = (v: string) => Math.floor(new Date(v).getTime() / 1000);
const utf8Length = (text: string) => new TextEncoder().encode(text).length;

const chip =
  "rounded-full bg-white/70 px-3 py-1.5 text-sm font-bold shadow-[inset_0_0_0_1px_rgba(51,38,29,0.1)] transition duration-300 hover:-translate-y-0.5 hover:bg-honey-soft";

type Mode = "yesno" | "pick";

function CreateFamilyQuestion({ parent, kidNames }: { parent: string; kidNames: string[] }) {
  const [start] = useState(() => Math.floor(Date.now() / 1000));
  const templates = familyTemplates(start, kidNames);
  const defaultOptions = [...kidNames, "A grown-up"].slice(0, CHOICE_MAX_OPTIONS);
  const [mode, setMode] = useState<Mode>("yesno");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(() =>
    defaultOptions.length >= CHOICE_MIN_OPTIONS ? defaultOptions : [...defaultOptions, ""]
  );
  const [close, setClose] = useState(toInput(start + 3_600));
  const [resolve, setResolve] = useState(toInput(start + 2 * 3_600));
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const optionProblem = (stem: string, list: string[]) => {
    if (list.length < CHOICE_MIN_OPTIONS) return "Add at least two options.";
    if (new Set(list.map((o) => o.toLowerCase())).size !== list.length) return "Each option needs its own name.";
    if (list.some((o) => o.length > CHOICE_OPTION_MAX)) return `Keep each option under ${CHOICE_OPTION_MAX} letters.`;
    const longest = list.map((o) => choiceQuestion(stem, o));
    if (longest.some((q) => q.length > QUESTION_MAX || utf8Length(q) > 280)) return "Make the question a little shorter.";
    return null;
  };

  const submit = async () => {
    setError(null);
    const closeTs = fromInput(close);
    const resolveAfterTs = fromInput(resolve);
    if (!Number.isFinite(closeTs) || !Number.isFinite(resolveAfterTs)) return setError("Pick both times first.");
    if (closeTs <= Math.floor(Date.now() / 1000) + 60) return setError("Guesses should close at least a minute from now.");
    if (resolveAfterTs < closeTs) return setError("You can only answer after guesses close.");
    const stem = question.trim().replaceAll(CHOICE_SEPARATOR, " - ");
    // The middle dot joins a pick-one question to its option, so options never carry one.
    const list = options.map((o) => o.replaceAll("·", "").trim()).filter(Boolean);
    if (mode === "pick") {
      const problem = optionProblem(stem, list);
      if (problem) return setError(problem);
    }
    try {
      if (mode === "pick") {
        await backend.createFamilyChoice(parent, { stem, options: list, closeTs, resolveAfterTs });
      } else {
        await backend.createMarket(parent, "family", {
          category: Category.Family,
          question: stem,
          closeTs,
          resolveAfterTs,
          source: { kind: "manual" },
        });
      }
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

      <div className="mt-4 inline-flex rounded-full bg-[rgba(51,38,29,0.06)] p-1" role="tablist" aria-label="Question type">
        {(
          [
            ["yesno", "Yes or no"],
            ["pick", "👥 Pick one"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={`rounded-full px-4 py-1.5 font-display text-sm font-bold transition duration-300 ${
              mode === value ? "bg-white text-ink shadow-[var(--shadow-soft)]" : "text-ink-soft hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {mode === "yesno"
          ? templates.yesNo.map((t) => (
              <button
                key={t.question}
                type="button"
                onClick={() => {
                  setQuestion(t.question);
                  setClose(toInput(t.closeTs));
                  setResolve(toInput(t.resolveAfterTs));
                }}
                className={chip}
              >
                {t.question}
              </button>
            ))
          : templates.choices.map((t) => (
              <button
                key={t.stem}
                type="button"
                onClick={() => {
                  setQuestion(t.stem);
                  const suggested = [...kidNames, ...t.extraOptions].slice(0, CHOICE_MAX_OPTIONS);
                  setOptions(suggested.length >= CHOICE_MIN_OPTIONS ? suggested : [...suggested, ""]);
                  setClose(toInput(t.closeTs));
                  setResolve(toInput(t.resolveAfterTs));
                }}
                className={chip}
              >
                {t.stem}
              </button>
            ))}
      </div>

      <label className="label mt-5" htmlFor="q">
        {mode === "pick" ? "Who will…?" : "Question"}
      </label>
      <input
        id="q"
        className="input"
        maxLength={mode === "pick" ? QUESTION_MAX - CHOICE_OPTION_MAX - CHOICE_SEPARATOR.length : QUESTION_MAX}
        placeholder={mode === "pick" ? "Who will read the most books this week?" : "Will we go to the park on Sunday?"}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />

      {mode === "pick" && (
        <div className="mt-4">
          <span className="label">Options</span>
          <div className="space-y-2">
            {options.map((option, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  className="input py-2"
                  maxLength={CHOICE_OPTION_MAX}
                  placeholder={`Option ${i + 1}`}
                  value={option}
                  onChange={(e) => setOptions(options.map((o, j) => (j === i ? e.target.value : o)))}
                />
                <button
                  type="button"
                  aria-label={`Remove option ${i + 1}`}
                  disabled={options.length <= CHOICE_MIN_OPTIONS}
                  onClick={() => setOptions(options.filter((_, j) => j !== i))}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/70 text-lg font-bold text-ink-soft shadow-[inset_0_0_0_1px_rgba(51,38,29,0.1)] transition hover:bg-no-soft hover:text-no-deep disabled:opacity-30"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {options.length < CHOICE_MAX_OPTIONS && (
            <button
              type="button"
              onClick={() => setOptions([...options, ""])}
              className="mt-2 text-sm font-bold text-grape underline-offset-4 hover:underline"
            >
              + Add an option
            </button>
          )}
          <p className="mt-2 text-xs text-ink-soft">
            Each kid picks one option. When the time comes you name the winner, and the right pickers win points.
          </p>
        </div>
      )}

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
        {done ? "Added ✓" : mode === "pick" ? "Add pick-one question" : "Add question"}
      </Button>
    </Card>
  );
}

function statusLine(status: Market["status"], now: number, closeTs: number, resolveAfterTs: number, readyText: string) {
  if (status !== "open") return status;
  if (now < closeTs) return `closes in ${countdown(closeTs, now)}`;
  return now >= resolveAfterTs ? readyText : `answer after ${countdown(resolveAfterTs, now)}`;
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
            {statusLine(market.status, now, market.closeTs, market.resolveAfterTs, "ready for your answer")}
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

/** A pick-one question: every option on one row, and one tap on the winner settles them all. */
function FamilyChoiceRow({ parent, group, now }: { parent: string; group: ChoiceGroup; now: number }) {
  const [evidence, setEvidence] = useState("");
  const [busy, setBusy] = useState(false);
  const status = groupStatus(group);
  const winner = choiceWinner(group);
  const canResolve = status === "open" && now >= group.resolveAfterTs;
  const ids = group.options.map((o) => o.market.id);
  const total = group.options.reduce((sum, o) => sum + pickedPoints(o), 0);

  const act = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="panel px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <div className="font-display text-lg leading-tight font-bold">👥 {group.stem}</div>
          <div className="mt-1 text-sm text-ink-soft">
            Pick one · {total} point{total === 1 ? "" : "s"} picked ·{" "}
            {statusLine(status, now, group.closeTs, group.resolveAfterTs, "ready: who won?")}
          </div>
        </div>
        {winner && <Pill className="bg-yes-soft text-yes-deep">🏆 {winner.option}</Pill>}
      </div>
      <ul className="mt-3 grid gap-1.5">
        {group.options.map((o) => (
          <li key={o.market.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/60 px-3 py-1.5 text-sm">
            <span className="font-bold">
              {winner?.market.id === o.market.id ? "🏆 " : ""}
              {o.option}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-ink-soft">{pickedPoints(o)} pts</span>
              {canResolve && (
                <Button
                  tone="yes"
                  className="px-3 py-1 text-xs"
                  disabled={busy}
                  onClick={() => act(() => backend.resolveFamilyChoice(parent, ids, o.market.id, evidence || null))}
                >
                  Winner
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {status === "open" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {canResolve && (
            <input
              className="input max-w-xs py-2 text-sm"
              placeholder="Optional note"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
            />
          )}
          <Button tone="ghost" className="px-4 py-2 text-sm" disabled={busy} onClick={() => act(() => backend.cancelFamilyChoice(parent, ids))}>
            Cancel & refund
          </Button>
        </div>
      )}
    </li>
  );
}

type Row =
  | { kind: "single"; key: string; market: Market; open: boolean; createdAt: number }
  | { kind: "choice"; key: string; group: ChoiceGroup; open: boolean; createdAt: number };

function FamilyMarkets({ parent }: { parent: string }) {
  const state = useMaybee();
  const now = useNow(5_000);
  const kidNames = Object.values(state.children)
    .filter((c) => c.parent === parent)
    .sort((a, b) => a.index - b.index)
    .map((c) => c.nickname);
  const { choices, singles } = groupChoices(
    Object.values(state.markets).filter((m) => m.scope.kind === "family" && m.scope.parent === parent)
  );
  const rows: Row[] = [
    ...choices.map(
      (group): Row => ({
        kind: "choice",
        key: group.key,
        group,
        open: groupStatus(group) === "open",
        createdAt: Math.max(...group.options.map((o) => o.market.createdAt)),
      })
    ),
    ...singles.map(
      (market): Row => ({ kind: "single", key: String(market.id), market, open: market.status === "open", createdAt: market.createdAt })
    ),
  ].sort((a, b) => b.createdAt - a.createdAt);
  const open = rows.filter((r) => r.open);
  const done = rows.filter((r) => !r.open);
  const renderRow = (r: Row) =>
    r.kind === "choice" ? (
      <FamilyChoiceRow key={r.key} parent={parent} group={r.group} now={now} />
    ) : (
      <FamilyMarketRow key={r.key} parent={parent} market={r.market} now={now} />
    );

  return (
    <div className="space-y-8 pt-4">
      <Link href="/parent" className="text-sm font-bold text-grape">
        ← Your family
      </Link>
      <h1 className="font-display text-5xl font-bold">Family questions</h1>
      <div className="grid gap-8 lg:grid-cols-2">
        <CreateFamilyQuestion parent={parent} kidNames={kidNames} />
        <Card className="p-7">
          <h2 className="font-display text-2xl font-bold">Open questions</h2>
          {open.length === 0 ? (
            <div className="mt-4">
              <EmptyState emoji="🍕" title="No family questions yet" body="Start with a fun one, like who reads the most this week." />
            </div>
          ) : (
            <ul className="mt-4 space-y-3">{open.map(renderRow)}</ul>
          )}
        </Card>
      </div>
      {done.length > 0 && (
        <Card className="p-7">
          <h2 className="font-display text-2xl font-bold">Finished</h2>
          <ul className="mt-4 space-y-3">{done.slice(0, 8).map(renderRow)}</ul>
        </Card>
      )}
    </div>
  );
}

export default function ParentMarketsPage() {
  return <ParentGate>{(parent) => <FamilyMarkets parent={parent} />}</ParentGate>;
}
