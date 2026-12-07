"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Bee } from "@/components/Bee";
import { useKidSession } from "@/components/providers/KidSession";
import { Button, Card } from "@/components/ui";
import { Loading } from "@/components/Loading";
import { useHydrated, useLoaded, useMaybee } from "@/lib/maybee/hooks";
import { avatarEmoji } from "@/lib/maybee/policy";
import type { ChildProfile } from "@/lib/maybee/types";

const TABS = [
  { href: "/kid", label: "Questions", emoji: "🤔" },
  { href: "/kid/goals", label: "My goals", emoji: "🎯" },
  { href: "/kid/me", label: "Me", emoji: "⭐" },
];

function KidHeader({ child }: { child: ChildProfile }) {
  const path = usePathname();
  const session = useKidSession();
  return (
    <div className="card flex flex-wrap items-center gap-5 p-5">
      <span className="flex h-20 w-20 items-center justify-center rounded-[28px] bg-honey-soft text-5xl">{avatarEmoji(child.avatarId)}</span>
      <div>
        <div className="font-display text-3xl leading-tight font-extrabold">Hi, {child.nickname}!</div>
        <div className="flex items-center gap-4 font-display text-xl font-extrabold">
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
            className={`rounded-2xl px-4 py-2.5 font-display text-lg font-extrabold transition ${
              path === t.href ? "bg-ink text-white" : "bg-cream text-ink hover:bg-honey-soft"
            }`}
          >
            {t.emoji} {t.label}
          </Link>
        ))}
        <Button tone="ghost" className="px-4 py-2.5 text-base" onClick={session.lock}>
          🔒
        </Button>
      </nav>
    </div>
  );
}

/** Renders children only for an unlocked kid whose device key is still the registered one. */
export function KidShell({ children }: { children: (ctx: { child: ChildProfile; signer: string }) => ReactNode }) {
  const hydrated = useHydrated();
  const session = useKidSession();
  const state = useMaybee();
  const loaded = useLoaded();

  if (!hydrated || !session.ready) return <div className="h-64" />;

  if (!session.active) {
    return (
      <Card className="mx-auto mt-6 max-w-lg p-10 text-center">
        <Bee size={90} floating className="mx-auto" />
        <h1 className="mt-4 font-display text-4xl font-extrabold">Kid zone</h1>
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

  const child = state.children[session.active.childId];
  const signer = session.active.signer.publicKey.toBase58();

  if (!child || child.childSigner !== signer) {
    return (
      <Card className="mx-auto mt-6 max-w-lg p-10 text-center">
        <div className="text-6xl">🔑</div>
        <h1 className="mt-3 font-display text-3xl font-extrabold">This device needs a new invite</h1>
        <p className="mt-2 text-ink-soft">Your parent made a new key for you, so this one doesn&apos;t work anymore.</p>
        <Button className="mt-6" onClick={() => session.forget(session.active!.childId)}>
          OK
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-8 pt-2">
      <KidHeader child={child} />
      {children({ child, signer })}
    </div>
  );
}
