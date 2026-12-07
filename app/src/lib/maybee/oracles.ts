// Off-chain readers for the two automatic resolution sources:
// Open-Meteo (weather robot) and Pyth price accounts on devnet.

import { Connection, PublicKey } from "@solana/web3.js";

import { feedById, PYTH_RECEIVER_PROGRAM } from "./feeds";
import { Comparator, WeatherMetric, type ResolutionSource } from "./types";

export const DEVNET_RPC = process.env.NEXT_PUBLIC_SOLANA_RPC_URL?.trim() || "https://api.devnet.solana.com";

let connection: Connection | null = null;
export const devnet = () => (connection ??= new Connection(DEVNET_RPC, "confirmed"));

// --- Weather (Open-Meteo, free, no API key) ---------------------------------

const METRIC_FIELD: Record<WeatherMetric, string> = {
  [WeatherMetric.MaxTemperature]: "temperature_2m_max",
  [WeatherMetric.MinTemperature]: "temperature_2m_min",
  [WeatherMetric.Precipitation]: "precipitation_sum",
  [WeatherMetric.Snowfall]: "snowfall_sum",
};

export const METRIC_UNIT: Record<WeatherMetric, string> = {
  [WeatherMetric.MaxTemperature]: "°C",
  [WeatherMetric.MinTemperature]: "°C",
  [WeatherMetric.Precipitation]: "mm",
  [WeatherMetric.Snowfall]: "cm",
};

const TR_OFFSET_SECONDS = 3 * 3_600;

const isoDay = (localMidnightTs: number) =>
  new Date((localMidnightTs + TR_OFFSET_SECONDS) * 1000).toISOString().slice(0, 10);

type WeatherSource = Extract<ResolutionSource, { kind: "resolver" }>;

export const openMeteoUrl = (source: WeatherSource) => {
  const day = isoDay(source.date);
  const params = new URLSearchParams({
    latitude: (source.latE4 / 1e4).toFixed(4),
    longitude: (source.lonE4 / 1e4).toFixed(4),
    daily: METRIC_FIELD[source.metric],
    timezone: "Europe/Istanbul",
    start_date: day,
    end_date: day,
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
};

export const compare = (value: number, threshold: number, comparator: Comparator) =>
  comparator === Comparator.Above ? value > threshold : value < threshold;

/** Fetches the day's value and computes the outcome, with the request URL as evidence. */
export const weatherOutcome = async (source: WeatherSource) => {
  const url = openMeteoUrl(source);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo request failed (${res.status})`);
  const body = await res.json();
  const raw = body?.daily?.[METRIC_FIELD[source.metric]]?.[0];
  if (typeof raw !== "number") throw new Error("Open-Meteo has no value for that day yet");
  return { value: raw, outcome: compare(raw, source.thresholdE2 / 100, source.comparator), evidence: url };
};

// --- Pyth (PriceUpdateV2 accounts on devnet) -----------------------------------

export interface PythPrice {
  feedId: string;
  value: number;
  expo: number;
  publishTime: number;
  fullyVerified: boolean;
  account: string;
}

/** Decodes a Pyth receiver PriceUpdateV2 account. */
export const decodePriceUpdate = (data: Uint8Array, account: string): PythPrice => {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8 + 32; // discriminator + write authority
  const level = data[o];
  o += level === 0 ? 2 : 1; // Partial { num_signatures: u8 } or Full
  const feedId = Array.from(data.slice(o, o + 32), (b) => b.toString(16).padStart(2, "0")).join("");
  o += 32;
  const value = Number(view.getBigInt64(o, true));
  o += 16; // price + conf
  const expo = view.getInt32(o, true);
  o += 4;
  const publishTime = Number(view.getBigInt64(o, true));
  return { feedId, value, expo, publishTime, fullyVerified: level === 1, account };
};

export const readPythPrice = async (feedId: string): Promise<PythPrice> => {
  const feed = feedById(feedId);
  if (!feed) throw new Error("Unknown price feed");
  const info = await devnet().getAccountInfo(new PublicKey(feed.devnetAccount));
  if (!info) throw new Error("Price account not found on devnet");
  if (info.owner.toBase58() !== PYTH_RECEIVER_PROGRAM) throw new Error("Price account has the wrong owner");
  const price = decodePriceUpdate(info.data, feed.devnetAccount);
  if (price.feedId !== feedId) throw new Error("Price account is for a different feed");
  return price;
};

export const formatPrice = (value: number, expo: number, digits = 2) =>
  (value * 10 ** expo).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
