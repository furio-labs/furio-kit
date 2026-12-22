/**
 * Generic OpenID Connect provider (AUTH_PROVIDER=oidc): Entra ID, Okta,
 * Keycloak, Google Workspace or any issuer that publishes
 * /.well-known/openid-configuration. Role claim defaults to `role`.
 */
import { createOidcAdapter } from '../oidc/adapter'
import { oidcSettingsFromEnv } from '../oidc/settings'

export const oidcAdapter = createOidcAdapter(oidcSettingsFromEnv('role'))
