// Seeds Maybee on devnet: config, global markets (some closing within minutes
// for a live demo), one demo family with two kids, a family question and a
// pending goal. Prints the kids' invite links.
//
// Usage (from the repo root): node scripts/seed.mjs [flags]
//   (no flags)      config, every global question and the demo family
//   --markets-only  config and the global questions
//   --skip-markets  config and the demo family
//   --quick         two questions that settle within ~10 minutes (weather + SOL), for filming
//   --prices        only the Friday 18:00 euro and gold questions
//   --app-url=...   base URL for the printed invite links (default: the live site)
// Keys live in ./keys (git-ignored): deployer.json (admin + curator), resolver.json, demo-parent.json.

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "app", "package.json"));
const anchor = require("@anchor-lang/core");
const { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } =
  require("@solana/web3.js");
const BN = require("bn.js");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  })
);
const APP_URL = (args["app-url"] || process.env.APP_URL || "https://maybeee.vercel.app").replace(/\/$/, "");
const RPC = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
const idl = JSON.parse(fs.readFileSync(path.join(root, "app/src/lib/maybee/idl/maybee.json"), "utf8"));
const PROGRAM_ID = new PublicKey(idl.address);
const connection = new Connection(RPC, "confirmed");

// --- keys -------------------------------------------------------------------------

const keyFile = (name) => path.join(root, "keys", name);
const loadOrCreate = (name) => {
  const file = keyFile(name);
  if (fs.existsSync(file)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
  const kp = Keypair.generate();
  fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
};
const deployer = loadOrCreate("deployer.json");
const resolver = loadOrCreate("resolver.json");
const demoParent = loadOrCreate("demo-parent.json");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const programFor = (kp) =>
  new anchor.Program(idl, new anchor.AnchorProvider(connection, new anchor.Wallet(kp), { commitment: "confirmed" }));

const fund = async (to, sol) => {
  const balance = await connection.getBalance(to.publicKey);
  if (balance >= sol * LAMPORTS_PER_SOL * 0.5) return;
  const tx = new Transaction().add(
    SystemProgram.transfer({ fromPubkey: deployer.publicKey, toPubkey: to.publicKey, lamports: Math.round(sol * LAMPORTS_PER_SOL) })
  );
  await sendAndConfirmTransaction(connection, tx, [deployer]);
  console.log(`  funded ${to.publicKey.toBase58()} with ${sol} SOL`);
};

// --- PDAs ---------------------------------------------------------------------------

const pda = (seeds) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
const u64 = (n) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
};
const configPda = pda([Buffer.from("config")]);
const parentPda = (p) => pda([Buffer.from("parent"), p.toBuffer()]);
const childPda = (p, i) => pda([Buffer.from("child"), p.toBuffer(), Buffer.from([i])]);
const marketPda = (id) => pda([Buffer.from("market"), u64(id)]);
const positionPda = (m, c) => pda([Buffer.from("position"), m.toBuffer(), c.toBuffer()]);

// --- time helpers (Turkey, UTC+3) ------------------------------------------------------

const TR = 3 * 3600;
const now = () => Math.floor(Date.now() / 1000);
const localAt = (days, hour, minute = 0) => {
  const midnight = Math.floor((now() + TR) / 86400) * 86400 - TR;
  return midnight + days * 86400 + hour * 3600 + minute * 60;
};
const daysUntil = (weekday) => {
  const today = new Date((now() + TR) * 1000).getUTCDay();
  const diff = (weekday - today + 7) % 7;
  return diff === 0 ? 7 : diff;
};

// --- sources -----------------------------------------------------------------------------

