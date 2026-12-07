// Pure rule engine. The Anchor program enforces exactly these checks; the app
// runs them first so kids get a friendly explanation instead of a failed tx.

import { isAllowed } from "./categories";
import { MaybeeError } from "./errors";
import { WEEK_SECONDS } from "./policy";
import { Category, type ChildProfile, type ChildStats, type Market, type Position } from "./types";

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/**
 * A price question settles on a Pyth price published inside [deadline, deadline + window].
 * Returns why a price can't settle the market, or null when it can.
 */
export const priceWindowProblem = (market: Market, publishTime: number): "early" | "missed" | null => {
  if (market.source.kind !== "pyth") return null;
  if (publishTime < market.resolveAfterTs) return "early";
  if (publishTime > market.resolveAfterTs + market.source.maxAgeSecs) return "missed";
  return null;
};

/** Twice the window after the deadline no settlement price can exist, so anyone may cancel (refunds). */
export const missedPriceWindow = (market: Market, ts: number) =>
  market.status === "open" &&
  market.source.kind === "pyth" &&
  ts > market.resolveAfterTs + 2 * market.source.maxAgeSecs;

export const weekIndex = (ts: number) => Math.floor(ts / WEEK_SECONDS);

export const daysUntilNextWeek = (ts: number) =>
  Math.max(1, Math.ceil(((weekIndex(ts) + 1) * WEEK_SECONDS - ts) / 86_400));

export const localHour = (ts: number, utcOffsetMinutes: number) =>
  Math.floor((((ts + utcOffsetMinutes * 60) % 86_400) + 86_400) % 86_400 / 3_600);

export const withinHours = (hour: number, start: number, end: number) =>
  start === end ? true : start < end ? hour >= start && hour < end : hour >= start || hour < end;

/** Lazily resets weekly counters when a new week starts, like the program does. */
export const rollWeek = (stats: ChildStats, ts: number): ChildStats => {
  const w = weekIndex(ts);
  return stats.weekIndex === w ? stats : { ...stats, weekIndex: w, weekAtRisk: 0, weekLost: 0 };
};

const marketOpen = (market: Market, ts: number) => market.status === "open" && ts < market.closeTs;

/** Throws a MaybeeError for the first rule the prediction would break. */
export const assertCanPredict = (params: {
  child: ChildProfile;
  market: Market;
  existing: Position | undefined;
  side: boolean;
  amount: number;
  ts: number;
}) => {
  const { child, market, existing, side, amount, ts } = params;
  const p = child.policy;
  const stats = rollWeek(child.stats, ts);

  if (!child.active) throw new MaybeeError("ChildPaused");
  if (!marketOpen(market, ts)) throw new MaybeeError("MarketClosed");

  if (market.scope.kind === "family" && market.scope.parent !== child.parent) {
    throw new MaybeeError("WrongFamily");
  }
  if (market.scope.kind === "goal") {
    if (market.scope.child !== child.id) throw new MaybeeError("NotYourGoal");
    if (!side) throw new MaybeeError("GoalYesOnly");
    throw new MaybeeError("GoalStakeLocked");
  }

  if (!isAllowed(p.allowedCategories, market.category)) {
    throw new MaybeeError("CategoryNotAllowed", { category: market.category });
  }
  if (!withinHours(localHour(ts, p.utcOffsetMinutes), p.allowedHoursStart, p.allowedHoursEnd)) {
    throw new MaybeeError("OutsideAllowedHours", { start: p.allowedHoursStart, end: p.allowedHoursEnd });
  }
  if (ts < stats.cooldownUntil) throw new MaybeeError("CoolingDown", { until: stats.cooldownUntil });

  if (!Number.isInteger(amount) || amount < 1) throw new MaybeeError("AmountTooSmall");
  if (existing && existing.side !== side) throw new MaybeeError("SideAlreadyChosen", { side: existing.side });

  const total = (existing?.amount ?? 0) + amount;
  if (total > p.maxStakePerMarket) throw new MaybeeError("StakeTooHigh", { limit: p.maxStakePerMarket });
  if (!existing && stats.openPositions >= p.maxOpenPositions) {
    throw new MaybeeError("TooManyOpenPredictions", { count: stats.openPositions });
  }
  // Goals never get here (their stake is set at proposal) and are not "at risk" anyway (see DECISIONS.md).
  if (stats.weekAtRisk + stats.weekLost + amount > p.weeklyLossCap) {
    throw new MaybeeError("WeeklyLossCapReached", { daysLeft: daysUntilNextWeek(ts) });
  }
  if (child.points < amount) throw new MaybeeError("InsufficientPoints", { points: child.points });
};

