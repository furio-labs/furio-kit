import 'server-only'
import { z } from 'zod'

export const AUTH_PROVIDERS = ['mock', 'oidc', 'auth0', 'ping'] as const

/** Providers served by the OpenID Connect adapter (src/shared/auth/oidc). */
export const OIDC_PROVIDERS: ReadonlySet<string> = new Set(['oidc', 'auth0', 'ping'])

/** Variables every OIDC provider needs; required only when one is selected. */
const OIDC_REQUIRED = [
  'AUTH_SECRET',
  'APP_BASE_URL',
  'OIDC_ISSUER',
  'OIDC_CLIENT_ID',
  'OIDC_CLIENT_SECRET',
] as const

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    /** Selects the adapter loaded by `getAuthAdapter()` in `@/shared/auth/server`. */
    AUTH_PROVIDER: z.enum(AUTH_PROVIDERS).default('mock'),
    /**
     * Backend REST API base URL. Server-only: never prefix it with NEXT_PUBLIC_,
     * which would inline the backend address into browser bundles. Optional so
     * builds and local dev work without a backend; in production, data functions
     * fail at request time when it is missing instead of serving mock data.
     */
    API_URL: z.url().optional(),
    /** Encrypts the session and login-transaction cookies. `openssl rand -base64 32`. */
    AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters').optional(),
    /** This app's public origin (https in production); the OIDC callback URL is built from it. */
    APP_BASE_URL: z.url().optional(),
    OIDC_ISSUER: z.url().optional(),
    OIDC_CLIENT_ID: z.string().min(1).optional(),
    OIDC_CLIENT_SECRET: z.string().min(1).optional(),
    /** ID token claim holding the app role; each provider preset has a default. */
    OIDC_ROLE_CLAIM: z.string().min(1).optional(),
  })
  .superRefine((e, ctx) => {
    if (!OIDC_PROVIDERS.has(e.AUTH_PROVIDER)) return
    for (const key of OIDC_REQUIRED) {
      if (!e[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required when AUTH_PROVIDER=${e.AUTH_PROVIDER}`,
        })
      }
    }
    if (e.NODE_ENV === 'production' && e.APP_BASE_URL && !e.APP_BASE_URL.startsWith('https://')) {
      ctx.addIssue({
        code: 'custom',
        path: ['APP_BASE_URL'],
        message: 'APP_BASE_URL must use https in production (session cookies are Secure)',
      })
    }
  })

export type Env = z.infer<typeof EnvSchema>
export type AuthProvider = Env['AUTH_PROVIDER']

// Throws at import time if a variable is set to an invalid value.
// Imported by instrumentation.ts so the error surfaces at server startup.
// Empty strings count as unset (`API_URL=` in CI or .env files).
const read = (key: string) => process.env[key] || undefined

export const env: Env = EnvSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  AUTH_PROVIDER: read('AUTH_PROVIDER'),
  API_URL: read('API_URL'),
  AUTH_SECRET: read('AUTH_SECRET'),
  APP_BASE_URL: read('APP_BASE_URL'),
  OIDC_ISSUER: read('OIDC_ISSUER'),
  OIDC_CLIENT_ID: read('OIDC_CLIENT_ID'),
  OIDC_CLIENT_SECRET: read('OIDC_CLIENT_SECRET'),
  OIDC_ROLE_CLAIM: read('OIDC_ROLE_CLAIM'),
})
