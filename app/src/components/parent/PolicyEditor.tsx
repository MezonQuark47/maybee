"use client";

import { Stepper, Toggle } from "@/components/ui";
import { CATEGORIES, isAllowed, withCategory } from "@/lib/maybee/categories";
import type { Policy } from "@/lib/maybee/types";

const pad = (n: number) => String(n).padStart(2, "0");

function Row({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 panel px-5 py-4">
      <div className="min-w-48 flex-1">
        <div className="font-display text-lg font-bold">{title}</div>
        <div className="text-sm text-ink-soft">{hint}</div>
      </div>
      {children}
    </div>
  );
}

export function TopicToggles({ policy, onChange }: { policy: Policy; onChange: (p: Policy) => void }) {
  return (
    <div className="grid gap-3">
      {CATEGORIES.map((c) => {
        const on = isAllowed(policy.allowedCategories, c.id);
        return (
          <label
            key={c.id}
            className={`flex cursor-pointer items-center gap-4 rounded-2xl px-4 py-3 transition duration-300 ${
              on
                ? "bg-white/85 shadow-[var(--shadow-soft)] ring-1 ring-[rgba(60,117,71,0.22)]"
                : "bg-white/35 opacity-75 ring-1 ring-[var(--edge)] hover:opacity-100"
            }`}
          >
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-[inset_0_0_0_1px_rgba(51,38,29,0.08)]"
              style={{ background: c.tint }}
            >
              {c.emoji}
            </span>
            <span className="flex-1">
              <span className="block font-display text-lg leading-tight font-bold">{c.name}</span>
              <span className="block text-xs text-ink-soft">{c.parentHint}</span>
            </span>
            <Toggle
              checked={on}
              label={`${c.name} questions`}
              onChange={(next) =>
                onChange({ ...policy, allowedCategories: withCategory(policy.allowedCategories, c.id, next) })
              }
            />
          </label>
        );
      })}
    </div>
  );
}

const zoneLabel = (minutes: number) => {
  const abs = Math.abs(minutes);
  const rest = abs % 60 ? `:${String(abs % 60).padStart(2, "0")}` : "";
  return `UTC${minutes < 0 ? "-" : "+"}${Math.floor(abs / 60)}${rest}`;
};

const hoursHint = (p: Policy) => {
  const start = p.allowedHoursStart;
  const end = p.allowedHoursEnd;
  if (start === end || (start === 0 && end === 24)) return "Guesses are allowed all day.";
  const night = start > end ? ", through the night" : "";
  return `Guesses are allowed from ${pad(start)}:00 to ${pad(end)}:00${night} (${zoneLabel(p.utcOffsetMinutes)}).`;
};

export function LimitEditor({ policy, onChange }: { policy: Policy; onChange: (p: Policy) => void }) {
  const set = (patch: Partial<Policy>) => onChange({ ...policy, ...patch });
  return (
    <div className="grid gap-3">
      <Row title="Points per question" hint="The most your child can put on one question.">
        <Stepper value={policy.maxStakePerMarket} min={1} max={500} step={5} onChange={(v) => set({ maxStakePerMarket: v })} />
      </Row>
      <Row title="Weekly limit" hint="Points at risk plus points lost in one week.">
        <Stepper value={policy.weeklyLossCap} min={10} max={2000} step={10} onChange={(v) => set({ weeklyLossCap: v })} />
      </Row>
      <Row title="Guesses at once" hint="How many open predictions they can have.">
        <Stepper value={policy.maxOpenPositions} min={1} max={20} onChange={(v) => set({ maxOpenPositions: v })} />
      </Row>
      <Row title="Break after losses" hint="This many losses in a row starts a short break.">
        <Stepper value={policy.cooldownAfterLosses} min={1} max={10} onChange={(v) => set({ cooldownAfterLosses: v })} />
      </Row>
      <Row title="Break length" hint="How long the break lasts.">
        <Stepper
          value={Math.round(policy.cooldownSeconds / 3_600)}
          min={1}
          max={72}
          suffix="h"
          onChange={(v) => set({ cooldownSeconds: v * 3_600 })}
        />
      </Row>
      <Row
        title="Play hours"
        hint={hoursHint(policy)}
      >
        <div className="flex items-center gap-2">
          <Stepper value={policy.allowedHoursStart} min={0} max={23} onChange={(v) => set({ allowedHoursStart: v })} />
          <span className="font-bold text-muted">to</span>
          <Stepper value={policy.allowedHoursEnd} min={1} max={24} onChange={(v) => set({ allowedHoursEnd: v })} />
        </div>
      </Row>
      <Row title="Weekly allowance" hint="Points your child can claim once every 7 days.">
        <Stepper value={policy.weeklyAllowance} min={0} max={1000} step={10} onChange={(v) => set({ weeklyAllowance: v })} />
      </Row>
      <Row title="Missed goal refund" hint="Share of the stake returned when a personal goal isn't reached.">
        <Stepper
          value={policy.refundOnFailBps / 100}
          min={0}
          max={100}
          step={10}
          suffix="%"
          onChange={(v) => set({ refundOnFailBps: v * 100 })}
        />
      </Row>
    </div>
  );
}
