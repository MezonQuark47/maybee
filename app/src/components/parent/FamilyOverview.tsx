"use client";

import Link from "next/link";
import { useState } from "react";

import { ActivityFeed } from "@/components/ActivityFeed";
import { Button, Card, Pill } from "@/components/ui";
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
          <p className="text-sm font-extrabold uppercase tracking-wider text-muted">Parent dashboard</p>
          <h1 className="font-display text-5xl font-extrabold">Your family</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/parent/markets" className="btn btn-ghost">
            🏠 Family questions
          </Link>
          <WalletButton />
        </div>
      </div>

      {(pendingRequests.length > 0 || pendingGoals.length > 0) && (
        <Card className="flex flex-wrap items-center gap-4 bg-grape-soft p-5">
          <span className="text-3xl">💌</span>
          <div className="flex-1 font-bold">
            {pendingRequests.length > 0 && <span>{pendingRequests.length} request(s) from your kids. </span>}
            {pendingGoals.length > 0 && <span>{pendingGoals.length} goal(s) waiting for your approval.</span>}
          </div>
          <span className="text-sm font-bold text-ink-soft">Open a kid below to respond.</span>
        </Card>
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
                  <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-honey-soft text-4xl">
                    {avatarEmoji(k.avatarId)}
                  </span>
                  <div className="flex-1">
                    <div className="font-display text-2xl leading-tight font-extrabold">{k.nickname}</div>
                    <div className="font-extrabold text-honey-deep">{k.points} points</div>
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
              className="flex min-h-44 flex-col items-center justify-center rounded-[28px] border-2 border-dashed border-line-strong bg-white/60 p-6 transition hover:bg-white"
            >
              <span className="text-4xl">➕</span>
              <span className="mt-2 font-display text-xl font-extrabold">Add a kid</span>
              <span className="text-sm text-muted">Up to {MAX_CHILDREN} per family</span>
            </button>
          )}
        </div>
      )}

      <section>
        <h2 className="mb-4 font-display text-2xl font-extrabold">Family activity</h2>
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
