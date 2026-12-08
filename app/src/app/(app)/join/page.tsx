"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";

import { Bee } from "@/components/Bee";
import { Loading } from "@/components/Loading";
import { PinPad } from "@/components/kid/PinPad";
import { PinLockedError, useKidSession } from "@/components/providers/KidSession";
import { Card } from "@/components/ui";
import { parseInviteFragment, type InvitePayload } from "@/lib/maybee/crypto";
import { useHydrated, useLoaded, useMaybee } from "@/lib/maybee/hooks";
import { demoKids, judgePinFor } from "@/lib/maybee/judge";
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

/** Judge mode: the kid's PIN, shown on purpose while Maybee is being judged. */
function JudgePinNote({ pin, busy, onUse }: { pin: string; busy: boolean; onUse: () => void }) {
  return (
    <div className="sticky-note mx-auto mt-7 max-w-xs -rotate-[0.8deg] rounded-sm px-5 py-4 text-left">
      <div className="font-hand text-xl leading-tight">
        🎟 For judges: the PIN is{" "}
        <span className="font-display text-2xl font-bold tracking-[0.2em] whitespace-nowrap">{pin}</span>
      </div>
      <p className="mt-1 text-xs leading-snug text-ink-soft">
        Kids normally type their own secret PIN. We show it here only while Maybee is being judged.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={onUse}
        className="mt-2 text-sm font-bold text-grape underline-offset-4 hover:underline disabled:opacity-50"
      >
        Type it for me
      </button>
    </div>
  );
}

/** Judge mode: one tap opens a demo kid's invite; the next screen shows the PIN. */
function DemoKids({ hide }: { hide: string[] }) {
  const kids = demoKids().filter((k) => !hide.includes(k.payload.child));
  if (kids.length === 0) return null;
  return (
    <div className="mt-8 border-t border-dashed border-[rgba(51,38,29,0.18)] pt-5">
      <p className="font-hand text-lg text-ink-soft">🎟 Judges: meet a kid from our demo family</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {kids.map((k) => (
          <a key={k.payload.child} href={`#${k.invite}`} className="btn btn-ghost px-4 py-2 text-base">
            {avatarEmoji(k.payload.avatarId)} {k.payload.nickname}
          </a>
        ))}
      </div>
      <p className="mx-auto mt-3 max-w-sm text-xs leading-snug text-muted">
        Little Owl can play any time. Captain Honey keeps play hours (07:00 to 23:00, Istanbul time), so you might meet
        bedtime.
      </p>
    </div>
  );
}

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
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = () => {
    // Drop the invite from the address bar and history.
    window.history.replaceState(null, "", "/join");
    router.push("/kid");
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      finish();
    } catch (e) {
      setError(pinMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const joinWith = (payload: InvitePayload, pin: string) => run(() => session.importInvite(payload, pin));
  const unlockWith = (childId: string, pin: string) => {
    setChosen(childId);
    return run(() => session.unlock(childId, pin));
  };

  if (!hydrated || !session.ready) return <div className="h-64" />;
  if (!invite && !loaded) return <Loading />;

  const stored = kids.map((k) => k.childId);

  // 1. Arriving with an invite link.
  if (invite) {
    const judgePin = judgePinFor(invite.child);
    return (
      <Card className="rise mx-auto mt-6 max-w-lg p-10 text-center">
        <div className="text-7xl">{avatarEmoji(invite.avatarId)}</div>
        <h1 className="mt-3 font-display text-4xl font-bold">Hi, {invite.nickname}!</h1>
        <p className="mt-1 text-ink-soft">Your parent made you a Maybee account. Type your secret PIN to open it.</p>
        <div className="mt-8">
          <PinPad onSubmit={(pin) => void joinWith(invite, pin)} busy={busy} error={error} />
        </div>
        {judgePin && <JudgePinNote pin={judgePin} busy={busy} onUse={() => void joinWith(invite, judgePin)} />}
      </Card>
    );
  }

  // 2. Returning on this device.
  if (kids.length > 0) {
    const pick = choosing ? null : (chosen ?? (kids.length === 1 ? kids[0].childId : null));
    const kid = kids.find((k) => k.childId === pick);
    const judgePin = kid ? judgePinFor(kid.childId) : null;
    const others = kids.length > 1 || demoKids().some((d) => !stored.includes(d.payload.child));
    return (
      <Card className="rise mx-auto mt-6 max-w-lg p-10 text-center">
        {kid ? (
          <>
            <div className="text-7xl">{avatarEmoji(kid.payload.avatarId)}</div>
            <h1 className="mt-3 font-display text-4xl font-bold">Welcome back, {kid.payload.nickname}!</h1>
            <p className="mt-1 text-ink-soft">Type your PIN to start.</p>
            <div className="mt-8">
              <PinPad onSubmit={(pin) => void unlockWith(kid.childId, pin)} busy={busy} error={error} />
            </div>
            {judgePin && <JudgePinNote pin={judgePin} busy={busy} onUse={() => void unlockWith(kid.childId, judgePin)} />}
            {others && (
              <button
                type="button"
                className="mt-6 text-sm font-bold text-grape"
                onClick={() => {
                  setChosen(null);
                  setChoosing(true);
                  setError(null);
                }}
              >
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
                  onClick={() => {
                    setChosen(k.childId);
                    setChoosing(false);
                  }}
                  className="card flex flex-col items-center p-5 transition hover:-translate-y-1"
                >
                  <span className="text-5xl">{avatarEmoji(k.payload.avatarId)}</span>
                  <span className="mt-2 font-display text-xl font-bold">{k.payload.nickname}</span>
                </button>
              ))}
            </div>
            <DemoKids hide={stored} />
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
      <DemoKids hide={stored} />
    </Card>
  );
}
