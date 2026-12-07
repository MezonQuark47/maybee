// Hand-drawn style illustrations for the storybook pages (each 400 x 400 units).

import { BeeGlyph } from "@/components/BeeGlyph";

const INK = "#33261d";

/** Shared SVG filters: a soft wobble for watercolour washes and hand-drawn lines. Render once per page. */
export function StorybookFilters() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <filter id="sb-wash" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="16" />
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="sb-wobble">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="9" />
          <feDisplacementMap in="SourceGraphic" scale="3.5" />
        </filter>
      </defs>
    </svg>
  );
}

/** Chapter 2: rain clouds over the rooftops, and a bee under an umbrella. */
export function RainArt() {
  return (
    <svg viewBox="0 0 400 400" aria-hidden>
      <ellipse cx="200" cy="150" rx="175" ry="118" fill="#9cc9e8" opacity="0.45" filter="url(#sb-wash)" />
      <ellipse cx="120" cy="330" rx="140" ry="40" fill="#a7c79a" opacity="0.45" filter="url(#sb-wash)" />
      <g filter="url(#sb-wobble)" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M96 156 a38 38 0 0 1 28 -62 a54 54 0 0 1 100 -10 a42 42 0 0 1 58 44 a30 30 0 0 1 -12 56 H108 a32 32 0 0 1 -12 -28z"
          fill="#fffdf6"
        />
        <g stroke="#5f9fd1" strokeWidth="5">
          <line x1="128" y1="204" x2="118" y2="226" />
          <line x1="168" y1="210" x2="158" y2="232" />
          <line x1="208" y1="204" x2="198" y2="226" />
          <line x1="248" y1="210" x2="238" y2="232" />
          <line x1="148" y1="244" x2="138" y2="266" />
          <line x1="228" y1="246" x2="218" y2="268" />
        </g>
        <path d="M24 372 V318 L62 290 L100 318 V372" fill="#f2b48a" />
        <path d="M100 372 V330 L136 304 L172 330 V372" fill="#f7d9a8" />
        <rect x="52" y="330" width="20" height="22" fill="#fffdf6" />
        <rect x="126" y="340" width="18" height="18" fill="#fffdf6" />
        <path d="M290 250 a62 62 0 0 1 108 0 z" fill="#c8577e" />
        <path d="M344 250 V320 q0 12 -12 12 q-10 0 -10 -10" fill="none" />
      </g>
      <g transform="translate(296 262) scale(1.15)">
        <BeeGlyph />
      </g>
    </svg>
  );
}

/** Chapter 4: the sun is back, with a rainbow, puddles and a happy bee. */
export function RainbowArt() {
  const colors = ["#c8577e", "#f2b48a", "#f2c14e", "#a7c79a", "#9cc9e8"];
  return (
    <svg viewBox="0 0 400 400" aria-hidden>
      <circle cx="300" cy="110" r="96" fill="#f2c14e" opacity="0.35" filter="url(#sb-wash)" />
      <g filter="url(#sb-wobble)" fill="none" strokeLinecap="round">
        {colors.map((c, i) => (
          <path key={c} d={`M${40 + i * 16} 300 a${160 - i * 16} ${160 - i * 16} 0 0 1 ${320 - i * 32} 0`} stroke={c} strokeWidth="15" />
        ))}
      </g>
      <g filter="url(#sb-wobble)" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="300" cy="104" r="34" fill="#f2c14e" />
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return (
            <line
              key={i}
              x1={300 + Math.cos(a) * 46}
              y1={104 + Math.sin(a) * 46}
              x2={300 + Math.cos(a) * 62}
              y2={104 + Math.sin(a) * 62}
            />
          );
        })}
        <path d="M60 150 a26 26 0 0 1 20 -42 a36 36 0 0 1 66 -4 a28 28 0 0 1 22 48 z" fill="#fffdf6" />
        <ellipse cx="110" cy="352" rx="70" ry="14" fill="#9cc9e8" />
        <ellipse cx="290" cy="362" rx="46" ry="10" fill="#9cc9e8" />
      </g>
      <g transform="translate(160 196) scale(1.35) rotate(-8)">
        <BeeGlyph />
      </g>
    </svg>
  );
}

/** Inside cover: a honeycomb doodle frame around the bee. */
export function CoverBee() {
  return (
    <svg viewBox="0 0 220 200" aria-hidden>
      <ellipse cx="110" cy="104" rx="96" ry="80" fill="#f2c14e" opacity="0.4" filter="url(#sb-wash)" />
      <g transform="translate(46 50) scale(1.8)">
        <BeeGlyph />
      </g>
    </svg>
  );
}

/** A small pencil for the rules page. */
export function Pencil() {
  return (
    <svg viewBox="0 0 220 40" aria-hidden>
      <g filter="url(#sb-wobble)" stroke={INK} strokeWidth="4" strokeLinejoin="round">
        <path d="M30 8 H180 V32 H30 Z" fill="#f2c14e" />
        <path d="M180 8 H204 V32 H180 Z" fill="#c8577e" />
        <path d="M30 8 L6 20 L30 32 Z" fill="#f7d9a8" />
        <path d="M6 20 L14 16 L14 24 Z" fill={INK} />
      </g>
    </svg>
  );
}
