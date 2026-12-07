import type { CSSProperties } from "react";

import { BeeGlyph } from "@/components/BeeGlyph";
import type { SkyPhase } from "@/lib/maybee/sky";

import { CLOUD_PATH } from "./Cloud";

const INK = "#33261d";

// Everything here is decoration: positions are fixed so the scene renders the same on server and client.
const CLOUDS = [
  { top: "9vh", width: 220, dur: "150s", delay: "-20s" },
  { top: "17vh", width: 150, dur: "115s", delay: "-70s" },
  { top: "5vh", width: 180, dur: "180s", delay: "-130s" },
  { top: "24vh", width: 120, dur: "130s", delay: "-40s" },
];
const STARS = Array.from({ length: 34 }, (_, i) => ({
  left: `${(i * 37 + 7) % 100}%`,
  top: `${(i * 53 + 11) % 95}%`,
  size: i % 5 === 0 ? 16 : 10,
  delay: `${(i % 9) * 0.38}s`,
}));
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  left: `${(i * 61 + 13) % 100}%`,
  size: 5 + (i % 4) * 2,
  dur: `${16 + (i % 5) * 4}s`,
  delay: `${-i * 2.3}s`,
  dx: `${((i % 3) - 1) * 70 + 30}px`,
}));
const FLOWERS = [
  { x: 90, y: 66, c: "#e2789a" },
  { x: 260, y: 58, c: "#f2c14e" },
  { x: 470, y: 72, c: "#fff6e0" },
  { x: 690, y: 60, c: "#e2789a" },
  { x: 930, y: 70, c: "#f2c14e" },
  { x: 1150, y: 58, c: "#fff6e0" },
  { x: 1340, y: 68, c: "#e2789a" },
];

function Flower({ x, y, c, i }: { x: number; y: number; c: string; i: number }) {
  return (
    <g className="scene-flower" style={{ animationDelay: `${-i * 0.7}s` }}>
      <path d={`M${x} ${y + 26} q2 -14 0 -26`} stroke="#4f7d4a" strokeWidth="2.5" fill="none" />
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx={x}
          cy={y - 6}
          rx="4.5"
          ry="7"
          fill={c}
          stroke={INK}
          strokeWidth="1.2"
          transform={`rotate(${a} ${x} ${y})`}
        />
      ))}
      <circle cx={x} cy={y} r="3.6" fill="#f2c14e" stroke={INK} strokeWidth="1.2" />
    </g>
  );
}

/** The living meadow behind every app page: sky for the time of day, drifting clouds, layered
 *  hills that move a little as you scroll, flowers, pollen (fireflies at night) and a passing bee. */
export function SkyBackdrop({ phase }: { phase: SkyPhase }) {
  return (
    <div className="scene" data-phase={phase} aria-hidden>
      <div className="scene-stars">
        {STARS.map((s, i) => (
          <span key={i} className="scene-star" style={{ left: s.left, top: s.top, fontSize: s.size, animationDelay: s.delay }}>
            ✦
          </span>
        ))}
      </div>
      <div className="scene-sun" />
      <div className="scene-moon" />
      {CLOUDS.map((c, i) => (
        <div key={i} className="scene-cloud" style={{ top: c.top, width: c.width, "--dur": c.dur, "--delay": c.delay } as CSSProperties}>
          <svg viewBox="0 0 160 80">
            <path d={CLOUD_PATH} fill="#fffaf0" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </div>
      ))}

      <svg className="scene-hills scene-hills-far" viewBox="0 0 1440 300" preserveAspectRatio="none">
        <path d="M0 120 C200 60 380 80 560 110 S960 40 1180 90 S1380 70 1440 80 V300 H0Z" fill="#d4e3bf" />
      </svg>
      <svg className="scene-hills scene-hills-mid" viewBox="0 0 1440 240" preserveAspectRatio="none">
        <path
          d="M0 110 C260 50 520 70 760 104 S1200 50 1440 84 V240 H0Z"
          fill="#bcd6a6"
          stroke={INK}
          strokeOpacity="0.35"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <svg className="scene-hills scene-hills-near" viewBox="0 0 1440 140" preserveAspectRatio="xMidYMax slice">
        <path
          d="M0 70 C300 30 580 44 860 72 S1260 46 1440 60 V140 H0Z"
          fill="#a3c98f"
          stroke={INK}
          strokeOpacity="0.45"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        {phase !== "night" && FLOWERS.map((f, i) => <Flower key={i} {...f} i={i} />)}
      </svg>

      {MOTES.map((m, i) => (
        <span
          key={i}
          className="scene-mote"
          style={{ left: m.left, width: m.size, height: m.size, "--dur": m.dur, "--delay": m.delay, "--dx": m.dx } as CSSProperties}
        />
      ))}

      <svg className="scene-bee" viewBox="0 0 72 64">
        <BeeGlyph />
      </svg>
    </div>
  );
}
