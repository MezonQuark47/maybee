export type Pubkey = string;

export enum Category {
  Weather = 0,
  Space = 1,
  Animals = 2,
  Movies = 3,
  Sports = 4,
  Money = 5,
  Family = 6,
  Goals = 7,
}

export interface Policy {
  allowedCategories: number;
  maxStakePerMarket: number;
  weeklyLossCap: number;
  maxOpenPositions: number;
  cooldownAfterLosses: number;
  cooldownSeconds: number;
  allowedHoursStart: number;
  allowedHoursEnd: number;
  utcOffsetMinutes: number;
  weeklyAllowance: number;
  refundOnFailBps: number;
}

export interface ChildStats {
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
  consecutiveLosses: number;
  cooldownUntil: number;
  openPositions: number;
  weekIndex: number;
  weekAtRisk: number;
  weekLost: number;
  lastAllowanceTs: number;
}

export interface ChildProfile {
  id: string;
  parent: Pubkey;
  index: number;
  childSigner: Pubkey;
  nickname: string;
  avatarId: number;
  points: number;
  active: boolean;
  policy: Policy;
  stats: ChildStats;
  createdAt: number;
}

export interface ParentProfile {
  parent: Pubkey;
  childCount: number;
  createdAt: number;
}

export type MarketScope =
  | { kind: "global" }
  | { kind: "family"; parent: Pubkey }
  | { kind: "goal"; parent: Pubkey; child: string };

export enum Comparator {
  Above = 0,
  Below = 1,
}

export enum WeatherMetric {
  MaxTemperature = 0,
  MinTemperature = 1,
  Precipitation = 2,
  Snowfall = 3,
}

export type ResolutionSource =
  | { kind: "manual" }
  | {
      kind: "resolver";
      place: string;
      latE4: number;
      lonE4: number;
      metric: WeatherMetric;
      thresholdE2: number;
      comparator: Comparator;
      date: number;
    }
  | {
      kind: "pyth";
      feedId: string;
      feedLabel: string;
      threshold: number;
      expo: number;
      comparator: Comparator;
      maxAgeSecs: number;
    };

export type MarketStatus = "pendingApproval" | "open" | "resolved" | "cancelled";

export interface Market {
  id: number;
  creator: Pubkey;
  scope: MarketScope;
  category: Category;
  question: string;
  closeTs: number;
  resolveAfterTs: number;
  source: ResolutionSource;
  seedYes: number;
  seedNo: number;
  yesPool: number;
  noPool: number;
  status: MarketStatus;
  outcome: boolean | null;
  evidenceUri: string | null;
  goalStake: number;
  matchBps: number;
  createdAt: number;
}

export interface Position {
  market: number;
  child: string;
  side: boolean;
  amount: number;
  claimed: boolean;
  placedAt: number;
}

export enum LimitKind {
  EnableCategory = 0,
  MaxStake = 1,
  WeeklyLossCap = 2,
  MaxOpenPositions = 3,
  EndCooldown = 4,
  ExtendHours = 5,
}

export type LimitStatus = "pending" | "approved" | "denied";

export interface LimitRequest {
  id: string;
  child: string;
  nonce: number;
  kind: LimitKind;
  requestedValue: number;
  reasonCode: number;
  status: LimitStatus;
  createdAt: number;
}

export type ActivityKind =
  | "ChildCreated"
  | "PolicyUpdated"
  | "PredictionPlaced"
  | "MarketResolved"
  | "Claimed"
  | "GoalProposed"
  | "GoalApproved"
  | "GoalRejected"
  | "GoalResolved"
  | "LimitRequested"
  | "LimitResponded"
  | "AllowanceClaimed"
  | "PointsGranted"
  | "ChildPaused"
  | "ChildResumed"
  | "SignerRotated";

export interface ActivityEvent {
  id: string;
  ts: number;
  kind: ActivityKind;
  parent?: Pubkey;
  child?: string;
  market?: number;
  text: string;
}
