import 'server-only'
import { type NextRequest, NextResponse } from 'next/server'
import * as client from 'openid-client'
import { z } from 'zod'
import { logger } from '@/shared/observability'
import type { AuthAdapter, AuthRouteAction } from '../auth-adapter'
import { safeReturnTo } from '../return-to'
import { type Session, SessionSchema } from '../types'
import { userFromClaims } from './claims'
import { seal, unseal } from './sealed'

export interface OidcSettings {
  issuer: URL
  clientId: string
  clientSecret: string
  /** This app's public origin; the callback URL is built from it, never from the request. */
  baseUrl: URL
  /** AUTH_SECRET: encrypts the session and login-transaction cookies. */
  secret: string
  roleClaim: string
  scope: string
  sessionMaxAgeSec: number
}

const CALLBACK_PATH = '/api/auth/callback'
const TX_PURPOSE = 'oidc-tx'
const SESSION_PURPOSE = 'session'
const TX_MAX_AGE_SEC = 10 * 60

const TransactionSchema = z.object({
  codeVerifier: z.string(),
  state: z.string(),
  nonce: z.string(),
  returnTo: z.string(),
})

/**
 * Generic OpenID Connect adapter (Authorization Code + PKCE, state, nonce),
 * built on `openid-client`. The Auth0, Ping and generic `oidc` providers are
 * presets of this adapter. Validation of the IdP response (issuer, audience,
 * signature, state, nonce, PKCE) is done by openid-client, not by hand.
 */
