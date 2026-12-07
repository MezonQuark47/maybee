"use client";

// Scroll-driven motion without a library: each hook writes the scroll progress (0..1) to a CSS
// custom property, and the CSS turns it into transforms. No React re-render per frame.

import { useEffect, useEffectEvent, useRef, type CSSProperties } from "react";

/** Inline CSS custom properties: vars({ a: 0.2 }) gives { "--a": 0.2 }. */
export const vars = (values: Record<string, string | number>): CSSProperties =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${key}`, value]));

type Mode = "pin" | "view" | "exit" | "page";

const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Writes progress to the element's `--p`:
 * - "pin": across a tall scene with a sticky stage (0 when its top meets the viewport top, 1 at its end);
 * - "view": while the element crosses the viewport (0 when it enters at the bottom, 1 when it leaves at the top);
 * - "exit": while an element that starts on screen scrolls away (0 at its top, 1 once it is gone);
 * - "page": across the whole document.
 * `onProgress` runs in the same animation frame, for effects CSS can't express.
 * With reduced motion the progress stays at 1, so every scene shows its finished state.
 */
export function useScrollProgress<T extends HTMLElement>(mode: Mode = "pin", onProgress?: (p: number, el: T) => void) {
  const ref = useRef<T>(null);
  const report = useEffectEvent((p: number, el: T) => onProgress?.(p, el));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = prefersStill();
    let frame = 0;

    const measure = () => {
      frame = 0;
      const vh = window.innerHeight;
      let p = 1;
      if (!still) {
        if (mode === "page") {
          const max = document.documentElement.scrollHeight - vh;
          p = max > 0 ? window.scrollY / max : 0;
        } else {
          const r = el.getBoundingClientRect();
          if (mode === "pin") p = r.height > vh ? -r.top / (r.height - vh) : 0;
          else if (mode === "exit") p = -r.top / r.height;
          else p = (vh - r.top) / (vh + r.height);
        }
        p = Math.min(1, Math.max(0, p));
      }
      el.style.setProperty("--p", p.toFixed(4));
      report(p, el);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [mode]);

  return ref;
}

/** Sets data-in="true" once the element is mostly on screen, for one-shot entrances. */
export function useReveal<T extends HTMLElement>(threshold = 0.25) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersStill()) {
      el.dataset.in = "true";
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.in = "true";
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);
  return ref;
}
