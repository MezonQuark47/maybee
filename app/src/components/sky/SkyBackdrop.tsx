import type { SkyPhase } from "@/lib/maybee/sky";

import { CLOUD_PATH } from "./Cloud";

const INK = "#33261d";
// Clouds stay in the margins so they never sit behind the header or the page title.
const CLOUDS = [
  { left: "1.5%", top: "86px", width: 170 },
  { left: "86%", top: "128px", width: 150 },
];
const STARS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37 + 7) % 100}%`,
  top: `${(i * 53 + 11) % 62}%`,
  delay: `${(i % 7) * 0.45}s`,
  size: i % 4 === 0 ? 15 : 10,
}));

/** The watercolour sky painted at the top of every app page, like a picture-book illustration. */
export function SkyBackdrop({ phase }: { phase: SkyPhase }) {
  return (
    <div className="sky-band" data-phase={phase} aria-hidden>
      <div className="sky-stars">
        {STARS.map((s, i) => (
          <span key={i} className="sky-star" style={{ left: s.left, top: s.top, fontSize: s.size, animationDelay: s.delay }}>
            ✦
          </span>
        ))}
      </div>
      <div className="sky-sun" />
      <div className="sky-moon" />
      {CLOUDS.map((c, i) => (
        <div key={i} className="sky-cloud" style={{ left: c.left, top: c.top, width: c.width }}>
          <svg viewBox="0 0 160 80">
            <path d={CLOUD_PATH} fill="#fffaf0" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" filter="url(#ink-wobble)" />
          </svg>
        </div>
      ))}
      <svg className="sky-hills" viewBox="0 0 1440 110" preserveAspectRatio="none">
        <path
          className="hill-back"
          d="M0 54 C220 14 420 30 640 52 S1080 16 1440 44 V110 H0Z"
          fill="#c7dcb2"
          stroke={INK}
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          className="hill-front"
          d="M0 84 C260 54 520 66 780 86 S1240 62 1440 76 V110 H0Z"
          fill="#a9c99a"
          stroke={INK}
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
