"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PublicKey } from "@solana/web3.js";
import { Suspense, useEffect, useState } from "react";

import { ActivityFeed } from "@/components/ActivityFeed";
import { InviteCard } from "@/components/parent/CreateChildWizard";
import { ParentGate } from "@/components/parent/ParentGate";
import { LimitEditor, TopicToggles } from "@/components/parent/PolicyEditor";
import { Button, Card, EmptyState, Modal, Pill, Stat, Stepper } from "@/components/ui";
import { categoryInfo } from "@/lib/maybee/categories";
import { encryptChildKey, inviteLink, isValidPin, newChildKeypair } from "@/lib/maybee/crypto";
import { clockTime, REASONS } from "@/lib/maybee/errors";
import { countdown, useMaybee, useNow } from "@/lib/maybee/hooks";
import { rememberJudgePin } from "@/lib/maybee/judge";
import { devnet } from "@/lib/maybee/oracles";
import { avatarEmoji, DEFAULT_CHILD_FEE_SOL } from "@/lib/maybee/policy";
import { shareOrigin } from "@/lib/maybee/site";
import { backend, NETWORK } from "@/lib/maybee/backend";
import { describeLimit, positionKey } from "@/lib/maybee/store";
import type { ChildProfile, Market, Policy } from "@/lib/maybee/types";

const MATCH_OPTIONS = [
  { bps: 0, label: "0x" },
  { bps: 5_000, label: "0.5x" },
  { bps: 10_000, label: "1x" },
  { bps: 20_000, label: "2x" },
];

function RulesPanel({ parent, child }: { parent: string; child: ChildProfile }) {
  const [draft, setDraft] = useState<Policy>(child.policy);
  const [saved, setSaved] = useState(false);
  // Devnet polling rebuilds `child.policy` every few seconds, so compare by value: the draft
  // only resets when the saved rules really change (a save or an approved request).
  const savedKey = JSON.stringify(child.policy);
  const [baseKey, setBaseKey] = useState(savedKey);
  if (baseKey !== savedKey) {
    setBaseKey(savedKey);
    setDraft(child.policy);
  }
  const dirty = JSON.stringify(draft) !== savedKey;

  return (
    <Card className="p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Rules for {child.nickname}</h2>
          <p className="text-sm text-ink-soft">The Solana program checks these on every guess. Only you can change them.</p>
        </div>
        <div className="flex gap-2">
          <Button tone="ghost" disabled={!dirty} onClick={() => setDraft(child.policy)}>
            Undo
          </Button>
          <Button
            tone="yes"
            disabled={!dirty}
            onClick={async () => {
              await backend.updatePolicy(parent, child.id, draft);
              setSaved(true);
              setTimeout(() => setSaved(false), 2000);
            }}
          >
            {saved ? "Saved ✓" : "Save rules"}
          </Button>
        </div>
      </div>
      <div className="mt-6 grid gap-8 xl:grid-cols-2">
        <div>
          <span className="label">Topics</span>
          <TopicToggles policy={draft} onChange={setDraft} />
        </div>
        <div>
          <span className="label">Limits</span>
          <LimitEditor policy={draft} onChange={setDraft} />
        </div>
      </div>
    </Card>
  );
}

