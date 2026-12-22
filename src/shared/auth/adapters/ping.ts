/**
 * PingFederate / PingOne preset of the OIDC adapter (AUTH_PROVIDER=ping).
 *
 *   OIDC_ISSUER=https://auth.pingone.com/<environment-id>/as   (PingOne)
 *   OIDC_ISSUER=https://<ping-host>                            (PingFederate)
 *   Redirect URI to register:  <APP_BASE_URL>/api/auth/callback
 *
 * The role comes from the `app_role` claim by default; map it in the Ping
 * application's attribute mapping, or set OIDC_ROLE_CLAIM.
 */
import { createOidcAdapter } from '../oidc/adapter'
import { oidcSettingsFromEnv } from '../oidc/settings'

export const pingAdapter = createOidcAdapter(oidcSettingsFromEnv('app_role'))
