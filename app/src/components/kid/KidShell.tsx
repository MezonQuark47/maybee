"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { Bee } from "@/components/Bee";
import { Loading } from "@/components/Loading";
import { useKidSession } from "@/components/providers/KidSession";
import { Button, Card } from "@/components/ui";
import { useHydrated, useLoaded, useMaybee, useNow } from "@/lib/maybee/hooks";
import { JUDGE_MODE } from "@/lib/maybee/judge";
import { useCountUp, useNavIndicator } from "@/lib/maybee/motion";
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

function KidTabs() {
  const path = usePathname();
  const active = TABS.find((t) => t.href === path)?.href ?? null;
  const { navRef, indicatorRef } = useNavIndicator<HTMLSpanElement>(active);
  return (
    <nav ref={navRef} className="relative flex items-center gap-1 rounded-full bg-[rgba(51,38,29,0.05)] p-1">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          data-active={t.href === active}
          className={`relative z-10 rounded-full px-4 py-2 font-display text-[15px] font-bold transition-colors duration-300 ${
            t.href === active ? "text-[#fbf0d4]" : "text-ink-soft hover:text-ink"
          }`}
        >
          {t.emoji} {t.label}
        </Link>
      ))}
      <span
        ref={indicatorRef}
        aria-hidden
        className="absolute top-0 left-0 rounded-full bg-gradient-to-b from-[#548c7a] to-[#3d6a5c] opacity-0 shadow-[0_8px_16px_-8px_rgba(44,79,68,0.9)] transition-[transform,width,opacity] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
      />
    </nav>
  );
}

function KidHeader({ child }: { child: ChildProfile }) {
  const session = useKidSession();
  const points = useCountUp(child.points);
  return (
    <div className="card flex flex-wrap items-center gap-6 px-6 py-5">
      <span className="avatar-ring h-20 w-20 text-5xl">{avatarEmoji(child.avatarId)}</span>
      <div>
        <div className="font-hand text-lg leading-none text-ink-soft">This book belongs to</div>
        <div className="mt-1 font-display text-3xl leading-tight font-bold">{child.nickname}</div>
      </div>
      <div className="flex items-center gap-3">
        <span className="stamp h-[4.5rem] w-[4.5rem] text-honey-deep">
          <span className="text-xl">
            {points}
            <small className="block text-[9px] tracking-[0.18em] uppercase">points</small>
          </span>
        </span>
        <span className="stamp h-[4.5rem] w-[4.5rem] rotate-[14deg] text-no-deep [animation-delay:0.12s]">
          <span className="text-xl">
            <span className="flame">🔥</span>
            {child.stats.currentStreak}
            <small className="block text-[9px] tracking-[0.18em] uppercase">streak</small>
          </span>
        </span>
      </div>
      <div className="ml-auto flex items-center gap-2">
        <KidTabs />
        <Button tone="ghost" className="px-3.5 py-2 text-base" onClick={session.lock} title="Lock">
          🔒
        </Button>
      </div>
    </div>
  );
}

/** Outside the play hours a parent set, the sky turns to night and Maybee says goodnight. */
function Bedtime({ child }: { child: ChildProfile }) {
  return (
    <div className="sky-bedtime pop">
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
        {JUDGE_MODE && (
          <p className="font-hand mt-4 text-lg text-ink-soft">🎟 Judges: demo kids and their PINs are on the next page.</p>
        )}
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
    <div className="stagger space-y-8">
      <KidHeader child={child} />
      {bedtime && <Bedtime child={child} />}
      {children({ child, signer })}
    </div>
  );
}
