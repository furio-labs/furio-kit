import { expect, test } from '@playwright/test'

test.describe('unauthenticated access', () => {
  test('a protected route redirects to /login with returnTo', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/login\?returnTo=%2F$/)
  })

  test('the 403 page is public', async ({ page }) => {
    const response = await page.goto('/403')
    expect(response?.status()).toBe(200)
    await expect(page.getByRole('heading', { name: '403' })).toBeVisible()
  })

  test('OIDC endpoints are not served by the mock adapter', async ({ request }) => {
    const response = await request.get('/api/auth/login', { maxRedirects: 0 })
    expect(response.status()).toBe(404)
  })
})

test.describe('login form without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('submits through the Server Action and shows a fixed error message', async ({ page }) => {
    await page.goto('/login?returnTo=/reports')
    await page.getByLabel(/email/i).fill('dev@example.com')
    await page.getByLabel(/password/i).fill('longenough')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page).toHaveURL(/error=not_configured/)
    await expect(page).toHaveURL(/returnTo=%2Freports/)
    await expect(page.getByRole('alert')).toHaveText(/Authentication not configured/)
  })

  test('never renders arbitrary error text from the URL', async ({ page }) => {
    await page.goto('/login?error=%3Cscript%3Ealert(1)%3C%2Fscript%3E')
    await expect(page.getByRole('alert')).toHaveText('Sign-in failed. Please try again.')
  })
})
