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
      <g stroke="#2b2148" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <ellipse className="wing" cx="28" cy="17" rx="9" ry="12" fill="#eaf6ff" />
        <ellipse className="wing" cx="41" cy="15" rx="8" ry="11" fill="#f4fbff" />
        <path d="M49 22c2-6 5-9 9-10M54 25c4-4 8-5 11-4" fill="none" />
        <circle cx="58.5" cy="11.5" r="2.4" fill="#2b2148" />
        <circle cx="65.5" cy="21.5" r="2.4" fill="#2b2148" />
        <path d="M8 37l-6 2 6 3" fill="#2b2148" />
        <ellipse cx="33" cy="38" rx="25" ry="19" fill="#ffc53d" />
        <path d="M22 21.5c-4 10-4 22 0 33M31 19.2c-3.4 12-3.4 25 0 37.6" fill="none" strokeWidth="5" />
        <circle cx="47" cy="34" r="3.4" fill="#2b2148" stroke="none" />
        <circle cx="48.2" cy="32.8" r="1.1" fill="#fff" stroke="none" />
        <path d="M42 42c2.6 2.6 6.4 2.6 9 0" fill="none" />
      </g>
      <ellipse cx="53.5" cy="40.5" rx="3" ry="2" fill="#ff8f7a" opacity="0.7" />
    </svg>
  );
}
