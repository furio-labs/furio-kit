# Architecture Decision Records

This directory captures architectural decisions for `furio-kit`, from proposals to implemented and superseded ones. Each ADR's **Status** line is the source of truth; an **Amended** line records where the implementation differs from the original text.
Each ADR was derived from a full architectural review conducted on 2026-05-22.

## Status legend

| Status | Meaning |
|---|---|
| **Proposed** | Decision identified, not yet implemented |
| **Accepted** | Agreed upon, implementation in progress |
| **Done** | Fully implemented and verified |
| **Rejected** | Consciously ruled out — reason documented |
| **Superseded** | Replaced by a later ADR |

## Index

| ADR | Title | Status | Priority |
|---|---|---|---|
| [001](001-security-baseline.md) | Security Baseline: Middleware, Headers, Env Validation, Mock Guard | Done | Critical |
| [002](002-rbac-enforcement.md) | RBAC Enforcement Pattern | Done | High |
| [003](003-provider-scoping.md) | Provider Scoping: Move Providers Out of Root Layout | Done | High |
| [004](004-per-slice-state.md) | Per-Slice Zustand State Pattern | Accepted | Medium |
| [005](005-design-system-adapter-enforcement.md) | Design System Adapter: Fail-Loud Stubs and CI Verification | Superseded | Medium |
| [006](006-observability-foundation.md) | Observability Foundation: Request IDs, Structured Logging, Error Tracking | Done | Medium |
| [007](007-ci-completeness.md) | CI Completeness: Production Build and Dependabot Guards | Done | High |
| [008](008-internationalisation.md) | Internationalisation Foundation | Proposed | Low |
| [009](009-framework-and-js-floor.md) | Framework Choice and the JavaScript Floor | Accepted | High |
| [010](010-csp-and-nonces.md) | Content Security Policy and Nonces | Accepted | Medium |

## Review context

These ADRs address gaps identified in a deep architectural review of furio-kit against three
enterprise requirements: standardisation across all frontends, reduction of browser-side
dependency and JavaScript fragmentation, and scalability and security at the corporate level.

The existing architecture (FSD + RSC-first + Zod at boundaries + CI-enforced layer rules) was
assessed as sound. All ADRs below are additions or corrections, not replacements.
