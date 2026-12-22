import { expect, test } from '@playwright/test'

test('responses carry the security headers and a request id', async ({ request }) => {
  const response = await request.get('/login')
  const headers = response.headers()

  const csp = headers['content-security-policy'] ?? ''
  for (const directive of [
    "default-src 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ]) {
    expect(csp).toContain(directive)
  }
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['strict-transport-security']).toContain('max-age=')
  expect(headers['x-powered-by']).toBeUndefined()
  expect(headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
})

test('a forged request id is replaced', async ({ request }) => {
  const response = await request.get('/login', { headers: { 'x-request-id': 'x" level="error' } })
  expect(response.headers()['x-request-id']).toMatch(/^[0-9a-f-]{36}$/)
})
