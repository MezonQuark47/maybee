"use client";

import type { ReactNode } from "react";

import { useSkyPhase } from "@/lib/maybee/sky";

import { SkyBackdrop } from "./SkyBackdrop";

/** Wraps the app pages in the sky. `data-sky` lets night styles flip text that sits on the sky. */
export function SkyApp({ children }: { children: ReactNode }) {
  const phase = useSkyPhase();
  return (
    <div className="sky-app flex min-h-screen flex-col" data-sky={phase}>
      <SkyBackdrop phase={phase} />
      {children}
    </div>
  );
}
