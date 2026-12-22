/**
 * Auth0 preset of the OIDC adapter (AUTH_PROVIDER=auth0).
 *
 *   OIDC_ISSUER=https://<tenant>.auth0.com/   (trailing slash: Auth0's issuer has one)
 *   Callback URL to allow in Auth0:  <APP_BASE_URL>/api/auth/callback
 *   Logout URL to allow in Auth0:    <APP_BASE_URL>/
 *
 * Auth0 only puts custom claims in the ID token under a namespaced key, so the
 * role comes from `https://my-app/role` by default: add it with a post-login
 * Action, or point OIDC_ROLE_CLAIM at your own namespace. Logout uses Auth0's
 * OIDC end-session endpoint (enable "RP-Initiated Logout" for the tenant).
 */
import { createOidcAdapter } from '../oidc/adapter'
import { oidcSettingsFromEnv } from '../oidc/settings'

export const auth0Adapter = createOidcAdapter(oidcSettingsFromEnv('https://my-app/role'))
