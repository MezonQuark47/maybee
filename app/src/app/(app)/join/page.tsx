"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";

import { Bee } from "@/components/Bee";
import { PinPad } from "@/components/kid/PinPad";
import { PinLockedError, useKidSession } from "@/components/providers/KidSession";
import { Card } from "@/components/ui";
import { parseInviteFragment, type InvitePayload } from "@/lib/maybee/crypto";
import { Loading } from "@/components/Loading";
import { useHydrated, useLoaded, useMaybee } from "@/lib/maybee/hooks";
import { avatarEmoji } from "@/lib/maybee/policy";

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

const pinMessage = (e: unknown) => {
  if (e instanceof PinLockedError) {
    const wait = e.seconds < 60 ? `${e.seconds} seconds` : `${Math.ceil(e.seconds / 60)} minutes`;
    return `Too many tries! Take a little break and try again in ${wait}.`;
  }
  if (e instanceof Error && e.message === "Revoked") return "This invite was replaced by a newer one. Ask your parent.";
  return "Oops, that PIN didn't work. Try again!";
};

export default function JoinPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const session = useKidSession();
  const state = useMaybee();
  const loaded = useLoaded();
  const kids = session.kids.filter((k) => !!state.children[k.childId]);
  // The invite travels in the URL #fragment, which never reaches a server.
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => "");
  const invite = useMemo<InvitePayload | null>(() => parseInviteFragment(hash), [hash]);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = () => {
    // Drop the invite from the address bar and history.
    window.history.replaceState(null, "", "/join");
    router.push("/kid");
  };

  const submit = async (pin: string) => {
    setBusy(true);
    setError(null);
    try {
      if (invite) {
        await session.importInvite(invite, pin);
      } else if (chosen) {
        await session.unlock(chosen, pin);
      }
      finish();
    } catch (e) {
      setError(pinMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!hydrated || !session.ready) return <div className="h-64" />;
  if (!invite && !loaded) return <Loading />;

  // 1. Arriving with an invite link.
  if (invite) {
    return (
      <Card className="rise mx-auto mt-6 max-w-lg p-10 text-center">
        <div className="text-7xl">{avatarEmoji(invite.avatarId)}</div>
        <h1 className="mt-3 font-display text-4xl font-bold">Hi, {invite.nickname}!</h1>
        <p className="mt-1 text-ink-soft">Your parent made you a Maybee account. Type your secret PIN to open it.</p>
        <div className="mt-8">
          <PinPad onSubmit={submit} busy={busy} error={error} />
        </div>
      </Card>
    );
  }

  // 2. Returning on this device.
  if (kids.length > 0) {
    const pick = chosen ?? (kids.length === 1 ? kids[0].childId : null);
    const kid = kids.find((k) => k.childId === pick);
    return (
      <Card className="rise mx-auto mt-6 max-w-lg p-10 text-center">
        {kid ? (
          <>
            <div className="text-7xl">{avatarEmoji(kid.payload.avatarId)}</div>
            <h1 className="mt-3 font-display text-4xl font-bold">Welcome back, {kid.payload.nickname}!</h1>
            <p className="mt-1 text-ink-soft">Type your PIN to start.</p>
            <div className="mt-8">
              <PinPad
                onSubmit={(pin) => {
                  setChosen(kid.childId);
                  void (async () => {
                    setBusy(true);
                    setError(null);
                    try {
                      await session.unlock(kid.childId, pin);
                      finish();
                    } catch (e) {
                      setError(pinMessage(e));
                    } finally {
                      setBusy(false);
                    }
                  })();
                }}
                busy={busy}
                error={error}
              />
            </div>
            {kids.length > 1 && (
              <button type="button" className="mt-6 text-sm font-bold text-grape" onClick={() => setChosen(null)}>
                Not you? Pick another kid
              </button>
            )}
          </>
        ) : (
          <>
            <h1 className="font-display text-4xl font-bold">Who&apos;s playing?</h1>
            <div className="mt-6 grid grid-cols-2 gap-4">
              {kids.map((k) => (
                <button
                  key={k.childId}
                  type="button"
                  onClick={() => setChosen(k.childId)}
                  className="card flex flex-col items-center p-5 transition hover:-translate-y-1"
                >
                  <span className="text-5xl">{avatarEmoji(k.payload.avatarId)}</span>
                  <span className="mt-2 font-display text-xl font-bold">{k.payload.nickname}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </Card>
    );
  }

  // 3. No invite, nothing stored.
  return (
    <Card className="rise mx-auto mt-6 max-w-lg p-10 text-center">
      <Bee size={96} floating className="mx-auto" />
      <h1 className="mt-4 font-display text-4xl font-bold">Ask your parent for an invite</h1>
      <p className="mt-2 text-ink-soft">
        Kids join Maybee with an invite link or QR code from a parent, plus a secret PIN. There&apos;s no sign-up for
        kids.
      </p>
    </Card>
  );
}
