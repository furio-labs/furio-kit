import 'server-only'
import { env } from '@/shared/env'
import type { OidcSettings } from './adapter'

const SESSION_MAX_AGE_SEC = 8 * 60 * 60

/**
 * Builds OIDC settings from the validated env. `src/shared/env.ts` already
 * requires every variable when an OIDC provider is selected, so a missing one
 * here means the adapter was loaded without that provider being configured.
 */
export function oidcSettingsFromEnv(defaultRoleClaim: string): () => OidcSettings {
  let settings: OidcSettings | undefined
  return () => {
    if (settings) return settings
    const { AUTH_SECRET, APP_BASE_URL, OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET } = env
    if (!AUTH_SECRET || !APP_BASE_URL || !OIDC_ISSUER || !OIDC_CLIENT_ID || !OIDC_CLIENT_SECRET) {
      throw new Error(`OIDC is not configured for AUTH_PROVIDER=${env.AUTH_PROVIDER}`)
    }
    settings = {
      issuer: new URL(OIDC_ISSUER),
      clientId: OIDC_CLIENT_ID,
      clientSecret: OIDC_CLIENT_SECRET,
      baseUrl: new URL(APP_BASE_URL),
      secret: AUTH_SECRET,
      roleClaim: env.OIDC_ROLE_CLAIM ?? defaultRoleClaim,
      scope: 'openid profile email',
      sessionMaxAgeSec: SESSION_MAX_AGE_SEC,
    }
    return settings
  }
}
