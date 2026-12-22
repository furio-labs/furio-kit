import { createMemoryRateLimiter } from './rate-limit'

describe('createMemoryRateLimiter', () => {
  it('allows up to the limit within the window, then blocks', async () => {
    let now = 0
    const limiter = createMemoryRateLimiter({ limit: 3, windowMs: 1000, now: () => now })

    for (let i = 0; i < 3; i++) expect((await limiter.consume('k')).allowed).toBe(true)
    const blocked = await limiter.consume('k')
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterMs).toBe(1000)

    now = 400
    expect((await limiter.consume('k')).retryAfterMs).toBe(600)
  })

  it('resets after the window', async () => {
    let now = 0
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 1000, now: () => now })
    await limiter.consume('k')
    expect((await limiter.consume('k')).allowed).toBe(false)
    now = 1000
    expect((await limiter.consume('k')).allowed).toBe(true)
  })

  it('counts keys independently', async () => {
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 1000 })
    await limiter.consume('a')
    expect((await limiter.consume('b')).allowed).toBe(true)
  })

  it('evicts expired windows so memory stays bounded', async () => {
    let now = 0
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 1000, now: () => now })
    for (let i = 0; i < 100; i++) await limiter.consume(`k${i}`)
    now = 5000
    await limiter.consume('fresh')
    expect(limiter.size()).toBe(1)
  })
})
