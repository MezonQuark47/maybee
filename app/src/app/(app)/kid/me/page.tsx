"use client";

import { KidShell } from "@/components/kid/KidShell";
import { Card, EmptyState, Stat } from "@/components/ui";
import { categoryInfo } from "@/lib/maybee/categories";
import { useMaybee } from "@/lib/maybee/hooks";
import type { HistoryItem } from "@/lib/maybee/store";
import { Category, type ChildProfile } from "@/lib/maybee/types";

interface Badge {
  emoji: string;
  name: string;
  how: string;
  earned: boolean;
}

const badgesFor = (child: ChildProfile, history: HistoryItem[], placedAny: boolean): Badge[] => [
  { emoji: "🐣", name: "First guess", how: "Make your first prediction", earned: placedAny },
  { emoji: "🔥", name: "3-streak", how: "Be right 3 times in a row", earned: child.stats.bestStreak >= 3 },
  { emoji: "🎯", name: "Goal getter", how: "Achieve a personal goal", earned: history.some((h) => h.goal && h.won) },
  {
    emoji: "🌦️",
    name: "Weather wizard",
    how: "Win 3 weather questions",
    earned: history.filter((h) => h.category === Category.Weather && h.won).length >= 3,
  },
];

function KidMe({ child }: { child: ChildProfile }) {
  const state = useMaybee();
  const history = state.history[child.id] ?? [];
  const decided = child.stats.wins + child.stats.losses;
  // Claimed guesses leave the open-position feed, so settled results and history count too.
  const placedAny =
    decided > 0 ||
    history.length > 0 ||
    state.activity.some((e) => e.kind === "PredictionPlaced" && e.child === child.id);
  const accuracy = decided ? Math.round((child.stats.wins / decided) * 100) : 0;
  const badges = badgesFor(child, history, placedAny);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Stat label="Points" value={`🍯 ${child.points}`} />
        <Stat label="Right guesses" value={child.stats.wins} />
        <Stat label="Accuracy" value={`${accuracy}%`} hint={`${decided} decided`} />
        <Stat label="Streak" value={`🔥 ${child.stats.currentStreak}`} />
        <Stat label="Best streak" value={`🏅 ${child.stats.bestStreak}`} />
      </div>

      <section>
        <h2 className="mb-4 font-display text-3xl font-bold">Badges</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {badges.map((b) => (
            <Card key={b.name} className={`p-6 text-center ${b.earned ? "pop" : "opacity-60 grayscale"}`}>
              <div className="text-5xl">{b.emoji}</div>
              <div className="mt-2 font-display text-xl font-bold">{b.name}</div>
              <div className="text-sm font-bold text-ink-soft">{b.earned ? "Earned!" : b.how}</div>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 font-display text-3xl font-bold">History</h2>
        {history.length === 0 ? (
          <EmptyState emoji="📖" title="Your story starts soon" body="Finished guesses and goals will appear here." />
        ) : (
          <ul className="space-y-2">
            {history.slice(0, 30).map((h) => (
              <li key={`${h.market}-${h.ts}`} className="surface flex items-center gap-3 rounded-2xl bg-paper px-4 py-3 shadow-sm">
                <span className="text-xl">{categoryInfo(h.category).emoji}</span>
                <span className="flex-1 font-bold">{h.question}</span>
                <span className={`font-display text-lg font-bold ${h.won ? "text-yes-deep" : "text-muted"}`}>
                  {h.cancelled ? "refund" : h.won ? `+${h.payout}` : h.payout > 0 ? `kept ${h.payout}` : "learned 🌱"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function KidMePage() {
  return <KidShell>{({ child }) => <KidMe child={child} />}</KidShell>;
}
