"use client";

import Link from "next/link";
import { useState } from "react";

import { ActivityFeed } from "@/components/ActivityFeed";
import { Button, Pill } from "@/components/ui";
import { useMaybee } from "@/lib/maybee/hooks";
import { avatarEmoji, MAX_CHILDREN } from "@/lib/maybee/policy";

import { CreateChildWizard } from "./CreateChildWizard";
import { WalletButton } from "./ParentGate";

export function FamilyOverview({ parent, startCreating = false }: { parent: string; startCreating?: boolean }) {
  const state = useMaybee();
  const [creating, setCreating] = useState(startCreating);

  const kids = Object.values(state.children)
    .filter((c) => c.parent === parent)
    .sort((a, b) => a.index - b.index);
  const kidIds = new Set(kids.map((k) => k.id));
  const pendingRequests = Object.values(state.limitRequests).filter(
    (r) => r.status === "pending" && kidIds.has(r.child)
  );
  const pendingGoals = Object.values(state.markets).filter(
    (m) => m.scope.kind === "goal" && m.scope.parent === parent && m.status === "pendingApproval"
  );
  const familyEvents = state.activity.filter((e) => e.parent === parent || (e.child && kidIds.has(e.child)));

  return (
    <div className="space-y-10 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-hand text-xl text-ink-soft">The family book</p>
          <h1 className="font-display text-5xl font-bold">Your family</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/parent/markets" className="btn btn-ghost">
            🏠 Family questions
          </Link>
          <WalletButton />
        </div>
      </div>

      {(pendingRequests.length > 0 || pendingGoals.length > 0) && (
        <div className="sticky-note flex -rotate-[0.6deg] flex-wrap items-center gap-4 rounded-sm px-6 py-5">
          <span className="text-3xl">💌</span>
          <div className="font-hand flex-1 text-2xl">
            {pendingRequests.length > 0 && <span>{pendingRequests.length} request(s) from your kids. </span>}
            {pendingGoals.length > 0 && <span>{pendingGoals.length} goal(s) waiting for your approval.</span>}
          </div>
          <span className="font-hand text-lg text-ink-soft">Open a kid below to answer →</span>
        </div>
      )}

      {creating ? (
        <CreateChildWizard parent={parent} onClose={() => setCreating(false)} />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {kids.map((k) => {
            const reqs = pendingRequests.filter((r) => r.child === k.id).length;
            const goals = pendingGoals.filter((m) => m.scope.kind === "goal" && m.scope.child === k.id).length;
            return (
              <Link key={k.id} href={`/parent/children/${encodeURIComponent(k.id)}`} className="card block p-6 transition hover:-translate-y-1">
                <div className="flex items-center gap-4">
                  <span className="grid h-[4.4rem] w-16 place-items-center rounded-[50%] border-2 border-ink bg-honey-soft text-4xl shadow-[inset_0_0_0_4px_var(--paper)]">
                    {avatarEmoji(k.avatarId)}
                  </span>
                  <div className="flex-1">
                    <div className="font-display text-2xl leading-tight font-bold">{k.nickname}</div>
                    <div className="font-hand text-xl text-honey-deep">{k.points} points</div>
                  </div>
                  {!k.active && <Pill className="bg-no-soft text-no-deep">Paused</Pill>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <Pill className="bg-yes-soft text-yes-deep">🏆 {k.stats.wins} wins</Pill>
                  <Pill className="bg-cream text-ink-soft">🔥 streak {k.stats.currentStreak}</Pill>
                  <Pill className="bg-cream text-ink-soft">⏳ {k.stats.openPositions} open</Pill>
                  {reqs > 0 && <Pill className="bg-grape-soft text-grape-deep">💌 {reqs} request</Pill>}
                  {goals > 0 && <Pill className="bg-sky-soft text-ink">🎯 {goals} goal</Pill>}
                </div>
              </Link>
            );
          })}
          {kids.length < MAX_CHILDREN && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex min-h-44 flex-col items-center justify-center rounded-[18px] border-2 border-dashed border-ink/40 bg-paper/50 p-6 transition hover:-translate-y-0.5 hover:bg-paper"
            >
              <span className="text-4xl">➕</span>
              <span className="mt-2 font-display text-xl font-bold">Add a kid</span>
              <span className="font-hand text-lg text-ink-soft">a blank page for up to {MAX_CHILDREN} kids</span>
            </button>
          )}
        </div>
      )}

      <section>
        <h2 className="mb-4 font-display text-2xl font-bold">
          <span className="ink-underline">Family diary</span>
        </h2>
        <ActivityFeed events={familyEvents} />
      </section>

      <div className="flex justify-end">
        <Button tone="ghost" onClick={() => setCreating(true)} disabled={creating || kids.length >= MAX_CHILDREN}>
          + Add another kid
        </Button>
      </div>
    </div>
  );
}
