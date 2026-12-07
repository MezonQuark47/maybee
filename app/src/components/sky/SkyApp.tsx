"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { useSkyPhase } from "@/lib/maybee/sky";

import { SkyBackdrop } from "./SkyBackdrop";

/** Wraps the app pages in the living meadow. `--scroll` drives a gentle parallax on the hills. */
export function SkyApp({ children }: { children: ReactNode }) {
  const phase = useSkyPhase();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      el.style.setProperty("--scroll", String(Math.round(window.scrollY)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="sky-app flex min-h-screen flex-col" data-sky={phase}>
      <SkyBackdrop phase={phase} />
      {children}
    </div>
  );
}
