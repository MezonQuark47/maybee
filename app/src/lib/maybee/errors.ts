// Every rule violation has its own code (mirrored by the Anchor program's
// error enum) and a friendly message for kids.

import { categoryInfo } from "./categories";
import { Category, LimitKind } from "./types";

export type RefusalCode =
  | "CategoryNotAllowed"
  | "StakeTooHigh"
  | "WeeklyLossCapReached"
  | "TooManyOpenPredictions"
  | "CoolingDown"
  | "OutsideAllowedHours"
  | "ChildPaused"
  | "InsufficientPoints"
  | "MarketClosed"
  | "GoalYesOnly"
  | "GoalStakeLocked"
  | "NotYourGoal"
  | "WrongFamily"
  | "SideAlreadyChosen"
  | "AmountTooSmall"
  | "AllowanceNotReady";

export interface RefusalParams {
  category?: Category;
  limit?: number;
  count?: number;
  daysLeft?: number;
  until?: number;
  start?: number;
  end?: number;
  points?: number;
  side?: boolean;
}

export class MaybeeError extends Error {
  constructor(
    public code: RefusalCode | "NotAuthorized" | "NotFound" | "InvalidInput",
    public params: RefusalParams = {},
    detail?: string
  ) {
    super(detail ?? code);
    this.name = "MaybeeError";
  }
}

const pad = (n: number) => String(n).padStart(2, "0");

export const clockTime = (unixSeconds: number, utcOffsetMinutes: number) => {
  const local = new Date((unixSeconds + utcOffsetMinutes * 60) * 1000);
  return `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
};

export interface KidMessage {
  emoji: string;
  title: string;
  body: string;
  /** The limit change to suggest when the kid taps "Ask my parent". */
  ask?: { kind: LimitKind; label: string };
}

export const kidMessage = (
  code: MaybeeError["code"],
  p: RefusalParams,
  utcOffsetMinutes = 180
): KidMessage => {
  switch (code) {
    case "CategoryNotAllowed": {
      const c = p.category !== undefined ? categoryInfo(p.category) : null;
      return {
        emoji: c?.emoji ?? "🔒",
        title: "This topic isn't turned on yet",
        body: `${c ? `"${c.name}" questions are` : "This topic is"} switched off for now. Want to ask your parent?`,
        ask: { kind: LimitKind.EnableCategory, label: "Ask to turn it on" },
      };
    }
    case "StakeTooHigh":
      return {
        emoji: "🧮",
        title: "That's a bit much",
        body: `Your limit is ${p.limit} points per question. Try a smaller amount!`,
        ask: { kind: LimitKind.MaxStake, label: "Ask for a bigger limit" },
      };
    case "WeeklyLossCapReached":
      return {
        emoji: "📅",
        title: "This week's limit is used up",
        body: `You've used this week's points-at-risk limit. A new week starts in ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}.`,
        ask: { kind: LimitKind.WeeklyLossCap, label: "Ask for more this week" },
      };
    case "TooManyOpenPredictions":
      return {
        emoji: "⏳",
        title: "Lots of guesses waiting",
        body: `You already have ${p.count} predictions waiting. Let's wait for one to finish!`,
        ask: { kind: LimitKind.MaxOpenPositions, label: "Ask for one more" },
      };
    case "CoolingDown":
      return {
        emoji: "🌙",
        title: "Time for a little break",
        body: `You can play again at ${clockTime(p.until ?? 0, utcOffsetMinutes)}.`,
        ask: { kind: LimitKind.EndCooldown, label: "Ask to play now" },
      };
    case "OutsideAllowedHours":
      return {
        emoji: "⏰",
        title: "Predictions are sleeping",
        body: `Predictions are open between ${pad(p.start ?? 7)}:00 and ${pad(p.end ?? 21)}:00.`,
        ask: { kind: LimitKind.ExtendHours, label: "Ask for a little longer" },
      };
    case "ChildPaused":
      return { emoji: "⏸️", title: "Your account is paused", body: "Your parent paused your account for now." };
    case "InsufficientPoints":
      return {
        emoji: "🍯",
        title: "Not enough points",
        body: `You have ${p.points} points. Try a smaller amount!`,
      };
    case "MarketClosed":
      return { emoji: "🔔", title: "This question is closed", body: "No more guesses on this one. Let's see what happens!" };
    case "GoalYesOnly":
      return {
        emoji: "💪",
        title: "Believe in yourself!",
        body: "You can only back your own goal with YES.",
      };
    case "GoalStakeLocked":
      return {
        emoji: "🔒",
        title: "Your goal is all set",
        body: "A goal keeps the points you picked when you set it. Your parent agreed to that amount.",
      };
    case "NotYourGoal":
      return { emoji: "🎯", title: "That's someone else's goal", body: "Only the kid who set a goal can back it." };
    case "WrongFamily":
      return { emoji: "🏠", title: "Not your family's question", body: "This question belongs to another family." };
    case "SideAlreadyChosen":
      return {
        emoji: "🤝",
        title: "Stick with your hunch",
        body: `You already picked ${p.side ? "YES" : "NO"} here. You can add more points to the same answer.`,
      };
    case "AmountTooSmall":
      return { emoji: "🐝", title: "Pick some points", body: "Choose at least 1 point." };
    case "AllowanceNotReady":
      return {
        emoji: "🎁",
        title: "Not yet!",
        body: `Your weekly points arrive in ${p.daysLeft} day${p.daysLeft === 1 ? "" : "s"}.`,
      };
    default:
      return { emoji: "🙈", title: "Something went wrong", body: "Please try again in a moment." };
  }
};

/** Fixed reasons a kid can pick when asking for a change (never free text). */
export const REASONS = [
  "I want to try a new topic",
  "I want to predict more this week",
  "I want to back a bigger guess",
  "I'm ready to play again",
  "I want to play a little later today",
];