const manual = { manual: {} };
const weather = (lat, lon, metric, threshold, comparator, date) => ({
  resolver: {
    locationLatE4: Math.round(lat * 1e4),
    locationLonE4: Math.round(lon * 1e4),
    metric,
    thresholdE2: Math.round(threshold * 100),
    comparator,
    date: new BN(date),
  },
});
const FEEDS = {
  SOL: { id: "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d", account: "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE", expo: -8, maxAge: 300 },
  EUR: { id: "a995d00bb36a63cef7fd2c287dc105fc8f3d93779f062f09551b0af3e81ec30b", account: "Fu76ChamBDjE8UuGLV6GP2AcPPSU6gjhkNhAyuoPm7ny", expo: -5, maxAge: 3600 },
  XAU: { id: "765d2ba906dbc32ca17cc11f5310a89e9ee1f6420508c63861f2f8ba4ee34bb2", account: "2uPQGpm8X4ZkxMHxrAW1QuhXcse1AHEgPih6Xp9NuEWW", expo: -3, maxAge: 3600 },
};
const pyth = (feed, price, comparator) => ({
  pyth: {
    feedId: Array.from(Buffer.from(feed.id, "hex")),
    threshold: new BN(Math.round(price * 10 ** -feed.expo)),
    expo: feed.expo,
    comparator,
    maxAgeSecs: feed.maxAge,
  },
});

const livePrice = async (feed) => {
  const info = await connection.getAccountInfo(new PublicKey(feed.account));
  const d = info.data;
  let o = 8 + 32;
  o += d[o] === 0 ? 2 : 1;
  o += 32;
  const price = Number(d.readBigInt64LE(o));
  return price * 10 ** feed.expo;
};

// --- invites (same format as app/src/lib/maybee/crypto.ts) ---------------------------------

const b64url = (bytes) => Buffer.from(bytes).toString("base64url");
const inviteLink = async (kp, pin, child, nickname, avatarId) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 250_000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );
  const ek = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, kp.secretKey));
  return `${APP_URL}/join#${["m1", child.toBase58(), 250000, b64url(salt), b64url(iv), b64url(ek), avatarId, encodeURIComponent(nickname)].join(".")}`;
};

// --- steps ----------------------------------------------------------------------------------

const ALL_DEFAULT = 0b1100_1111; // Weather, Space, Animals, Movies, Family, Goals

const policy = (overrides = {}) => ({
  allowedCategories: ALL_DEFAULT,
  maxStakePerMarket: new BN(20),
  weeklyLossCap: new BN(100),
  maxOpenPositions: 5,
  cooldownAfterLosses: 3,
  cooldownSeconds: 86_400,
  allowedHoursStart: 7,
  allowedHoursEnd: 23,
  utcOffsetMinutes: 180,
  weeklyAllowance: new BN(50),
  refundOnFailBps: 5_000,
  ...overrides,
});

const ensureConfig = async () => {
  const program = programFor(deployer);
  const existing = await program.account.config.fetchNullable(configPda);
  if (existing) {
    console.log(`config exists (curator ${existing.curator.toBase58()}, resolver ${existing.resolver.toBase58()})`);
    return;
  }
  await program.methods
    .initializeConfig(deployer.publicKey, resolver.publicKey)
    .accountsPartial({ admin: deployer.publicKey, config: configPda, systemProgram: SystemProgram.programId })
    .rpc();
  console.log("config initialized");
};

const createMarket = async (program, creator, draft, family = false) => {
  const config = await program.account.config.fetch(configPda);
  const id = config.marketCount.toNumber();
  await program.methods
    .createMarket({
      category: draft.category,
      question: draft.question,
      closeTs: new BN(draft.closeTs),
      resolveAfterTs: new BN(draft.resolveAfterTs),
      source: draft.source,
      family,
    })
    .accountsPartial({
      creator,
      config: configPda,
      parentProfile: family ? parentPda(creator) : null,
      market: marketPda(id),
      systemProgram: SystemProgram.programId,
    })
    .rpc();
  console.log(`  #${id} ${draft.question}`);
  await sleep(1500); // stay under the public devnet RPC rate limit
  return id;
};

/** Friday 18:00 price questions, with thresholds near today's devnet price. */
const fridayPriceDrafts = async () => {
  const fri = daysUntil(5);
  const eur = Math.round((await livePrice(FEEDS.EUR)) * 100) / 100;
  const gold = Math.round((await livePrice(FEEDS.XAU)) / 10) * 10;
  return [
    { category: 5, question: `Will 1 euro be worth more than ${eur.toFixed(2)} US dollars on Friday at 18:00?`, closeTs: localAt(fri, 17, 30), resolveAfterTs: localAt(fri, 18), source: pyth(FEEDS.EUR, eur, 0) },
    { category: 5, question: `Will gold be above $${gold.toLocaleString("en-US")} per ounce on Friday at 18:00?`, closeTs: localAt(fri, 17, 30), resolveAfterTs: localAt(fri, 18), source: pyth(FEEDS.XAU, gold, 0) },
  ];
};

