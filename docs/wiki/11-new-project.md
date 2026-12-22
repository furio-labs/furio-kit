# 11 — Starting a New Project (Production Checklist)

**TL;DR** — [Getting Started](./01-getting-started.md) gets the template running in five minutes. This page takes a new project from that point to production: supported versions through 2028, secrets, real sign-in, repository protection, a multi-instance container deployment and an upgrade calendar. Work through it top to bottom; every step names the file or command it touches.

The deployment steps assume **self-hosted containers** (Docker, Kubernetes, ECS, Cloud Run). [§8](#8-on-vercel-instead) lists what changes on Vercel.

---

## 1. Versions to start on (reviewed 2026-12-21)

| Component | Use | Supported until | Note |
|---|---|---|---|
| Node.js | **26** (Active LTS) | 2029-04-30 | `.nvmrc` / `.node-version`. Node 24 works (floor 24.15) but is already in Maintenance; Node 22 is not supported (end of life 2027-04-30) |
| Next.js | **16.5** | Late 2028 (at least 18 months after Next 17) | Next 17 (early 2027) removes webpack; furio-kit already builds with Turbopack, so it needs no migration |
| React | 19.3 | — | React Compiler on (`reactCompiler: true`) |
| TypeScript | 7.1 | — | Native compiler |
| pnpm | 12 | — | Install with `npm install -g pnpm` (Node 26 no longer ships Corepack) |

Everything else (Tailwind 4, Zod 4, TanStack Query 5, Zustand 5, Vitest 5, Biome 2) is current; Dependabot keeps it that way.

---

## 2. Create the repository

```bash
gh repo create <your-org>/<app> --template furio-labs/furio-kit --private --clone
cd <app>
nvm use            # or fnm/volta: reads .nvmrc (26)
pnpm install
```

Then make it yours. These files describe the template, not your app:

| File | Change |
|---|---|
| `package.json` | `name`, and `version` back to `0.1.0` |
| `CHANGELOG.md`, `.release-please-manifest.json` | Reset (`{".":"0.1.0"}`) or delete both plus `release-please-config.json` and `.github/workflows/release-please.yml` if you don't use release-please |
| `LICENSE` | Your own license; the MIT notice covers the template code you copied |
| `docs/whitepaper-architecture-strategy.md`, `docs/architecture-report.html` | Delete (template history) |
| `docs/adr/` | Keep as the decision record you inherit; add your own ADRs from 011 |
| `.env.local` | `NEXT_PUBLIC_APP_NAME=<app>` |

Remove the starter content as described in [Getting Started](./01-getting-started.md#remove-starter-content), then check that nothing broke:

```bash
pnpm tsc --noEmit && pnpm lint && pnpm test && pnpm check:arch
```

---

## 3. Generate the secrets

Two server-side secrets, each 32 random bytes in base64. Generate one value per environment (dev, staging, production) and keep them in your secret manager, never in the repository:

```bash
openssl rand -base64 32   # AUTH_SECRET: encrypts the session and login cookies
openssl rand -base64 32   # NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: see §6
```

Rotating `AUTH_SECRET` signs every user out. Rotating the Server Actions key breaks forms already open in browsers until they reload; do it during a deploy.

---

## 4. Connect sign-in

Your identity provider almost certainly speaks OpenID Connect (Entra ID, Okta, Auth0, PingOne, Keycloak, Google Workspace), so this is configuration, not code. The full flow is in [05 — Auth](./05-auth.md#4-the-openid-connect-flow).

1. **Register a confidential web application** at the IdP:
   - Grant: Authorization Code, with PKCE allowed
   - Redirect URI: `https://<your-host>/api/auth/callback` (plus `http://localhost:3000/api/auth/callback` for a dev tenant)
   - Post-logout redirect URI: `https://<your-host>/`
   - Scopes: `openid profile email`
   - A claim carrying the app role: `admin`, `member` or `viewer`. Unknown or missing values become `viewer`.
2. **Set the variables** (`.env.local` for dev, the secret manager for deployments):

   ```bash
   AUTH_PROVIDER=oidc              # or auth0 / ping for their role-claim defaults
   APP_BASE_URL=https://<your-host>
   AUTH_SECRET=<from §3>
   OIDC_ISSUER=https://<issuer>/   # must serve /.well-known/openid-configuration
   OIDC_CLIENT_ID=...
   OIDC_CLIENT_SECRET=...
   OIDC_ROLE_CLAIM=roles           # if your IdP uses another claim name
   ```

3. **Map roles to permissions** in `src/shared/auth/permissions.ts`, and guard every page and Server Action that needs one with `requirePermission()` from `@/shared/auth/server`. `proxy.ts` only checks that a session exists.

The server refuses to start if an OIDC provider is selected and a variable is missing, `AUTH_SECRET` is shorter than 32 characters, or `APP_BASE_URL` isn't https in production.

---

## 5. Protect the repository

On GitHub, under **Settings → Rules → Rulesets**, protect `main` as in [CONTRIBUTING](../../CONTRIBUTING.md):

- Require a pull request with 1 approval (0 for a solo maintainer), squash merge only, linear history and signed commits.
- **Required status checks:** `Typecheck · Lint · Test · Build (Node 24)` and `(Node 26)`. `E2E (Chromium)`, the architecture guard and the audit run on every PR too; make them required once they have proven stable.
- Require code scanning results (CodeQL, high or higher).

Under **Settings → Code security**, turn on Dependabot alerts and security updates, secret scanning with push protection, and private vulnerability reporting.

**Decide how dependency fixes get merged.** Dependabot opens one grouped PR for patch and minor bumps and one for security fixes ([08 — CI](./08-ci-automation.md#4-dependabot-triage)). Next.js publishes a security release about every month. Either give someone a standing duty to merge the security group within days, or enable auto-merge (`allow_auto_merge` plus a merge step in `dependabot-auto.yml`) for that group once the required checks pass. The daily audit run fails on moderate advisories so that an unmerged fix stays visible.

---

## 6. Deploy as containers

### Build output

Add to `next.config.ts`:

```ts
output: 'standalone',
```

`pnpm build` then writes a self-contained server to `.next/standalone/` (about 40 MB with this template). With `standalone`, `pnpm start` no longer applies; run `node server.js`. The static assets are copied in separately:

```dockerfile
# Dockerfile
FROM node:26-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG DEPLOYMENT_ID
ENV DEPLOYMENT_ID=$DEPLOYMENT_ID
RUN pnpm build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
# COPY --from=build /app/public ./public   # once you add a public/ folder
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

Add a `.dockerignore` before the first build. Without it, `COPY . .` copies `.env.local` (and any other local secrets) into the image layers:

```gitignore
# .dockerignore
.env*
!.env.example
.git
.next
node_modules
test-results
playwright-report
```

Build with `docker build --build-arg DEPLOYMENT_ID=$(git rev-parse --short HEAD) .`. Pass the runtime secrets (`AUTH_SECRET`, `OIDC_*`, `API_URL`, `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`) as environment variables at run time, not as build arguments.

### Running more than one instance

| Concern | Setting | Why |
|---|---|---|
| Server Actions | Same `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` on every instance and at build time | Next encrypts Server Action closures with a key generated per build; instances built separately can't decrypt each other's |
| Version skew | `DEPLOYMENT_ID` set per release (already read by `next.config.ts` as `deploymentId`) | During a rolling deploy, a browser on the old build gets a full reload instead of failing calls to the new one |
| Caching | Only if you use `'use cache'`, ISR or the fetch cache: a shared handler on Redis via `cacheHandlers` (for `'use cache'`) or `cacheHandler`, with `cacheMaxMemorySize: 0`, implementing `refreshTags()` | The default cache is per instance, so a revalidation on one instance leaves the others stale. Several of the late-2026 Next.js advisories were in this cache layer; keep Next patched if you use it |
| Login rate limit | Implement `RateLimiter` (`@/shared/security`) on Redis and use it for `loginLimiters` in `features/auth/model/login-rate-limit.ts` | The default store counts per instance, so N instances allow N times the attempts |
| Client IP | Make the load balancer **overwrite** `x-forwarded-for`, not append to a client value | The per-IP login limit trusts its first entry |
| Request ids | Let the load balancer set `x-request-id` (1–64 chars of `[A-Za-z0-9-]`) | `proxy.ts` keeps it, so the load balancer and app logs correlate |

### Health and observability

- **Liveness/readiness:** probe `GET /login`. It's public and renders without a backend.
- **Logs:** production logs are JSON lines on stdout (`@/shared/observability/logger`), with `requestId` available through `headers()`. Ship stdout to your log platform.
- **Tracing:** add OpenTelemetry in `instrumentation.ts` with `@vercel/otel` (MIT, works self-hosted) and an OTLP exporter. See ADR-006.
- **Errors:** connect Sentry or similar behind `errorTracker` in `src/shared/observability/error-tracker.ts`, so it stays optional.

---

## 7. Build features

- Pick the UI kit: one line in `package.json` `imports` → `#ui-kit` ([04 — Design System](./04-design-system.md)).
- Scaffold routes with `pnpm generate route`. Read-only routes go in `app/(app)/`, and only routes that need client state in `app/(app)/(interactive)/`. CI fails a route over 140 KB gzip of first-load JS (`scripts/bundle-budget.json`); the framework floor is about 134 KB.
- Fetch data in `src/entities/<name>/api/`, validated with Zod, against server-only `API_URL`.
- Add Playwright specs in `e2e/` for each critical journey (`pnpm build && pnpm test:e2e`).

Optional, when the project needs them:

| Need | Recommendation |
|---|---|
| Several languages | `next-intl` (MIT), per [ADR-008](../adr/008-internationalisation.md) |
| The app owns a database | Drizzle (Apache-2.0, lighter, pre-1.0) or Prisma 7 (Apache-2.0, more established), in `entities/*/api` |
| Stricter CSP than `'unsafe-inline'` scripts | Nonce-based CSP in `proxy.ts`; `/` and `/login` already render per request, so nonces cost less than [ADR-010](../adr/010-csp-and-nonces.md) assumed |

---

## 8. On Vercel instead

Skip `output: 'standalone'`, the Dockerfile, the Server Actions key, `DEPLOYMENT_ID` and the cache handler: Vercel manages all of them, including skew protection. Still do the rest, in particular: a shared rate-limit store (functions don't share memory), `APP_BASE_URL` set to the production domain (preview deployments need their own redirect URIs at the IdP or the mock adapter), and the secrets in Vercel's environment variables.

---

## 9. Upgrade calendar

| When | What | Action |
|---|---|---|
| Monthly | Next.js security release | Merge the Dependabot security group within days |
| Weekly | Dependabot grouped PRs | Review and merge; majors arrive as separate PRs labelled `needs-review` |
| Early 2027 | Next.js 17 (Turbopack only) | Upgrade when 17.0.x has had its first patch; Next 16 stays supported through late 2028 |
| April 2027 | Node 27 released; Node 22 end of life | Add 27 to the CI matrix |
| October 2027 | Node 27 becomes LTS; Node 26 enters Maintenance | Plan the move to 27 |
| April 2028 | Node 24 end of life | Raise `engines.node` to `>=26` |

---

## 10. Known limits of the template

- **Sessions last 8 hours and are not refreshed.** There are no refresh tokens and no back-channel logout. An IdP-side sign-out ends the app session only when the cookie expires or the user signs out in the app.
- **Sessions are stateless cookies.** One can't be revoked before it expires except by rotating `AUTH_SECRET`, which signs everyone out. If you need per-session revocation, add a server-side session store.
- **React Compiler bail-outs are silent.** When the compiler skips a component, it still works, just without automatic memoization. Biome doesn't report this.

---

**Previous:** [10 — Performance](./10-performance.md)
