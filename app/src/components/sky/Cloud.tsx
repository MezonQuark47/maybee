export const CLOUD_PATH =
  "M24 72 C8 72 4 50 20 44 C14 26 38 14 52 24 C58 8 86 4 98 20 C110 10 134 16 134 36 C150 36 156 58 142 68 C138 71 134 72 128 72 Z";

/** A puffy cloud (160 x 80). */
export function Cloud({ className = "", fill = "white" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 160 80" className={className} aria-hidden>
      <path d={CLOUD_PATH} fill={fill} />
    </svg>
  );
}
