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
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold ${className}`}>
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
      className={`relative h-9 w-16 shrink-0 rounded-full border-2 transition ${
        checked ? "border-yes-deep bg-yes" : "border-line-strong bg-line"
      } disabled:opacity-50`}
    >
      <span
        className={`absolute top-1/2 h-7 w-7 -translate-y-1/2 rounded-full bg-white shadow transition-all ${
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
    <div className="inline-flex items-center gap-2 rounded-2xl border-2 border-line-strong bg-white p-1">
      <button
        type="button"
        aria-label="Less"
        onClick={() => onChange(clamp(value - step))}
        disabled={value <= min}
        className="h-10 w-10 rounded-xl bg-honey-soft font-display text-2xl font-extrabold text-ink disabled:opacity-40"
      >
        −
      </button>
      <span className="min-w-16 text-center font-display text-2xl font-extrabold tabular-nums">
        {value}
        {suffix && <span className="ml-1 text-sm text-muted">{suffix}</span>}
      </span>
      <button
        type="button"
        aria-label="More"
        onClick={() => onChange(clamp(value + step))}
        disabled={value >= max}
        className="h-10 w-10 rounded-xl bg-honey-soft font-display text-2xl font-extrabold text-ink disabled:opacity-40"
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
    <div className="rounded-2xl bg-cream px-4 py-3">
      <div className="text-xs font-extrabold uppercase tracking-wider text-muted">{label}</div>
      <div className="font-display text-2xl font-extrabold">{value}</div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function EmptyState({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-line-strong bg-white/60 px-6 py-10 text-center">
      <div className="text-4xl">{emoji}</div>
      <div className="mt-2 font-display text-xl font-extrabold">{title}</div>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">{body}</p>
    </div>
  );
}
