// Local demo store: mirrors the program's instructions one-to-one, persisted in
// localStorage. The devnet client implements the same operations on-chain.

import { categoryInfo } from "./categories";
import { MaybeeError } from "./errors";
import { feedById } from "./feeds";
import {
  DEFAULT_SEED,
  EVIDENCE_MAX,
  GOAL_TITLE_MAX,
  MAX_CHILDREN,
  NICKNAME_MAX,
  QUESTION_MAX,
  emptyStats,
} from "./policy";
import {
  assertCanPredict,
  assertCanProposeGoal,
  daysUntilNextWeek,
  missedPriceWindow,
  nowSeconds,
  priceWindowProblem,
  rollWeek,
  settledPayout,
  statsAfterClaim,
} from "./rules";
import { choiceQuestion, guessText } from "./choices";
import { globalTemplates, type MarketDraft } from "./templates";
import {
  Category,
  Comparator,
  LimitKind,
  type ActivityEvent,
  type ActivityKind,
  type ChildProfile,
  type LimitRequest,
  type Market,
  type ParentProfile,
  type Policy,
  type Position,
  type Pubkey,
} from "./types";

export interface MaybeeState {
  version: 1;
  config: { curator: Pubkey | null; resolver: Pubkey; marketCount: number; seededAt: number };
  parents: Record<Pubkey, ParentProfile>;
  children: Record<string, ChildProfile>;
  markets: Record<number, Market>;
  positions: Record<string, Position>;
  limitRequests: Record<string, LimitRequest>;
  activity: ActivityEvent[];
  /** Settled guesses per child, for stats and badges (positions close on claim). */
  history: Record<string, HistoryItem[]>;
}

export interface HistoryItem {
  market: number;
  question: string;
  category: Category;
  side: boolean;
  amount: number;
  payout: number;
  won: boolean;
  goal: boolean;
  cancelled: boolean;
  ts: number;
}

const STORAGE_KEY = "maybee:demo:v1";
export const SEED_CURATOR = "MaybeeCurator1111111111111111111111111111111";
export const WEATHER_ROBOT = "MaybeeWeatherBot111111111111111111111111111";

export const emptyState = (): MaybeeState => ({
  version: 1,
  config: { curator: null, resolver: WEATHER_ROBOT, marketCount: 0, seededAt: 0 },
  parents: {},
  children: {},
  markets: {},
  positions: {},
  limitRequests: {},
  activity: [],
  history: {},
});

export const positionKey = (marketId: number, childId: string) => `${marketId}:${childId}`;

const SERVER_SNAPSHOT = emptyState();

class LocalMaybee {
  private state: MaybeeState = emptyState();
  private loaded = false;
  private listeners = new Set<() => void>();

  // --- React glue -----------------------------------------------------------

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => {
    this.load();
    return this.state;
  };

  getServerSnapshot = () => SERVER_SNAPSHOT;

  /** Signers only matter on devnet; the local store trusts the passed keys. */
  setParentSigner() {}
  setKidSigner() {}

