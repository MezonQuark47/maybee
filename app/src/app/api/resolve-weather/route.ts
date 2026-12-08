import { AnchorProvider, Program, Wallet, type Idl } from "@anchor-lang/core";
import { Connection } from "@solana/web3.js";
import BN from "bn.js";

import { configPda, marketPda } from "@/lib/maybee/chain/pdas";
import idl from "@/lib/maybee/idl/maybee.json";
import { weatherOutcome } from "@/lib/maybee/oracles";
import { resolverKeypair, SERVER_RPC } from "@/lib/maybee/server/keys";
import { clientIp, RateLimit } from "@/lib/maybee/server/limits";
import type { WeatherMetric, Comparator } from "@/lib/maybee/types";

// The weather robot: settles a due weather question from Open-Meteo, signed
// with the program's `resolver` key. The resolver bot uses the same logic.
// One settlement per question at a time, and a per-IP limit, so nobody can make the
// robot pay for a pile of duplicate transactions.
const inFlight = new Set<number>();
// Waiting for a devnet confirmation can take longer than a host's default function time.
export const maxDuration = 60;
const perIp = new RateLimit(20, 60_000);

export async function POST(request: Request) {
  const resolver = resolverKeypair();
  if (!resolver) return Response.json({ error: "Weather robot is not configured" }, { status: 503 });
  if (!perIp.take(clientIp(request))) return Response.json({ error: "Too many checks, wait a minute" }, { status: 429 });

  let marketId: number;
  try {
    marketId = Number(((await request.json()) as { marketId?: number }).marketId);
    if (!Number.isInteger(marketId) || marketId < 0) throw new Error();
  } catch {
    return Response.json({ error: "Invalid market id" }, { status: 400 });
  }

  const connection = new Connection(SERVER_RPC, "confirmed");
  const provider = new AnchorProvider(connection, new Wallet(resolver), { commitment: "confirmed" });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const program = new Program(idl as Idl, provider) as any;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let market: any;
  try {
    market = await program.account.market.fetch(marketPda(marketId));
  } catch {
    return Response.json({ error: "Market not found" }, { status: 404 });
  }
  const r = market.source?.resolver;
  if (!r) return Response.json({ error: "Not a weather question" }, { status: 400 });
  if (!market.status?.open) return Response.json({ error: "Already settled" }, { status: 409 });
  if (Math.floor(Date.now() / 1000) < (market.resolveAfterTs as BN).toNumber()) {
    return Response.json({ error: "Too early to check the weather" }, { status: 425 });
  }
  if (inFlight.has(marketId)) return Response.json({ error: "The robot is already checking this one" }, { status: 409 });

  inFlight.add(marketId);
  try {
    const result = await weatherOutcome({
      kind: "resolver",
      place: "",
      latE4: r.locationLatE4,
      lonE4: r.locationLonE4,
      metric: r.metric as WeatherMetric,
      thresholdE2: r.thresholdE2,
      comparator: r.comparator as Comparator,
      date: (r.date as BN).toNumber(),
    });
    const signature = await program.methods
      .resolveByResolver(result.outcome, result.evidence.slice(0, 200))
      .accountsPartial({ resolver: resolver.publicKey, config: configPda(), market: marketPda(marketId) })
      .rpc();
    return Response.json({ ok: true, outcome: result.outcome, value: result.value, signature });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Could not settle" }, { status: 500 });
  } finally {
    inFlight.delete(marketId);
  }
}
