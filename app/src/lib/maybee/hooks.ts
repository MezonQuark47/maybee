"use client";

import { useSyncExternalStore } from "react";

import { backend } from "./backend";
import { type MaybeeState } from "./store";

export const useMaybee = (): MaybeeState =>
  useSyncExternalStore(backend.subscribe, backend.getSnapshot, backend.getServerSnapshot);

/** True once the backend has data (the first devnet read can take a moment). */
export const useLoaded = () => useMaybee().config.seededAt > 0;

const noopSubscribe = () => () => {};

/** False during server render and hydration, true afterwards. */
export const useHydrated = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

/** A shared clock per tick interval: one timer, however many components read it. */
interface Clock {
  now: number;
  subscribe: (listener: () => void) => () => void;
  read: () => number;
}

const clocks = new Map<number, Clock>();
const unixNow = () => Math.floor(Date.now() / 1000);

const clockFor = (ms: number): Clock => {
  const existing = clocks.get(ms);
  if (existing) return existing;
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setInterval> | undefined;
  const clock: Clock = {
    now: 0,
    subscribe: (listener) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        // React re-checks the snapshot right after subscribing, so this first value shows at once.
        clock.now = unixNow();
        timer = setInterval(() => {
          clock.now = unixNow();
          listeners.forEach((l) => l());
        }, ms);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) clearInterval(timer);
      };
    },
    read: () => clock.now,
  };
  clocks.set(ms, clock);
  return clock;
};

/** Current unix time in seconds, ticking every `ms`. 0 during server render and hydration. */
export const useNow = (ms = 1_000) => {
  const clock = clockFor(ms);
  return useSyncExternalStore(clock.subscribe, clock.read, () => 0);
};

export const countdown = (target: number, now: number) => {
  const s = Math.max(0, target - now);
  if (s === 0) return "now";
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3_600);
  const m = Math.floor((s % 3_600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  const sec = s % 60;
  return `${m}m ${String(sec).padStart(2, "0")}s`;
};
