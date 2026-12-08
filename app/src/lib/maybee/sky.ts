"use client";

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
