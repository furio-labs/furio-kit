import { createMemoryRateLimiter, type RateLimiter } from '@/shared/security'

const WINDOW_MS = 15 * 60 * 1000

/**
 * Login attempt limits. Keyed by account first: the client IP comes from
 * `x-forwarded-for`, which a client can forge unless the platform's proxy
 * overwrites it, so the per-account limit is the one that cannot be dodged.
 * The per-IP limit slows down spraying one password across many accounts.
 *
 * Both limiters are in-memory (per server instance). With more than one
 * instance, swap them for a shared store that implements `RateLimiter`.
 */
export const loginLimiters: { account: RateLimiter; client: RateLimiter } = {
  account: createMemoryRateLimiter({ limit: 5, windowMs: WINDOW_MS }),
  client: createMemoryRateLimiter({ limit: 30, windowMs: WINDOW_MS }),
}

export function clientIp(headers: Headers): string {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'unknown'
  )
}

/** Records one attempt; false when the account or the client is over its limit. */
export async function allowLoginAttempt(email: string, headers: Headers): Promise<boolean> {
  const [account, client] = await Promise.all([
    loginLimiters.account.consume(`login:account:${email.trim().toLowerCase()}`),
    loginLimiters.client.consume(`login:client:${clientIp(headers)}`),
  ])
  return account.allowed && client.allowed
}
