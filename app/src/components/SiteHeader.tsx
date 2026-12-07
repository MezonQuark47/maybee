"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { PHASE_LABEL, useSkyPhase } from "@/lib/maybee/sky";

import { Bee } from "./Bee";

const NAV = [
  { href: "/parent", label: "For parents" },
  { href: "/kid", label: "Kid zone" },
  { href: "/admin", label: "Curator" },
];

/** A little rubber stamp: play points only. */
export function PlayPointsBadge() {
  return (
    <span className="hidden -rotate-3 rounded-lg border-2 border-dashed border-no-deep/70 bg-paper/80 px-2.5 py-1 text-[11px] font-bold tracking-[0.14em] text-no-deep uppercase lg:inline-block">
      Play points only
    </span>
  );
}

function SkyNote() {
  const phase = useSkyPhase();
  return (
    <span className="font-hand hidden rounded-full border-2 border-ink bg-paper px-3 py-1 text-base md:inline-block">
      {PHASE_LABEL[phase]}
    </span>
  );
}

function NavLinks({ path }: { path: string | null }) {
  return (
    <nav className="ml-2 flex items-center gap-2">
      {NAV.map((item) => {
        const active = !!path && (path === item.href || path.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-full border-2 border-ink px-4 py-1.5 font-display text-[15px] font-bold shadow-[0_2px_0_var(--ink)] transition hover:-translate-y-px ${
              active ? "bg-grape text-[#fbf0d4]" : "bg-paper text-ink"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** The pathname is runtime data on dynamic routes, so it streams in under Suspense. */
function ActiveNavLinks() {
  return <NavLinks path={usePathname()} />;
}

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 pt-5">
      <Link
        href="/"
        className="flex items-center gap-2 rounded-full border-2 border-ink bg-paper py-1 pr-4 pl-2 shadow-[0_2px_0_var(--ink)]"
        title="Back to the story"
      >
        <Bee size={36} />
        <span className="font-display text-2xl font-extrabold italic">Maybee</span>
      </Link>
      <Suspense fallback={<NavLinks path={null} />}>
        <ActiveNavLinks />
      </Suspense>
      <div className="ml-auto flex items-center gap-3">
        <SkyNote />
        <PlayPointsBadge />
      </div>
    </header>
  );
}
