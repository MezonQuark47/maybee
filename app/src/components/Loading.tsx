import { Bee } from "./Bee";

export function Loading({ label = "Loading from Solana devnet…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-ink-soft">
      <Bee size={72} floating />
      <p className="font-display text-lg font-extrabold">{label}</p>
    </div>
  );
}
