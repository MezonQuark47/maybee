"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { Bee } from "./Bee";

const NAV = [
  { href: "/parent", label: "For parents" },
  { href: "/kid", label: "Kid zone" },
  { href: "/admin", label: "Curator" },
];

export function PlayPointsBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-yes/30 bg-yes-soft px-3 py-1 text-xs font-extrabold text-yes-deep">
      <span aria-hidden>🎈</span> Play points only · no real money
    </span>
  );
}

function NavLinks({ path }: { path: string | null }) {
  return (
    <nav className="ml-4 flex items-center gap-1">
      {NAV.map((item) => {
        const active = !!path && (path === item.href || path.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-full px-4 py-2 text-sm font-extrabold transition ${
              active ? "bg-ink text-white" : "text-ink-soft hover:bg-white"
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
    <header className="mx-auto flex w-full max-w-6xl items-center gap-6 px-6 py-5">
      <Link href="/" className="flex items-center gap-2.5">
        <Bee size={46} />
        <span className="font-display text-3xl font-extrabold tracking-tight">
          May<span className="text-honey-deep">bee</span>
        </span>
      </Link>
      <Suspense fallback={<NavLinks path={null} />}>
        <ActiveNavLinks />
      </Suspense>
      <div className="ml-auto">
        <PlayPointsBadge />
      </div>
    </header>
  );
}
