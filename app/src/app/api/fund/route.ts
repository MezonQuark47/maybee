import { Connection, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

import { faucetKeypair, SERVER_RPC } from "@/lib/maybee/server/keys";
import { clientIp, isSameOrigin, RateLimit } from "@/lib/maybee/server/limits";

// Sends a little devnet SOL to a "try without a wallet" parent key.
// The faucet is a small, separate key, and these limits keep a script from emptying it:
// one top-up per address every 10 minutes, four per IP every 6 hours, 40 an hour overall.
const AMOUNT_SOL = 0.3;
// Waiting for a devnet confirmation can take longer than a host's default function time.
export const maxDuration = 60;
const perAddress = new RateLimit(1, 10 * 60_000);
const perIp = new RateLimit(4, 6 * 3_600_000);
const overall = new RateLimit(40, 3_600_000);

const refuse = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const faucet = faucetKeypair();
  if (!faucet) return refuse("Funding is not configured", 503);
  if (!isSameOrigin(request)) return refuse("Funding is only available from the Maybee app", 403);

  let address: PublicKey;
  try {
    const body = (await request.json()) as { address?: string };
    address = new PublicKey(body.address ?? "");
  } catch {
    return refuse("Invalid address", 400);
  }

  const connection = new Connection(SERVER_RPC, "confirmed");
  const balance = await connection.getBalance(address);
  if (balance >= 0.15 * LAMPORTS_PER_SOL) return Response.json({ ok: true, skipped: true });

  const key = address.toBase58();
  const ip = clientIp(request);
  if (!perAddress.take(key)) return refuse("This key got test SOL a few minutes ago", 429);
  if (!perIp.take(ip)) {
    perAddress.refund(key);
    return refuse("This network already got test SOL a few times today. Connect a devnet wallet, or try later.", 429);
  }
  if (!overall.take("all")) {
    perAddress.refund(key);
    perIp.refund(ip);
    return refuse("Lots of visitors right now. Please try again in a few minutes.", 429);
  }

  const lamports = AMOUNT_SOL * LAMPORTS_PER_SOL;
  try {
    const available = await connection.getBalance(faucet.publicKey);
    if (available < lamports + 10_000) throw new Error("The test SOL faucet is empty right now. Connect a devnet wallet instead.");
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: faucet.publicKey, toPubkey: address, lamports }));
    const signature = await sendAndConfirmTransaction(connection, tx, [faucet], { commitment: "confirmed" });
    return Response.json({ ok: true, signature });
  } catch (e) {
    perAddress.refund(key);
    perIp.refund(ip);
    overall.refund("all");
    return refuse(e instanceof Error ? e.message : "Transfer failed", 500);
  }
}