const seedPriceMarkets = async () => {
  const program = programFor(deployer);
  console.log("price markets:");
  for (const d of await fridayPriceDrafts()) await createMarket(program, deployer.publicKey, d);
};

const seedGlobalMarkets = async () => {
  const program = programFor(deployer);
  const t = now();
  const sat = daysUntil(6);
  const fri = daysUntil(5);
  const sun = daysUntil(0);
  const sol = Math.round(await livePrice(FEEDS.SOL));
  const drafts = [
    { category: 0, question: "Will today's highest temperature in Istanbul be above 8°C?", closeTs: t + 6 * 60, resolveAfterTs: t + 7 * 60, source: weather(41.0082, 28.9784, 0, 8, 0, localAt(0, 0)) },
    { category: 0, question: "Will tomorrow's highest temperature in Ankara be above 10°C?", closeTs: localAt(0, 21), resolveAfterTs: localAt(2, 0), source: weather(39.9334, 32.8597, 0, 10, 0, localAt(1, 0)) },
    { category: 0, question: "Will it rain in Izmir this Saturday?", closeTs: localAt(sat - 1, 21), resolveAfterTs: localAt(sat + 1, 0), source: weather(38.4237, 27.1428, 2, 0.1, 0, localAt(sat, 0)) },
    { category: 0, question: "Will it snow in Istanbul on Dec 20?", closeTs: Date.UTC(2026, 11, 19, 18) / 1000, resolveAfterTs: Date.UTC(2026, 11, 20, 21) / 1000, source: weather(41.0082, 28.9784, 3, 0.1, 0, Date.UTC(2026, 11, 19, 21) / 1000) },
    { category: 1, question: "Will the next scheduled rocket launch lift off on its planned day?", closeTs: localAt(2, 20), resolveAfterTs: localAt(3, 12), source: manual },
    { category: 1, question: "Will a new space telescope image be published this week?", closeTs: localAt(sun - 1, 20), resolveAfterTs: localAt(sun, 21), source: manual },
    { category: 2, question: "Will the zoo announce the new baby animal's name before Friday?", closeTs: localAt(fri - 1, 20), resolveAfterTs: localAt(fri, 9), source: manual },
    { category: 2, question: "Will the first snowfall in Erzurum happen before Dec 15?", closeTs: Date.UTC(2026, 11, 13, 18) / 1000, resolveAfterTs: Date.UTC(2026, 11, 14, 21) / 1000, source: manual },
    { category: 3, question: "Will the new animated movie be #1 at the box office this weekend?", closeTs: localAt(fri, 18), resolveAfterTs: localAt(sun + 1, 12), source: manual },
    { category: 3, question: "Will the game's new season launch on schedule?", closeTs: localAt(3, 18), resolveAfterTs: localAt(4, 12), source: manual },
    { category: 4, question: "Will the national team score 2 or more goals in Saturday's match?", closeTs: localAt(sat, 18), resolveAfterTs: localAt(sat, 23), source: manual },
    { category: 4, question: "Will the home team win this weekend's derby?", closeTs: localAt(sun, 17), resolveAfterTs: localAt(sun, 22), source: manual },
    { category: 5, question: `Will 1 SOL be worth more than $${sol} in 10 minutes?`, closeTs: t + 8 * 60, resolveAfterTs: t + 10 * 60, source: pyth(FEEDS.SOL, sol, 0) },
    ...(await fridayPriceDrafts()),
  ];
  console.log("global markets:");
  for (const d of drafts) await createMarket(program, deployer.publicKey, d);
};

