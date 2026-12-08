"use client";

import { useState } from "react";

import { ChoiceCard } from "@/components/kid/ChoiceCard";
import { KidShell } from "@/components/kid/KidShell";
import { MarketCard } from "@/components/kid/MarketCard";
import { RefusalModal, type Refusal } from "@/components/kid/RefusalModal";
import { Button, Card, EmptyState } from "@/components/ui";
import { CATEGORIES, categoryInfo, isAllowed } from "@/lib/maybee/categories";
import { choiceGroupOf, choiceWinner, groupChoices, splitChoice, type ChoiceGroup } from "@/lib/maybee/choices";
import { celebrate } from "@/lib/maybee/confetti";
import { clockTime, MaybeeError } from "@/lib/maybee/errors";
import { useMaybee, useNow } from "@/lib/maybee/hooks";
import { settledPayout } from "@/lib/maybee/rules";
import { backend } from "@/lib/maybee/backend";
import { positionKey } from "@/lib/maybee/store";
import { Category, type ChildProfile, type Market } from "@/lib/maybee/types";

const visibleTo = (m: Market, child: ChildProfile) =>
  m.scope.kind === "global" || (m.scope.kind === "family" && m.scope.parent === child.parent);

const nextAllowanceIn = (seconds: number) => {
  const days = Math.ceil(seconds / 86_400);
  return `Next one in ${days} day${days === 1 ? "" : "s"}.`;
};

type Item = { kind: "market"; market: Market } | { kind: "choice"; group: ChoiceGroup };

/** Spreads the family questions through the list: one after every few other questions. */
const spread = <T,>(main: T[], extra: T[], every = 3) => {
  const out: T[] = [];
  let next = 0;
  main.forEach((item, i) => {
    out.push(item);
    if (i % every === 0 && next < extra.length) out.push(extra[next++]);
  });
  return [...out, ...extra.slice(next)];
};

function AllowanceCard({ child, signer, now, onRefusal }: { child: ChildProfile; signer: string; now: number; onRefusal: (r: Refusal) => void }) {
  const next = child.stats.lastAllowanceTs ? child.stats.lastAllowanceTs + 7 * 86_400 : 0;
  const ready = now >= next;
  if (child.policy.weeklyAllowance <= 0) return null;
  return (
    <Card className="flex flex-wrap items-center gap-4 bg-honey-soft px-6 py-4">
      <span className="grid h-14 w-14 -rotate-6 place-items-center rounded-2xl bg-white/85 text-3xl shadow-[var(--shadow-soft)] transition-transform duration-500 hover:rotate-6">🎁</span>
      <div className="flex-1">
        <div className="font-display text-xl font-bold">Weekly allowance: {child.policy.weeklyAllowance} points</div>
        <div className="font-hand text-lg text-ink-soft">
          {ready ? "It's ready for you!" : nextAllowanceIn(next - now)}
        </div>
      </div>
      <Button
        disabled={!ready}
        onClick={async () => {
          try {
            await backend.claimAllowance(signer, child.id);
            void celebrate();
          } catch (e) {
            if (e instanceof MaybeeError) onRefusal({ code: e.code, params: e.params });
          }
        }}
      >
        Claim +{child.policy.weeklyAllowance}
      </Button>
    </Card>
  );
}

