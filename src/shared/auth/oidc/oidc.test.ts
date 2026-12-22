import { NextRequest } from 'next/server'

const oidc = vi.hoisted(() => ({
  discovery: vi.fn(),
  authorizationCodeGrant: vi.fn(),
  buildEndSessionUrl: vi.fn(),
}))

vi.mock('openid-client', () => ({
  discovery: oidc.discovery,
  authorizationCodeGrant: oidc.authorizationCodeGrant,
  buildEndSessionUrl: oidc.buildEndSessionUrl,
  randomPKCECodeVerifier: () => 'verifier-1',
  calculatePKCECodeChallenge: async (v: string) => `challenge(${v})`,
  randomState: () => 'state-1',
  randomNonce: () => 'nonce-1',
  buildAuthorizationUrl: (_config: unknown, params: Record<string, string>) =>
    new URL(`https://idp.example/authorize?${new URLSearchParams(params)}`),
}))

const BASE = 'https://app.example'
const SETTINGS = {
  issuer: new URL('https://idp.example/'),
  clientId: 'client-1',
  clientSecret: 'secret-1',
  baseUrl: new URL(BASE),
  secret: 'x'.repeat(32),
  roleClaim: 'app_role',
  scope: 'openid profile email',
  sessionMaxAgeSec: 3600,
}

const { createOidcAdapter } = await import('./adapter')
const adapter = createOidcAdapter(() => SETTINGS)

function req(path: string, cookies: Record<string, string> = {}) {
  const cookie = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ')
  // Simulate an internal host behind a proxy: the flow must not trust it.
  return new NextRequest(new URL(path, 'http://10.0.0.5:3000'), { headers: { cookie } })
}

function setCookie(res: Response, name: string): string | undefined {
  return res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))
}

function cookieValue(header: string | undefined): string {
  return header?.split(';')[0].split('=').slice(1).join('=') ?? ''
}

async function login(returnTo = '/reports') {
  const res = await adapter.handleRoute?.(
    'login',
    req(`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`)
  )
  if (!res) throw new Error('no response')
  return { res, tx: cookieValue(setCookie(res, '__Host-oidc-tx')) }
}

function claims(overrides: Record<string, unknown> = {}) {
  return { sub: 'u-1', email: 'ada@example.com', name: 'Ada', app_role: 'admin', ...overrides }
}

beforeEach(() => {
  vi.clearAllMocks()
  oidc.discovery.mockResolvedValue({
    serverMetadata: () => ({ end_session_endpoint: 'https://idp.example/logout' }),
  })
  oidc.buildEndSessionUrl.mockImplementation(
    (_c: unknown, p: Record<string, string>) =>
      new URL(`https://idp.example/logout?${new URLSearchParams(p)}`)
  )
})

describe('login', () => {
  it('redirects to the IdP with PKCE (S256), state, nonce and the public callback URL', async () => {
    const { res } = await login()
    expect(res.status).toBe(302)
    const url = new URL(res.headers.get('location') ?? '')
    expect(url.origin).toBe('https://idp.example')
    expect(url.searchParams.get('code_challenge')).toBe('challenge(verifier-1)')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(url.searchParams.get('state')).toBe('state-1')
    expect(url.searchParams.get('nonce')).toBe('nonce-1')
    expect(url.searchParams.get('redirect_uri')).toBe(`${BASE}/api/auth/callback`)
  })

  it('stores the transaction in an encrypted, HttpOnly, SameSite=Lax cookie', async () => {
    const { res, tx } = await login()
    const header = setCookie(res, '__Host-oidc-tx') ?? ''
    expect(header).toMatch(/HttpOnly/i)
    expect(header).toMatch(/Secure/i)
    expect(header).toMatch(/SameSite=lax/i)
    expect(tx).not.toContain('verifier-1')
    expect(tx.split('.')).toHaveLength(5) // compact JWE
  })
})

