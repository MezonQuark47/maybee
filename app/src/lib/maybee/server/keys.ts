import { Keypair } from "@solana/web3.js";
import fs from "node:fs";
import path from "node:path";

import { DEVNET_RPC } from "../oracles";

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

export const faucetKeypair = () => fromEnvOrFile("MAYBEE_FAUCET_SECRET", "faucet.json");

export const resolverKeypair = () => fromEnvOrFile("MAYBEE_RESOLVER_SECRET", "resolver.json");