export function createOidcAdapter(getSettings: () => OidcSettings): AuthAdapter {
  let configuration: Promise<client.Configuration> | undefined

  function config(s: OidcSettings): Promise<client.Configuration> {
    configuration ??= client.discovery(s.issuer, s.clientId, s.clientSecret).catch((error) => {
      configuration = undefined // retry discovery on the next request
      throw error
    })
    return configuration
  }

  // `__Host-` cookies must be Secure with Path=/ and no Domain: they cannot be
  // set or overwritten by a sibling subdomain. Plain http (local dev) can't use them.
  function cookieNames(s: OidcSettings) {
    const secure = s.baseUrl.protocol === 'https:'
    const prefix = secure ? '__Host-' : ''
    return { secure, tx: `${prefix}oidc-tx`, session: `${prefix}session` }
  }

  async function login(request: NextRequest, s: OidcSettings): Promise<Response> {
    const names = cookieNames(s)
    const codeVerifier = client.randomPKCECodeVerifier()
    const state = client.randomState()
    const nonce = client.randomNonce()
    const returnTo = safeReturnTo(request.nextUrl.searchParams.get('returnTo')) ?? '/'

    const authorizationUrl = client.buildAuthorizationUrl(await config(s), {
      redirect_uri: new URL(CALLBACK_PATH, s.baseUrl).href,
      scope: s.scope,
      code_challenge: await client.calculatePKCECodeChallenge(codeVerifier),
      code_challenge_method: 'S256',
      state,
      nonce,
    })

    const response = NextResponse.redirect(authorizationUrl, 302)
    response.cookies.set(
      names.tx,
      await seal({ codeVerifier, state, nonce, returnTo }, s.secret, TX_PURPOSE, TX_MAX_AGE_SEC),
      {
        httpOnly: true,
        secure: names.secure,
        // Lax, not Strict: the IdP redirects back cross-site, and a Strict cookie
        // would not be sent with that request. It holds no credential, only the
        // one-time values that bind this browser to the login it started.
        sameSite: 'lax',
        path: '/',
        maxAge: TX_MAX_AGE_SEC,
      }
    )
    return response
  }

  function failLogin(s: OidcSettings, reason: string, error?: unknown): Response {
    logger.warn('auth.oidc.callback_failed', {
      reason,
      error: error instanceof Error ? error.message : undefined,
    })
    const response = NextResponse.redirect(new URL('/login?error=sso_failed', s.baseUrl), 303)
    response.cookies.delete(cookieNames(s).tx)
    return response
  }

  async function callback(request: NextRequest, s: OidcSettings): Promise<Response> {
    const names = cookieNames(s)
    const tx = TransactionSchema.safeParse(
      await unseal(request.cookies.get(names.tx)?.value, s.secret, TX_PURPOSE)
    )
    if (!tx.success) return failLogin(s, 'missing_or_invalid_transaction')

    let session: Session
    try {
      // Rebuild the callback URL on the public origin: behind a proxy the
      // request URL carries the internal host, which would not match redirect_uri.
      const currentUrl = new URL(`${CALLBACK_PATH}${request.nextUrl.search}`, s.baseUrl)
      const tokens = await client.authorizationCodeGrant(await config(s), currentUrl, {
        pkceCodeVerifier: tx.data.codeVerifier,
        expectedState: tx.data.state,
        expectedNonce: tx.data.nonce,
      })
      const claims = tokens.claims()
      if (!claims) return failLogin(s, 'no_id_token')
      session = SessionSchema.parse({
        user: userFromClaims(claims, s.roleClaim),
        expiresAt: Math.floor(Date.now() / 1000) + s.sessionMaxAgeSec,
      })
    } catch (error) {
      return failLogin(s, 'token_exchange_or_validation', error)
    }

    // Continue with a same-origin page instead of a 302: a redirect chain that
    // started at the IdP is cross-site, so the browser would withhold the new
    // SameSite=Strict session cookie on the next hop and loop back to login.
    const returnTo = safeReturnTo(tx.data.returnTo) ?? '/'
    const href = escapeHtml(returnTo)
    const response = new NextResponse(
      `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${href}"><title>Signing in</title><p><a href="${href}">Continue</a></p>`,
      {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
      }
    )
    response.cookies.set(
      names.session,
      await seal(session, s.secret, SESSION_PURPOSE, s.sessionMaxAgeSec),
      {
        httpOnly: true,
        secure: names.secure,
        sameSite: 'strict',
        path: '/',
        maxAge: s.sessionMaxAgeSec,
      }
    )
    response.cookies.delete(names.tx)
    return response
  }

  async function logout(request: NextRequest, s: OidcSettings): Promise<Response> {
    const returnTo = new URL(
      safeReturnTo(request.nextUrl.searchParams.get('returnTo')) ?? '/',
      s.baseUrl
    )
    let target = returnTo
    try {
      const c = await config(s)
      if (c.serverMetadata().end_session_endpoint) {
        target = client.buildEndSessionUrl(c, {
          client_id: s.clientId,
          post_logout_redirect_uri: returnTo.href,
        })
      }
    } catch (error) {
      logger.warn('auth.oidc.logout_discovery_failed', {
        error: error instanceof Error ? error.message : undefined,
      })
    }
    const response = NextResponse.redirect(target, 302)
    response.cookies.delete(cookieNames(s).session)
    return response
  }

  const adapter: AuthAdapter = {
    async getSession(request) {
      const s = getSettings()
      const payload = await unseal(
        request.cookies.get(cookieNames(s).session)?.value,
        s.secret,
        SESSION_PURPOSE
      )
      const session = SessionSchema.safeParse(payload)
      if (!session.success || session.data.expiresAt <= Date.now() / 1000) return null
      return session.data
    },

    getLoginUrl(returnTo = '/') {
      return `/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`
    },

    getLogoutUrl(returnTo = '/') {
      return `/api/auth/logout?returnTo=${encodeURIComponent(returnTo)}`
    },

    validateRequest(request) {
      return adapter.getSession(request)
    },

    async handleRoute(action: AuthRouteAction, request: NextRequest) {
      const s = getSettings()
      if (action === 'login') return login(request, s)
      if (action === 'callback') return callback(request, s)
      return logout(request, s)
    },
  }
  return adapter
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c
  )
}
