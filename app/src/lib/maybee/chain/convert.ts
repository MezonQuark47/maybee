// Converts between on-chain account data (Anchor: u64/i64 as BN, camelCase)
// and the app's domain model, so every screen works on both backends.

import { Buffer } from "buffer";
import BN from "bn.js";
import type { PublicKey } from "@solana/web3.js";

import {
  Category,
  type ChildProfile,
  type ChildStats,
  type LimitRequest,
  type LimitStatus,
  type Market,
  type MarketScope,
  type MarketStatus,
  type Policy,
  type ResolutionSource,
} from "../types";

const num = (v: BN | number | bigint) => (BN.isBN(v) ? (v as BN).toNumber() : Number(v));
const bn = (v: number) => new BN(Math.max(0, Math.floor(v)));

export interface ChainPolicy {
  allowedCategories: number;
  maxStakePerMarket: BN;
  weeklyLossCap: BN;
  maxOpenPositions: number;
  cooldownAfterLosses: number;
  cooldownSeconds: number;
  allowedHoursStart: number;
  allowedHoursEnd: number;
  utcOffsetMinutes: number;
  weeklyAllowance: BN;
  refundOnFailBps: number;
}

export const policyToChain = (p: Policy): ChainPolicy => ({
  allowedCategories: p.allowedCategories,
  maxStakePerMarket: bn(p.maxStakePerMarket),
  weeklyLossCap: bn(p.weeklyLossCap),
  maxOpenPositions: p.maxOpenPositions,
  cooldownAfterLosses: p.cooldownAfterLosses,
  cooldownSeconds: p.cooldownSeconds,
  allowedHoursStart: p.allowedHoursStart,
  allowedHoursEnd: p.allowedHoursEnd,
  utcOffsetMinutes: p.utcOffsetMinutes,
  weeklyAllowance: bn(p.weeklyAllowance),
  refundOnFailBps: p.refundOnFailBps,
});

/** A decoded Anchor account or argument. Untyped at this boundary; the converters below type it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Raw = any;

export const policyFromChain = (p: Raw): Policy => ({
  allowedCategories: p.allowedCategories,
  maxStakePerMarket: num(p.maxStakePerMarket),
  weeklyLossCap: num(p.weeklyLossCap),
  maxOpenPositions: p.maxOpenPositions,
  cooldownAfterLosses: p.cooldownAfterLosses,
  cooldownSeconds: p.cooldownSeconds,
  allowedHoursStart: p.allowedHoursStart,
  allowedHoursEnd: p.allowedHoursEnd,
  utcOffsetMinutes: p.utcOffsetMinutes,
  weeklyAllowance: num(p.weeklyAllowance),
  refundOnFailBps: p.refundOnFailBps,
});

const statsFromChain = (s: Raw): ChildStats => ({
  wins: s.wins,
  losses: s.losses,
  currentStreak: s.currentStreak,
  bestStreak: s.bestStreak,
  consecutiveLosses: s.consecutiveLosses,
  cooldownUntil: num(s.cooldownUntil),
  openPositions: s.openPositions,
  weekIndex: num(s.weekIndex),
  weekAtRisk: num(s.weekAtRisk),
  weekLost: num(s.weekLost),
  lastAllowanceTs: num(s.lastAllowanceTs),
});

export const childFromChain = (address: PublicKey, c: Raw): ChildProfile => ({
  id: address.toBase58(),
  parent: c.parent.toBase58(),
  index: c.index,
  childSigner: c.childSigner.toBase58(),
  nickname: c.nickname,
  avatarId: c.avatarId,
  points: num(c.points),
  active: c.active,
  policy: policyFromChain(c.policy),
  stats: statsFromChain(c.stats),
  createdAt: num(c.createdAt),
});

const hex = (bytes: number[] | Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

const scopeFromChain = (s: Raw): MarketScope => {
  if (s.family) return { kind: "family", parent: s.family.parent.toBase58() };
  if (s.goal) return { kind: "goal", parent: s.goal.parent.toBase58(), child: s.goal.child.toBase58() };
  return { kind: "global" };
};

export const sourceFromChain = (s: Raw, place = ""): ResolutionSource => {
  if (s.resolver) {
    const r = s.resolver;
    return {
      kind: "resolver",
      place,
      latE4: r.locationLatE4,
      lonE4: r.locationLonE4,
      metric: r.metric,
      thresholdE2: r.thresholdE2,
      comparator: r.comparator,
      date: num(r.date),
    };
  }
  if (s.pyth) {
    const p = s.pyth;
    return {
      kind: "pyth",
      feedId: hex(p.feedId),
      feedLabel: "",
      threshold: num(p.threshold),
      expo: p.expo,
      comparator: p.comparator,
      maxAgeSecs: p.maxAgeSecs,
    };
  }
  return { kind: "manual" };
};

export const sourceToChain = (s: ResolutionSource): Raw => {
  switch (s.kind) {
    case "manual":
      return { manual: {} };
    case "resolver":
      return {
        resolver: {
          locationLatE4: s.latE4,
          locationLonE4: s.lonE4,
          metric: s.metric,
          thresholdE2: s.thresholdE2,
          comparator: s.comparator,
          date: new BN(s.date),
        },
      };
    case "pyth":
      return {
        pyth: {
          feedId: Array.from(Buffer.from(s.feedId, "hex")),
          threshold: new BN(s.threshold),
          expo: s.expo,
          comparator: s.comparator,
          maxAgeSecs: s.maxAgeSecs,
        },
      };
  }
};

const statusFromChain = (s: Raw): MarketStatus =>
  s.pendingApproval ? "pendingApproval" : s.open ? "open" : s.resolved ? "resolved" : "cancelled";

export const marketFromChain = (m: Raw): Market => ({
  id: num(m.id),
  creator: m.creator.toBase58(),
  scope: scopeFromChain(m.scope),
  category: m.category as Category,
  question: m.question,
  closeTs: num(m.closeTs),
  resolveAfterTs: num(m.resolveAfterTs),
  source: sourceFromChain(m.source),
  seedYes: num(m.seedYes),
  seedNo: num(m.seedNo),
  yesPool: num(m.yesPool),
  noPool: num(m.noPool),
  status: statusFromChain(m.status),
  outcome: m.outcome === null || m.outcome === undefined ? null : Boolean(m.outcome),
  evidenceUri: m.evidenceUri || null,
  goalStake: num(m.goalStake),
  matchBps: m.matchBps,
  createdAt: num(m.createdAt),
});

const REQUEST_STATUS: LimitStatus[] = ["pending", "approved", "denied"];

export const limitRequestFromChain = (address: PublicKey, r: Raw): LimitRequest => ({
  id: address.toBase58(),
  child: r.child.toBase58(),
  nonce: r.nonce,
  kind: r.kind,
  requestedValue: num(r.requestedValue),
  reasonCode: r.reasonCode,
  status: REQUEST_STATUS[r.status] ?? "pending",
  createdAt: num(r.createdAt),
});
