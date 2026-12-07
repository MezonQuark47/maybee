"use client";

import { useState } from "react";

import { Button, Modal } from "@/components/ui";
import { kidMessage, REASONS, type MaybeeError } from "@/lib/maybee/errors";
import { backend } from "@/lib/maybee/backend";
import { LimitKind, type ChildProfile } from "@/lib/maybee/types";

export interface Refusal {
  code: MaybeeError["code"];
  params: MaybeeError["params"];
  /** What the kid was trying to do, used to size the request. */
  attempt?: { amount?: number; existingStake?: number };
}

/** The value to request from the parent for a given refusal. */
const requestedValue = (kind: LimitKind, child: ChildProfile, r: Refusal) => {
  const p = child.policy;
  switch (kind) {
    case LimitKind.EnableCategory:
      return r.params.category ?? 0;
    case LimitKind.MaxStake:
      return Math.max(p.maxStakePerMarket + 5, (r.attempt?.amount ?? 0) + (r.attempt?.existingStake ?? 0));
    case LimitKind.WeeklyLossCap:
      return Math.ceil((p.weeklyLossCap + Math.max(10, r.attempt?.amount ?? 10)) / 10) * 10;
    case LimitKind.MaxOpenPositions:
      return p.maxOpenPositions + 1;
    case LimitKind.EndCooldown:
      return 0;
    case LimitKind.ExtendHours:
      return Math.min(24, p.allowedHoursEnd + 1);
  }
};

export function RefusalModal({
  refusal,
  child,
  signer,
  onClose,
}: {
  refusal: Refusal | null;
  child: ChildProfile;
  signer: string;
  onClose: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState(false);

  const close = () => {
    setAsking(false);
    setSent(false);
    onClose();
  };

  if (!refusal) return null;
  const msg = kidMessage(refusal.code, refusal.params, child.policy.utcOffsetMinutes);

  return (
    <Modal open onClose={close}>
      {sent ? (
        <div className="text-center">
          <div className="text-6xl">💌</div>
          <h3 className="mt-2 font-display text-3xl font-bold">Sent!</h3>
          <p className="mt-1 text-ink-soft">Your parent will see your request. Good things come to those who wait!</p>
          <Button className="mt-6" onClick={close}>
            Yay, OK
          </Button>
        </div>
      ) : asking && msg.ask ? (
        <div>
          <h3 className="font-display text-2xl font-bold">Why do you want this?</h3>
          <p className="text-sm text-ink-soft">Pick one, then we&apos;ll send it to your parent.</p>
          <div className="mt-4 grid gap-2">
            {REASONS.map((reason, i) => (
              <button
                key={reason}
                type="button"
                onClick={async () => {
                  const kind = msg.ask!.kind;
                  await backend.requestLimitChange(signer, child.id, kind, requestedValue(kind, child, refusal), i);
                  setSent(true);
                }}
                className="font-hand rounded-2xl bg-white/70 px-4 py-2.5 text-left text-xl shadow-[inset_0_0_0_1.5px_rgba(51,38,29,0.1)] transition duration-300 hover:-translate-y-0.5 hover:bg-grape-soft hover:shadow-[var(--shadow-soft)]"
              >
                {reason}
              </button>
            ))}
          </div>
          <Button tone="ghost" className="mt-4" onClick={() => setAsking(false)}>
            Back
          </Button>
        </div>
      ) : (
        <div className="text-center">
          <div className="text-6xl">{msg.emoji}</div>
          <h3 className="mt-2 font-display text-3xl font-bold">{msg.title}</h3>
          <p className="mt-1 text-lg text-ink-soft">{msg.body}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button tone="ghost" onClick={close}>
              OK
            </Button>
            {msg.ask && (
              <Button tone="grape" onClick={() => setAsking(true)}>
                Ask my parent 💌
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
