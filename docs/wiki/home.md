# furio-kit Wiki

furio-kit is an enterprise React boilerplate by FurioLabs. It gives teams a production-ready starting point built on Next.js 16+ App Router with React Server Components as the default rendering model, Feature-Sliced Design (FSD) for enforced layer boundaries, and a mandatory adapter pattern that decouples your application from any specific design system: one `#ui-kit` import alias selects the kit. Fork it, drop in your organization's UI kit, and ship features instead of scaffolding. It targets low-bandwidth users: read-only routes ship only the framework floor, and CI enforces a per-route JS budget.

## Tech Stack

| Technology | Version | Role |
|---|---|---|
| Node.js | 26 LTS (24.15+) | Runtime |
| Next.js | 16+ | App Router, Turbopack dev server, Server Actions |
| React | 19+ | React Compiler, Server Components by default |
| TypeScript | 7+ | Strict mode |
| pnpm | 12+ | Package manager |
| Biome | 2+ | Lint + format (replaces ESLint + Prettier) |
| Tailwind CSS | v4 | Utility-first styling, no config file |
| `@tailwindcss/postcss` | v4 | Required PostCSS plugin for Tailwind v4 |
| TanStack Query | v5 | Client-side cache, optimistic updates |
| Zustand | v5 | Client UI state (SSR-safe factory pattern) |
| Zod | v4 | Runtime schema validation at system boundaries |
| Vitest | v5 | Unit and integration tests |
| `#ui-kit` | org-supplied | UI kit alias: source kit in `src/shared/ui/kit/` or a re-exported `@org/ui-kit` |
| dependency-cruiser | 18 | Import-graph architecture checks |

## Guides

| # | Page | What it covers |
|---|---|---|
| 1 | [Getting Started](./01-getting-started.md) | Bootstrap, environment setup, first run, removing starter content |
| 2 | [Architecture](./02-architecture.md) | FSD layers, import rules, RSC model, data flow, naming conventions |
| 3 | [Adding Features](./03-adding-features.md) | End-to-end walkthrough: entity → feature → widget → view → route |
| 4 | [Design System](./04-design-system.md) | Adapter pattern, writing adapters, RSC compatibility, token integration |
| 5 | [Auth](./05-auth.md) | Auth adapter architecture, switching providers, route protection, testing locally |
| 6 | [State Management](./06-state-management.md) | Decision matrix, Server Actions, TanStack Query, Zustand, anti-patterns |
| 7 | [Testing](./07-testing.md) | What to test per layer, co-location, RTL patterns, Vitest config |
| 8 | [CI & Automation](./08-ci-automation.md) | GitHub Actions workflows, architecture guard, Dependabot, Claude Code hooks |
| 9 | [Extending the Template](./09-extending.md) | Adding generators, workflows, hooks, upgrading majors, upstream sync |
| 10 | [Performance](./10-performance.md) | JS floor, route groups, bundle budget, prefetch, forms before JS, caching, service workers, browser targets |
| 11 | [Starting a New Project](./11-new-project.md) | Production checklist: versions and support dates, secrets, OIDC sign-in, repo protection, container deployment, upgrade calendar |

## Where to Find What

| Question | Go here |
|---|---|
| How do I set up the project? | [Getting Started](./01-getting-started.md) |
| What are the FSD layer rules and import boundaries? | [Architecture](./02-architecture.md) |
| How do I build a new page end-to-end? | [Adding Features](./03-adding-features.md) |
| How do I integrate my organization's design system? | [Design System](./04-design-system.md) |
| How do I add or switch authentication providers? | [Auth](./05-auth.md) |
| When do I use TanStack Query vs Zustand vs Server Actions? | [State Management](./06-state-management.md) |
| How do I write tests for Server Components or adapters? | [Testing](./07-testing.md) |
| How does the CI pipeline work? What does the architecture guard check? | [CI & Automation](./08-ci-automation.md) |
| How do I add a Plop generator or new GitHub Actions workflow? | [Extending the Template](./09-extending.md) |
| Why is every page ~134 KB and how do I keep my routes small? | [Performance](./10-performance.md) |
| How do I take a new project to production? | [Starting a New Project](./11-new-project.md) |
| What are the full technical rules for AI assistants (Claude Code)? | [`CLAUDE.md`](../../CLAUDE.md) |
| How do all AI assistants behave in this repo? | [`AGENTS.md`](../../AGENTS.md) |
| How do I contribute a PR, use worktrees, or run the generators? | [`CONTRIBUTING.md`](../../CONTRIBUTING.md) |
| Where do I start as a first-time visitor? | [`README.md`](../../README.md) |

## Developer Tooling and Licensing

furio-kit is MIT-licensed and exists to be cloned and deployed as a commercial enterprise frontend, so its instruction files (`CLAUDE.md`, `AGENTS.md`, the Copilot instructions) never make an external tool mandatory. Anything they require becomes an obligation for every organization deploying furio-kit, carrying that tool's license with it.

**Precedent:** a GitNexus code-graph integration was removed on 2026-07-25. It was distributed under the [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0/), yet the instruction files mandated it with `MUST` rules before every edit and commit, which would have put commercial adopters in violation. See the §8 postscript in [the architecture whitepaper](../whitepaper-architecture-strategy.md).

> **Before adding any developer tool to this project, check its license.** Optional, individually installed tooling is fine; mandating it is not.
