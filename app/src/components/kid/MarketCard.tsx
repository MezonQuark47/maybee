"use client";

import { useState } from "react";

import { Button, Stepper } from "@/components/ui";
import { categoryInfo } from "@/lib/maybee/categories";
import { MaybeeError } from "@/lib/maybee/errors";
import { countdown } from "@/lib/maybee/hooks";
import { useTilt } from "@/lib/maybee/motion";
import { canCheckResult, checkResult, isAutomatic, missedPriceWindow, returnPoints } from "@/lib/maybee/resolve";
import { assertCanPredict, estimatePayout, yesChance } from "@/lib/maybee/rules";
import { backend } from "@/lib/maybee/backend";
import { sourceLabel } from "@/lib/maybee/templates";
import type { ChildProfile, Market, Position } from "@/lib/maybee/types";

import type { Refusal } from "./RefusalModal";

export function OddsBar({ market }: { market: Market }) {
  const chance = yesChance(market);
  return (
    <div>
      <div className="flex justify-between font-display text-sm font-bold">
        <span className="text-yes-deep">YES {chance}%</span>
        <span className="text-no-deep">NO {100 - chance}%</span>
      </div>
      <div className="odds-track mt-1.5">
        <div className="odds-fill" style={{ width: `${chance}%` }} />
      </div>
    </div>
  );
}

export function MarketCard({
  market,
  child,
  position,
  signer,
  now,
  onRefusal,
}: {
  market: Market;
  child: ChildProfile;
  position: Position | undefined;
  signer: string;
  now: number;
  onRefusal: (r: Refusal) => void;
}) {
  const info = categoryInfo(market.category);
  const tiltRef = useTilt<HTMLElement>(3);
  const [side, setSide] = useState<boolean | null>(position ? position.side : null);
  const [amount, setAmount] = useState(Math.min(5, child.policy.maxStakePerMarket));
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const open = market.status === "open" && now < market.closeTs;
  const existing = position?.amount ?? 0;
  const room = Math.max(1, child.policy.maxStakePerMarket - existing);
  const stake = Math.min(amount, room);
  const payout = side === null ? 0 : estimatePayout(market, side, stake, existing);

  const place = async () => {
    if (side === null) return;
    setBusy(true);
    try {
      assertCanPredict({ child, market, existing: position, side, amount: stake, ts: Math.floor(Date.now() / 1000) });
      await backend.placePrediction(signer, child.id, market.id, side, stake);
      setNote(`Nice! You picked ${side ? "YES" : "NO"} with ${stake} points.`);
    } catch (e) {
      if (e instanceof MaybeeError && e.code !== "InvalidInput" && e.code !== "NotAuthorized" && e.code !== "NotFound") {
        onRefusal({ code: e.code, params: e.params, attempt: { amount: stake, existingStake: existing } });
        return;
      }
      if (e instanceof MaybeeError) setNote(e.message);
      else {
        console.error("[maybee] prediction failed", e);
        setNote("Something went wrong. Try again!");
      }
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    setChecking(true);
    setNote(null);
    try {
      await checkResult(market);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't check yet");
    } finally {
      setChecking(false);
    }
  };

  const giveBack = async () => {
    setChecking(true);
    setNote(null);
    try {
      await returnPoints(market);
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't do that yet");
    } finally {
      setChecking(false);
    }
  };

  return (
    <article ref={tiltRef} className="card lift flex flex-col overflow-hidden">
      <div
        className="flex items-center justify-between gap-2 px-6 pt-5 pb-4"
        style={{ background: `linear-gradient(135deg, ${info.tint} 0%, transparent 80%)` }}
      >
        <span className="inline-flex items-center gap-2 font-display text-[15px] font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/75 text-xl shadow-[0_6px_12px_-8px_rgba(51,38,29,0.6)]">
            {info.emoji}
          </span>
          {info.name}
        </span>
        <span className="font-hand shrink-0 rounded-full bg-white/65 px-3 py-0.5 text-lg whitespace-nowrap text-ink-soft">
          {open ? `⏱ ${countdown(market.closeTs, now)}` : market.status === "open" ? "⏳ waiting" : ""}
        </span>
      </div>
      <div className="flex flex-1 flex-col px-6 pb-6">
      <h3 className="mt-1 font-display text-[1.6rem] leading-[1.1] font-bold">{market.question}</h3>
      <p className="font-hand mt-1 text-base text-ink-soft">{sourceLabel(market.source)}</p>
      <div className="mt-4">
        <OddsBar market={market} />
      </div>

      {position && (
        <p className={`font-hand mt-3 text-lg ${position.side ? "text-yes-deep" : "text-no-deep"}`}>
          ✓ Your guess: {position.side ? "YES" : "NO"} with {position.amount} points
        </p>
      )}

      {open ? (
        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Button
              tone="yes"
              className={`py-4 text-xl ${side === false ? "opacity-40" : ""}`}
              disabled={!!position && !position.side}
              onClick={() => setSide(true)}
            >
              YES
            </Button>
            <Button
              tone="no"
              className={`py-4 text-xl ${side === true ? "opacity-40" : ""}`}
              disabled={!!position && position.side}
              onClick={() => setSide(false)}
            >
              NO
            </Button>
          </div>
          {side !== null && (
            <div className="pop panel space-y-3 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-hand text-lg text-ink-soft">How many points?</span>
                <Stepper value={stake} min={1} max={room} onChange={setAmount} />
              </div>
              <p className="font-hand text-center text-xl">
                If you&apos;re right, you get about <span className="text-honey-deep">{payout} points</span> 🍯
              </p>
              <Button tone={side ? "yes" : "no"} className="w-full" disabled={busy} onClick={place}>
                {busy ? "Saving…" : `${position ? "Add" : "Guess"} ${side ? "YES" : "NO"} with ${stake}`}
              </Button>
            </div>
          )}
        </div>
      ) : market.status === "open" ? (
        <div className="panel mt-5 p-4 text-center">
          {missedPriceWindow(market, now) ? (
            <>
              <p className="font-bold text-ink-soft">Nobody checked the price in time, so this one can&apos;t be settled. Everyone gets their points back.</p>
              <Button tone="grape" className="mt-3" disabled={checking} onClick={giveBack}>
                {checking ? "Saving…" : "↩️ Get the points back"}
              </Button>
            </>
          ) : canCheckResult(market, now) ? (
            <>
              <Button tone="grape" disabled={checking} onClick={check}>
                {checking ? "Checking…" : "🔍 Check result"}
              </Button>
              {market.source.kind === "pyth" && (
                <p className="mt-2 text-xs font-bold text-muted">Settled by Pyth&apos;s live price, read just after the deadline.</p>
              )}
            </>
          ) : isAutomatic(market) ? (
            <p className="font-hand text-lg text-ink-soft">The result can be checked in {countdown(market.resolveAfterTs, now)}.</p>
          ) : (
            <p className="font-hand text-lg text-ink-soft">A grown-up will share the answer soon.</p>
          )}
        </div>
      ) : null}

      {note && <p className="font-hand mt-3 text-center text-lg text-grape-deep">{note}</p>}
      </div>
    </article>
  );
}
