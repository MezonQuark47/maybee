"use client";

import { Keypair } from "@solana/web3.js";
import { useSyncExternalStore } from "react";

// "Try without a wallet": a throwaway devnet parent key kept in this browser.
// On devnet the server funds it with a little test SOL (see /api/fund), so
// every parent action is still a real, signed transaction.

const KEY = "maybee:demoParent:v2";
const listeners = new Set<() => void>();
let cached: { raw: string | null; keypair: Keypair | null } = { raw: null, keypair: null };

const readRaw = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const getDemoParentKeypair = (): Keypair | null => {
  const raw = readRaw();
  if (raw !== cached.raw) {
    let keypair: Keypair | null = null;
    try {
      keypair = raw ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw))) : null;
    } catch {
      keypair = null;
    }
    cached = { raw, keypair };
  }
  return cached.keypair;
};

const notify = () => listeners.forEach((l) => l());

/** Asks the server to send devnet SOL for fees. Resolves to an error message, if any. */
export const fundDemoParent = async (address: string): Promise<string | null> => {
  try {
    const res = await fetch("/api/fund", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address }),
    });
    if (res.ok) return null;
    const body = await res.json().catch(() => ({}));
    return body.error ?? "Could not get test SOL right now";
  } catch {
    return "Could not reach the funding service";
  }
};

export const startDemoParent = async () => {
  const keypair = Keypair.generate();
  try {
    localStorage.setItem(KEY, JSON.stringify(Array.from(keypair.secretKey)));
  } catch {
    /* ignore */
  }
  notify();
  return fundDemoParent(keypair.publicKey.toBase58());
};

export const leaveDemoParent = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  notify();
};

/** Public key of the demo parent, or null. */
export const useDemoParent = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => getDemoParentKeypair()?.publicKey.toBase58() ?? null,
    () => null
  );
