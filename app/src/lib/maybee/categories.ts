import { Category } from "./types";

export interface CategoryInfo {
  id: Category;
  name: string;
  emoji: string;
  /** Short helper line for parents. */
  parentHint: string;
  /** Friendly line for kids. */
  kidHint: string;
  defaultOn: boolean;
  createdBy: "curator" | "parent" | "child";
  resolvesBy: string;
  /** Soft background tint used on cards. */
  tint: string;
}

export const CATEGORIES: CategoryInfo[] = [
  {
    id: Category.Weather,
    name: "Weather",
    emoji: "🌦️",
    parentHint: "Rain, snow and temperatures. Resolved automatically from Open-Meteo data.",
    kidHint: "Guess tomorrow's sky!",
    defaultOn: true,
    createdBy: "curator",
    resolvesBy: "Weather robot (Open-Meteo)",
    tint: "#E3F4FF",
  },
  {
    id: Category.Space,
    name: "Space & Science",
    emoji: "🚀",
    parentHint: "Rocket launches and discoveries, resolved by the curator with a source link.",
    kidHint: "Rockets, stars and big discoveries.",
    defaultOn: true,
    createdBy: "curator",
    resolvesBy: "Curator, with an evidence link",
    tint: "#EEE9FF",
  },
  {
    id: Category.Animals,
    name: "Animals & Nature",
    emoji: "🐾",
    parentHint: "Zoo news and seasons in nature.",
    kidHint: "Baby animals, first snow, blooming flowers.",
    defaultOn: true,
    createdBy: "curator",
    resolvesBy: "Curator",
    tint: "#E6F7EC",
  },
  {
    id: Category.Movies,
    name: "Movies, Games & Music",
    emoji: "🎬",
    parentHint: "Box office, game seasons and new songs.",
    kidHint: "What will be the next big hit?",
    defaultOn: true,
    createdBy: "curator",
    resolvesBy: "Curator",
    tint: "#FFE9F0",
  },
  {
    id: Category.Sports,
    name: "Sports",
    emoji: "⚽",
    parentHint: "Match questions. Off by default: turn it on if your family enjoys sports.",
    kidHint: "Goals, wins and great matches.",
    defaultOn: false,
    createdBy: "curator",
    resolvesBy: "Curator",
    tint: "#E8F6E1",
  },
  {
    id: Category.Money,
    name: "Money & Prices",
    emoji: "💰",
    parentHint: "Prices like the euro or gold, settled trustlessly by a Pyth price feed. Off by default.",
    kidHint: "Prices go up and down. Let's guess!",
    defaultOn: false,
    createdBy: "curator",
    resolvesBy: "Pyth price feed, on-chain and automatic",
    tint: "#FFF3D6",
  },
  {
    id: Category.Family,
    name: "Family Questions",
    emoji: "🏠",
    parentHint: "Questions you write for your own kids, like Friday's dinner.",
    kidHint: "Fun guesses about your family.",
    defaultOn: true,
    createdBy: "parent",
    resolvesBy: "You",
    tint: "#FFEFE3",
  },
  {
    id: Category.Goals,
    name: "Personal Goals",
    emoji: "🎯",
    parentHint: "Your child proposes a goal and backs it with points. You approve it and decide if it was achieved.",
    kidHint: "Set a goal and go for it!",
    defaultOn: true,
    createdBy: "child",
    resolvesBy: "You",
    tint: "#E7F1FF",
  },
];

export const categoryInfo = (id: Category) => CATEGORIES[id];

export const DEFAULT_ALLOWED_MASK = CATEGORIES.reduce(
  (mask, c) => (c.defaultOn ? mask | (1 << c.id) : mask),
  0
);

export const isAllowed = (mask: number, category: Category) => (mask & (1 << category)) !== 0;

export const withCategory = (mask: number, category: Category, on: boolean) =>
  on ? mask | (1 << category) : mask & ~(1 << category);