/** Checks for proposing a Personal Goal (stake is locked as a YES position). */
export const assertCanProposeGoal = (child: ChildProfile, stake: number, ts: number) => {
  const p = child.policy;
  const stats = rollWeek(child.stats, ts);
  if (!child.active) throw new MaybeeError("ChildPaused");
  if (!isAllowed(p.allowedCategories, Category.Goals)) {
    throw new MaybeeError("CategoryNotAllowed", { category: Category.Goals });
  }
  if (!Number.isInteger(stake) || stake < 1) throw new MaybeeError("AmountTooSmall");
  if (stake > p.maxStakePerMarket) throw new MaybeeError("StakeTooHigh", { limit: p.maxStakePerMarket });
  if (stats.openPositions >= p.maxOpenPositions) {
    throw new MaybeeError("TooManyOpenPredictions", { count: stats.openPositions });
  }
  if (child.points < stake) throw new MaybeeError("InsufficientPoints", { points: child.points });
};

/** Estimated payout if the given bet wins, counting the bet itself in the pools. */
export const estimatePayout = (market: Market, side: boolean, amount: number, existing = 0) => {
  const yes = market.yesPool + (side ? amount : 0);
  const no = market.noPool + (side ? 0 : amount);
  const winning = side ? yes : no;
  const stake = existing + amount;
  return winning > 0 ? Math.floor((stake * (yes + no)) / winning) : 0;
};

/** Chance of YES implied by the pools, 0-100. */
export const yesChance = (market: Market) => {
  const total = market.yesPool + market.noPool;
  return total > 0 ? Math.round((market.yesPool / total) * 100) : 50;
};

/** Final payout of a position once its market is resolved or cancelled. */
export const settledPayout = (market: Market, position: Position, refundOnFailBps: number) => {
  if (market.status === "cancelled") return position.amount;
  if (market.status !== "resolved" || market.outcome === null) return 0;

  if (market.scope.kind === "goal") {
    const stake = position.amount;
    return market.outcome
      ? stake + Math.floor((stake * market.matchBps) / 10_000)
      : Math.floor((stake * refundOnFailBps) / 10_000);
  }

  if (position.side !== market.outcome) return 0;
  const winning = market.outcome ? market.yesPool : market.noPool;
  return winning > 0 ? Math.floor((position.amount * (market.yesPool + market.noPool)) / winning) : 0;
};

/** Stats after claiming a settled position (wins, streaks, cooldown, weekly loss). */
export const statsAfterClaim = (
  child: ChildProfile,
  market: Market,
  position: Position,
  ts: number
): ChildStats => {
  const stats = rollWeek(child.stats, ts);
  const isGoal = market.scope.kind === "goal";
  const next: ChildStats = {
    ...stats,
    openPositions: Math.max(0, stats.openPositions - 1),
    weekAtRisk:
      !isGoal && weekIndex(position.placedAt) === stats.weekIndex
        ? Math.max(0, stats.weekAtRisk - position.amount)
        : stats.weekAtRisk,
  };
  if (market.status === "cancelled") return next;

  const won = isGoal ? market.outcome === true : position.side === market.outcome;
  if (won) {
    next.wins += 1;
    next.currentStreak += 1;
    next.bestStreak = Math.max(next.bestStreak, next.currentStreak);
    next.consecutiveLosses = 0;
    return next;
  }

  next.losses += 1;
  next.currentStreak = 0;
  // Goals count in wins and streaks, but a missed goal never triggers the
  // gambling-style cooldown or the weekly loss cap (see DECISIONS.md).
  if (isGoal) return next;
  next.weekLost += position.amount;
  next.consecutiveLosses += 1;
  if (next.consecutiveLosses >= child.policy.cooldownAfterLosses) {
    next.cooldownUntil = ts + child.policy.cooldownSeconds;
    next.consecutiveLosses = 0;
  }
  return next;
};