function RequestsPanel({ parent, child }: { parent: string; child: ChildProfile }) {
  const state = useMaybee();
  const requests = Object.values(state.limitRequests)
    .filter((r) => r.child === child.id)
    .sort((a, b) => b.createdAt - a.createdAt);
  const pending = requests.filter((r) => r.status === "pending");
  const recent = requests.filter((r) => r.status !== "pending").slice(0, 4);

  return (
    <Card className="p-7">
      <h2 className="font-display text-2xl font-bold">Requests 💌</h2>
      {pending.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">No open requests. When a rule stops {child.nickname}, they can ask you here.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {pending.map((r) => (
            <li key={r.id} className="sticky-note flex -rotate-[0.8deg] flex-wrap items-center gap-4 rounded-sm px-5 pt-6 pb-4">
              <div className="flex-1">
                <div className="font-hand text-2xl leading-tight">{describeLimit(r.kind, r.requestedValue)}</div>
                <div className="font-hand text-lg text-ink-soft">“{REASONS[r.reasonCode] ?? "No reason"}”</div>
              </div>
              <Button tone="ghost" onClick={() => backend.respondLimitRequest(parent, r.id, false)}>
                Not now
              </Button>
              <Button tone="yes" onClick={() => backend.respondLimitRequest(parent, r.id, true)}>
                Approve
              </Button>
            </li>
          ))}
        </ul>
      )}
      {recent.length > 0 && (
        <ul className="font-hand mt-4 space-y-1 text-lg text-ink-soft">
          {recent.map((r) => (
            <li key={r.id}>
              {r.status === "approved" ? "✅" : "🙅"} {describeLimit(r.kind, r.requestedValue)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function GoalRow({ parent, market, now }: { parent: string; market: Market; now: number }) {
  const [note, setNote] = useState("");
  const deadlinePassed = now >= market.resolveAfterTs;
  return (
    <li className="panel px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <div className="font-display text-lg leading-tight font-bold">🎯 {market.question}</div>
          <div className="mt-1 text-sm text-ink-soft">
            Backed with {market.goalStake} points ·{" "}
            {market.status === "pendingApproval"
              ? "waiting for you"
              : deadlinePassed
                ? "deadline passed"
                : `deadline in ${countdown(market.resolveAfterTs, now)}`}
          </div>
        </div>
      </div>
      {market.status === "pendingApproval" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-hand text-lg text-ink-soft">Approve with a bonus:</span>
          {MATCH_OPTIONS.map((o) => (
            <Button key={o.bps} tone="yes" className="px-4 py-2 text-sm" onClick={() => backend.approveGoal(parent, market.id, o.bps)}>
              {o.label}
            </Button>
          ))}
          <Button tone="ghost" className="px-4 py-2 text-sm" onClick={() => backend.rejectGoal(parent, market.id)}>
            Not this one
          </Button>
        </div>
      )}
      {market.status === "open" && deadlinePassed && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            className="input max-w-xs py-2 text-sm"
            placeholder="Optional note (e.g. 'Great job!')"
            value={note}
            maxLength={120}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button tone="yes" className="px-4 py-2 text-sm" onClick={() => backend.resolveGoal(parent, market.id, true, note || null)}>
            Achieved 🎉
          </Button>
          <Button tone="ghost" className="px-4 py-2 text-sm" onClick={() => backend.resolveGoal(parent, market.id, false, note || null)}>
            Not this time
          </Button>
        </div>
      )}
      {market.status === "open" && !deadlinePassed && (
        <div className="font-hand mt-2 text-base text-ink-soft">
          Bonus if achieved: {market.matchBps / 10_000}x · You can decide after the deadline.
        </div>
      )}
    </li>
  );
}

function GoalsPanel({ parent, child }: { parent: string; child: ChildProfile }) {
  const state = useMaybee();
  const now = useNow(5_000);
  const goals = Object.values(state.markets)
    .filter((m) => m.scope.kind === "goal" && m.scope.child === child.id && (m.status === "pendingApproval" || m.status === "open"))
    .sort((a, b) => a.closeTs - b.closeTs);
  return (
    <Card className="p-7">
      <h2 className="font-display text-2xl font-bold">Personal goals 🎯</h2>
      {goals.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">{child.nickname} hasn&apos;t proposed a goal yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {goals.map((g) => (
            <GoalRow key={g.id} parent={parent} market={g} now={now} />
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Each guess, goal and request costs the kid's device key a little devnet SOL (rent and fees). */
function DeviceFees({ parent, child }: { parent: string; child: ChildProfile }) {
  const [balance, setBalance] = useState<number | null>(null);
  const [checks, setChecks] = useState(0);
  useEffect(() => {
    let live = true;
    devnet()
      .getBalance(new PublicKey(child.childSigner))
      .then((lamports) => {
        if (live) setBalance(lamports / 1e9);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [child.childSigner, checks]);
  const low = balance !== null && balance < 0.01;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 panel px-5 py-4">
      <div>
        <div className="font-display text-lg font-bold">
          Device fees {low && <Pill className="ml-1 bg-no-soft text-no-deep">Low</Pill>}
        </div>
        <div className="text-sm text-ink-soft">
          {balance === null ? "Checking…" : `${balance.toFixed(3)} devnet SOL`} on {child.nickname}&apos;s key pays for
          guesses and requests. Test SOL only.
        </div>
      </div>
      <Button
        tone="ghost"
        onClick={async () => {
          await backend.topUpChildFees(parent, child.id);
          setChecks((n) => n + 1);
        }}
      >
        ⛽ Add {DEFAULT_CHILD_FEE_SOL} SOL
      </Button>
    </div>
  );
}

function ControlsPanel({ parent, child }: { parent: string; child: ChildProfile }) {
  const [grant, setGrant] = useState(20);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [invite, setInvite] = useState<string | null>(null);

  const rotate = async () => {
    const keypair = newChildKeypair();
    await backend.rotateChildSigner(parent, child.id, keypair.publicKey.toBase58());
    const payload = await encryptChildKey(keypair, pin, {
      child: child.id,
      nickname: child.nickname,
      avatarId: child.avatarId,
    });
    rememberJudgePin(child.id, pin);
    setInvite(inviteLink(shareOrigin(), payload));
    setRotateOpen(false);
    setPin("");
  };

  if (invite) {
    return <InviteCard link={invite} nickname={child.nickname} avatar={avatarEmoji(child.avatarId)} onDone={() => setInvite(null)} />;
  }

  return (
    <Card className="p-7">
      <h2 className="font-display text-2xl font-bold">Controls</h2>
      <div className="mt-4 grid gap-3">
        <div className="flex items-center justify-between gap-4 panel px-5 py-4">
          <div>
            <div className="font-display text-lg font-bold">{child.active ? "Account is active" : "Account is paused"}</div>
            <div className="text-sm text-ink-soft">Pausing blocks every guess until you resume.</div>
          </div>
          <Button tone={child.active ? "no" : "yes"} onClick={() => backend.setChildActive(parent, child.id, !child.active)}>
            {child.active ? "Pause" : "Resume"}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 panel px-5 py-4">
          <div>
            <div className="font-display text-lg font-bold">Bonus points</div>
            <div className="text-sm text-ink-soft">A reward for chores or good days. Play points only.</div>
          </div>
          <div className="flex items-center gap-3">
            <Stepper value={grant} min={1} max={500} step={5} onChange={setGrant} />
            <Button onClick={() => backend.grantPoints(parent, child.id, grant)}>Give</Button>
          </div>
        </div>
        {NETWORK === "devnet" && <DeviceFees parent={parent} child={child} />}
        <div className="flex items-center justify-between gap-4 panel px-5 py-4">
          <div>
            <div className="font-display text-lg font-bold">New device key</div>
            <div className="text-sm text-ink-soft">Lost the device? This makes a new invite and the old key stops working.</div>
          </div>
          <Button tone="ghost" className="shrink-0 whitespace-nowrap" onClick={() => setRotateOpen(true)}>
            🔑 New key
          </Button>
        </div>
      </div>

      <Modal open={rotateOpen} onClose={() => setRotateOpen(false)}>
        <h3 className="font-display text-2xl font-bold">New device key</h3>
        <p className="mt-1 text-sm text-ink-soft">Choose a PIN for the new invite (4-6 digits).</p>
        <input
          className="input mt-4 text-center text-2xl tracking-[0.4em]"
          inputMode="numeric"
          type="password"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button tone="ghost" onClick={() => setRotateOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!isValidPin(pin)} onClick={rotate}>
            Make new invite
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

function ChildDetail({ parent, childId }: { parent: string; childId: string }) {
  const state = useMaybee();
  const now = useNow(5_000);
  const child = state.children[childId];

  if (!child || child.parent !== parent) {
    return (
      <div className="pt-10">
        <EmptyState emoji="🔍" title="Kid not found" body="This kid doesn't belong to the connected wallet." />
      </div>
    );
  }

  const open = Object.values(state.positions).filter((p) => p.child === child.id);
  const events = state.activity.filter((e) => e.child === child.id);
  const cooling = child.stats.cooldownUntil > now;

  return (
    <div className="stagger space-y-8 pt-4">
      <Link href="/parent" className="font-hand text-xl text-grape">
        ← back to the family book
      </Link>

      <Card className="flex flex-wrap items-center gap-6 p-7">
        <span className="avatar-ring h-24 w-24 text-6xl">
          {avatarEmoji(child.avatarId)}
        </span>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl font-bold">{child.nickname}</h1>
            {child.active ? <Pill className="bg-yes-soft text-yes-deep">Active</Pill> : <Pill className="bg-no-soft text-no-deep">Paused</Pill>}
            {cooling && <Pill className="bg-grape-soft text-grape-deep">🌙 Break until {clockTime(child.stats.cooldownUntil, child.policy.utcOffsetMinutes)}</Pill>}
          </div>
          <div className="font-hand mt-1 text-2xl text-honey-deep">{child.points} points</div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Wins" value={child.stats.wins} />
          <Stat label="Losses" value={child.stats.losses} />
          <Stat label="Best streak" value={`🔥 ${child.stats.bestStreak}`} />
          <Stat label="This week" value={`${child.stats.weekAtRisk + child.stats.weekLost}/${child.policy.weeklyLossCap}`} hint="at risk + lost" />
        </div>
      </Card>

      <div className="grid gap-8 lg:grid-cols-2">
        <RequestsPanel parent={parent} child={child} />
        <GoalsPanel parent={parent} child={child} />
      </div>

      <RulesPanel parent={parent} child={child} />

      <div className="grid gap-8 lg:grid-cols-2">
        <Card className="p-7">
          <h2 className="font-display text-2xl font-bold">Open guesses</h2>
          {open.length === 0 ? (
            <p className="mt-2 text-sm text-ink-soft">No open guesses right now.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {open.map((p) => {
                const m = state.markets[p.market];
                if (!m) return null;
                return (
                  <li key={positionKey(p.market, p.child)} className="flex items-center gap-3 panel px-4 py-3">
                    <span className="text-xl">{categoryInfo(m.category).emoji}</span>
                    <span className="flex-1 text-sm font-bold">{m.question}</span>
                    <Pill className={p.side ? "bg-yes-soft text-yes-deep" : "bg-no-soft text-no-deep"}>
                      {p.side ? "YES" : "NO"} · {p.amount}
                    </Pill>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <ControlsPanel parent={parent} child={child} />
      </div>

      <section>
        <h2 className="mb-4 font-display text-2xl font-bold">
          <span className="ink-underline">Diary</span>
        </h2>
        <ActivityFeed events={events} limit={20} />
      </section>
    </div>
  );
}

function ChildRoute() {
  const params = useParams<{ id: string }>();
  const childId = decodeURIComponent(params.id);
  return <ParentGate>{(parent) => <ChildDetail parent={parent} childId={childId} />}</ParentGate>;
}

// The route param is runtime data, so it streams in under Suspense.
export default function ChildPage() {
  return (
    <Suspense fallback={<div className="h-64" />}>
      <ChildRoute />
    </Suspense>
  );
}
