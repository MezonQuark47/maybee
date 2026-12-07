import type { CSSProperties } from "react";

import type { SkyPhase } from "@/lib/maybee/sky";

import { Cloud } from "./Cloud";

const CLOUDS = [
  { left: "3%", top: "15%", width: 210, dur: "32s" },
  { left: "57%", top: "7%", width: 270, dur: "40s" },
  { left: "31%", top: "30%", width: 150, dur: "26s" },
  { left: "79%", top: "38%", width: 190, dur: "36s" },
];
const STARS = Array.from({ length: 46 }, (_, i) => ({
  left: `${(i * 73 + 11) % 100}%`,
  top: `${(i * 37 + 5) % 72}%`,
  size: i % 5 === 0 ? 3.5 : 2.5,
  delay: `${(i % 9) * 0.37}s`,
}));

/** The sky behind every app page: a gradient for the phase, sun or moon, drifting clouds and hills. */
export function SkyBackdrop({ phase }: { phase: SkyPhase }) {
  return (
    <div className="sky-backdrop" data-phase={phase} aria-hidden>
      <div className="sky-stars">
        {STARS.map((s, i) => (
          <span
            key={i}
            className="sky-star"
            style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay }}
          />
        ))}
      </div>
      <div className="sky-sun" />
      <div className="sky-moon" />
      {CLOUDS.map((c, i) => (
        <div
          key={i}
          className="sky-cloud"
          style={{ left: c.left, top: c.top, width: c.width, "--dur": c.dur } as CSSProperties}
        >
          <Cloud />
        </div>
      ))}
      <svg className="sky-hills" viewBox="0 0 1440 140" preserveAspectRatio="none">
        <path d="M0 70 C240 20 480 34 720 64 S1200 26 1440 56 V140 H0Z" fill="#bfe6ad" />
        <path d="M0 104 C300 64 560 78 820 104 S1260 84 1440 98 V140 H0Z" fill="#9fd897" />
      </svg>
    </div>
  );
}
