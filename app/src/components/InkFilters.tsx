/** Shared SVG filters for the picture-book look: soft watercolour washes and hand-drawn lines.
 *  Rendered once in the root layout; referenced as url(#ink-wash) and url(#ink-wobble). */
export function InkFilters() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <filter id="ink-wash" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="16" />
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <filter id="ink-wobble">
          <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="9" />
          <feDisplacementMap in="SourceGraphic" scale="3.5" />
        </filter>
      </defs>
    </svg>
  );
}
