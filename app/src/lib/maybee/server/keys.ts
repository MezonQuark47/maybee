// Server-only key loading. On Vercel the keys come from env vars (JSON arrays);
// locally they are read from the git-ignored ../keys folder.

import { Keypair } from "@solana/web3.js";
import fs from "node:fs";
import path from "node:path";

import { DEVNET_RPC } from "../oracles";

/** RPC for the API routes. SOLANA_RPC_URL stays on the server, so a keyed RPC URL is never sent to browsers. */
export const SERVER_RPC = process.env.SOLANA_RPC_URL?.trim() || DEVNET_RPC;

const fromEnvOrFile = (envName: string, file: string): Keypair | null => {
  const raw = process.env[envName]?.trim();
  try {
    if (raw) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
    const full = path.join(process.cwd(), "..", "keys", file);
    if (fs.existsSync(full)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(full, "utf8"))));
  } catch {
    return null;
  }
  return null;
};

/** Pays devnet SOL to "try without a wallet" visitors: its own low-balance key, never the deployer. */
export const faucetKeypair = () => fromEnvOrFile("MAYBEE_FAUCET_SECRET", "faucet.json");

/** The weather robot: the `resolver` key in the program config. */
export const resolverKeypair = () => fromEnvOrFile("MAYBEE_RESOLVER_SECRET", "resolver.json");
