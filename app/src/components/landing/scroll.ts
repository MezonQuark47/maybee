"use client";

import { useEffect, useEffectEvent, useRef, type CSSProperties } from "react";

export const vars = (values: Record<string, string | number>): CSSProperties =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [`--${key}`, value]));

type Mode = "pin" | "view" | "exit" | "page";

const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
