// "Pick one" family questions ("Who will read the most books this week?").
// The program only knows YES/NO questions, so a pick-one question is a set of YES/NO
// questions created together, one per option, whose texts share a stem:
//   "Who will read the most books this week? · Little Owl"
// Picking an option is a YES on that option's question. When the parent names the winner,
// the winner's question settles YES and every other option NO, in one transaction.
// Multi-outcome markets on Polymarket are built the same way.

import type { Market, Position } from "./types";

export const CHOICE_SEPARATOR = " · ";
export const CHOICE_MIN_OPTIONS = 2;
export const CHOICE_MAX_OPTIONS = 5;
export const CHOICE_OPTION_MAX = 24;

export const choiceQuestion = (stem: string, option: string) => `${stem.trim()}${CHOICE_SEPARATOR}${option.trim()}`;

/** The stem and option of a pick-one question's text, or null for a plain YES/NO question. */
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

/** Splits markets into pick-one groups (same family, stem and times, 2+ options) and everything else. */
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

/** The pick-one group a market belongs to, looked up among all markets. */
export const choiceGroupOf = (market: Market, all: Market[]) => {
  if (market.scope.kind !== "family" || !splitChoice(market.question)) return null;
  return groupChoices(all).choices.find((g) => g.options.some((o) => o.market.id === market.id)) ?? null;
};

/** The option the parent named as the winner, once the group is settled. */
export const choiceWinner = (group: ChoiceGroup) =>
  group.options.find((o) => o.market.status === "resolved" && o.market.outcome === true) ?? null;

export const groupStatus = (group: ChoiceGroup): Market["status"] => {
  const statuses = group.options.map((o) => o.market.status);
  if (statuses.some((s) => s === "open")) return "open";
  if (statuses.every((s) => s === "cancelled")) return "cancelled";
  return "resolved";
};

/** Points the family's kids put on each option (the seed is nobody's), to show how they are picking. */
export const pickedPoints = (option: ChoiceOption) => Math.max(0, option.market.yesPool - option.market.seedYes);

/** The kid's pick in a group: the option whose question holds their YES. */
export const kidPick = (group: ChoiceGroup, positions: Record<string, Position>, childId: string, key: (m: number, c: string) => string) =>
  group.options.find((o) => positions[key(o.market.id, childId)]?.side === true) ?? null;

/** Diary line for a guess; a pick-one guess reads "picked Little Owl". */
export const guessText = (nickname: string, side: boolean, amount: number, question: string) => {
  const choice = splitChoice(question);
  return choice && side
    ? `${nickname} picked ${choice.option} with ${amount} points on "${choice.stem}"`
    : `${nickname} guessed ${side ? "YES" : "NO"} with ${amount} points on "${question}"`;
};
