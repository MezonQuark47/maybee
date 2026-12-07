"use client";

import { useAnchorWallet } from "@solana/wallet-adapter-react";
import { useEffect, useState } from "react";

import { useKidSession } from "@/components/providers/KidSession";
import { backend, NETWORK } from "@/lib/maybee/backend";
import { explorerTx, keypairWallet, onTxEvent, type SignerWallet, type TxEvent } from "@/lib/maybee/chain/client";
import { getDemoParentKeypair, useDemoParent } from "@/lib/maybee/demoParent";

/** Hands the current signers to the backend: the parent wallet (or demo key) and the unlocked kid key. */
export function ChainSigners() {
  const wallet = useAnchorWallet();
  const demo = useDemoParent();
  const { active } = useKidSession();

  useEffect(() => {
    if (wallet) {
      backend.setParentSigner(wallet as SignerWallet);
      return;
    }
    const keypair = getDemoParentKeypair();
    backend.setParentSigner(keypair ? keypairWallet(keypair) : null);
  }, [wallet, demo]);

  useEffect(() => {
    backend.setKidSigner(active ? keypairWallet(active.signer) : null);
  }, [active]);

  return null;
}

/** Shows each devnet transaction: sending, confirmed (with an explorer link) or failed. */
export function TxToaster() {
  const [event, setEvent] = useState<TxEvent | null>(null);

  useEffect(() => {
    let hide: ReturnType<typeof setTimeout> | undefined;
    const off = onTxEvent((e) => {
      setEvent(e);
      clearTimeout(hide);
      if (e.kind !== "pending") hide = setTimeout(() => setEvent(null), e.kind === "failed" ? 8_000 : 6_000);
    });
    const onRejection = (e: PromiseRejectionEvent) => {
      if (e.reason?.name === "MaybeeError") e.preventDefault();
    };
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      off();
      clearTimeout(hide);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  if (NETWORK !== "devnet" || !event) return null;
  return (
    <div className="pop fixed right-6 bottom-6 z-50 max-w-sm rounded-2xl border-2 border-line-strong bg-paper px-5 py-4 text-sm font-bold shadow-xl">
      {event.kind === "pending" && (
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 animate-ping rounded-full bg-honey" /> Sending to Solana devnet…
        </span>
      )}
      {event.kind === "confirmed" && (
        <span>
          ✅ Confirmed on devnet ·{" "}
          <a className="text-grape underline" href={explorerTx(event.signature)} target="_blank" rel="noreferrer">
            view transaction
          </a>
        </span>
      )}
      {event.kind === "failed" && <span className="text-no-deep">⚠️ {event.message}</span>}
    </div>
  );
}
