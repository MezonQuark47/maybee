"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Bee } from "@/components/Bee";
import { Loading } from "@/components/Loading";
import { useKidSession } from "@/components/providers/KidSession";
import { Button, Card } from "@/components/ui";
import { useHydrated, useLoaded, useMaybee, useNow } from "@/lib/maybee/hooks";
import { avatarEmoji } from "@/lib/maybee/policy";
import { localHour, withinHours } from "@/lib/maybee/rules";
import { setSkyOverride } from "@/lib/maybee/sky";
import type { ChildProfile } from "@/lib/maybee/types";

const TABS = [
  { href: "/kid", label: "Questions", emoji: "🤔" },
  { href: "/kid/goals", label: "My goals", emoji: "🎯" },
  { href: "/kid/me", label: "Me", emoji: "⭐" },
];

const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

function KidHeader({ child }: { child: ChildProfile }) {
  const path = usePathname();
  const session = useKidSession();
  return (
    <div className="card flex flex-wrap items-center gap-5 p-5">
      <span className="flex h-20 w-20 items-center justify-center rounded-[28px] bg-sky-soft text-5xl">
        {avatarEmoji(child.avatarId)}
      </span>
      <div>
        <div className="font-display text-3xl leading-tight font-bold">Hi, {child.nickname}!</div>
        <div className="flex items-center gap-4 font-display text-xl font-semibold">
          <span className="text-honey-deep">🍯 {child.points} points</span>
          <span className="text-no-deep">
            <span className="flame">🔥</span> {child.stats.currentStreak} streak
          </span>
        </div>
      </div>
      <nav className="ml-auto flex items-center gap-2">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className={`rounded-full px-4 py-2.5 font-display text-lg font-semibold transition ${
              path === t.href ? "bg-ink text-white" : "bg-cream text-ink hover:bg-sky-soft"
            }`}
          >
            {t.emoji} {t.label}
          </Link>
        ))}
        <Button tone="ghost" className="px-4 py-2.5 text-base" onClick={session.lock} title="Lock">
          🔒
        </Button>
      </nav>
    </div>
  );
}

/** Outside the play hours a parent set, the sky turns to night and Maybee says goodnight. */
function Bedtime({ child }: { child: ChildProfile }) {
  return (
    <div className="sky-bedtime surface pop">
      <div className="sky-bedtime-art" aria-hidden>
        <Bee size={84} />
        <span className="sky-zzz">z z Z</span>
      </div>
      <div>
        <div className="font-display text-2xl font-bold">It&apos;s bedtime, {child.nickname}! 😴</div>
        <p className="mt-1 text-[#c9c6f5]">
          Guesses open again at {hourLabel(child.policy.allowedHoursStart)}. Your parent set play hours from{" "}
          {hourLabel(child.policy.allowedHoursStart)} to {hourLabel(child.policy.allowedHoursEnd)}, and the Solana program
          keeps them. Sweet dreams!
        </p>
      </div>
    </div>
  );
}

/** Renders children only for an unlocked kid whose device key is still the registered one. */
export function KidShell({ children }: { children: (ctx: { child: ChildProfile; signer: string }) => ReactNode }) {
  const hydrated = useHydrated();
  const session = useKidSession();
  const state = useMaybee();
  const loaded = useLoaded();
  const now = useNow(30_000);

  const child = session.active ? state.children[session.active.childId] : undefined;
  const bedtime =
    !!child &&
    now > 0 &&
    !withinHours(localHour(now, child.policy.utcOffsetMinutes), child.policy.allowedHoursStart, child.policy.allowedHoursEnd);

  useEffect(() => {
    setSkyOverride(bedtime ? "night" : null);
    return () => setSkyOverride(null);
  }, [bedtime]);

  if (!hydrated || !session.ready) return <div className="h-64" />;

  if (!session.active) {
    return (
      <Card className="mx-auto mt-6 max-w-lg p-10 text-center">
        <Bee size={90} floating className="mx-auto" />
        <h1 className="mt-4 font-display text-4xl font-bold">Kid zone</h1>
        <p className="mt-2 text-ink-soft">
          {session.kids.length ? "Unlock your account with your PIN." : "Open the invite your parent made for you."}
        </p>
        <Link href="/join" className="btn btn-honey mt-6">
          {session.kids.length ? "Type my PIN" : "I have an invite"}
        </Link>
      </Card>
    );
  }

  if (!loaded) return <Loading />;

  const signer = session.active.signer.publicKey.toBase58();

  if (!child || child.childSigner !== signer) {
    return (
      <Card className="mx-auto mt-6 max-w-lg p-10 text-center">
        <div className="text-6xl">🔑</div>
        <h1 className="mt-3 font-display text-3xl font-bold">This device needs a new invite</h1>
        <p className="mt-2 text-ink-soft">Your parent made a new key for you, so this one doesn&apos;t work anymore.</p>
        <Button className="mt-6" onClick={() => session.forget(session.active!.childId)}>
          OK
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-8">
      <KidHeader child={child} />
      {bedtime && <Bedtime child={child} />}
      {children({ child, signer })}
    </div>
  );
}