/** Only the fast demo questions (weather + SOL price), for filming resolution live. */
const seedQuickMarkets = async () => {
  const program = programFor(deployer);
  const t = now();
  const sol = Math.round((await livePrice(FEEDS.SOL)) * 4) / 4;
  console.log("quick demo markets:");
  await createMarket(program, deployer.publicKey, {
    category: 0,
    question: "Will today's highest temperature in Istanbul be above 8°C?",
    closeTs: t + 6 * 60,
    resolveAfterTs: t + 7 * 60,
    source: weather(41.0082, 28.9784, 0, 8, 0, localAt(0, 0)),
  });
  await createMarket(program, deployer.publicKey, {
    category: 5,
    question: `Will 1 SOL be worth more than $${sol.toFixed(2)} in 10 minutes?`,
    closeTs: t + 8 * 60,
    resolveAfterTs: t + 10 * 60,
    source: pyth(FEEDS.SOL, sol, 0),
  });
};

const seedFamily = async () => {
  await fund(demoParent, 1);
  const program = programFor(demoParent);
  const profile = await program.account.parentProfile.fetchNullable(parentPda(demoParent.publicKey));
  if (!profile) {
    await program.methods
      .registerParent()
      .accountsPartial({ parent: demoParent.publicKey, parentProfile: parentPda(demoParent.publicKey), systemProgram: SystemProgram.programId })
      .rpc();
    console.log("demo parent registered");
  }
  const kids = [
    { nickname: "Captain Honey", avatarId: 1, pin: "1234", policy: policy() },
    { nickname: "Little Owl", avatarId: 4, pin: "5678", policy: policy({ maxStakePerMarket: new BN(10) }) },
  ];
  const links = [];
  for (const kid of kids) {
    const fresh = await program.account.parentProfile.fetch(parentPda(demoParent.publicKey));
    const index = fresh.childCount;
    const signer = Keypair.generate();
    const child = childPda(demoParent.publicKey, index);
    await program.methods
      .createChild(kid.nickname, kid.avatarId, kid.policy, new BN(100), new BN(0.05 * LAMPORTS_PER_SOL))
      .accountsPartial({
        parent: demoParent.publicKey,
        parentProfile: parentPda(demoParent.publicKey),
        childProfile: child,
        childSigner: signer.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    links.push({ ...kid, child, signer, link: await inviteLink(signer, kid.pin, child, kid.nickname, kid.avatarId) });
    await sleep(1500);
    console.log(`  kid ${kid.nickname} -> ${child.toBase58()}`);
  }

  console.log("family question:");
  const fri = daysUntil(5);
  await createMarket(
    program,
    demoParent.publicKey,
    { category: 6, question: "Will we have pizza on Friday night?", closeTs: localAt(fri, 17), resolveAfterTs: localAt(fri, 21), source: manual },
    true
  );

  // A pending goal from the first kid, signed with the kid's own key.
  const first = links[0];
  const kidProgram = programFor(first.signer);
  const config = await kidProgram.account.config.fetch(configPda);
  const goalId = config.marketCount.toNumber();
  await kidProgram.methods
    .proposeGoal("I will read for 20 minutes on 5 days this week", new BN(now() + 7 * 86400), new BN(10))
    .accountsPartial({
      childSigner: first.signer.publicKey,
      childProfile: first.child,
      config: configPda,
      market: marketPda(goalId),
      position: positionPda(marketPda(goalId), first.child),
      systemProgram: SystemProgram.programId,
    })
    .rpc();
  console.log(`  pending goal #${goalId} from ${first.nickname}`);
  return links;
};

const main = async () => {
  console.log(`program ${PROGRAM_ID.toBase58()} on ${RPC}`);
  console.log(`admin/curator ${deployer.publicKey.toBase58()} (${(await connection.getBalance(deployer.publicKey)) / LAMPORTS_PER_SOL} SOL)`);
  console.log(`resolver ${resolver.publicKey.toBase58()}`);
  await fund(resolver, 0.3);
  await ensureConfig();
  if (args.quick) return seedQuickMarkets();
  if (args.prices) return seedPriceMarkets();
  if (!args["skip-markets"]) await seedGlobalMarkets();
  if (args["markets-only"]) return;
  console.log(`demo parent ${demoParent.publicKey.toBase58()}`);
  const links = await seedFamily();
  console.log("\nInvite links (open on the kid's device, then type the PIN):");
  for (const l of links) console.log(`\n${l.nickname} (PIN ${l.pin}):\n${l.link}`);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
