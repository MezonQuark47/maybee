"use client";

import { useEffect, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from "react";

type Tone = "honey" | "yes" | "no" | "grape" | "ghost";

/**
 * When onClick returns a promise (a transaction), the button stays disabled until it settles, so a
 * double click never sends twice. Failures are shown by the transaction toaster or by the caller.
 */
export function Button({
  tone = "honey",
  className = "",
  onClick,
  disabled,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  tone?: Tone;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => unknown;
}) {
  const [pending, setPending] = useState(false);
  const handle = (event: MouseEvent<HTMLButtonElement>) => {
    if (pending) return;
    const result = onClick?.(event);
    if (result instanceof Promise) {
      setPending(true);
      result.catch(() => undefined).finally(() => setPending(false));
    }
  };
  return (
    <button
      type="button"
      className={`btn btn-${tone} ${className}`}
      {...props}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      onClick={handle}
    />
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold shadow-[inset_0_0_0_1px_rgba(51,38,29,0.06)] ${className}`}>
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
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors duration-300 ${
        checked
          ? "bg-gradient-to-b from-[#6cb979] to-[#4a9a59] shadow-[inset_0_1px_2px_rgba(0,0,0,0.18)]"
          : "bg-[rgba(51,38,29,0.12)] shadow-[inset_0_1px_2px_rgba(51,38,29,0.18)]"
      } disabled:opacity-50`}
    >
      <span
        className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow-[0_2px_6px_rgba(51,38,29,0.35)] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          checked ? "left-7" : "left-1"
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
  const clamp = (n: number) => Math.max(min, Math.min(max, step > 1 ? Math.round(n / step) * step : n));
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-white/75 p-1 shadow-[inset_0_0_0_1.5px_rgba(51,38,29,0.1)]">
      <button
        type="button"
        aria-label="Less"
        onClick={() => onChange(clamp(value - step))}
        disabled={value <= min}
        className="h-9 w-9 rounded-full bg-honey-soft font-display text-xl font-bold text-ink transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 hover:bg-honey active:scale-90 disabled:opacity-40"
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
        className="h-9 w-9 rounded-full bg-honey-soft font-display text-xl font-bold text-ink transition duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 hover:bg-honey active:scale-90 disabled:opacity-40"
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
    <div className="panel px-4 py-3">
      <div className="font-hand text-base leading-none text-ink-soft">{label}</div>
      <div className="font-display text-2xl font-bold">{value}</div>
      {hint && <div className="font-hand text-sm text-ink-soft">{hint}</div>}
    </div>
  );
}

export function EmptyState({ emoji, title, body }: { emoji: string; title: string; body: string }) {
  return (
    <div className="surface rounded-[26px] border-2 border-dashed border-[rgba(51,38,29,0.15)] bg-white/45 px-6 py-10 text-center backdrop-blur-sm">
      <div className="text-4xl">{emoji}</div>
      <div className="mt-2 font-display text-xl font-bold">{title}</div>
      <p className="font-hand mx-auto mt-1 max-w-sm text-lg text-ink-soft">{body}</p>
    </div>
  );
}
