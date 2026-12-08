import { BeeGlyph } from "./BeeGlyph";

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
