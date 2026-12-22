import { defineConfig, devices } from '@playwright/test'

const PORT = 3100

/**
 * End-to-end tests against a production build (`pnpm build` first), with the
 * mock auth adapter. Under NODE_ENV=production mock authenticates nobody, so
 * these tests exercise the unauthenticated paths: redirects, the no-JS login
 * form, error pages and response headers.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    env: { AUTH_PROVIDER: 'mock', API_URL: '' },
  },
})