function ResultsToCollect({ child }: { child: ChildProfile }) {
  const state = useMaybee();
  const ready = Object.values(state.positions)
    .filter((p) => p.child === child.id)
    .map((p) => ({ p, m: state.markets[p.market] }))
    .filter(({ m }) => m && (m.status === "resolved" || m.status === "cancelled"));
  if (!ready.length) return null;

  return (
    <section>
      <h2 className="mb-5 font-display text-3xl font-bold">
        <span className="ink-underline">Results are in!</span> 🎉
      </h2>
      <div className="stagger grid gap-4 md:grid-cols-2">
        {ready.map(({ p, m }) => {
          const payout = settledPayout(m, p, child.policy.refundOnFailBps);
          const isGoal = m.scope.kind === "goal";
          const won = m.status === "resolved" && (isGoal ? m.outcome === true : p.side === m.outcome);
          const cancelled = m.status === "cancelled";
          const choice = splitChoice(m.question);
          const group = choice ? choiceGroupOf(m, Object.values(state.markets)) : null;
          const winner = group ? choiceWinner(group) : null;
          const title = cancelled
            ? "This one was cancelled"
            : won
              ? isGoal
                ? "You did it!"
                : "You were right!"
              : isGoal
                ? "Not this time, keep going!"
                : "Not this time";
          const label = cancelled
            ? "No answer this time"
            : isGoal
              ? m.outcome
                ? "Goal achieved"
                : "Goal not reached"
              : choice
                ? m.outcome
                  ? `${choice.option} won!`
                  : winner
                    ? `${winner.option} won this one`
                    : `Not ${choice.option} this time`
                : `The answer was ${m.outcome ? "YES" : "NO"}`;
          const extra = payout - p.amount;
          const line =
            cancelled || (won && extra <= 0)
              ? `You get your ${payout} points back.`
              : won
                ? `You get ${payout} points: your ${p.amount} plus ${extra} more!`
                : payout > 0
                  ? `You keep ${payout} points. Try again next time!`
                  : "Every guess teaches something. Try again!";
          return (
            <Card key={positionKey(p.market, p.child)} className={`pop relative overflow-hidden p-6 ${won ? "bg-yes-soft" : ""}`}>
              {won && payout > 0 && (
                <span className="stamp absolute top-4 right-4 h-20 w-20 text-yes-deep">
                  <span>
                    +{payout}
                    <small className="block text-[10px] tracking-[0.16em] uppercase">points</small>
                  </span>
                </span>
              )}
              <div className="font-hand text-lg text-ink-soft">
                {categoryInfo(m.category).emoji} {label}
              </div>
              <div className="mt-1 pr-20 font-display text-xl leading-tight font-bold">{choice ? choice.stem : m.question}</div>
              <div className="mt-3 font-display text-2xl font-bold">{won ? "🏆 " : cancelled ? "↩️ " : "🌱 "}{title}</div>
              <p className="font-hand text-lg text-ink-soft">
                {line}
              </p>
              <Button
                tone={won ? "yes" : "ghost"}
                className="mt-4"
                onClick={async () => {
                  await backend.claim(m.id, child.id);
                  if (won) void celebrate();
                }}
              >
                {payout > 0 ? `Collect ${payout} points` : "OK"}
              </Button>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

function KidHome({ child, signer }: { child: ChildProfile; signer: string }) {
  const state = useMaybee();
  const now = useNow(1_000);
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  const markets = Object.values(state.markets)
    .filter((m) => visibleTo(m, child) && m.scope.kind !== "goal")
    .sort((a, b) => a.closeTs - b.closeTs);
  const allowed = markets.filter((m) => isAllowed(child.policy.allowedCategories, m.category));
  const openNow = allowed.filter((m) => m.status === "open" && now < m.closeTs);
  // "Pick one" family questions show as one card each. One family question leads the list
  // (a pick-one first) and the other family questions are spread between the rest.
  const { choices: openChoices, singles: openSingles } = groupChoices(openNow);
  const familyItems: Item[] = [
    ...openChoices.map((group): Item => ({ kind: "choice", group })),
    ...openSingles.filter((m) => m.scope.kind === "family").map((market): Item => ({ kind: "market", market })),
  ];
  const [featured, ...familyRest] = familyItems;
  const items = spread<Item>(
    openSingles.filter((m) => m.scope.kind !== "family").map((market): Item => ({ kind: "market", market })),
    familyRest
  );
  const { choices: allChoices } = groupChoices(allowed.filter((m) => m.status === "open"));
  const inChoice = new Set(allChoices.flatMap((g) => g.options.map((o) => o.market.id)));
  const waitingChoices = allChoices.filter(
    (g) => now >= g.closeTs && g.options.some((o) => state.positions[positionKey(o.market.id, child.id)])
  );
  const waiting = allowed.filter(
    (m) => m.status === "open" && now >= m.closeTs && !inChoice.has(m.id) && state.positions[positionKey(m.id, child.id)]
  );

  const render = (item: Item, isFeatured = false) =>
    item.kind === "choice" ? (
      <ChoiceCard
        key={item.group.key}
        group={item.group}
        child={child}
        positions={state.positions}
        signer={signer}
        now={now}
        onRefusal={setRefusal}
        featured={isFeatured}
      />
    ) : (
      <MarketCard
        key={item.market.id}
        market={item.market}
        child={child}
        position={state.positions[positionKey(item.market.id, child.id)]}
        signer={signer}
        now={now}
        onRefusal={setRefusal}
      />
    );
  const lockedCategories = CATEGORIES.filter(
    (c) => c.id !== Category.Goals && !isAllowed(child.policy.allowedCategories, c.id)
  );
  const cooling = child.stats.cooldownUntil > now;

  return (
    <>
      {!child.active && (
        <Card className="bg-no-soft p-5 font-bold">⏸️ Your account is paused by your parent.</Card>
      )}
      {cooling && (
        <Card className="bg-grape-soft p-5 font-bold">
          🌙 Time for a little break. You can play again at {clockTime(child.stats.cooldownUntil, child.policy.utcOffsetMinutes)}.
        </Card>
      )}

      <AllowanceCard child={child} signer={signer} now={now} onRefusal={setRefusal} />
      <ResultsToCollect child={child} />

      <section>
        <h2 className="mb-5 font-display text-3xl font-bold">
          <span className="ink-underline">Today&apos;s questions</span>
        </h2>
        {openNow.length === 0 ? (
          <EmptyState emoji="🐝" title="No questions right now" body="New questions arrive soon. Check back later!" />
        ) : (
          <div className="stagger grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {featured && render(featured, true)}
            {items.map((item) => render(item))}
          </div>
        )}
      </section>

      {(waiting.length > 0 || waitingChoices.length > 0) && (
        <section>
          <h2 className="mb-5 font-display text-3xl font-bold">
            <span className="ink-underline">Waiting for results</span> ⏳
          </h2>
          <div className="stagger grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {waitingChoices.map((group) => render({ kind: "choice", group }))}
            {waiting.map((market) => render({ kind: "market", market }))}
          </div>
        </section>
      )}

      {lockedCategories.length > 0 && (
        <section>
          <h2 className="mb-1 font-display text-2xl font-bold">More topics</h2>
          <p className="font-hand mb-4 text-lg text-ink-soft">These pages are still closed. You can ask your parent!</p>
          <div className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {lockedCategories.map((c) => {
              const count = markets.filter((m) => m.category === c.id && m.status === "open").length;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setRefusal({ code: "CategoryNotAllowed", params: { category: c.id } })}
                  className="surface rounded-[26px] border-2 border-dashed border-[rgba(51,38,29,0.18)] bg-white/45 p-5 text-left grayscale backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:bg-white/70 hover:grayscale-0"
                >
                  <div className="text-3xl">{c.emoji}</div>
                  <div className="mt-2 font-display text-lg font-bold">{c.name}</div>
                  <div className="font-hand text-base text-ink-soft">
                    {count} question{count === 1 ? "" : "s"} · 🔒 Ask my parent
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <RefusalModal refusal={refusal} child={child} signer={signer} onClose={() => setRefusal(null)} />
    </>
  );
}

export default function KidPage() {
  return <KidShell>{(ctx) => <KidHome {...ctx} />}</KidShell>;
}
