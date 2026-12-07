"use client";

import { useEffect, useState } from "react";

/** Big, friendly PIN keypad. Calls onSubmit with 4-6 digits. */
export function PinPad({
  onSubmit,
  busy,
  error,
}: {
  onSubmit: (pin: string) => void;
  busy?: boolean;
  error?: string | null;
}) {
  const [pin, setPin] = useState("");
  const [shake, setShake] = useState(false);
  const [seenError, setSeenError] = useState(error);

  // A new error clears the PIN and shakes the dots (adjusting state on a prop change, no effect needed).
  if (error !== seenError) {
    setSeenError(error);
    if (error) {
      setPin("");
      setShake(true);
    }
  }

  useEffect(() => {
    if (!shake) return;
    const t = setTimeout(() => setShake(false), 500);
    return () => clearTimeout(t);
  }, [shake]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) setPin((p) => (p.length < 6 ? p + e.key : p));
      if (e.key === "Backspace") setPin((p) => p.slice(0, -1));
      if (e.key === "Enter" && pin.length >= 4 && !busy) onSubmit(pin);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pin, onSubmit, busy]);

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"];

  return (
    <div className="mx-auto w-full max-w-xs">
      <div
        className={`flex justify-center gap-3 ${shake ? "animate-[wiggle_0.4s_ease-in-out]" : ""}`}
        style={shake ? { animation: "wiggle 0.4s ease-in-out" } : undefined}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={`h-5 w-5 rounded-full border-2 transition ${
              i < pin.length ? "scale-110 border-honey-deep bg-honey" : "border-line-strong bg-paper"
            } ${i >= 4 && pin.length < 5 && i >= pin.length ? "opacity-40" : ""}`}
          />
        ))}
      </div>
      {error && <p className="mt-3 text-center text-sm font-bold text-no-deep">{error}</p>}
      <div className="mt-6 grid grid-cols-3 gap-3">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            disabled={busy || (k === "✓" && pin.length < 4)}
            onClick={() => {
              if (k === "⌫") setPin((p) => p.slice(0, -1));
              else if (k === "✓") onSubmit(pin);
              else setPin((p) => (p.length < 6 ? p + k : p));
            }}
            className={`btn h-16 text-2xl ${k === "✓" ? "btn-yes" : k === "⌫" ? "btn-ghost" : "btn-ghost"}`}
          >
            {busy && k === "✓" ? "…" : k}
          </button>
        ))}
      </div>
      <style>{`@keyframes wiggle{0%,100%{transform:translateX(0)}20%{transform:translateX(-10px)}40%{transform:translateX(10px)}60%{transform:translateX(-6px)}80%{transform:translateX(6px)}}`}</style>
    </div>
  );
}
