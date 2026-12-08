// Where invite links point. An invite is opened on the kid's own device, which can't reach a
// parent's local dev server, so an invite made on localhost points to the live Maybee site.
// That site runs the same program on devnet, so it knows the new kid too.

import { NETWORK } from "./backend";
import { DEFAULT_PROGRAM_ID, PROGRAM_ID } from "./chain/pdas";

const LIVE_SITE = "https://maybeee.vercel.app";

// With another program, or with the in-browser demo store, the live site wouldn't know the kid.
const liveSiteKnowsOurKids = NETWORK === "devnet" && PROGRAM_ID.toBase58() === DEFAULT_PROGRAM_ID;

const isLocalHost = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host) || host.endsWith(".localhost");

/** The origin for a link another device will open: this page's own, or the live site when this page runs on localhost. */
export const shareOrigin = () => {
  const { origin, hostname } = window.location;
  return liveSiteKnowsOurKids && isLocalHost(hostname) ? LIVE_SITE : origin;
};
