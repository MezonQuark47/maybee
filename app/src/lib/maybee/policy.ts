import { DEFAULT_ALLOWED_MASK } from "./categories";
import type { ChildStats, Policy } from "./types";

export const DEFAULT_POLICY: Policy = {
  allowedCategories: DEFAULT_ALLOWED_MASK,
  maxStakePerMarket: 20,
  weeklyLossCap: 100,
  maxOpenPositions: 5,
  cooldownAfterLosses: 3,
  cooldownSeconds: 86_400,
  allowedHoursStart: 7,
  allowedHoursEnd: 21,
  utcOffsetMinutes: 180,
  weeklyAllowance: 50,
  refundOnFailBps: 5_000,
};

/** The browser's UTC offset in minutes, within the ±14 h the program accepts. */
export const localOffsetMinutes = () => Math.max(-840, Math.min(840, -new Date().getTimezoneOffset()));

export const DEFAULT_STARTING_POINTS = 100;

/** Devnet SOL the parent sends to a new child key for fees and rent. */
export const DEFAULT_CHILD_FEE_SOL = 0.05;

/** Every new market gets this much play liquidity on each side so odds exist from the start. */
export const DEFAULT_SEED = 100;

export const MAX_CHILDREN = 8;
export const NICKNAME_MAX = 24;
export const QUESTION_MAX = 140;
export const GOAL_TITLE_MAX = 60;
export const EVIDENCE_MAX = 200;

export const WEEK_SECONDS = 604_800;

export const emptyStats = (): ChildStats => ({
  wins: 0,
  losses: 0,
  currentStreak: 0,
  bestStreak: 0,
  consecutiveLosses: 0,
  cooldownUntil: 0,
  openPositions: 0,
  weekIndex: 0,
  weekAtRisk: 0,
  weekLost: 0,
  lastAllowanceTs: 0,
});

/** Avatar ids map to friendly animal emoji; no photos, ever. */
export const AVATARS = ["🐝", "🦊", "🐼", "🐸", "🦉", "🐯", "🐨", "🐙", "🦄", "🐢", "🐧", "🦁"];

export const avatarEmoji = (id: number) => AVATARS[id % AVATARS.length];
