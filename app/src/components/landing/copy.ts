// The landing story, shared by every design concept so they can be compared on looks alone.

export const PITCH =
  "Maybee is a play-points prediction game where kids learn probability, patience and goal-setting. Parents choose the topics and the limits, and a Solana program enforces every rule, so not even the app can bypass them.";

export const TRUST = ["Points only, never money", "Parents see everything", "No chat, no photos"];

/** The sample question used across the story. Payout: 10 points at 38% YES returns about 26. */
export const QUESTION = {
  topic: "Weather",
  emoji: "🌦️",
  text: "Will it rain in Izmir this Saturday?",
  closes: "closes in 2d 4h",
  yes: 38,
  stake: 10,
  payout: 26,
};

export const STEPS = [
  {
    emoji: "🤔",
    title: "A question pops up",
    body: "Weather, space, animals, movies and family questions, only from the topics a parent switched on.",
  },
  {
    emoji: "👆",
    title: "Pick YES or NO",
    body: "Back a guess with a few play points. The odds move as others guess, so kids see probability in action.",
  },
  {
    emoji: "🍯",
    title: "Right? Collect honey",
    body: "Right guesses grow points and streaks. Wrong ones teach something, and goals earn a parent's bonus.",
  },
];

/** The default rules a parent starts from (DEFAULT_POLICY). */
export const RULES = [
  { emoji: "🧩", title: "Topics", value: "6 of 8 on", body: "Sports and money stay off until a parent switches them on." },
  { emoji: "🎯", title: "Points per question", value: "20 max", body: "No single guess can risk more than this." },
  { emoji: "📅", title: "Weekly limit", value: "100 a week", body: "Points at risk plus points lost, reset every week." },
  { emoji: "🧘", title: "Break after losses", value: "3 in a row", body: "Three misses in a row start a 24-hour break." },
  { emoji: "🌙", title: "Play hours", value: "07:00 to 21:00", body: "No guesses at bedtime, in the family's own time zone." },
  { emoji: "💌", title: "Ask my parent", value: "1 tap", body: "When a rule says no, kids can ask and parents answer with one tap." },
];

export const REFUSAL = {
  emoji: "🧮",
  title: "That's a bit much",
  body: "Your limit is 20 points per question. Try a smaller amount!",
};

export const ORACLES = [
  {
    emoji: "📈",
    title: "Pyth prices",
    body: "Money questions settle from Pyth price accounts on Solana. Anyone can press Check result, using a price from just after the deadline.",
  },
  {
    emoji: "🌦️",
    title: "Weather robot",
    body: "Reads Open-Meteo and signs the answer with its own key. The data link is saved on-chain as evidence.",
  },
  {
    emoji: "🏠",
    title: "Grown-ups",
    body: "Family questions, like Friday's pizza, are settled by the parent who asked them.",
  },
];

export const WHY_SOLANA = [
  {
    emoji: "📜",
    title: "Rules live in the program",
    body: "Topics, stake caps, weekly limits, breaks and hours are checked by the Solana program on every guess.",
  },
  {
    emoji: "⚖️",
    title: "Trustless results",
    body: "Prices come straight from Pyth accounts on-chain, and anyone, even a kid, can settle a question.",
  },
  {
    emoji: "🪶",
    title: "Kid-sized actions",
    body: "A 5-point guess is a real transaction that costs a fraction of a cent, so tiny, frequent actions work.",
  },
  {
    emoji: "👛",
    title: "Wallet-native parents",
    body: "Parents sign with Solflare or Phantom. Kids never need a wallet: their key is locked with a PIN.",
  },
];

export const SAFETY = [
  "Points only: no tokens, no transfers, no cash-out, ever",
  "No personal data: a nickname and an animal avatar",
  "No chat, no photos, no free text between kids",
  "Kids can only exist if a parent creates them",
  "Parents see every guess, goal and request",
];

export const LINKS = { parent: "/parent", invite: "/join", kid: "/kid" };
