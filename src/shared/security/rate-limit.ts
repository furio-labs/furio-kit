/**
 * Fixed-window rate limiting behind a small interface, so the store can be
 * swapped without touching callers.
 *
 * The default store is in-memory: it counts per server instance and resets on
 * restart. With more than one instance, replace it with a shared store (Redis,
 * e.g. `rate-limiter-flexible` or `@upstash/ratelimit`) that implements
 * `RateLimiter`.
 */
export interface RateLimitResult {
  allowed: boolean
  /** Milliseconds until the current window resets (0 when allowed). */
  retryAfterMs: number
}

export interface RateLimiter {
  /** Records one attempt for `key` and reports whether it is within the limit. */
  consume(key: string): Promise<RateLimitResult>
}

export interface MemoryRateLimiterOptions {
  limit: number
  windowMs: number
  /** Clock override for tests. */
  now?: () => number
}

export function createMemoryRateLimiter({
  limit,
  windowMs,
  now = Date.now,
}: MemoryRateLimiterOptions): RateLimiter & { size(): number } {
  const windows = new Map<string, { count: number; resetAt: number }>()
  let nextSweep = 0

  function sweep(t: number) {
    if (t < nextSweep) return
    for (const [key, w] of windows) if (w.resetAt <= t) windows.delete(key)
    nextSweep = t + windowMs
  }

  return {
    async consume(key) {
      const t = now()
      sweep(t)
      let w = windows.get(key)
      if (!w || w.resetAt <= t) {
        w = { count: 0, resetAt: t + windowMs }
        windows.set(key, w)
      }
      w.count += 1
      return w.count <= limit
        ? { allowed: true, retryAfterMs: 0 }
        : { allowed: false, retryAfterMs: w.resetAt - t }
    },
    size: () => windows.size,
  }
}
