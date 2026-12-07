"use client";

import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";

type Tone = "honey" | "yes" | "no" | "grape" | "ghost";

export function Button({
  tone = "honey",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button type="button" className={`btn btn-${tone} ${className}`} {...props} />;
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border-[1.5px] border-ink/60 px-2 py-0.5 text-xs font-bold ${className}`}>
      {children}
    </span>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-9 w-16 shrink-0 rounded-full border-2 border-ink transition ${
        checked ? "bg-[var(--stamp-yes)]" : "bg-cream"
      } disabled:opacity-50`}
    >
      <span
        className={`absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-2 border-ink bg-paper transition-all ${
          checked ? "left-[calc(100%-1.9rem)]" : "left-0.5"
        }`}
      />
    </button>
  );
}

export function Stepper({
  value,
  onChange,
  min = 1,
  max,
  step = 1,
  suffix,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max: number;
  step?: number;
  suffix?: string;
}) {
  const clamp = (n: number) => Math.max(min, Math.min(max, n));
  return (
    <div className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-paper p-1">
      <button
        type="button"
        aria-label="Less"
        onClick={() => onChange(clamp(value - step))}
        disabled={value <= min}
        className="h-9 w-9 rounded-full bg-honey-soft font-display text-2xl font-bold text-ink disabled:opacity-40"
      >
        −
      </button>
      <span className="min-w-16 text-center font-display text-2xl font-bold tabular-nums">
        {value}
        {suffix && <span className="ml-1 text-sm text-muted">{suffix}</span>}
      </span>
      <button
        type="button"
        aria-label="More"
        onClick={() => onChange(clamp(value + step))}
        disabled={value >= max}
        className="h-9 w-9 rounded-full bg-honey-soft font-display text-2xl font-bold text-ink disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-6 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="card pop w-full max-w-md p-7">{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-line-strong bg-paper px-4 py-3">
      <div className="font-hand text-base leading-none text-ink-soft">{label}</div>
      <div className="font-display text-2xl font-bold">{value}</div>
      {hint && <div className="font-hand text-sm text-ink-soft">{hint}</div>}
    </div>
  );
}

export function EmptyState({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  return (
    <div className="rounded-[18px] border-2 border-dashed border-ink/40 bg-paper/60 px-6 py-10 text-center">
      <div className="text-4xl">{emoji}</div>
      <div className="mt-2 font-display text-xl font-bold">{title}</div>
      <p className="font-hand mx-auto mt-1 max-w-sm text-lg text-ink-soft">{body}</p>
    </div>
  );
}
