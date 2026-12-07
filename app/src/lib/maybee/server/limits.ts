// In-memory abuse limits for the API routes. They live per server instance (a serverless
// cold start resets them), which is enough to stop casual scripts from draining the faucet.

/** The caller's IP as the hosting proxy reports it. */
export const clientIp = (request: Request) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";

/** Browsers mark cross-site requests, so another website cannot spend our faucet through its visitors. */
export const isSameOrigin = (request: Request) => {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
};

/** At most `max` hits per key in a sliding `windowMs`. */
export class RateLimit {
  private hits = new Map<string, number[]>();

  constructor(
    private max: number,
    private windowMs: number
  ) {}

  /** Records a hit and returns true, or returns false when the key is over its limit. */
  take(key: string, now = Date.now()) {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) this.prune(now);
    return true;
  }

  /** Gives a hit back (the action failed before it cost anything). */
  refund(key: string) {
    this.hits.get(key)?.pop();
  }

  private prune(now: number) {
    for (const [key, times] of this.hits) {
      if (times.every((t) => now - t >= this.windowMs)) this.hits.delete(key);
    }
  }
}
