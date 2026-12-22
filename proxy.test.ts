import { NextRequest } from 'next/server'

const validateRequest = vi.fn()
vi.mock('@/shared/auth/server', () => ({
  getAuthAdapter: async () => ({
    validateRequest,
    getLoginUrl: (returnTo: string) => `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`,
  }),
}))

const { proxy } = await import('./proxy')

function request(path: string, headers: Record<string, string> = {}) {
  return new NextRequest(new URL(path, 'https://app.example'), { headers })
}

describe('proxy', () => {
  beforeEach(() => validateRequest.mockReset())

  it('redirects an unauthenticated request to the login URL with returnTo', async () => {
    validateRequest.mockResolvedValue(null)
    const res = await proxy(request('/reports'))
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe(
      'https://app.example/api/auth/login?returnTo=%2Freports'
    )
  })

  it('forwards a valid incoming request id to server code and the response', async () => {
    validateRequest.mockResolvedValue({ user: {}, expiresAt: 0 })
    const res = await proxy(request('/', { 'x-request-id': 'lb-12345-abc' }))
    expect(res.headers.get('x-request-id')).toBe('lb-12345-abc')
    // NextResponse.next({ request: { headers } }) exposes overridden request headers this way.
    expect(res.headers.get('x-middleware-request-x-request-id')).toBe('lb-12345-abc')
  })

  it('replaces a malformed request id', async () => {
    validateRequest.mockResolvedValue({ user: {}, expiresAt: 0 })
    const res = await proxy(request('/', { 'x-request-id': 'bad" level="error' }))
    expect(res.headers.get('x-request-id')).not.toContain('bad')
  })

  it('tags public paths with a request id without checking the session', async () => {
    const res = await proxy(request('/login'))
    expect(validateRequest).not.toHaveBeenCalled()
    expect(res.headers.get('x-request-id')).toBeTruthy()
  })
})
