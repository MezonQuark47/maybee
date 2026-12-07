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
      const signer = await decryptChildKey(payload, pin);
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
      const signer = await decryptChildKey(stored.payload, pin);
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
