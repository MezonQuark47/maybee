"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { useNavIndicator } from "@/lib/maybee/motion";
import { PHASE_LABEL, useSkyPhase } from "@/lib/maybee/sky";

import { Bee } from "./Bee";

const NAV = [
  { href: "/parent", label: "For parents" },
  { href: "/kid", label: "Kid zone" },
  { href: "/admin", label: "Curator" },
];

export function PlayPointsBadge() {
  return (
    <span className="hidden rounded-full bg-no-soft px-3 py-1.5 text-[11px] font-bold tracking-[0.14em] text-no-deep uppercase lg:inline-block">
      Play points only
    </span>
  );
}

function SkyNote() {
  const phase = useSkyPhase();
  return (
    <span className="font-hand hidden rounded-full bg-[rgba(51,38,29,0.05)] px-3 py-1 text-base md:inline-block">
      {PHASE_LABEL[phase]}
    </span>
  );
}

function NavLinks({ path }: { path: string | null }) {
  const active = NAV.find((item) => !!path && (path === item.href || path.startsWith(`${item.href}/`)))?.href ?? null;
  const { navRef, indicatorRef } = useNavIndicator<HTMLSpanElement>(active);
  return (
    <nav ref={navRef} className="relative ml-2 flex items-center gap-1 rounded-full bg-[rgba(51,38,29,0.05)] p-1">
      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          data-active={item.href === active}
          className={`relative z-10 rounded-full px-4 py-1.5 font-display text-[15px] font-bold transition-colors duration-300 ${
            item.href === active ? "text-[#fbf0d4]" : "text-ink-soft hover:text-ink"
          }`}
        >
          {item.label}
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

/** The pathname is runtime data on dynamic routes, so it streams in under Suspense. */
function ActiveNavLinks() {
  return <NavLinks path={usePathname()} />;
}

export function SiteHeader() {
  return (
    <header className="sticky top-3 z-40 mx-auto mt-3 flex w-[min(1152px,calc(100%-32px))] items-center gap-3 rounded-full border border-[var(--edge)] bg-[rgba(255,252,244,0.78)] py-1.5 pr-2 pl-3 shadow-[var(--shadow-soft)] backdrop-blur-xl">
      <Link href="/" className="group flex items-center gap-2" title="Back to the story">
        <Bee size={38} className="transition-transform duration-500 group-hover:-rotate-12" />
        <span className="font-display text-2xl font-extrabold italic">Maybee</span>
      </Link>
      <Suspense fallback={<NavLinks path={null} />}>
        <ActiveNavLinks />
      </Suspense>
      <div className="ml-auto flex items-center gap-2">
        <SkyNote />
        <PlayPointsBadge />
      </div>
    </header>
  );
}
