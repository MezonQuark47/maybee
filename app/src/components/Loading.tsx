import { Bee } from "./Bee";

export function Loading({ label = "Turning the pages… (reading Solana devnet)" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-ink-soft">
      <Bee size={72} floating />
      <p className="font-hand text-2xl">{label}</p>
    </div>
  );
}