  private load() {
    if (this.loaded || typeof window === "undefined") return;
    this.loaded = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.state = { ...emptyState(), ...(JSON.parse(raw) as MaybeeState) };
    } catch {
      this.state = emptyState();
    }
    if (!this.state.config.seededAt) {
      // Seed silently: this runs inside a render, so listeners must not fire.
      const draft = structuredClone(this.state);
      this.seedInto(draft);
      this.state = draft;
      this.persist(draft);
    }
  }

  private persist(state: MaybeeState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or unavailable: keep in memory */
    }
  }

  private seedInto(d: MaybeeState, livePrices: Partial<Record<string, number>> = {}) {
    const now = nowSeconds();
    for (const draft of globalTemplates(now, livePrices)) {
      this.insertMarket(d, SEED_CURATOR, { kind: "global" }, draft, "open");
    }
    d.config.seededAt = now;
  }

  private commit(mutate: (draft: MaybeeState) => void) {
    this.load();
    const draft = structuredClone(this.state);
    mutate(draft);
    this.state = draft;
    this.persist(draft);
    this.listeners.forEach((l) => l());
  }

  private log(draft: MaybeeState, kind: ActivityKind, text: string, extra: Partial<ActivityEvent> = {}) {
    draft.activity.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ts: nowSeconds(),
      kind,
      text,
      ...extra,
    });
    draft.activity = draft.activity.slice(0, 300);
  }

  /** Wipes the demo data and starts again with fresh example markets. */
  reset(livePrices: Partial<Record<string, number>> = {}) {
    this.loaded = true;
    this.commit((d) => {
      Object.assign(d, emptyState());
      this.seedInto(d, livePrices);
    });
  }

  private insertMarket(
    d: MaybeeState,
    creator: Pubkey,
    scope: Market["scope"],
    draft: MarketDraft,
    status: Market["status"],
    goal?: { stake: number }
  ) {
    const id = d.config.marketCount;
    d.config.marketCount += 1;
    const isGoal = scope.kind === "goal";
    const market: Market = {
      id,
      creator,
      scope,
      category: draft.category,
      question: draft.question,
      closeTs: draft.closeTs,
      resolveAfterTs: draft.resolveAfterTs,
      source: draft.source,
      seedYes: isGoal ? 0 : DEFAULT_SEED,
      seedNo: isGoal ? 0 : DEFAULT_SEED,
      yesPool: isGoal ? 0 : DEFAULT_SEED,
      noPool: isGoal ? 0 : DEFAULT_SEED,
      status,
      outcome: null,
      evidenceUri: null,
      goalStake: goal?.stake ?? 0,
      matchBps: 0,
      createdAt: nowSeconds(),
    };
    d.markets[id] = market;
    return market;
  }

  // --- Lookups --------------------------------------------------------------

  private child(d: MaybeeState, childId: string) {
    const c = d.children[childId];
    if (!c) throw new MaybeeError("NotFound", {}, "Child not found");
    return c;
  }

  private market(d: MaybeeState, marketId: number) {
    const m = d.markets[marketId];
    if (!m) throw new MaybeeError("NotFound", {}, "Market not found");
    return m;
  }

  private ownedChild(d: MaybeeState, parent: Pubkey, childId: string) {
    const c = this.child(d, childId);
    if (c.parent !== parent) throw new MaybeeError("NotAuthorized", {}, "Not your child");
    return c;
  }

  private signedChild(d: MaybeeState, signer: Pubkey, childId: string) {
    const c = this.child(d, childId);
    if (c.childSigner !== signer) throw new MaybeeError("NotAuthorized", {}, "Signer is not this child's key");
    return c;
  }

  // --- Setup ----------------------------------------------------------------

  async becomeCurator(wallet: Pubkey) {
    this.commit((d) => {
      d.config.curator = wallet;
    });
  }

  async registerParent(parent: Pubkey) {
    this.commit((d) => {
      if (!d.parents[parent]) d.parents[parent] = { parent, childCount: 0, createdAt: nowSeconds() };
    });
  }

  // --- Child management (parent signs) ----------------------------------------

  async createChild(
    parent: Pubkey,
    input: { nickname: string; avatarId: number; childSigner: Pubkey; policy: Policy; startingPoints: number }
  ): Promise<ChildProfile> {
    const nickname = input.nickname.trim();
    if (!nickname || nickname.length > NICKNAME_MAX) {
      throw new MaybeeError("InvalidInput", {}, `Nickname must be 1-${NICKNAME_MAX} characters`);
    }
    let created!: ChildProfile;
    this.commit((d) => {
      const profile = d.parents[parent] ?? { parent, childCount: 0, createdAt: nowSeconds() };
      if (profile.childCount >= MAX_CHILDREN) {
        throw new MaybeeError("InvalidInput", {}, `A family can have up to ${MAX_CHILDREN} kids`);
      }
      const index = profile.childCount;
      const id = `${parent.slice(0, 8)}-${index}`;
      created = {
        id,
        parent,
        index,
        childSigner: input.childSigner,
        nickname,
        avatarId: input.avatarId,
        points: input.startingPoints,
        active: true,
        policy: input.policy,
        stats: { ...emptyStats(), weekIndex: rollWeek(emptyStats(), nowSeconds()).weekIndex },
        createdAt: nowSeconds(),
      };
      d.children[id] = created;
      d.parents[parent] = { ...profile, childCount: index + 1 };
      this.log(d, "ChildCreated", `${nickname} joined the family with ${input.startingPoints} points`, {
        parent,
        child: id,
      });
    });
    return created;
  }

  async updatePolicy(parent: Pubkey, childId: string, policy: Policy) {
    this.commit((d) => {
      const c = this.ownedChild(d, parent, childId);
      c.policy = policy;
      this.log(d, "PolicyUpdated", `Rules updated for ${c.nickname}`, { parent, child: childId });
    });
  }

  async setChildActive(parent: Pubkey, childId: string, active: boolean) {
    this.commit((d) => {
      const c = this.ownedChild(d, parent, childId);
      c.active = active;
      this.log(d, active ? "ChildResumed" : "ChildPaused", `${c.nickname} was ${active ? "resumed" : "paused"}`, {
        parent,
        child: childId,
      });
    });
  }

  async rotateChildSigner(parent: Pubkey, childId: string, newSigner: Pubkey) {
    this.commit((d) => {
      const c = this.ownedChild(d, parent, childId);
      c.childSigner = newSigner;
      this.log(d, "SignerRotated", `New device key for ${c.nickname}; the old one no longer works`, {
        parent,
        child: childId,
      });
    });
  }

  async topUpChildFees(parent: Pubkey, childId: string) {
    // Local mode has no transaction fees; only check that the kid belongs to this parent.
    this.ownedChild(this.state, parent, childId);
  }

  async grantPoints(parent: Pubkey, childId: string, amount: number) {
    if (!Number.isInteger(amount) || amount < 1) throw new MaybeeError("InvalidInput", {}, "Grant at least 1 point");
    this.commit((d) => {
      const c = this.ownedChild(d, parent, childId);
      c.points += amount;
      this.log(d, "PointsGranted", `${c.nickname} received ${amount} bonus points`, { parent, child: childId });
    });
  }

  // --- Markets ----------------------------------------------------------------

  async createMarket(creator: Pubkey, scope: "global" | "family", draft: MarketDraft) {
    if (!draft.question.trim() || draft.question.length > QUESTION_MAX) {
      throw new MaybeeError("InvalidInput", {}, `Question must be 1-${QUESTION_MAX} characters`);
    }
    if (draft.closeTs <= nowSeconds() || draft.resolveAfterTs < draft.closeTs) {
      throw new MaybeeError("InvalidInput", {}, "Close time must be in the future and before resolution");
    }
    let market!: Market;
    this.commit((d) => {
      if (scope === "global" && d.config.curator !== creator) {
        throw new MaybeeError("NotAuthorized", {}, "Only the curator creates global questions");
      }
      if (scope === "family" && draft.category !== Category.Family) {
        throw new MaybeeError("InvalidInput", {}, "Family questions use the Family category");
      }
      market = this.insertMarket(
        d,
        creator,
        scope === "global" ? { kind: "global" } : { kind: "family", parent: creator },
        draft,
        "open"
      );
    });
    return market;
  }

  async createFamilyChoice(
    parent: Pubkey,
    input: { stem: string; options: string[]; closeTs: number; resolveAfterTs: number }
  ) {
    for (const option of input.options) {
      await this.createMarket(parent, "family", {
        category: Category.Family,
        question: choiceQuestion(input.stem, option),
        closeTs: input.closeTs,
        resolveAfterTs: input.resolveAfterTs,
        source: { kind: "manual" },
      });
    }
  }

  async resolveFamilyChoice(parent: Pubkey, marketIds: number[], winnerId: number, evidence: string | null) {
    for (const id of marketIds) {
      if (this.state.markets[id]?.status === "open") await this.resolveManual(parent, id, id === winnerId, evidence);
    }
  }

  async cancelFamilyChoice(parent: Pubkey, marketIds: number[]) {
    for (const id of marketIds) {
      if (this.state.markets[id]?.status === "open") await this.cancelMarket(parent, id);
    }
  }

  async cancelMarket(creator: Pubkey, marketId: number) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      const isCurator = m.scope.kind === "global" && d.config.curator === creator;
      if (m.creator !== creator && !isCurator) throw new MaybeeError("NotAuthorized");
      if (m.status === "resolved") throw new MaybeeError("InvalidInput", {}, "Already resolved");
      m.status = "cancelled";
      this.log(d, "MarketResolved", `Cancelled: "${m.question}". Every stake will be refunded.`, { market: m.id });
    });
  }

  async cancelMissedMarket(marketId: number) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      if (!missedPriceWindow(m, nowSeconds())) throw new MaybeeError("NotAuthorized");
      m.status = "cancelled";
      this.log(d, "MarketResolved", `Cancelled: "${m.question}" missed its price window. Every stake will be refunded.`, {
        market: m.id,
      });
    });
  }

  private setOutcome(d: MaybeeState, m: Market, outcome: boolean, evidence: string | null) {
    if (m.status !== "open") throw new MaybeeError("InvalidInput", {}, "Market is not open");
    if (nowSeconds() < m.resolveAfterTs) throw new MaybeeError("InvalidInput", {}, "Too early to resolve");
    m.status = "resolved";
    m.outcome = outcome;
    m.evidenceUri = evidence ? evidence.slice(0, EVIDENCE_MAX) : null;
    this.log(d, "MarketResolved", `"${m.question}" was resolved: ${outcome ? "YES" : "NO"}`, { market: m.id });
  }

  /** Curator for Global manual markets, the owning parent for Family markets. */
  async resolveManual(resolver: Pubkey, marketId: number, outcome: boolean, evidence: string | null) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      if (m.source.kind !== "manual" || m.scope.kind === "goal") throw new MaybeeError("NotAuthorized");
      const allowed =
        (m.scope.kind === "global" && d.config.curator === resolver) ||
        (m.scope.kind === "family" && m.scope.parent === resolver);
      if (!allowed) throw new MaybeeError("NotAuthorized");
      this.setOutcome(d, m, outcome, evidence);
    });
  }

  /** The weather robot's key resolves Resolver markets with an Open-Meteo evidence URL. */
  async resolveByResolver(resolver: Pubkey, marketId: number, outcome: boolean, evidence: string) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      if (m.source.kind !== "resolver" || resolver !== d.config.resolver) throw new MaybeeError("NotAuthorized");
      this.setOutcome(d, m, outcome, evidence);
    });
  }

  /** Permissionless: anyone can settle a price market once the on-chain Pyth price is fresh. */
  async resolveByPyth(marketId: number, price: { value: number; expo: number; publishTime: number; account: string }) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      if (m.source.kind !== "pyth") throw new MaybeeError("NotAuthorized");
      const src = m.source;
      if (price.expo !== src.expo) throw new MaybeeError("InvalidInput", {}, "Feed exponent mismatch");
      const problem = priceWindowProblem(m, price.publishTime);
      if (problem === "early") throw new MaybeeError("InvalidInput", {}, "The price predates the deadline; try again in a moment");
      if (problem === "missed") throw new MaybeeError("InvalidInput", {}, "The price was published after the settlement window");
      const outcome = src.comparator === Comparator.Above ? price.value > src.threshold : price.value < src.threshold;
      const label = feedById(src.feedId)?.label ?? src.feedLabel;
      this.setOutcome(
        d,
        m,
        outcome,
        `pyth:${label}@${(price.value * 10 ** price.expo).toString()}#${price.publishTime}#${price.account}`
      );
    });
  }

  // --- Child actions (child signer signs) ---------------------------------------

  async placePrediction(signer: Pubkey, childId: string, marketId: number, side: boolean, amount: number) {
    this.commit((d) => {
      const c = this.signedChild(d, signer, childId);
      const m = this.market(d, marketId);
      const key = positionKey(marketId, childId);
      const existing = d.positions[key];
      const ts = nowSeconds();
      assertCanPredict({ child: c, market: m, existing, side, amount, ts });

      const goal = m.scope.kind === "goal";
      c.stats = rollWeek(c.stats, ts);
      c.points -= amount;
      if (!goal) c.stats.weekAtRisk += amount;
      if (!existing) c.stats.openPositions += 1;
      if (side) m.yesPool += amount;
      else m.noPool += amount;
      if (goal) m.goalStake += amount;
      d.positions[key] = existing
        ? { ...existing, amount: existing.amount + amount }
        : { market: marketId, child: childId, side, amount, claimed: false, placedAt: ts };
      this.log(
        d,
        "PredictionPlaced",
        guessText(c.nickname, side, amount, m.question),
        { child: childId, market: marketId, parent: c.parent }
      );
    });
  }

  /** Anyone can call; the points always go to the position's child. */
  async claim(marketId: number, childId: string) {
    let payout = 0;
    this.commit((d) => {
      const key = positionKey(marketId, childId);
      const pos = d.positions[key];
      if (!pos || pos.claimed) throw new MaybeeError("NotFound", {}, "Nothing to claim");
      const m = this.market(d, marketId);
      if (m.status !== "resolved" && m.status !== "cancelled") {
        throw new MaybeeError("InvalidInput", {}, "Not resolved yet");
      }
      const c = this.child(d, childId);
      const ts = nowSeconds();
      payout = settledPayout(m, pos, c.policy.refundOnFailBps);
      c.stats = statsAfterClaim(c, m, pos, ts);
      c.points += payout;
      delete d.positions[key];
      const isGoal = m.scope.kind === "goal";
      (d.history[childId] ??= []).unshift({
        market: m.id,
        question: m.question,
        category: m.category,
        side: pos.side,
        amount: pos.amount,
        payout,
        won: m.status === "resolved" && (isGoal ? m.outcome === true : pos.side === m.outcome),
        goal: isGoal,
        cancelled: m.status === "cancelled",
        ts,
      });
      this.log(d, "Claimed", `${c.nickname} collected ${payout} points from "${m.question}"`, {
        child: childId,
        market: marketId,
        parent: c.parent,
      });
    });
    return payout;
  }

  async claimAllowance(signer: Pubkey, childId: string) {
    this.commit((d) => {
      const c = this.signedChild(d, signer, childId);
      if (!c.active) throw new MaybeeError("ChildPaused");
      const ts = nowSeconds();
      const next = c.stats.lastAllowanceTs + 7 * 86_400;
      if (c.stats.lastAllowanceTs && ts < next) {
        throw new MaybeeError("AllowanceNotReady", { daysLeft: Math.ceil((next - ts) / 86_400) });
      }
      c.points += c.policy.weeklyAllowance;
      c.stats.lastAllowanceTs = ts;
      this.log(d, "AllowanceClaimed", `${c.nickname} claimed ${c.policy.weeklyAllowance} weekly points`, {
        child: childId,
        parent: c.parent,
      });
    });
  }

  async requestLimitChange(signer: Pubkey, childId: string, kind: LimitKind, requestedValue: number, reasonCode: number) {
    let request!: LimitRequest;
    this.commit((d) => {
      const c = this.signedChild(d, signer, childId);
      const nonce = Object.values(d.limitRequests).filter((r) => r.child === childId).length;
      request = {
        id: `${childId}:${nonce}`,
        child: childId,
        nonce,
        kind,
        requestedValue,
        reasonCode,
        status: "pending",
        createdAt: nowSeconds(),
      };
      d.limitRequests[request.id] = request;
      this.log(d, "LimitRequested", `${c.nickname} asked: ${describeLimit(kind, requestedValue)}`, {
        child: childId,
        parent: c.parent,
      });
    });
    return request;
  }

  async respondLimitRequest(parent: Pubkey, requestId: string, approve: boolean) {
    this.commit((d) => {
      const r = d.limitRequests[requestId];
      if (!r || r.status !== "pending") throw new MaybeeError("NotFound");
      const c = this.ownedChild(d, parent, r.child);
      r.status = approve ? "approved" : "denied";
      if (approve) applyLimit(c, r.kind, r.requestedValue);
      this.log(
        d,
        "LimitResponded",
        `${approve ? "Approved" : "Not this time"}: ${c.nickname}'s request to ${describeLimit(r.kind, r.requestedValue)}`,
        { child: c.id, parent }
      );
    });
  }

  // --- Personal Goals ---------------------------------------------------------

  async proposeGoal(signer: Pubkey, childId: string, title: string, deadline: number, stake: number) {
    const text = title.trim();
    if (!text || text.length > GOAL_TITLE_MAX) {
      throw new MaybeeError("InvalidInput", {}, `Goal must be 1-${GOAL_TITLE_MAX} characters`);
    }
    if (deadline <= nowSeconds()) throw new MaybeeError("InvalidInput", {}, "Pick a deadline in the future");
    let market!: Market;
    this.commit((d) => {
      const c = this.signedChild(d, signer, childId);
      const ts = nowSeconds();
      assertCanProposeGoal(c, stake, ts);
      c.stats = rollWeek(c.stats, ts);
      c.points -= stake;
      c.stats.openPositions += 1;
      market = this.insertMarket(
        d,
        signer,
        { kind: "goal", parent: c.parent, child: childId },
        {
          category: Category.Goals,
          question: text,
          closeTs: deadline,
          resolveAfterTs: deadline,
          source: { kind: "manual" },
        },
        "pendingApproval",
        { stake }
      );
      market.yesPool = stake;
      d.positions[positionKey(market.id, childId)] = {
        market: market.id,
        child: childId,
        side: true,
        amount: stake,
        claimed: false,
        placedAt: ts,
      };
      this.log(d, "GoalProposed", `${c.nickname} set a goal: "${text}" (${stake} points)`, {
        child: childId,
        parent: c.parent,
        market: market.id,
      });
    });
    return market;
  }

  async approveGoal(parent: Pubkey, marketId: number, matchBps: number) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      if (m.scope.kind !== "goal" || m.scope.parent !== parent) throw new MaybeeError("NotAuthorized");
      if (m.status !== "pendingApproval") throw new MaybeeError("InvalidInput", {}, "Goal is not waiting");
      m.matchBps = matchBps;
      m.status = "open";
      const c = this.child(d, m.scope.child);
      this.log(d, "GoalApproved", `Goal approved for ${c.nickname} with a ${matchBps / 10_000}x bonus`, {
        parent,
        child: c.id,
        market: m.id,
      });
    });
  }

  async rejectGoal(parent: Pubkey, marketId: number) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      if (m.scope.kind !== "goal" || m.scope.parent !== parent) throw new MaybeeError("NotAuthorized");
      if (m.status !== "pendingApproval") throw new MaybeeError("InvalidInput", {}, "Goal is not waiting");
      const c = this.child(d, m.scope.child);
      m.status = "cancelled";
      // The stake goes straight back; the goal never opened.
      c.points += m.goalStake;
      c.stats.openPositions = Math.max(0, c.stats.openPositions - 1);
      delete d.positions[positionKey(m.id, c.id)];
      this.log(d, "GoalRejected", `Goal not approved this time: "${m.question}". Points returned.`, {
        parent,
        child: c.id,
        market: m.id,
      });
    });
  }

  async resolveGoal(parent: Pubkey, marketId: number, achieved: boolean, note: string | null) {
    this.commit((d) => {
      const m = this.market(d, marketId);
      if (m.scope.kind !== "goal" || m.scope.parent !== parent) throw new MaybeeError("NotAuthorized");
      if (m.status !== "open") throw new MaybeeError("InvalidInput", {}, "Goal is not open");
      if (nowSeconds() < m.resolveAfterTs) throw new MaybeeError("InvalidInput", {}, "The deadline has not passed yet");
      m.status = "resolved";
      m.outcome = achieved;
      m.evidenceUri = note ? note.slice(0, EVIDENCE_MAX) : null;
      const c = this.child(d, m.scope.child);
      this.log(d, "GoalResolved", `${c.nickname} ${achieved ? "achieved" : "didn't make"} "${m.question}"`, {
        parent,
        child: c.id,
        market: m.id,
      });
    });
  }
}

