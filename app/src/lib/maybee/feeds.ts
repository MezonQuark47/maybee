// Pyth price feeds used by "Money & Prices" markets.
// Checked on devnet on 2026-12-07: each sponsored push account (shard 0)
// exists and updates. USD/TRY has no devnet push account, so it is not offered.

export interface PriceFeed {
  key: "EURUSD" | "XAUUSD" | "XAGUSD" | "SOLUSD" | "BTCUSD";
  label: string;
  kidLabel: string;
  emoji: string;
  /** Pyth feed id (hex, no 0x). */
  feedId: string;
  /** Sponsored PriceUpdateV2 account on devnet (Pyth push oracle, shard 0). */
  devnetAccount: string;
  expo: number;
  /** How fresh the on-chain price must be when a market resolves. */
  maxAgeSecs: number;
  unit: string;
}

export const PYTH_RECEIVER_PROGRAM = "rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ";
export const PYTH_PUSH_ORACLE_PROGRAM = "pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT";

export const PRICE_FEEDS: PriceFeed[] = [
  {
    key: "EURUSD",
    label: "EUR/USD",
    kidLabel: "1 euro in US dollars",
    emoji: "💶",
    feedId: "a995d00bb36a63cef7fd2c287dc105fc8f3d93779f062f09551b0af3e81ec30b",
    devnetAccount: "Fu76ChamBDjE8UuGLV6GP2AcPPSU6gjhkNhAyuoPm7ny",
    expo: -5,
    maxAgeSecs: 3_600,
    unit: "USD",
  },
  {
    key: "XAUUSD",
    label: "XAU/USD",
    kidLabel: "1 ounce of gold in US dollars",
    emoji: "🥇",
    feedId: "765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4ee34bb2",
    devnetAccount: "2uPQGpm8X4ZkxMHxrAW1QuhXcse1AHEgPih6Xp9NuEWW",
    expo: -3,
    maxAgeSecs: 3_600,
    unit: "USD",
  },
  {
    key: "XAGUSD",
    label: "XAG/USD",
    kidLabel: "1 ounce of silver in US dollars",
    emoji: "🥈",
    feedId: "f2fb02c32b055c805e7238d628e5e9dadef274376114eb1f012337cabe93871e",
    devnetAccount: "H9JxsWwtDZxjSL6m7cdCVsWibj3JBMD9sxqLjadoZnot",
    expo: -5,
    maxAgeSecs: 3_600,
    unit: "USD",
  },
  {
    key: "SOLUSD",
    label: "SOL/USD",
    kidLabel: "1 SOL in US dollars",
    emoji: "🟣",
    feedId: "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d",
    devnetAccount: "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE",
    expo: -8,
    maxAgeSecs: 300,
    unit: "USD",
  },
  {
    key: "BTCUSD",
    label: "BTC/USD",
    kidLabel: "1 bitcoin in US dollars",
    emoji: "🟠",
    feedId: "e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43",
    devnetAccount: "4cSM2e6rvbGQUFiJbqytoVMi5GgghSMr8LwVrT9VPSPo",
    expo: -8,
    maxAgeSecs: 300,
    unit: "USD",
  },
];

export const feedById = (feedId: string) => PRICE_FEEDS.find((f) => f.feedId === feedId);
