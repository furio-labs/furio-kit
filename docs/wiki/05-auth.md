# 05 — Authentication

**Quick start:** For local development nothing needs configuring: `AUTH_PROVIDER` defaults to `mock`. The mock adapter returns no session unless `MOCK_AUTH_USER` is set, so add `MOCK_AUTH_USER=1` to `.env.local` to develop against protected routes. To go to production, register the app with your identity provider, set `AUTH_PROVIDER` to `oidc`, `auth0` or `ping`, set the `OIDC_*` variables plus `AUTH_SECRET` and `APP_BASE_URL`, and deploy. Selecting a provider is configuration, not a code change: all three run the same OpenID Connect flow (see [§4](#4-the-openid-connect-flow)).

---

## 1. Auth Architecture

Authentication uses a pluggable adapter pattern. The `AuthAdapter` interface in `src/shared/auth/auth-adapter.ts` defines a contract that every provider must satisfy:

```ts
// src/shared/auth/auth-adapter.ts
export interface AuthAdapter {
  getSession(request: NextRequest): Promise<Session | null>
  validateRequest(request: NextRequest): Promise<Session | null>
  getLoginUrl(returnTo?: string): string
  getLogoutUrl(returnTo?: string): string
  handleRoute?(action: 'login' | 'callback' | 'logout', request: NextRequest): Promise<Response>
}
```

- `validateRequest` / `getSession` — read the session from the incoming request (HttpOnly cookies), validate it through `SessionSchema` (Zod), and return the `Session` or `null`.
- `getLoginUrl` / `getLogoutUrl` — where to send the browser, with the post-login/logout target as `returnTo`. The OIDC adapter returns same-origin routes (`/api/auth/login?returnTo=…`), never a hand-built IdP URL.
- `handleRoute` — serves the adapter's own endpoints under `/api/auth/{login,callback,logout}`. The Route Handlers in `app/api/auth/` delegate to it through `handleAuthRoute()`; adapters without endpoints (mock) answer 404.

Four providers ship out of the box. The last three are presets of one OpenID Connect adapter (`src/shared/auth/oidc/`) and differ only in the default role claim:

| `AUTH_PROVIDER` | File | Use case | Default role claim |
|---|---|---|---|
| `mock` (default) | `adapters/mock.ts` | Local development; mock admin session when `MOCK_AUTH_USER` is set; never authenticates in production | — |
| `oidc` | `adapters/oidc.ts` | Any OpenID Connect issuer: Entra ID, Okta, Keycloak, Google Workspace | `role` |
| `auth0` | `adapters/auth0.ts` | Auth0 | `https://my-app/role` (add it with a post-login Action) |
| `ping` | `adapters/ping.ts` | PingOne / PingFederate | `app_role` |

All session data is stored in `HttpOnly; Secure; SameSite=Strict` cookies set server-side. Tokens never touch `localStorage` or the client bundle.

### Entry points: server, client, shared

`src/shared/auth` has three entry points so server code never leaks into client bundles and vice versa:

| Import | Contents | Usable from |
|---|---|---|
| `@/shared/auth/server` | `getAuthAdapter()`, `getServerSession()`, `requirePermission()`, `handleAuthRoute()` | `proxy.ts`, Server Components, Server Actions, Route Handlers. Starts with `import 'server-only'`, so importing it from a Client Component fails the build |
| `@/shared/auth/client` | `usePermission()` | Client Components. Starts with `import 'client-only'` |
| `@/shared/auth` | Types (`Session`, `AuthUser`, `Permission`, `AuthAdapter`), `hasPermission()`, `safeReturnTo()`, `SessionSchema`, `AuthUserSchema` | Anywhere; pure code only |

Never import an adapter file directly; go through `@/shared/auth/server`.

---

## 2. Route Protection

Route protection is handled by `proxy.ts` at the project root (Next.js 16's replacement for `middleware.ts`). It protects **all routes by default** using an allowlist approach.

On every request, `proxy.ts`:

1. Checks if the path is in `PUBLIC_PATHS` (the allowlist). If so, lets the request through immediately.
2. Loads the active adapter with `await getAuthAdapter()` and calls `validateRequest(request)` for all other paths.
3. If the user is authenticated, lets the request continue. Every response, public or not, carries an `x-request-id`: an incoming one is kept only if it is 1–64 characters of `[A-Za-z0-9-]`, otherwise a fresh UUID replaces it. The id is forwarded as a request header too, so Server Components and Route Handlers read it with `(await headers()).get('x-request-id')`.
4. If the session is missing or invalid, redirects the browser to `getLoginUrl(pathname)`, which carries the original path as a `returnTo` query parameter.

```ts
// proxy.ts (excerpt)
import { getAuthAdapter } from '@/shared/auth/server'

const PUBLIC_PATHS = ['/login', '/api/auth', '/403']

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  )
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
```

The `config.matcher` excludes Next.js static assets (`_next/static`, `_next/image`, `favicon.ico`) from the proxy entirely. Everything else is checked.

**To make a new route public**, add it to `PUBLIC_PATHS`:

```ts
const PUBLIC_PATHS = [
  '/login',
  '/api/auth',
  '/403',
  '/about',       // add new public paths here
]
```

**Do not change `config.matcher`** to allow public paths — that approach creates gaps. Always use the `PUBLIC_PATHS` allowlist instead, which makes public paths explicit and auditable in one place.

---

## 3. Environment Validation and the Mock Guard

### Startup env validation

`src/shared/env.ts` (server-only) validates environment variables at server startup using Zod:

```ts
// src/shared/env.ts (excerpt)
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    AUTH_PROVIDER: z.enum(['mock', 'oidc', 'auth0', 'ping']).default('mock'),
    API_URL: z.url().optional(),
    AUTH_SECRET: z.string().min(32).optional(),
    APP_BASE_URL: z.url().optional(),
    OIDC_ISSUER: z.url().optional(),
    // OIDC_CLIENT_ID, OIDC_CLIENT_SECRET, OIDC_ROLE_CLAIM …
  })
  .superRefine((e, ctx) => {
    // oidc / auth0 / ping: AUTH_SECRET, APP_BASE_URL, OIDC_ISSUER, OIDC_CLIENT_ID
    // and OIDC_CLIENT_SECRET are required; APP_BASE_URL must be https in production.
  })
```

This is triggered by `instrumentation.ts` (a Next.js startup hook):

```ts
// instrumentation.ts
export async function register() {
  await import('@/shared/env')
}
```

An unknown `AUTH_PROVIDER`, a malformed `API_URL`, or an OIDC provider without its variables throws a Zod error from the instrumentation hook at startup; the server logs it and answers every request with HTTP 500 until the value is fixed. To add a new variable, add it to `EnvSchema` and read it from `env` in server code.

### Mock adapter in production: fail closed

The mock adapter is safe to ship because it **fails closed**: under `NODE_ENV=production` it returns no session for every request, even when `MOCK_AUTH_USER` is set, and logs one `auth.mock.production` error through `@/shared/observability`. It never throws at load time.

The result for a production build with `AUTH_PROVIDER=mock` (for example a fresh clone, a preview deploy or `pnpm start` locally):

- `/login` and `/403` render normally (HTTP 200).
- Every protected route redirects to `/login`.
- Nobody can sign in until a real provider is configured.

This keeps a misconfigured deploy unauthenticated rather than open, without turning every route (including `/login`) into an HTTP 500.

---

## 4. The OpenID Connect Flow

`oidc`, `auth0` and `ping` use the Authorization Code flow with PKCE, built on [`openid-client`](https://github.com/panva/openid-client) (MIT). openid-client validates the IdP response: issuer, audience, signature, `state`, `nonce` and the PKCE verifier. Nothing in this repository parses or checks tokens by hand.

1. **`GET /api/auth/login?returnTo=/reports`** — generates a PKCE verifier, `state` and `nonce`, seals them with `returnTo` into the `__Host-oidc-tx` cookie, and redirects to the IdP's authorization endpoint (discovered from `OIDC_ISSUER/.well-known/openid-configuration`).
2. **`GET /api/auth/callback`** — opens the transaction cookie and exchanges the code, rejecting any mismatch. It maps the ID token claims to a `Session`, sets the `__Host-session` cookie and returns a small same-origin page that continues to `returnTo`. On any failure it redirects to `/login?error=sso_failed` and logs `auth.oidc.callback_failed`, without token contents.
3. **`GET /api/auth/logout?returnTo=/`** — clears the session and redirects to the IdP's `end_session_endpoint` when it publishes one, otherwise back to `returnTo`.

Design points:

| Point | Why |
|---|---|
| Cookies are sealed (JWE `dir` + `A256GCM`, key = SHA-256 of `AUTH_SECRET`) | The session can't be read or forged client-side; each cookie's purpose is bound in the token, so a transaction cookie can't be replayed as a session |
| `__Host-` prefix (on https) | The cookie must be Secure, `Path=/`, with no `Domain`, so a sibling subdomain can't set or overwrite it |
| Transaction cookie `SameSite=Lax` | The IdP's redirect back is cross-site; a Strict cookie would not be sent and every login would fail. It holds one-time values, not a credential |
| Session cookie `SameSite=Strict`, continued by a same-origin page | A 302 chain that started at the IdP is cross-site, so the browser would withhold a new Strict cookie on the next hop and loop back to login |
| Callback URL built from `APP_BASE_URL` | Behind a proxy the request URL carries the internal host, which would not match the registered `redirect_uri` |
| `returnTo` checked on login, callback and logout | Same-origin relative paths only (`safeReturnTo`): no open redirect |
| Unknown or missing role claim → `viewer` | Least privilege; a misconfigured claim never grants more |
| Login and logout are GET navigations | The CSP's `form-action 'self'` also applies to redirects after a form POST in Chromium, which would block the hop to the IdP |
| Session lifetime 8 hours, no refresh tokens | The app session is independent of IdP token lifetimes; users sign in again after 8 hours (SSO usually makes that silent) |

**Registering the app with the IdP:** a confidential client (client secret, `client_secret_post`), Authorization Code grant, PKCE allowed, redirect URI `<APP_BASE_URL>/api/auth/callback`, post-logout redirect URI `<APP_BASE_URL>/`, scopes `openid profile email`, and a claim carrying the role (`admin`, `member` or `viewer`).

The adapters run only on the server. `openid-client` and `jose` add no client JavaScript.

---

## 5. Required Environment Variables

Add these to `.env.local` (development) or your deployment environment. Never prefix auth secrets with `NEXT_PUBLIC_`.

### Mock

```bash
AUTH_PROVIDER=mock      # default; may be omitted
MOCK_AUTH_USER=1        # development only: mock admin session
```

### OIDC providers (`oidc`, `auth0`, `ping`)

```bash
AUTH_PROVIDER=oidc                         # or auth0 / ping
APP_BASE_URL=https://app.example.com       # public origin; https in production
AUTH_SECRET=...                            # openssl rand -base64 32 (>= 32 chars)
OIDC_ISSUER=https://login.example.com/     # Auth0: https://<tenant>.auth0.com/  PingOne: https://auth.pingone.com/<env-id>/as
OIDC_CLIENT_ID=your_client_id
OIDC_CLIENT_SECRET=your_client_secret
# OIDC_ROLE_CLAIM=groups                   # optional: overrides the provider's default role claim
```

Rotating `AUTH_SECRET` signs everyone out (existing cookies no longer decrypt). Keep `.env.example` up to date when adding new variables.

---

## 6. Adding a New Provider

**If your provider speaks OpenID Connect** (almost every enterprise IdP does), don't write an adapter: use `AUTH_PROVIDER=oidc`, or add a preset next to `adapters/auth0.ts` that only sets the default role claim.

**For a non-OIDC provider**, implement `AuthAdapter` in `src/shared/auth/adapters/your-provider.ts`. Use the provider's official SDK or a standards library for the redirect flow. Never assemble an authorize URL by hand: a login without a random `state` bound to the browser, a `nonce` and PKCE accepts forged callbacks. Serve the provider's endpoints through `handleRoute`, and parse the session through `SessionSchema`.

**Step 2.** Add the provider name to `AUTH_PROVIDERS` in `src/shared/env.ts`.

**Step 3.** Add its loader to `ADAPTER_LOADERS` in `src/shared/auth/server.ts` (TypeScript flags the map as incomplete until you do):

```ts
yourProvider: () => import('./adapters/your-provider').then((m) => m.yourProviderAdapter),
```

**Step 4.** Add its env vars to `.env.example` with inline comments, then set `AUTH_PROVIDER=yourProvider`.

---

## 7. Login Form (works without JavaScript)

`LoginForm` (`src/features/auth`) is a **Server Component** rendering a plain `<form action={loginAction}>`. Next.js renders the Server Action as a native form POST, so the form submits before the framework JavaScript has loaded (or if it never does).

- `loginAction(formData)` validates input with Zod. On failure it redirects (HTTP 303) back to `/login?error=<code>`; on success it should set the HttpOnly session cookie and redirect to `returnTo`.
- Errors travel as fixed codes (`invalid_email`, `password_too_short`, `invalid_input`, `not_configured`, `too_many_attempts`, `sso_failed`) mapped to messages in `features/auth/model/login-errors.ts`. Unknown values render a generic message; query-string text is never echoed.
- `returnTo` (set by the proxy redirect) is carried in a hidden field and accepted only as a same-origin relative path, which prevents open redirects.
- **Rate limiting:** well-formed attempts count against 5 per account (normalized email) and 30 per client IP per 15 minutes (`features/auth/model/login-rate-limit.ts`). Over either limit, the form returns `?error=too_many_attempts`. The account limit is the one that matters: the client IP comes from `x-forwarded-for`, which a client can forge unless your load balancer overwrites it. The default store is in-memory, so it counts per server instance; with several instances, implement `RateLimiter` from `@/shared/security` on a shared store such as Redis.

With an OIDC provider, users sign in at the IdP and never see this form; it remains for the mock adapter and for credential-based providers you add yourself.

`LoginForm` reads the error and `returnTo` from the page's `searchParams`, so the login page passes them through:

```tsx
// app/(auth)/login/page.tsx
import { LoginForm, type LoginFormProps } from '@/features/auth'

export default function LoginPage({ searchParams }: Required<LoginFormProps>) {
  return <LoginForm searchParams={searchParams} />
}
```

Use the same pattern for other low-JS forms: a Server Component form bound to a Server Action, with results reported through a redirect. Reach for `useActionState` (a Client Component) only when you need pending UI or client-side state.

---

## 8. Role-Based Access Control (RBAC)

RBAC is implemented in `src/shared/auth/permissions.ts`. It defines a `Permission` type, a `ROLE_PERMISSIONS` map, and a `hasPermission()` function.

### Permissions and roles

```ts
// src/shared/auth/permissions.ts
export type Permission =
  | 'users:read'
  | 'users:write'
  | 'settings:read'
  | 'settings:write'
  | 'reports:read'

const ROLE_PERMISSIONS: Record<AuthUser['role'], Permission[]> = {
  admin:  ['users:read', 'users:write', 'settings:read', 'settings:write', 'reports:read'],
  member: ['users:read', 'reports:read'],
  viewer: ['reports:read'],
}
```

Add new permissions to the `Permission` type, then assign them to the appropriate roles in `ROLE_PERMISSIONS`.

### Server-side (Server Components, Server Actions)

Use `requirePermission()`. It reads the session for the current request, redirects to the login URL when unauthenticated and to `/403` when the permission is missing, and otherwise returns the session:

```ts
import { requirePermission } from '@/shared/auth/server'

export async function updateSettingsAction(formData: FormData) {
  'use server'
  const session = await requirePermission('settings:write')
  // ...
}
```

For custom checks, `getServerSession()` returns the `Session` (or `null`) and `hasPermission(user, permission)` from `@/shared/auth` tests it.

### Client-side (Client Components)

Use the `usePermission()` hook, which reads the session user from the Zustand store. It is for hiding UI only; real enforcement is always server-side:

```tsx
'use client'
import { usePermission } from '@/shared/auth/client'

export function AdminPanel() {
  const canWrite = usePermission('settings:write')
  if (!canWrite) return null
  return <div>Admin settings…</div>
}
```

### 403 page

`app/403/page.tsx` renders the access-denied state. `requirePermission()` redirects there when a permission check fails.

---

## 9. Testing Auth Locally

Use the mock adapter for local development. It skips any real token exchange and returns a hardcoded admin session when `MOCK_AUTH_USER` is set:

```bash
# .env.local
AUTH_PROVIDER=mock
MOCK_AUTH_USER=1
```

To test the unauthenticated flow (e.g. the login redirect), remove `MOCK_AUTH_USER` and restart the dev server.

In Vitest, `server-only` and `client-only` are aliased to no-op modules (`vitest.config.ts`), so server modules such as `@/shared/auth/server` can be imported in tests. Stub `next/headers` / `next/navigation` with `vi.mock`, and select adapters with `vi.stubEnv('AUTH_PROVIDER', ...)` followed by `vi.resetModules()` (the env is parsed once at import). See `src/shared/auth/server.test.ts`.

---

## 10. Security Rules

These rules are non-negotiable. They reflect the security posture defined in [CLAUDE.md](../../CLAUDE.md) and must be maintained when adding or modifying auth code.

| Rule | Rationale |
|---|---|
| Auth tokens stored in `HttpOnly; Secure; SameSite=Strict` cookies only | Prevents XSS token theft; `HttpOnly` blocks JavaScript access |
| Never use `localStorage` or `sessionStorage` for tokens | Both are accessible to JavaScript and vulnerable to XSS |
| Never prefix auth secrets or backend URLs with `NEXT_PUBLIC_` | `NEXT_PUBLIC_` variables are inlined into the client JavaScript |
| Session validation only in Server Components, Server Actions or `proxy.ts` | Client Components cannot be trusted to enforce access control |
| Import adapters and session helpers only via `@/shared/auth/server` | `server-only` turns an accidental client import into a build error |
| All `validateRequest` implementations must use Zod to parse session payloads | Ensures token claims are the expected shape before use |
| Post-login redirects accept only same-origin relative paths | Prevents open redirects through `returnTo` |
| Rendering user-supplied content as raw HTML requires DOMPurify sanitization first | Prevents stored XSS if auth error messages or user names are rendered |

If a security rule and a development convenience conflict, the security rule wins.
