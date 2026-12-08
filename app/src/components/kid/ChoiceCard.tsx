"use client";

import { useState } from "react";

import { Button, Stepper } from "@/components/ui";
import { backend } from "@/lib/maybee/backend";
import { categoryInfo } from "@/lib/maybee/categories";
import { kidPick, pickedPoints, type ChoiceGroup } from "@/lib/maybee/choices";
import { MaybeeError } from "@/lib/maybee/errors";
import { countdown } from "@/lib/maybee/hooks";
import { useTilt } from "@/lib/maybee/motion";
import { assertCanPredict, estimatePayout } from "@/lib/maybee/rules";
import { positionKey } from "@/lib/maybee/store";
import { Category, type ChildProfile, type Position } from "@/lib/maybee/types";

import type { Refusal } from "./RefusalModal";

/** A "who will…?" family question. Picking an option is a YES on that option's own question. */
export function ChoiceCard({
  group,
  child,
  positions,
  signer,
  now,
  onRefusal,
  featured = false,
}: {
  group: ChoiceGroup;
  child: ChildProfile;
  positions: Record<string, Position>;
  signer: string;
  now: number;
  onRefusal: (r: Refusal) => void;
  featured?: boolean;
}) {
  const info = categoryInfo(Category.Family);
  const tiltRef = useTilt<HTMLElement>(featured ? 1.5 : 3);
  const pick = kidPick(group, positions, child.id, positionKey);
  const [chosen, setChosen] = useState<number | null>(null);
  const [amount, setAmount] = useState(Math.min(5, child.policy.maxStakePerMarket));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const open = now < group.closeTs && group.options.every((o) => o.market.status === "open");
  const selected = pick ?? group.options.find((o) => o.market.id === chosen) ?? null;
  const position = selected ? positions[positionKey(selected.market.id, child.id)] : undefined;
  const existing = position?.amount ?? 0;
  const room = Math.max(1, child.policy.maxStakePerMarket - existing);
  const stake = Math.min(amount, room);
  const payout = selected ? estimatePayout(selected.market, true, stake, existing) : 0;
  const totalPicked = group.options.reduce((sum, o) => sum + pickedPoints(o), 0);

  const place = async () => {
    if (!selected) return;
    setBusy(true);
    setNote(null);
    try {
      assertCanPredict({ child, market: selected.market, existing: position, side: true, amount: stake, ts: now });
      await backend.placePrediction(signer, child.id, selected.market.id, true, stake);
      setNote(`Nice! You picked ${selected.option} with ${stake} points.`);
    } catch (e) {
      if (e instanceof MaybeeError && e.code !== "InvalidInput" && e.code !== "NotAuthorized" && e.code !== "NotFound") {
        onRefusal({ code: e.code, params: e.params, attempt: { amount: stake, existingStake: existing } });
        return;
      }
      setNote(e instanceof Error ? e.message : "Something went wrong. Try again!");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article ref={tiltRef} className={`card lift flex flex-col overflow-hidden ${featured ? "md:col-span-2 xl:col-span-3" : ""}`}>
      <div
        className="flex items-center justify-between gap-2 px-6 pt-5 pb-4"
        style={{ background: `linear-gradient(135deg, ${info.tint} 0%, transparent 80%)` }}
      >
        <span className="inline-flex items-center gap-2 font-display text-[15px] font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/75 text-xl shadow-[0_6px_12px_-8px_rgba(51,38,29,0.6)]">
            👥
          </span>
          {featured ? "This week's family pick" : "Family pick"}
        </span>
        <span className="font-hand shrink-0 rounded-full bg-white/65 px-3 py-0.5 text-lg whitespace-nowrap text-ink-soft">
          {open ? `⏱ ${countdown(group.closeTs, now)}` : "⏳ waiting"}
        </span>
      </div>

      <div className={`flex flex-1 flex-col px-6 pb-6 ${featured ? "md:grid md:grid-cols-[1fr_1.15fr] md:items-start md:gap-10" : ""}`}>
        <div>
          <h3 className={`mt-1 font-display leading-[1.1] font-bold ${featured ? "text-[2.1rem]" : "text-[1.6rem]"}`}>{group.stem}</h3>
          <p className="font-hand mt-1 text-base text-ink-soft">Pick one. A grown-up names the winner.</p>
          {pick && (
            <p className="font-hand mt-3 text-lg text-yes-deep">
              ✓ Your pick: {pick.option} with {positions[positionKey(pick.market.id, child.id)]?.amount} points
            </p>
          )}
          {featured && !pick && open && (
            <p className="font-hand mt-4 text-lg text-ink-soft">
              Think about the week ahead, then back your hunch with a few points. 📚
            </p>
          )}
        </div>

        <div className="mt-4 space-y-2">
          {group.options.map((o) => {
            const share = totalPicked > 0 ? Math.round((pickedPoints(o) / totalPicked) * 100) : 0;
            const isPick = pick?.market.id === o.market.id;
            const isSelected = selected?.market.id === o.market.id;
            return (
              <button
                key={o.market.id}
                type="button"
                disabled={!open || (!!pick && !isPick)}
                onClick={() => setChosen(o.market.id)}
                className={`relative w-full overflow-hidden rounded-2xl px-4 py-3 text-left transition duration-300 disabled:cursor-not-allowed ${
                  isSelected
                    ? "bg-white shadow-[var(--shadow-soft)] ring-2 ring-[rgba(60,117,71,0.45)]"
                    : "bg-white/55 ring-1 ring-[var(--edge)] hover:-translate-y-0.5 hover:bg-white/85 disabled:opacity-55 disabled:hover:translate-y-0"
                }`}
              >
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 bg-[rgba(108,185,121,0.2)] transition-[width] duration-700"
                  style={{ width: `${share}%` }}
                />
                <span className="relative flex items-center justify-between gap-3">
                  <span className="font-display text-lg font-bold">
                    {isPick ? "✓ " : ""}
                    {o.option}
                  </span>
                  <span className="font-hand shrink-0 text-base text-ink-soft">
                    {totalPicked > 0 ? `${share}% of the points` : "no picks yet"}
                  </span>
                </span>
              </button>
            );
          })}

          {open && selected && (
            <div className="pop panel mt-3 space-y-3 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-hand text-lg text-ink-soft">How many points?</span>
                <Stepper value={stake} min={1} max={room} onChange={setAmount} />
              </div>
              <p className="font-hand text-center text-xl">
                If it&apos;s {selected.option}, you get about <span className="text-honey-deep">{payout} points</span> 🍯
              </p>
              <Button tone="yes" className="w-full" disabled={busy} onClick={place}>
                {busy ? "Saving…" : `${pick ? "Add to" : "Pick"} ${selected.option} with ${stake}`}
              </Button>
            </div>
          )}
          {note && <p className="font-hand mt-2 text-center text-lg text-grape-deep">{note}</p>}
        </div>
      </div>
    </article>
  );
}
