// Maybee robot: keeps automatic questions settling on time.
//
// - Weather questions: once `resolve_after_ts` has passed, it asks Open-Meteo (free, no API key)
//   for the stored place, metric and day, and settles with the program's resolver key.
//   The Open-Meteo request URL is stored on-chain as evidence.
// - Price questions: anyone may settle these from Pyth. The robot makes sure it happens inside
//   the settlement window, and cancels (every stake refunded) a question whose window was missed.
//
// Usage (from the repo root):
//   node resolver/robot.mjs           # check every 30 seconds (ROBOT_INTERVAL_SECS to change)
//   node resolver/robot.mjs --once    # one pass, then exit
// Key: MAYBEE_RESOLVER_SECRET (JSON array) or keys/resolver.json. It also pays the fees for
// price settlements, so keep a little devnet SOL on it.

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "app", "package.json"));
const anchor = require("@anchor-lang/core");
const { Connection, Keypair, PublicKey } = require("@solana/web3.js");

const RPC = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
const INTERVAL_MS = Number(process.env.ROBOT_INTERVAL_SECS || 30) * 1000;
const idl = JSON.parse(fs.readFileSync(path.join(root, "app/src/lib/maybee/idl/maybee.json"), "utf8"));
const PROGRAM_ID = new PublicKey(idl.address);
const CONFIG = PublicKey.findProgramAddressSync([Buffer.from("config")], PROGRAM_ID)[0];

// Pyth's sponsored push feeds live at a PDA of the push oracle program: [shard (u16 LE), feed id].
const PYTH_PUSH_ORACLE = new PublicKey("pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT");
const pushAccount = (feedId) =>
  PublicKey.findProgramAddressSync([Buffer.from([0, 0]), Buffer.from(feedId)], PYTH_PUSH_ORACLE)[0];

/** publish_time of a PriceUpdateV2 account (8 discriminator + 32 authority + verification level). */
const readPublishTime = async (connection, account) => {
  const info = await connection.getAccountInfo(account);
  if (!info) return null;
  const base = info.data[40] === 1 ? 41 : 42; // Full is 1 byte, Partial carries a signature count
  return Number(info.data.readBigInt64LE(base + 52)); // after feed id, price, conf, exponent
};

const loadRobotKey = () => {
  const raw = process.env.MAYBEE_RESOLVER_SECRET || fs.readFileSync(path.join(root, "keys/resolver.json"), "utf8");
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
};

const METRIC_FIELD = ["temperature_2m_max", "temperature_2m_min", "precipitation_sum", "snowfall_sum"];
const TR_OFFSET = 3 * 3600;

const openMeteoUrl = (r) => {
  const day = new Date((r.date.toNumber() + TR_OFFSET) * 1000).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    latitude: (r.locationLatE4 / 1e4).toFixed(4),
    longitude: (r.locationLonE4 / 1e4).toFixed(4),
    daily: METRIC_FIELD[r.metric],
    timezone: "Europe/Istanbul",
    start_date: day,
    end_date: day,
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
};

const settleWeather = async (program, robot, market, m) => {
  const r = m.source.resolver;
  const url = openMeteoUrl(r);
  const body = await (await fetch(url)).json();
  const value = body?.daily?.[METRIC_FIELD[r.metric]]?.[0];
  if (typeof value !== "number") return `no Open-Meteo value yet, will retry`;
  const threshold = r.thresholdE2 / 100;
  const outcome = r.comparator === 0 ? value > threshold : value < threshold;
  const signature = await program.methods
    .resolveByResolver(outcome, url.slice(0, 200))
    .accountsPartial({ resolver: robot.publicKey, config: CONFIG, market })
    .rpc();
  return `weather ${value} -> ${outcome ? "YES" : "NO"} ${signature}`;
};

const settlePrice = async (program, robot, connection, market, m, now) => {
  const { feedId, maxAgeSecs } = m.source.pyth;
  const deadline = m.resolveAfterTs.toNumber();
  if (now > deadline + 2 * maxAgeSecs) {
    const signature = await program.methods
      .cancelMarket()
      .accountsPartial({ authority: robot.publicKey, config: CONFIG, market })
      .rpc();
    return `price window missed -> cancelled, stakes refunded ${signature}`;
  }
  const account = pushAccount(feedId);
  const publishTime = await readPublishTime(connection, account);
  if (publishTime === null || publishTime < deadline) return "waiting for the first price after the deadline";
  if (publishTime > deadline + maxAgeSecs) return `window missed; cancellable after ${new Date((deadline + 2 * maxAgeSecs) * 1000).toISOString()}`;
  const signature = await program.methods.resolveByPyth().accountsPartial({ market, priceUpdate: account }).rpc();
  return `Pyth price @${new Date(publishTime * 1000).toISOString()} ${signature}`;
};

const pass = async (program, robot, connection) => {
  const now = Math.floor(Date.now() / 1000);
  const markets = await program.account.market.all();
  const due = markets.filter(
    ({ account: m }) => m.status.open && (m.source.resolver || m.source.pyth) && now >= m.resolveAfterTs.toNumber()
  );
  console.log(`[${new Date().toISOString()}] ${markets.length} questions, ${due.length} automatic one(s) due`);
  for (const { publicKey, account: m } of due) {
    try {
      const result = m.source.resolver
        ? await settleWeather(program, robot, publicKey, m)
        : await settlePrice(program, robot, connection, publicKey, m, now);
      console.log(`  #${m.id} "${m.question}": ${result}`);
    } catch (e) {
      console.log(`  #${m.id} failed: ${e.message}`);
    }
  }
};

const main = async () => {
  const robot = loadRobotKey();
  const connection = new Connection(RPC, "confirmed");
  const program = new anchor.Program(
    idl,
    new anchor.AnchorProvider(connection, new anchor.Wallet(robot), { commitment: "confirmed" })
  );
  console.log(`Maybee robot ${robot.publicKey.toBase58()} watching ${PROGRAM_ID.toBase58()}`);
  await pass(program, robot, connection);
  if (process.argv.includes("--once")) return;
  setInterval(() => pass(program, robot, connection).catch((e) => console.error(e)), INTERVAL_MS);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
