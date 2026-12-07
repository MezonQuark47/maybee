"use client";

// The app's sky follows the family's local clock, and the kid zone turns it to night at bedtime
// (outside the play hours a parent set), so the play-hours rule is something kids can see.

import { useSyncExternalStore } from "react";

import { useNow } from "./hooks";

export type SkyPhase = "morning" | "day" | "golden" | "evening" | "night";

export const phaseAtHour = (hour: number): SkyPhase =>
  hour >= 5 && hour < 10 ? "morning" : hour >= 10 && hour < 16 ? "day" : hour >= 16 && hour < 20 ? "golden" : "evening";

export const PHASE_LABEL: Record<SkyPhase, string> = {
  morning: "☀️ Morning",
  day: "🌤️ Daytime",
  golden: "🌇 Golden hour",
  evening: "🌆 Evening",
  night: "🌙 Bedtime",
};

let override: SkyPhase | null = null;
const listeners = new Set<() => void>();

/** Forces a phase (the kid zone uses "night" at bedtime); null goes back to the clock. */
export const setSkyOverride = (phase: SkyPhase | null) => {
  if (override === phase) return;
  override = phase;
  listeners.forEach((l) => l());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useSkyPhase = (): SkyPhase => {
  const forced = useSyncExternalStore(
    subscribe,
    () => override,
    () => null
  );
  const now = useNow(60_000);
  if (forced) return forced;
  if (!now) return "day";
  return phaseAtHour(new Date(now * 1000).getHours());
};
