// Program-derived addresses, mirroring the seeds in programs/maybee/src/constants.rs.

import { Buffer } from "buffer";
import { PublicKey } from "@solana/web3.js";

/** The program the live site runs on devnet. */
export const DEFAULT_PROGRAM_ID = "6Xj8LgtBeTzALR5pABgjBiqdFNhi8pRf5bkva6CGEsWA";

export const PROGRAM_ID = new PublicKey(process.env.NEXT_PUBLIC_MAYBEE_PROGRAM_ID?.trim() || DEFAULT_PROGRAM_ID);

const find = (seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];

const u8 = (n: number) => Buffer.from([n]);
const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const u64 = (n: number | bigint) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(BigInt(n));
  return b;
};

export const configPda = () => find([Buffer.from("config")]);
export const parentPda = (parent: PublicKey) => find([Buffer.from("parent"), parent.toBuffer()]);
export const childPda = (parent: PublicKey, index: number) => find([Buffer.from("child"), parent.toBuffer(), u8(index)]);
export const marketPda = (id: number) => find([Buffer.from("market"), u64(id)]);
export const positionPda = (market: PublicKey, child: PublicKey) =>
  find([Buffer.from("position"), market.toBuffer(), child.toBuffer()]);
export const limitRequestPda = (child: PublicKey, nonce: number) =>
  find([Buffer.from("limit_req"), child.toBuffer(), u32(nonce)]);
