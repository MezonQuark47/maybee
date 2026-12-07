// Child keys: created in the parent's browser, encrypted with the child's PIN
// and carried in the invite link's #fragment, so no server ever sees them.

import { Keypair, PublicKey } from "@solana/web3.js";

export const PBKDF2_ITERATIONS = 250_000;
// A crafted link with a huge count would freeze the kid's browser; a tiny one is never ours.
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 2_000_000;

export interface InvitePayload {
  /** Child profile address. */
  child: string;
  nickname: string;
  avatarId: number;
  iterations: number;
  salt: string;
  iv: string;
  /** AES-GCM ciphertext of the 64-byte secret key (base64url). */
  ek: string;
}

const toB64Url = (bytes: Uint8Array) => {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const fromB64Url = (text: string) => {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

const aesKeyFromPin = async (pin: string, salt: Uint8Array, iterations: number) => {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
};

export const isValidPin = (pin: string) => /^\d{4,6}$/.test(pin);

export const newChildKeypair = () => Keypair.generate();

export const encryptChildKey = async (
  keypair: Keypair,
  pin: string,
  meta: Pick<InvitePayload, "child" | "nickname" | "avatarId">
): Promise<InvitePayload> => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await aesKeyFromPin(pin, salt, PBKDF2_ITERATIONS);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, keypair.secretKey as BufferSource)
  );
  return {
    ...meta,
    iterations: PBKDF2_ITERATIONS,
    salt: toB64Url(salt),
    iv: toB64Url(iv),
    ek: toB64Url(cipher),
  };
};

/** Decrypts the child key; AES-GCM authentication fails with "WrongPin" on a bad PIN. */
export const decryptChildKey = async (payload: InvitePayload, pin: string): Promise<Keypair> => {
  try {
    const key = await aesKeyFromPin(pin, fromB64Url(payload.salt), payload.iterations);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64Url(payload.iv) as BufferSource },
      key,
      fromB64Url(payload.ek) as BufferSource
    );
    return Keypair.fromSecretKey(new Uint8Array(plain));
  } catch {
    throw new Error("WrongPin");
  }
};

// Compact fragment: m1.<child>.<iterations>.<salt>.<iv>.<ek>.<avatar>.<nickname>
// (base64url never contains ".", and the nickname goes last.)
const PREFIX = "m1";

export const inviteLink = (origin: string, p: InvitePayload) =>
  `${origin}/join#${[PREFIX, p.child, p.iterations, p.salt, p.iv, p.ek, p.avatarId, encodeURIComponent(p.nickname)].join(".")}`;

export const parseInviteFragment = (hash: string): InvitePayload | null => {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  const parts = raw.split(".");
  if (parts.length < 8 || parts[0] !== PREFIX) return null;
  const [, child, iterations, salt, iv, ek, avatar, ...nick] = parts;
  try {
    const payload: InvitePayload = {
      child: new PublicKey(child).toBase58(),
      iterations: Number(iterations),
      salt,
      iv,
      ek,
      avatarId: Number(avatar),
      nickname: decodeURIComponent(nick.join(".")),
    };
    const sane =
      Number.isInteger(payload.iterations) &&
      payload.iterations >= MIN_ITERATIONS &&
      payload.iterations <= MAX_ITERATIONS &&
      Number.isInteger(payload.avatarId) &&
      payload.avatarId >= 0 &&
      payload.avatarId <= 255 &&
      payload.nickname.trim().length > 0 &&
      payload.nickname.length <= 48 &&
      fromB64Url(salt).length === 16 &&
      fromB64Url(iv).length === 12 &&
      fromB64Url(ek).length === 64 + 16;
    return sane ? payload : null;
  } catch {
    return null;
  }
};
