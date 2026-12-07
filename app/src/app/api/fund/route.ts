import { Connection, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

import { DEVNET_RPC } from "@/lib/maybee/oracles";
import { faucetKeypair } from "@/lib/maybee/server/keys";

// Sends a little devnet SOL to a "try without a wallet" parent key.
const AMOUNT_SOL = 0.3;
const COOLDOWN_MS = 10 * 60_000;
const recent = new Map<string, number>();

export async function POST(request: Request) {
  const faucet = faucetKeypair();
  if (!faucet) return Response.json({ error: "Funding is not configured" }, { status: 503 });

  let address: PublicKey;
  try {
    const body = (await request.json()) as { address?: string };
    address = new PublicKey(body.address ?? "");
  } catch {
    return Response.json({ error: "Invalid address" }, { status: 400 });
  }

  const key = address.toBase58();
  const last = recent.get(key) ?? 0;
  if (Date.now() - last < COOLDOWN_MS) {
    return Response.json({ error: "Already funded recently" }, { status: 429 });
  }

  const connection = new Connection(DEVNET_RPC, "confirmed");
  const balance = await connection.getBalance(address);
  if (balance >= 0.15 * LAMPORTS_PER_SOL) return Response.json({ ok: true, skipped: true });

  try {
    recent.set(key, Date.now());
    const tx = new Transaction().add(
      SystemProgram.transfer({ fromPubkey: faucet.publicKey, toPubkey: address, lamports: AMOUNT_SOL * LAMPORTS_PER_SOL })
    );
    const signature = await sendAndConfirmTransaction(connection, tx, [faucet], { commitment: "confirmed" });
    return Response.json({ ok: true, signature });
  } catch (e) {
    recent.delete(key);
    return Response.json({ error: e instanceof Error ? e.message : "Transfer failed" }, { status: 500 });
  }
}