describe('callback', () => {
  it('rejects a callback without a transaction cookie', async () => {
    const res = await adapter.handleRoute?.(
      'callback',
      req('/api/auth/callback?code=c&state=state-1')
    )
    expect(res?.status).toBe(303)
    expect(res?.headers.get('location')).toBe(`${BASE}/login?error=sso_failed`)
    expect(oidc.authorizationCodeGrant).not.toHaveBeenCalled()
  })

  it('rejects a tampered transaction cookie', async () => {
    const { tx } = await login()
    const tampered = `${tx.slice(0, -4)}AAAA`
    const res = await adapter.handleRoute?.(
      'callback',
      req('/api/auth/callback?code=c&state=state-1', { '__Host-oidc-tx': tampered })
    )
    expect(res?.headers.get('location')).toBe(`${BASE}/login?error=sso_failed`)
    expect(oidc.authorizationCodeGrant).not.toHaveBeenCalled()
  })

  it('exchanges the code with the stored verifier, state and nonce against the public URL', async () => {
    const { tx } = await login()
    oidc.authorizationCodeGrant.mockResolvedValue({ claims: () => claims() })
    await adapter.handleRoute?.(
      'callback',
      req('/api/auth/callback?code=c&state=state-1', { '__Host-oidc-tx': tx })
    )
    const [, currentUrl, checks] = oidc.authorizationCodeGrant.mock.calls[0]
    expect(String(currentUrl)).toBe(`${BASE}/api/auth/callback?code=c&state=state-1`)
    expect(checks).toEqual({
      pkceCodeVerifier: 'verifier-1',
      expectedState: 'state-1',
      expectedNonce: 'nonce-1',
    })
  })

  it('fails closed when the IdP response does not validate (e.g. state mismatch)', async () => {
    const { tx } = await login()
    oidc.authorizationCodeGrant.mockRejectedValue(
      new Error('unexpected "state" response parameter value')
    )
    const res = await adapter.handleRoute?.(
      'callback',
      req('/api/auth/callback?code=c&state=evil', { '__Host-oidc-tx': tx })
    )
    expect(res?.headers.get('location')).toBe(`${BASE}/login?error=sso_failed`)
    expect(setCookie(res as Response, '__Host-session')).toBeUndefined()
  })

  it('sets a Strict session cookie and continues to returnTo via a same-origin page', async () => {
    const { tx } = await login('/reports?tab=1')
    oidc.authorizationCodeGrant.mockResolvedValue({ claims: () => claims() })
    const res = (await adapter.handleRoute?.(
      'callback',
      req('/api/auth/callback?code=c&state=state-1', { '__Host-oidc-tx': tx })
    )) as Response
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toContain('no-store')
    expect(await res.text()).toContain('content="0;url=/reports?tab=1"')
    const session = setCookie(res, '__Host-session') ?? ''
    expect(session).toMatch(/HttpOnly/i)
    expect(session).toMatch(/SameSite=strict/i)
    expect(setCookie(res, '__Host-oidc-tx')).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i)
  })

  it('never redirects off-origin, even if returnTo was smuggled into the transaction', async () => {
    const { tx } = await login('//evil.example')
    oidc.authorizationCodeGrant.mockResolvedValue({ claims: () => claims() })
    const res = (await adapter.handleRoute?.(
      'callback',
      req('/api/auth/callback?code=c&state=state-1', { '__Host-oidc-tx': tx })
    )) as Response
    expect(await res.text()).toContain('content="0;url=/"')
  })

  it('rejects an ID token without an email', async () => {
    const { tx } = await login()
    oidc.authorizationCodeGrant.mockResolvedValue({ claims: () => claims({ email: undefined }) })
    const res = await adapter.handleRoute?.(
      'callback',
      req('/api/auth/callback?code=c&state=state-1', { '__Host-oidc-tx': tx })
    )
    expect(res?.headers.get('location')).toBe(`${BASE}/login?error=sso_failed`)
  })
})

async function sessionCookieFor(roleClaims: Record<string, unknown>) {
  const { tx } = await login()
  oidc.authorizationCodeGrant.mockResolvedValue({ claims: () => claims(roleClaims) })
  const res = (await adapter.handleRoute?.(
    'callback',
    req('/api/auth/callback?code=c&state=state-1', { '__Host-oidc-tx': tx })
  )) as Response
  return cookieValue(setCookie(res, '__Host-session'))
}

describe('getSession', () => {
  it('returns the session from a valid cookie', async () => {
    const value = await sessionCookieFor({})
    const session = await adapter.getSession(req('/', { '__Host-session': value }))
    expect(session?.user).toEqual({
      id: 'u-1',
      email: 'ada@example.com',
      name: 'Ada',
      role: 'admin',
    })
  })

  it.each([
    ['an unknown role', { app_role: 'superuser' }],
    ['no role claim', { app_role: undefined }],
  ])('falls back to the least-privileged role for %s', async (_label, roleClaims) => {
    const value = await sessionCookieFor(roleClaims)
    const session = await adapter.getSession(req('/', { '__Host-session': value }))
    expect(session?.user.role).toBe('viewer')
  })

  it('takes the first known role from an array claim', async () => {
    const value = await sessionCookieFor({ app_role: ['unknown', 'member'] })
    const session = await adapter.getSession(req('/', { '__Host-session': value }))
    expect(session?.user.role).toBe('member')
  })

  it('returns null for a tampered cookie', async () => {
    const value = await sessionCookieFor({})
    expect(
      await adapter.getSession(req('/', { '__Host-session': `${value.slice(0, -4)}AAAA` }))
    ).toBeNull()
  })

  it('returns null for a transaction cookie presented as a session', async () => {
    const { tx } = await login()
    expect(await adapter.getSession(req('/', { '__Host-session': tx }))).toBeNull()
  })

  it('returns null once the session has expired', async () => {
    const value = await sessionCookieFor({})
    vi.useFakeTimers({ now: Date.now() + 3601_000 })
    try {
      expect(await adapter.getSession(req('/', { '__Host-session': value }))).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('logout', () => {
  it('clears the session and redirects to the IdP end-session endpoint', async () => {
    const res = (await adapter.handleRoute?.(
      'logout',
      req('/api/auth/logout?returnTo=/bye')
    )) as Response
    expect(res.status).toBe(302)
    const url = new URL(res.headers.get('location') ?? '')
    expect(url.origin).toBe('https://idp.example')
    expect(url.searchParams.get('post_logout_redirect_uri')).toBe(`${BASE}/bye`)
    expect(url.searchParams.get('client_id')).toBe('client-1')
    expect(setCookie(res, '__Host-session')).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i)
  })

  it('falls back to a local redirect when the IdP has no end-session endpoint', async () => {
    oidc.discovery.mockResolvedValue({ serverMetadata: () => ({}) })
    const { createOidcAdapter: fresh } = await import('./adapter')
    const res = (await fresh(() => SETTINGS).handleRoute?.(
      'logout',
      req('/api/auth/logout?returnTo=//evil')
    )) as Response
    expect(res.headers.get('location')).toBe(`${BASE}/`)
  })
})

describe('urls', () => {
  it('points login and logout at the same-origin auth routes', () => {
    expect(adapter.getLoginUrl('/reports')).toBe('/api/auth/login?returnTo=%2Freports')
    expect(adapter.getLogoutUrl('/')).toBe('/api/auth/logout?returnTo=%2F')
  })
})
