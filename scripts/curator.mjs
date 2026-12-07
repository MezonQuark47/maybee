// Curator tool for global questions on devnet (signed with keys/deployer.json).
//   node scripts/curator.mjs list
//   node scripts/curator.mjs resolve <marketId> yes|no [evidence-url]
//   node scripts/curator.mjs cancel <marketId>

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "app", "package.json"));
const anchor = require("@anchor-lang/core");
const { Connection, Keypair, PublicKey } = require("@solana/web3.js");

const RPC = process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";
const idl = JSON.parse(fs.readFileSync(path.join(root, "app/src/lib/maybee/idl/maybee.json"), "utf8"));
const PROGRAM_ID = new PublicKey(idl.address);
const curator = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(path.join(root, "keys/deployer.json"), "utf8"))));
const program = new anchor.Program(
  idl,
  new anchor.AnchorProvider(new Connection(RPC, "confirmed"), new anchor.Wallet(curator), { commitment: "confirmed" })
);

const pda = (seeds) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
const u64 = (n) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
};
const configPda = pda([Buffer.from("config")]);
const marketPda = (id) => pda([Buffer.from("market"), u64(id)]);

const status = (s) => Object.keys(s)[0];
const kind = (src) => Object.keys(src)[0];

const [cmd, idArg, answer, evidence] = process.argv.slice(2);

if (cmd === "list") {
  const now = Math.floor(Date.now() / 1000);
  const markets = (await program.account.market.all()).map((m) => m.account).sort((a, b) => a.id.toNumber() - b.id.toNumber());
  for (const m of markets) {
    const due = now >= m.resolveAfterTs.toNumber() ? "due" : `in ${Math.round((m.resolveAfterTs.toNumber() - now) / 60)}m`;
    console.log(
      `#${m.id} [${status(m.status)}${m.outcome === null ? "" : `:${m.outcome ? "YES" : "NO"}`}] ${kind(m.source)} ${kind(m.scope)} ${due} | ${m.question} | pools ${m.yesPool}/${m.noPool}`
    );
  }
} else if (cmd === "resolve" && idArg && /^(yes|no)$/i.test(answer ?? "")) {
  const sig = await program.methods
    .resolveManual(/^yes$/i.test(answer), evidence ?? "")
    .accountsPartial({ resolver: curator.publicKey, config: configPda, market: marketPda(Number(idArg)) })
    .rpc();
  console.log(`resolved #${idArg} ${answer.toUpperCase()}: ${sig}`);
} else if (cmd === "cancel" && idArg) {
  const sig = await program.methods
    .cancelMarket()
    .accountsPartial({ authority: curator.publicKey, config: configPda, market: marketPda(Number(idArg)) })
    .rpc();
  console.log(`cancelled #${idArg}: ${sig}`);
} else {
  console.log("usage: node scripts/curator.mjs list | resolve <id> yes|no [evidence] | cancel <id>");
}