export const applyLimit = (c: ChildProfile, kind: LimitKind, value: number) => {
  const p = c.policy;
  switch (kind) {
    case LimitKind.EnableCategory:
      p.allowedCategories |= 1 << value;
      break;
    case LimitKind.MaxStake:
      p.maxStakePerMarket = value;
      break;
    case LimitKind.WeeklyLossCap:
      p.weeklyLossCap = value;
      break;
    case LimitKind.MaxOpenPositions:
      p.maxOpenPositions = value;
      break;
    case LimitKind.EndCooldown:
      c.stats.cooldownUntil = 0;
      c.stats.consecutiveLosses = 0;
      break;
    case LimitKind.ExtendHours:
      p.allowedHoursEnd = Math.min(24, value);
      break;
  }
};

export const describeLimit = (kind: LimitKind, value: number) => {
  switch (kind) {
    case LimitKind.EnableCategory:
      return `turn on ${categoryInfo(value as Category)?.name ?? "a topic"}`;
    case LimitKind.MaxStake:
      return `allow up to ${value} points per question`;
    case LimitKind.WeeklyLossCap:
      return `raise the weekly limit to ${value} points`;
    case LimitKind.MaxOpenPositions:
      return `allow ${value} predictions at once`;
    case LimitKind.EndCooldown:
      return "end the break early";
    case LimitKind.ExtendHours:
      return `play until ${String(value).padStart(2, "0")}:00`;
  }
};

export { daysUntilNextWeek };

export const maybee = new LocalMaybee();
