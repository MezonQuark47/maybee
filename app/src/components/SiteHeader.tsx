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

export function PlayPointsBadge() {
  return (
    <span className="hidden items-center gap-1.5 rounded-full bg-yes-soft px-3 py-1.5 text-xs font-semibold text-yes-deep lg:inline-flex">
      <span aria-hidden>🎈</span> Play points only · no real money
    </span>
  );
}

function SkyChip() {
  const phase = useSkyPhase();
  return (
    <span className="hidden rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-ink-soft md:inline-flex">
      {PHASE_LABEL[phase]}
    </span>
  );
}

function NavLinks({ path }: { path: string | null }) {
  return (
    <nav className="ml-3 flex items-center gap-1">
      {NAV.map((item) => {
        const active = !!path && (path === item.href || path.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              active ? "bg-ink text-white" : "text-ink-soft hover:bg-sky-soft hover:text-ink"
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
    <header className="sky-header sticky top-3 z-40 mx-auto mt-3 flex w-[min(1152px,calc(100%-32px))] items-center gap-3 rounded-full bg-white/85 py-2 pr-3 pl-4 shadow-[0_18px_40px_-24px_rgba(29,35,64,0.55)] backdrop-blur-md">
      <Link href="/" className="flex items-center gap-2" title="Back to the story">
        <Bee size={40} />
        <span className="font-display text-2xl font-bold tracking-tight">
          May<span className="text-honey-deep">bee</span>
        </span>
      </Link>
      <Suspense fallback={<NavLinks path={null} />}>
        <ActiveNavLinks />
      </Suspense>
      <div className="ml-auto flex items-center gap-2">
        <SkyChip />
        <PlayPointsBadge />
      </div>
    </header>
  );
}
