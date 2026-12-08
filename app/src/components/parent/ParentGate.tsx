"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";

import { Bee } from "@/components/Bee";
import { Loading } from "@/components/Loading";
import { Button, Card } from "@/components/ui";
import { backend, NETWORK } from "@/lib/maybee/backend";
import { fundDemoParent, leaveDemoParent, startDemoParent, useDemoParent } from "@/lib/maybee/demoParent";
import { useHydrated, useLoaded, useMaybee } from "@/lib/maybee/hooks";

export const WalletButton = dynamic(
  () => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false }
);

/**
 * Header control for parents. With the wallet-less test key it says so, instead of a
 * "Select Wallet" button that makes it look as if nobody is signed in. Connecting a wallet
 * takes over without forgetting the test key.
 */
export function ParentKeyButton() {
  const { publicKey } = useWallet();
  const demo = useDemoParent();
  const { setVisible } = useWalletModal();
  if (publicKey || !demo) return <WalletButton />;
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white/75 py-1.5 pr-1.5 pl-4 text-sm font-bold shadow-[inset_0_0_0_1px_rgba(51,38,29,0.1)]">
      🧪 Test parent · devnet
      <button
        type="button"
        onClick={() => setVisible(true)}
        className="rounded-full bg-gradient-to-b from-[#548c7a] to-[#3d6a5c] px-3 py-1 text-xs text-[#fbf0d4] transition hover:brightness-110"
      >
        Use my wallet
      </button>
    </span>
  );
}

/** The connected wallet, or the wallet-less demo parent key when no wallet is connected. */
export const useParentKey = () => {
  const { publicKey } = useWallet();
  const demo = useDemoParent();
  return publicKey?.toBase58() ?? demo;
};

/** Renders children only for a connected (or demo), registered parent. */
export function ParentGate({ children }: { children: (parent: string) => ReactNode }) {
  const hydrated = useHydrated();
  const parent = useParentKey();
  const { publicKey } = useWallet();
  const state = useMaybee();
  const loaded = useLoaded();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!hydrated) return <div className="h-64" />;

  if (!parent) {
    return (
      <Card className="mx-auto mt-10 max-w-xl p-10 text-center">
        <Bee size={84} floating className="mx-auto" />
        <h1 className="mt-4 font-display text-4xl font-bold">Hi, grown-up!</h1>
        <p className="mt-2 text-ink-soft">
          Connect Solflare or Phantom (set to <strong>devnet</strong>) to create your kids&apos; accounts and set
          their rules.
        </p>
        <div className="mt-6 flex justify-center">
          <WalletButton />
        </div>
        <p className="mt-6 text-xs text-muted">Your wallet is only used to sign your own parent actions.</p>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setProblem(await startDemoParent());
            setBusy(false);
          }}
          className="mt-4 text-sm font-bold text-grape underline-offset-4 hover:underline disabled:opacity-60"
        >
          {busy
            ? "Getting test SOL…"
            : NETWORK === "devnet"
              ? "No wallet handy? Try it on devnet without one"
              : "No wallet handy? Try the local demo"}
        </button>
        <p className="mx-auto mt-2 max-w-sm text-xs text-muted">
          The test key stays in this browser. On a device your kids also use, connect a wallet, so only you can change
          their rules.
        </p>
      </Card>
    );
  }

  if (!loaded) return <Loading />;

  if (!state.parents[parent]) {
    const usingDemoKey = !publicKey;
    return (
      <Card className="mx-auto mt-10 max-w-xl p-10 text-center">
        <div className="text-5xl">🏡</div>
        <h1 className="mt-3 font-display text-4xl font-bold">Set up your family</h1>
        <p className="mt-2 text-ink-soft">
          This creates your parent profile on Solana devnet. After that you can add up to 8 kids, each with their own
          rules.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setProblem(null);
              try {
                await backend.registerParent(parent);
              } catch (e) {
                setProblem(e instanceof Error ? e.message : "Could not create the profile");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Creating…" : "Create my family profile"}
          </Button>
          {!usingDemoKey && <WalletButton />}
        </div>
        {problem && (
          <div className="mt-4 rounded-2xl bg-no-soft px-4 py-3 text-sm font-bold text-no-deep">
            {problem}
            {usingDemoKey && NETWORK === "devnet" && (
              <button
                type="button"
                className="ml-2 underline"
                onClick={async () => setProblem(await fundDemoParent(parent))}
              >
                Get test SOL again
              </button>
            )}
          </div>
        )}
        {usingDemoKey && (
          <button type="button" className="mt-4 text-xs font-bold text-muted underline" onClick={leaveDemoParent}>
            Use a real wallet instead
          </button>
        )}
      </Card>
    );
  }

  return <>{children(parent)}</>;
}
