"use client";

import type { Keypair } from "@solana/web3.js";
import { get, set } from "idb-keyval";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { decryptChildKey, type InvitePayload } from "@/lib/maybee/crypto";

/** Only the PIN-encrypted invite payload is stored; the plain key lives in memory. */
interface StoredKid {
  childId: string;
  payload: InvitePayload;
  addedAt: number;
}

interface KidSessionValue {
  ready: boolean;
  kids: StoredKid[];
  active: { childId: string; signer: Keypair } | null;
  importInvite: (payload: InvitePayload, pin: string) => Promise<void>;
  unlock: (childId: string, pin: string) => Promise<void>;
  lock: () => void;
  forget: (childId: string) => Promise<void>;
}

const IDB_KEY = "maybee:kids";

// A sibling guessing PINs: after 5 wrong tries the pad waits 30 s, doubling up to 15 minutes.
// Kept per kid in localStorage, so reloading the page does not reset it.
const GUARD_KEY = "maybee:pinGuard";
const FREE_TRIES = 5;
type Guard = Record<string, { fails: number; until: number }>;

const readGuard = (): Guard => {
  try {
    return JSON.parse(localStorage.getItem(GUARD_KEY) ?? "{}") as Guard;
  } catch {
    return {};
  }
};
const writeGuard = (guard: Guard) => {
  try {
    localStorage.setItem(GUARD_KEY, JSON.stringify(guard));
  } catch {
    /* private mode: no lockout memory */
  }
};

export class PinLockedError extends Error {
  constructor(public seconds: number) {
    super("PinLocked");
  }
}

const withPinGuard = async <T,>(childId: string, attempt: () => Promise<T>): Promise<T> => {
  const guard = readGuard();
  const entry = guard[childId] ?? { fails: 0, until: 0 };
  const wait = Math.ceil((entry.until - Date.now()) / 1000);
  if (wait > 0) throw new PinLockedError(wait);
  try {
    const result = await attempt();
    delete guard[childId];
    writeGuard(guard);
    return result;
  } catch (e) {
    if (e instanceof Error && e.message === "WrongPin") {
      const fails = entry.fails + 1;
      const until = fails >= FREE_TRIES ? Date.now() + Math.min(30_000 * 2 ** (fails - FREE_TRIES), 15 * 60_000) : 0;
      guard[childId] = { fails, until };
      writeGuard(guard);
    }
    throw e;
  }
};

const KidSessionContext = createContext<KidSessionValue | null>(null);

export function KidSessionProvider({ children }: { children: ReactNode }) {
  const [kids, setKids] = useState<StoredKid[]>([]);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState<KidSessionValue["active"]>(null);

  useEffect(() => {
    get<StoredKid[]>(IDB_KEY)
      .then((stored) => setKids(stored ?? []))
      .catch(() => setKids([]))
      .finally(() => setReady(true));
  }, []);

  const save = useCallback(async (next: StoredKid[]) => {
    setKids(next);
    await set(IDB_KEY, next);
  }, []);

  const importInvite = useCallback(
    async (payload: InvitePayload, pin: string) => {
      const signer = await withPinGuard(payload.child, () => decryptChildKey(payload, pin));
      const rest = kids.filter((k) => k.childId !== payload.child);
      await save([{ childId: payload.child, payload, addedAt: Date.now() }, ...rest]);
      setActive({ childId: payload.child, signer });
    },
    [kids, save]
  );

  const unlock = useCallback(
    async (childId: string, pin: string) => {
      const stored = kids.find((k) => k.childId === childId);
      if (!stored) throw new Error("NotFound");
      const signer = await withPinGuard(childId, () => decryptChildKey(stored.payload, pin));
      setActive({ childId, signer });
    },
    [kids]
  );

  const lock = useCallback(() => setActive(null), []);

  const forget = useCallback(
    async (childId: string) => {
      if (active?.childId === childId) setActive(null);
      await save(kids.filter((k) => k.childId !== childId));
    },
    [active, kids, save]
  );

  const value = useMemo(
    () => ({ ready, kids, active, importInvite, unlock, lock, forget }),
    [ready, kids, active, importInvite, unlock, lock, forget]
  );

  return <KidSessionContext.Provider value={value}>{children}</KidSessionContext.Provider>;
}

export const useKidSession = () => {
  const ctx = useContext(KidSessionContext);
  if (!ctx) throw new Error("useKidSession must be used inside KidSessionProvider");
  return ctx;
};
