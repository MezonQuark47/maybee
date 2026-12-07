// Example questions from the product spec, with resolution sources and timing
// relative to "now". Used by the demo seed, the curator page and the parent page.

import { PRICE_FEEDS } from "./feeds";
import { Category, Comparator, WeatherMetric, type ResolutionSource } from "./types";

export interface MarketDraft {
  category: Category;
  question: string;
  closeTs: number;
  resolveAfterTs: number;
  source: ResolutionSource;
}

const MINUTE = 60;
const HOUR = 3_600;
const DAY = 86_400;
const TR_OFFSET = 180 * MINUTE;

/** Unix seconds for a local (UTC+3) wall-clock time `days` days from today. */
const localAt = (now: number, days: number, hour: number, minute = 0) => {
  const localMidnight = Math.floor((now + TR_OFFSET) / DAY) * DAY - TR_OFFSET;
  return localMidnight + days * DAY + hour * HOUR + minute * MINUTE;
};

/** Days from today until the next given weekday (0 = Sunday), local time. */
const daysUntil = (now: number, weekday: number) => {
  const today = new Date((now + TR_OFFSET) * 1000).getUTCDay();
  const diff = (weekday - today + 7) % 7;
  return diff === 0 ? 7 : diff;
};

const feed = (key: string) => PRICE_FEEDS.find((f) => f.key === key)!;

const weather = (
  place: string,
  lat: number,
  lon: number,
  metric: WeatherMetric,
  threshold: number,
  comparator: Comparator,
  date: number
): ResolutionSource => ({
  kind: "resolver",
  place,
  latE4: Math.round(lat * 1e4),
  lonE4: Math.round(lon * 1e4),
  metric,
  thresholdE2: Math.round(threshold * 100),
  comparator,
  date,
});

const pyth = (key: string, price: number, comparator: Comparator): ResolutionSource => {
  const f = feed(key);
  return {
    kind: "pyth",
    feedId: f.feedId,
    feedLabel: f.label,
    threshold: Math.round(price * 10 ** -f.expo),
    expo: f.expo,
    comparator,
    maxAgeSecs: f.maxAgeSecs,
  };
};

const manual: ResolutionSource = { kind: "manual" };

