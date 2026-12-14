/**
 * Sliding-window limiter held in process memory. Good enough to blunt guessing on one server;
 * it resets on restart and is per-instance, so a multi-instance deployment should move this to
 * a shared store (Redis/Upstash) behind the same function.
 */
const buckets = new Map<string, number[]>();

export type RateLimitResult = { ok: boolean; retryAfterSec: number };

export function rateLimit(key: string, opts: { limit: number; windowMs: number }, now = Date.now()): RateLimitResult {
  const cutoff = now - opts.windowMs;
  const hits = (buckets.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= opts.limit) {
    buckets.set(key, hits);
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((hits[0]! + opts.windowMs - now) / 1000)) };
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.every((t) => t <= cutoff)) buckets.delete(k);
  }
  return { ok: true, retryAfterSec: 0 };
}

export function resetRateLimits(): void {
  buckets.clear();
}
