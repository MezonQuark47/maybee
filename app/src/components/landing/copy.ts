export const PITCH =
  "Maybee is a prediction game for kids, played with points instead of money. Parents pick the topics and set the limits, and a Solana program checks every guess against them. The app itself can't skip a rule.";

export const QUESTION = {
  topic: "Weather",
  emoji: "🌦️",
  text: "Will it rain in Izmir this Saturday?",
  closes: "closes in 2d 4h",
  yes: 38,
  stake: 10,
  payout: 26,
};

export const RULES = [
  { emoji: "🧩", title: "Topics", value: "6 of 8 on", body: "Sports and money stay off until a parent switches them on." },
  { emoji: "🎯", title: "Points per question", value: "20 max", body: "No single guess can risk more than this." },
  { emoji: "📅", title: "Weekly limit", value: "100 a week", body: "Points at risk plus points lost, reset every week." },
  { emoji: "🧘", title: "Break after losses", value: "3 in a row", body: "Three misses in a row start a break of 24 hours." },
  { emoji: "🌙", title: "Play hours", value: "07:00 to 21:00", body: "No guesses at bedtime, in the family's own time zone." },
  { emoji: "💌", title: "Ask my parent", value: "1 tap", body: "When a rule says no, kids can ask and parents answer with one tap." },
];

export const ORACLES = [
  {
    emoji: "📈",
    title: "Pyth prices",
    body: "Money questions settle from Pyth price accounts on Solana. Anyone can press Check result, using a price from just after the deadline.",
  },
  {
    emoji: "🌦️",
    title: "Weather robot",
    body: "Reads the weather data from Open-Meteo and signs the answer with its own key. The data link is saved on Solana as proof.",
  },
  {
    emoji: "🏠",
    title: "Parents",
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
    title: "Results anyone can check",
    body: "Prices come straight from Pyth accounts on Solana, and anyone can settle a price question.",
  },
  {
    emoji: "🪶",
    title: "Cheap enough for small guesses",
    body: "A guess of 5 points is a real transaction that costs a fraction of a cent, so small and frequent actions make sense.",
  },
  {
    emoji: "👛",
    title: "Wallets for parents only",
    body: "Parents sign with Solflare or Phantom. Kids don't need a wallet, because their key is locked with a PIN.",
  },
];

export const SAFETY = [
  "Only play points. No tokens, no transfers, nothing to cash out",
  "No personal data, just a nickname and an animal",
  "No chat, no photos, no free text between kids",
  "Only a parent can create a kid's account",
  "Parents see every guess, goal and request",
];

export const LINKS = { parent: "/parent", invite: "/join", kid: "/kid" };