/** Global (curator) markets: at least two per category, some closing within minutes for a live demo. */
export const globalTemplates = (now: number, livePrices: Partial<Record<string, number>> = {}): MarketDraft[] => {
  const sat = daysUntil(now, 6);
  const fri = daysUntil(now, 5);
  const sun = daysUntil(now, 0);
  const sol = livePrices.SOLUSD ? Math.round(livePrices.SOLUSD) : 61;
  const gold = livePrices.XAUUSD ? Math.round(livePrices.XAUUSD / 10) * 10 : 3750;

  return [
    // Weather: resolved automatically by the weather robot (Open-Meteo).
    {
      category: Category.Weather,
      question: "Will today's highest temperature in Istanbul be above 8°C?",
      closeTs: now + 6 * MINUTE,
      resolveAfterTs: now + 7 * MINUTE,
      source: weather("Istanbul", 41.0082, 28.9784, WeatherMetric.MaxTemperature, 8, Comparator.Above, localAt(now, 0, 0)),
    },
    {
      category: Category.Weather,
      question: "Will tomorrow's highest temperature in Ankara be above 10°C?",
      closeTs: localAt(now, 0, 21),
      resolveAfterTs: localAt(now, 2, 0),
      source: weather("Ankara", 39.9334, 32.8597, WeatherMetric.MaxTemperature, 10, Comparator.Above, localAt(now, 1, 0)),
    },
    {
      category: Category.Weather,
      question: "Will it rain in Izmir this Saturday?",
      closeTs: localAt(now, sat - 1, 21),
      resolveAfterTs: localAt(now, sat + 1, 0),
      source: weather("Izmir", 38.4237, 27.1428, WeatherMetric.Precipitation, 0.1, Comparator.Above, localAt(now, sat, 0)),
    },
    {
      category: Category.Weather,
      question: "Will it snow in Istanbul on Dec 20?",
      closeTs: Date.UTC(2026, 11, 19, 18) / 1000,
      resolveAfterTs: Date.UTC(2026, 11, 20, 21) / 1000,
      source: weather("Istanbul", 41.0082, 28.9784, WeatherMetric.Snowfall, 0.1, Comparator.Above, Date.UTC(2026, 11, 19, 21) / 1000),
    },
    // Space & Science.
    {
      category: Category.Space,
      question: "Will the next scheduled rocket launch lift off on its planned day?",
      closeTs: localAt(now, 2, 20),
      resolveAfterTs: localAt(now, 3, 12),
      source: manual,
    },
    {
      category: Category.Space,
      question: "Will a new space telescope image be published this week?",
      closeTs: localAt(now, sun - 1, 20),
      resolveAfterTs: localAt(now, sun, 21),
      source: manual,
    },
    // Animals & Nature.
    {
      category: Category.Animals,
      question: "Will the zoo announce the new baby animal's name before Friday?",
      closeTs: localAt(now, fri - 1, 20),
      resolveAfterTs: localAt(now, fri, 9),
      source: manual,
    },
    {
      category: Category.Animals,
      question: "Will the first snowfall in Erzurum happen before Dec 15?",
      closeTs: Date.UTC(2026, 11, 13, 18) / 1000,
      resolveAfterTs: Date.UTC(2026, 11, 14, 21) / 1000,
      source: manual,
    },
    // Movies, Games & Music.
    {
      category: Category.Movies,
      question: "Will the new animated movie be #1 at the box office this weekend?",
      closeTs: localAt(now, fri, 18),
      resolveAfterTs: localAt(now, sun + 1, 12),
      source: manual,
    },
    {
      category: Category.Movies,
      question: "Will the game's new season launch on schedule?",
      closeTs: localAt(now, 3, 18),
      resolveAfterTs: localAt(now, 4, 12),
      source: manual,
    },
    // Sports (off by default for new kids).
    {
      category: Category.Sports,
      question: "Will the national team score 2 or more goals in Saturday's match?",
      closeTs: localAt(now, sat, 18),
      resolveAfterTs: localAt(now, sat, 23),
      source: manual,
    },
    {
      category: Category.Sports,
      question: "Will the home team win this weekend's derby?",
      closeTs: localAt(now, sun, 17),
      resolveAfterTs: localAt(now, sun, 22),
      source: manual,
    },
    // Money & Prices: settled by Pyth, permissionless.
    {
      category: Category.Money,
      question: `Will 1 SOL be worth more than $${sol} in 10 minutes?`,
      closeTs: now + 8 * MINUTE,
      resolveAfterTs: now + 10 * MINUTE,
      source: pyth("SOLUSD", sol, Comparator.Above),
    },
    {
      category: Category.Money,
      question: "Will 1 euro be worth more than 1.05 US dollars on Friday at 18:00?",
      closeTs: localAt(now, fri, 17, 30),
      resolveAfterTs: localAt(now, fri, 18),
      source: pyth("EURUSD", 1.05, Comparator.Above),
    },
    {
      category: Category.Money,
      question: `Will gold be above $${gold.toLocaleString("en-US")} per ounce on Friday at 18:00?`,
      closeTs: localAt(now, fri, 17, 30),
      resolveAfterTs: localAt(now, fri, 18),
      source: pyth("XAUUSD", gold, Comparator.Above),
    },
  ];
};

/** Family questions a parent can start from. */
export const familyTemplates = (now: number): MarketDraft[] => {
  const fri = daysUntil(now, 5);
  return [
    {
      category: Category.Family,
      question: "Will we have pizza on Friday night?",
      closeTs: localAt(now, fri, 17),
      resolveAfterTs: localAt(now, fri, 21),
      source: manual,
    },
    {
      category: Category.Family,
      question: "Will grandpa win tonight's backgammon game?",
      closeTs: localAt(now, 0, 20),
      resolveAfterTs: localAt(now, 0, 22),
      source: manual,
    },
  ];
};

export const GOAL_TEMPLATES = [
  { emoji: "📚", title: "I will read for 20 minutes on 5 days this week" },
  { emoji: "🔬", title: "I will finish my science project by Sunday" },
  { emoji: "🧸", title: "I will tidy my room every day this week" },
  { emoji: "🐷", title: "I will save 50 points this week" },
];

export const sourceLabel = (source: ResolutionSource) => {
  switch (source.kind) {
    case "manual":
      return "Decided by a grown-up";
    case "resolver":
      return `Weather robot checks ${source.place}`;
    case "pyth":
      return `Pyth ${source.feedLabel} price feed`;
  }
};
