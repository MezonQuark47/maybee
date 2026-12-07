"use client";

import { EmptyState } from "@/components/ui";
import type { ActivityEvent } from "@/lib/maybee/types";

const ICON: Record<ActivityEvent["kind"], string> = {
  ChildCreated: "🐣",
  PolicyUpdated: "🛡️",
  PredictionPlaced: "🤔",
  MarketResolved: "🔔",
  Claimed: "🍯",
  GoalProposed: "🎯",
  GoalApproved: "✅",
  GoalRejected: "🙅",
  GoalResolved: "🏁",
  LimitRequested: "💌",
  LimitResponded: "📬",
  AllowanceClaimed: "🎁",
  PointsGranted: "⭐",
  ChildPaused: "⏸️",
  ChildResumed: "▶️",
  SignerRotated: "🔑",
};

const ago = (ts: number) => {
  const s = Math.max(0, Math.floor(Date.now() / 1000) - ts);
  if (s < 60) return "just now";
  if (s < 3_600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3_600)}h ago`;
  return `${Math.floor(s / 86_400)}d ago`;
};

export function ActivityFeed({ events, limit = 12 }: { events: ActivityEvent[]; limit?: number }) {
  if (!events.length) {
    return <EmptyState emoji="🌱" title="Nothing yet" body="Guesses, goals and requests will show up here." />;
  }
  return (
    <ul className="space-y-2">
      {events.slice(0, limit).map((e) => (
        <li key={e.id} className="surface flex items-start gap-3 rounded-2xl bg-white/80 px-4 py-3">
          <span className="text-xl">{ICON[e.kind]}</span>
          <span className="flex-1 text-sm font-bold text-ink-soft">{e.text}</span>
          <span className="shrink-0 text-xs font-bold text-muted">{ago(e.ts)}</span>
        </li>
      ))}
    </ul>
  );
}
