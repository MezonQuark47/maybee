import type { Market, Position } from "./types";

export const CHOICE_SEPARATOR = " · ";
export const CHOICE_MIN_OPTIONS = 2;
export const CHOICE_MAX_OPTIONS = 5;
export const CHOICE_OPTION_MAX = 24;

export const choiceQuestion = (stem: string, option: string) => `${stem.trim()}${CHOICE_SEPARATOR}${option.trim()}`;

export const splitChoice = (question: string) => {
  const at = question.lastIndexOf(CHOICE_SEPARATOR);
  if (at <= 0) return null;
  const option = question.slice(at + CHOICE_SEPARATOR.length).trim();
  return option ? { stem: question.slice(0, at).trim(), option } : null;
};

export interface ChoiceOption {
  option: string;
  market: Market;
}

export interface ChoiceGroup {
  key: string;
  stem: string;
  parent: string;
  closeTs: number;
  resolveAfterTs: number;
  options: ChoiceOption[];
}

const groupKey = (parent: string, stem: string, closeTs: number, resolveAfterTs: number) =>
  `${parent}|${stem}|${closeTs}|${resolveAfterTs}`;

export const groupChoices = (markets: Market[]) => {
  const groups = new Map<string, ChoiceGroup>();
  const singles: Market[] = [];
  for (const m of markets) {
    const split = m.scope.kind === "family" ? splitChoice(m.question) : null;
    if (!split || m.scope.kind !== "family") {
      singles.push(m);
      continue;
    }
    const key = groupKey(m.scope.parent, split.stem, m.closeTs, m.resolveAfterTs);
    const group = groups.get(key) ?? {
      key,
      stem: split.stem,
      parent: m.scope.parent,
      closeTs: m.closeTs,
      resolveAfterTs: m.resolveAfterTs,
      options: [],
    };
    group.options.push({ option: split.option, market: m });
    groups.set(key, group);
  }
  const choices: ChoiceGroup[] = [];
  for (const group of groups.values()) {
    if (group.options.length >= CHOICE_MIN_OPTIONS) {
      group.options.sort((a, b) => a.market.id - b.market.id);
      choices.push(group);
    } else {
      singles.push(...group.options.map((o) => o.market));
    }
  }
  return { choices, singles };
};

export const choiceGroupOf = (market: Market, all: Market[]) => {
  if (market.scope.kind !== "family" || !splitChoice(market.question)) return null;
  return groupChoices(all).choices.find((g) => g.options.some((o) => o.market.id === market.id)) ?? null;
};

export const choiceWinner = (group: ChoiceGroup) =>
  group.options.find((o) => o.market.status === "resolved" && o.market.outcome === true) ?? null;

export const groupStatus = (group: ChoiceGroup): Market["status"] => {
  const statuses = group.options.map((o) => o.market.status);
  if (statuses.some((s) => s === "open")) return "open";
  if (statuses.every((s) => s === "cancelled")) return "cancelled";
  return "resolved";
};

export const pickedPoints = (option: ChoiceOption) => Math.max(0, option.market.yesPool - option.market.seedYes);

export const kidPick = (group: ChoiceGroup, positions: Record<string, Position>, childId: string, key: (m: number, c: string) => string) =>
  group.options.find((o) => positions[key(o.market.id, childId)]?.side === true) ?? null;

export const guessText = (nickname: string, side: boolean, amount: number, question: string) => {
  const choice = splitChoice(question);
  return choice && side
    ? `${nickname} picked ${choice.option} with ${amount} points on "${choice.stem}"`
    : `${nickname} guessed ${side ? "YES" : "NO"} with ${amount} points on "${question}"`;
};
