"use client";

import { QRCodeSVG } from "qrcode.react";
import { useState, useSyncExternalStore } from "react";

import { Button, Card, Stepper } from "@/components/ui";
import { encryptChildKey, inviteLink, isValidPin, newChildKeypair } from "@/lib/maybee/crypto";
import {
  AVATARS,
  DEFAULT_CHILD_FEE_SOL,
  DEFAULT_POLICY,
  DEFAULT_STARTING_POINTS,
  localOffsetMinutes,
  NICKNAME_MAX,
} from "@/lib/maybee/policy";
import { backend } from "@/lib/maybee/backend";
import { rememberJudgePin } from "@/lib/maybee/judge";
import { shareOrigin } from "@/lib/maybee/site";
import type { Policy } from "@/lib/maybee/types";

import { LimitEditor, TopicToggles } from "./PolicyEditor";

const noopSubscribe = () => () => {};

export function InviteCard({ link, nickname, avatar, onDone }: { link: string; nickname: string; avatar: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <Card className="pop p-8">
      <div className="grid items-center gap-8 md:grid-cols-[auto_1fr]">
        <div className="rounded-3xl bg-white p-4 shadow-[var(--shadow-soft)] ring-1 ring-[var(--edge)]">
          <QRCodeSVG value={link} size={220} level="L" marginSize={1} />
        </div>
        <div>
          <div className="text-4xl">{avatar}</div>
          <h2 className="mt-1 font-display text-3xl font-bold">{nickname}&apos;s invite is ready</h2>
          <p className="mt-2 text-ink-soft">
            Open this link or scan the QR code on your child&apos;s device, then type the PIN together. The link holds
            a key locked with the PIN, and it never reaches any server.
          </p>
          <div className="mt-4 flex gap-2">
            <input readOnly value={link} className="input font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
            <Button
              tone="ghost"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              }}
            >
              {copied ? "Copied ✓" : "Copy"}
            </Button>
          </div>
          {/* The link and QR code are for the kid's device; this opens the invite on the current site. */}
          <a
            href={`/join${new URL(link).hash}`}
            className="mt-2 inline-block text-sm font-bold text-grape underline-offset-4 hover:underline"
          >
            Kid uses this device? Open the invite here →
          </a>
          <p className="mt-3 rounded-2xl bg-honey-soft px-4 py-3 text-sm font-bold">
            ⚠️ This invite is shown only once. If it&apos;s lost, use “New device key” on the child&apos;s page.
          </p>
          <Button className="mt-5" onClick={onDone}>
            Done, I saved it
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function CreateChildWizard({ parent, onClose }: { parent: string; onClose: () => void }) {
  const [nickname, setNickname] = useState("");
  const [avatarId, setAvatarId] = useState(0);
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [points, setPoints] = useState(DEFAULT_STARTING_POINTS);
  const [policy, setPolicy] = useState<Policy>(DEFAULT_POLICY);
  // Play hours follow the parent's own clock (the server render uses the default zone).
  const zone = useSyncExternalStore(noopSubscribe, localOffsetMinutes, () => DEFAULT_POLICY.utcOffsetMinutes);
  const effectivePolicy: Policy = { ...policy, utcOffsetMinutes: zone };
  const [showLimits, setShowLimits] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<string | null>(null);

  const pinOk = isValidPin(pin) && pin === pin2;
  const canSubmit = nickname.trim().length > 0 && pinOk && !busy;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const keypair = newChildKeypair();
      const child = await backend.createChild(parent, {
        nickname: nickname.trim(),
        avatarId,
        childSigner: keypair.publicKey.toBase58(),
        policy: effectivePolicy,
        startingPoints: points,
      });
      const payload = await encryptChildKey(keypair, pin, {
        child: child.id,
        nickname: child.nickname,
        avatarId,
      });
      rememberJudgePin(child.id, pin);
      setInvite(inviteLink(shareOrigin(), payload));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (invite) {
    return <InviteCard link={invite} nickname={nickname} avatar={AVATARS[avatarId]} onDone={onClose} />;
  }

  return (
    <Card className="rise p-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-display text-3xl font-bold">Add a kid</h2>
          <p className="text-ink-soft">A nickname and an animal are all we need. No real names, no photos.</p>
        </div>
        <Button tone="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="space-y-6">
          <div>
            <label className="label" htmlFor="nick">
              Nickname
            </label>
            <input
              id="nick"
              className="input text-lg"
              maxLength={NICKNAME_MAX}
              placeholder="e.g. Captain Honey"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
            />
            <p className="mt-1.5 text-xs font-bold text-no-deep">Please don&apos;t use your child&apos;s real name.</p>
          </div>

          <div>
            <span className="label">Avatar</span>
            <div className="grid grid-cols-6 gap-2">
              {AVATARS.map((a, i) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAvatarId(i)}
                  className={`flex aspect-square items-center justify-center rounded-2xl border-2 text-3xl transition ${
                    avatarId === i ? "scale-105 border-honey-deep bg-honey-soft" : "border-line bg-paper hover:bg-cream"
                  }`}
                  aria-label={`Avatar ${i + 1}`}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="pin">
                PIN (4-6 digits)
              </label>
              <input
                id="pin"
                className="input text-center text-2xl tracking-[0.4em]"
                inputMode="numeric"
                type="password"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              />
            </div>
            <div>
              <label className="label" htmlFor="pin2">
                Repeat PIN
              </label>
              <input
                id="pin2"
                className="input text-center text-2xl tracking-[0.4em]"
                inputMode="numeric"
                type="password"
                maxLength={6}
                value={pin2}
                onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))}
              />
            </div>
          </div>
          {pin2.length > 0 && !pinOk && <p className="text-sm font-bold text-no-deep">The PINs don&apos;t match yet.</p>}

          <div className="flex items-center justify-between panel px-5 py-4">
            <div>
              <div className="font-display text-lg font-bold">Starting points</div>
              <div className="text-sm text-ink-soft">Play points only. They can never be bought or cashed out.</div>
            </div>
            <Stepper value={points} min={0} max={1000} step={10} onChange={setPoints} />
          </div>
        </div>

        <div>
          <span className="label">Topics</span>
          <TopicToggles policy={policy} onChange={setPolicy} />
          <button
            type="button"
            onClick={() => setShowLimits((v) => !v)}
            className="mt-4 text-sm font-bold text-grape underline-offset-4 hover:underline"
          >
            {showLimits ? "Hide limits" : "Adjust limits (points per question, weekly limit, hours…)"}
          </button>
          {showLimits && (
            <div className="mt-3">
              <LimitEditor policy={effectivePolicy} onChange={setPolicy} />
            </div>
          )}
        </div>
      </div>

      {error && <p className="mt-6 rounded-2xl bg-no-soft px-4 py-3 font-bold text-no-deep">{error}</p>}

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Button disabled={!canSubmit} onClick={submit} className="text-lg">
          {busy ? "Creating…" : "Create kid & invite"}
        </Button>
        <span className="text-sm text-muted">
          On devnet this also sends {DEFAULT_CHILD_FEE_SOL} test SOL to your kid&apos;s key for fees.
        </span>
      </div>
    </Card>
  );
}
