import { NETWORK } from "./backend";
import { DEFAULT_PROGRAM_ID, PROGRAM_ID } from "./chain/pdas";

const LIVE_SITE = "https://maybeee.vercel.app";

const liveSiteKnowsOurKids = NETWORK === "devnet" && PROGRAM_ID.toBase58() === DEFAULT_PROGRAM_ID;

const isLocalHost = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host) || host.endsWith(".localhost");

export const shareOrigin = () => {
  const { origin, hostname } = window.location;
  return liveSiteKnowsOurKids && isLocalHost(hostname) ? LIVE_SITE : origin;
};
