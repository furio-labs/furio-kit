import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const headerStore = vi.hoisted(() => ({ cookie: '' }))
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ cookie: headerStore.cookie }),
}))

const redirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  })
)
vi.mock('next/navigation', () => ({ redirect }))

async function loadServer() {
  vi.resetModules()
  return import('./server')
}

describe('auth adapter selection', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const OIDC_ENV = {
    AUTH_SECRET: 'x'.repeat(32),
    APP_BASE_URL: 'https://app.example',
    OIDC_ISSUER: 'https://idp.example/',
    OIDC_CLIENT_ID: 'client',
    OIDC_CLIENT_SECRET: 'secret',
  }

  it.each([
    ['mock', async () => (await import('./adapters/mock')).mockAdapter],
    ['oidc', async () => (await import('./adapters/oidc')).oidcAdapter],
    ['auth0', async () => (await import('./adapters/auth0')).auth0Adapter],
    ['ping', async () => (await import('./adapters/ping')).pingAdapter],
  ] as const)('AUTH_PROVIDER=%s loads that adapter', async (provider, loadExpected) => {
    vi.stubEnv('AUTH_PROVIDER', provider)
    for (const [key, value] of Object.entries(OIDC_ENV)) vi.stubEnv(key, value)
    const { getAuthAdapter } = await loadServer()
    await expect(getAuthAdapter()).resolves.toBe(await loadExpected())
  })

  it.each(Object.keys(OIDC_ENV))(
    'refuses to start an OIDC provider without %s',
    async (missing) => {
      vi.stubEnv('AUTH_PROVIDER', 'oidc')
      for (const [key, value] of Object.entries(OIDC_ENV))
        vi.stubEnv(key, key === missing ? '' : value)
      await expect(loadServer()).rejects.toThrow(missing)
    }
  )

  it('rejects a short AUTH_SECRET', async () => {
    vi.stubEnv('AUTH_PROVIDER', 'oidc')
    for (const [key, value] of Object.entries(OIDC_ENV)) vi.stubEnv(key, value)
    vi.stubEnv('AUTH_SECRET', 'too-short')
    await expect(loadServer()).rejects.toThrow('AUTH_SECRET')
  })

  it('requires an https APP_BASE_URL in production', async () => {
    vi.stubEnv('AUTH_PROVIDER', 'oidc')
    vi.stubEnv('NODE_ENV', 'production')
    for (const [key, value] of Object.entries(OIDC_ENV)) vi.stubEnv(key, value)
    vi.stubEnv('APP_BASE_URL', 'http://app.example')
    await expect(loadServer()).rejects.toThrow('https')
  })

  it('answers 404 on /api/auth/* when the adapter has no routes (mock)', async () => {
    vi.stubEnv('AUTH_PROVIDER', 'mock')
    const { handleAuthRoute } = await loadServer()
    const { NextRequest } = await import('next/server')
    const res = await handleAuthRoute(
      'login',
      new NextRequest('https://app.example/api/auth/login')
    )
    expect(res.status).toBe(404)
  })

  it('defaults to the mock adapter when AUTH_PROVIDER is unset', async () => {
    vi.stubEnv('AUTH_PROVIDER', '')
    const { getAuthAdapter } = await loadServer()
    const { mockAdapter } = await import('./adapters/mock')
    await expect(getAuthAdapter()).resolves.toBe(mockAdapter)
  })

  it('rejects an unknown AUTH_PROVIDER at load time', async () => {
    vi.stubEnv('AUTH_PROVIDER', 'okta')
    await expect(loadServer()).rejects.toThrow()
  })
})

describe('getServerSession / requirePermission', () => {
  beforeEach(() => {
    redirect.mockClear()
    vi.stubEnv('AUTH_PROVIDER', 'mock')
    vi.stubEnv('NODE_ENV', 'development')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns null when unauthenticated', async () => {
    vi.stubEnv('MOCK_AUTH_USER', '')
    const { getServerSession } = await loadServer()
    await expect(getServerSession()).resolves.toBeNull()
  })

  it('redirects to the login URL when unauthenticated', async () => {
    vi.stubEnv('MOCK_AUTH_USER', '')
    const { requirePermission } = await loadServer()
    await expect(requirePermission('users:read')).rejects.toThrow('NEXT_REDIRECT:/login')
  })

  it('returns the session when the user has the permission', async () => {
    vi.stubEnv('MOCK_AUTH_USER', '1')
    const { requirePermission } = await loadServer()
    const session = await requirePermission('settings:write')
    expect(session.user.role).toBe('admin')
    expect(redirect).not.toHaveBeenCalled()
  })
})
