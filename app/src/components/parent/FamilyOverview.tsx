"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { ActivityFeed } from "@/components/ActivityFeed";
import { Button, Pill } from "@/components/ui";
import { useMaybee } from "@/lib/maybee/hooks";
import { useTilt } from "@/lib/maybee/motion";
import { avatarEmoji, MAX_CHILDREN } from "@/lib/maybee/policy";

import { CreateChildWizard } from "./CreateChildWizard";
import { ParentKeyButton } from "./ParentGate";

function KidCard({ href, children }: { href: string; children: ReactNode }) {
  const ref = useTilt<HTMLAnchorElement>(4);
  return (
    <Link ref={ref} href={href} className="card lift block p-6">
      {children}
    </Link>
  );
}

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
    <div className="stagger space-y-10 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-hand text-xl text-ink-soft">The family book</p>
          <h1 className="font-display text-5xl font-bold">Your family</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/parent/markets" className="btn btn-ghost">
            🏠 Family questions
          </Link>
          <ParentKeyButton />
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
        <div className="stagger grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {kids.map((k) => {
            const reqs = pendingRequests.filter((r) => r.child === k.id).length;
            const goals = pendingGoals.filter((m) => m.scope.kind === "goal" && m.scope.child === k.id).length;
            return (
              <KidCard key={k.id} href={`/parent/children/${encodeURIComponent(k.id)}`}>
                <div className="flex items-center gap-4">
                  <span className="avatar-ring h-16 w-16 text-4xl">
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
              </KidCard>
            );
          })}
          {kids.length < MAX_CHILDREN && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="group flex min-h-44 flex-col items-center justify-center rounded-[26px] border-2 border-dashed border-[rgba(51,38,29,0.18)] bg-white/40 p-6 backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:bg-white/70"
            >
              <span className="grid h-14 w-14 place-items-center rounded-full bg-honey-soft text-3xl transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-90">➕</span>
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

      {kids.length > 0 && (
        <div className="flex justify-end">
          <Button tone="ghost" onClick={() => setCreating(true)} disabled={creating || kids.length >= MAX_CHILDREN}>
            + Add another kid
          </Button>
        </div>
      )}
    </div>
  );
}
