import { BeeGlyph } from "./BeeGlyph";

/** Maybee's mascot: a round, smiling bee. Wings flap; the body can float. */
export function Bee({
  size = 44,
  className = "",
  floating = false,
}: {
  size?: number;
  className?: string;
  floating?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 72 64"
      width={size}
      height={(size * 64) / 72}
      className={`${floating ? "buzz" : ""} ${className}`}
      aria-hidden
    >
      <BeeGlyph />
    </svg>
  );
}
