# Study Buddy (by DD oodle)

**Status:** Greenfield V1.0 — **Phases 0–25 Engineering, Commercial UX & E2E Readiness COMPLETE (`2026-12-07`)**; Live Production Infrastructure remains **FAIL-CLOSED `NO_GO`** pending Owner GCP/Firebase Provisioning per [`docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md)  
**Baseline:** 28 November 2026 (Phase 25 Exit: 7 December 2026)  
**Canonical Product Authority:** [`docs/product/MASTER_BLUEPRINT.md`](docs/product/MASTER_BLUEPRINT.md) (`CHG-001` Brand Amendment: **Study Buddy** by **DD oodle**)

Study Buddy (a product of **DD oodle**) is a greenfield, universal learner platform designed to support independent learners, educators, content creators, parents/guardians, institutions, and third-party developers through one universal account with concurrent roles, strict personal vs institutional data isolation, modular adoption, and first-class zero-credit external AI workflows.

> **Important:** This repository is a **Greenfield V1.0** build (baseline 28 November 2026). All 26 planned engineering, UX, AI Companion, E2E simulation, and production packaging phases (`Phases 0–25`, `ADR-0002`–`ADR-0014`) are complete and verified. Follow [`docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md) to provision live Firebase / Cloud Run / Vercel infrastructure and transition from fail-closed `NO_GO` to `CONDITIONAL_GO` / `GO`.

## Non-Negotiable Product Invariants

1. **Universal learner first:** Independent learner platform; institutional integration is optional.
2. **One universal account, concurrent roles:** A single person can hold Learner, Parent/Guardian, Creator, Teacher, Institution Admin, Developer, and Platform Admin roles simultaneously without losing personal ownership.
3. **Personal vs institutional data isolation:** Joining an institution never silently overwrites or takes over personal goals, schedules, notes, bookmarks, attempts, or history.
4. **Selective institutional distribution:** Authorised staff distribute specific official records to selected learners/groups rather than broadcasting everything.
5. **Scoped parent/guardian supervision:** Subject to explicit relationship, consent, and age-appropriate privacy rules.
6. **External AI is first-class:** Prompt Studio and JSON Import Centre enable zero-credit external AI authoring, schema validation, preview, and draft import.
7. **Server-side authorization:** Route splitting and UI visibility are UX optimizations, never security boundaries. All permissions, tenant boundaries, and entitlements are enforced server-side.

## Local Development & Verification

### Prerequisites
- **Node.js:** `v22+` (verified on `v22.23.5`, `npm 10.9.9`)
- **Environment file:** Copy [`.env.example`](.env.example) to `.env.local` if customising local URLs; optional Phase 2–7 cloud credentials may remain empty placeholders for local Phase 1 development, tests, and builds.

### Commands
```bash
# Install dependencies
npm install

# Run local development server (port 3000)
npm run dev

# Run ESLint (includes ADR-0002 / ADR-0006 import-boundary rules)
npm run lint

# Run strict TypeScript check (strict + noUncheckedIndexedAccess)
npm run typecheck

# Inspect active runtime persistence mode safely (zero secret printing)
npm run env:doctor

# Run Vitest unit & SSR test suite (43 suites)
npm test

# Run multi-role Playwright E2E simulation suite (requires Chromium)
npm run test:e2e

# Run production Next.js standalone build
# (If your shell exports NODE_ENV=development, prefix with NODE_ENV=production)
NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 npm run build
```

### Modular Monolith Layout (`ADR-0002`, `ADR-0004`, `ADR-0006`)
- `src/app/` — Next.js App Router root (`(public)` commercial site & `/auth/sign-in`, server-guarded `(app)`, `(institution)`, `(creator)`, `(admin)` route groups, internal `/api/workspace/*`, public `/api/v1/*`, and `GET /api/health`).
- `src/components/` — Client-safe UI primitives, role-adaptive `AppShell`, `CommandPalette`, onboarding/tours, contextual help, AI Companion drawer, and workspace views (zero `@/server/` imports, zero raw `#hex`).
- `src/lib/` — Safe shared utilities, `NEXT_PUBLIC_*` env parsing, WCAG 2.2 AA theme engine, and open-redirect sanitizer.
- `src/server/` — `server-only` configuration, fail-closed auth/workspace guards, 23 domain repositories (`Memory*` + fail-closed `Firestore*`), central entitlements (`ADR-0009`), audit logger (`ADR-0010`), and AI Companion engine (`ADR-0014`).
- `tests/` — Vitest unit/SSR suites (`tests/unit/`) and multi-role Playwright E2E simulation suite (`tests/e2e/`).
- Root deployment packaging — Multi-stage non-root [`Dockerfile`](Dockerfile), [`.dockerignore`](.dockerignore), [`vercel.json`](vercel.json), and hardened [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Read in This Order

1. [`PROJECT_HANDOVER.md`](PROJECT_HANDOVER.md) — project vision, operating model, roles, and delivery workflow.
2. [`GEMINI.md`](GEMINI.md) (and companion [`AGENTS.md`](AGENTS.md)) — persistent coding-agent rules and Definition of Done.
3. [`docs/product/MASTER_BLUEPRINT.md`](docs/product/MASTER_BLUEPRINT.md) — canonical product, design, architecture direction, and roadmap specification.
4. [`docs/INDEX.md`](docs/INDEX.md) — complete documentation map.
5. [`docs/plans/CURRENT_PHASE.md`](docs/plans/CURRENT_PHASE.md) — active phase, bounded tasks, and recorded owner decisions.

## Documentation Map

| Area | Primary Documents |
|---|---|
| **Governance & Workflow** | [`GEMINI.md`](GEMINI.md), [`AGENTS.md`](AGENTS.md), [`PROJECT_HANDOVER.md`](PROJECT_HANDOVER.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md), [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |
| **Product Specification** | [`docs/product/MASTER_BLUEPRINT.md`](docs/product/MASTER_BLUEPRINT.md), [`docs/product/PRODUCT_GLOSSARY.md`](docs/product/PRODUCT_GLOSSARY.md), [`docs/product/REQUIREMENTS_REGISTER.md`](docs/product/REQUIREMENTS_REGISTER.md) |
| **Architecture** | [`docs/architecture/TECHNICAL_ARCHITECTURE.md`](docs/architecture/TECHNICAL_ARCHITECTURE.md), [`docs/architecture/IDENTITY_AND_AUTHORIZATION.md`](docs/architecture/IDENTITY_AND_AUTHORIZATION.md), [`docs/architecture/adr/ADR-0001-template.md`](docs/architecture/adr/ADR-0001-template.md) |
| **Design System** | [`docs/design/DESIGN_SYSTEM.md`](docs/design/DESIGN_SYSTEM.md), [`docs/design/RESPONSIVE_RULES.md`](docs/design/RESPONSIVE_RULES.md), [`docs/design/MOTION_AND_LOADING.md`](docs/design/MOTION_AND_LOADING.md), [`docs/design/ACCESSIBILITY.md`](docs/design/ACCESSIBILITY.md) |
| **Setup & Production Launch** | [`docs/setup/FIREBASE_SETUP_AND_EMULATORS.md`](docs/setup/FIREBASE_SETUP_AND_EMULATORS.md), [`docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md), [`Dockerfile`](Dockerfile), [`vercel.json`](vercel.json) |
| **Roadmap & Phase Plans** | [`docs/plans/MASTER_ROADMAP.md`](docs/plans/MASTER_ROADMAP.md), [`docs/plans/CURRENT_PHASE.md`](docs/plans/CURRENT_PHASE.md), [`docs/plans/PHASES/PHASE_25_E2E_SIMULATION_AND_LAUNCH.md`](docs/plans/PHASES/PHASE_25_E2E_SIMULATION_AND_LAUNCH.md) |
| **Progress, Audits & Sign-Off** | [`docs/progress/STATUS.md`](docs/progress/STATUS.md), [`docs/progress/MILESTONE_LOG.md`](docs/progress/MILESTONE_LOG.md), [`docs/progress/TEST_EVIDENCE.md`](docs/progress/TEST_EVIDENCE.md), [`docs/progress/PHASE_25_ACCEPTANCE_AUDIT.md`](docs/progress/PHASE_25_ACCEPTANCE_AUDIT.md), [`docs/progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](docs/progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md), [`docs/progress/KNOWN_ISSUES.md`](docs/progress/KNOWN_ISSUES.md) |
| **Prompt Library** | [`docs/prompt-library/GEMINI_SOURCE_PROMPT.md`](docs/prompt-library/GEMINI_SOURCE_PROMPT.md), [`docs/prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md`](docs/prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md), [`docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md`](docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md) |
| **Changelog** | [`CHANGELOG.md`](CHANGELOG.md), [`docs/changelog/2026-11.md`](docs/changelog/2026-11.md), [`docs/changelog/2026-12.md`](docs/changelog/2026-12.md) |

## Repository Conventions

- **Single source of truth:** GitHub holds canonical specifications, ADRs, roadmap, code, progress, and verification evidence.
- **Environment variables:** Copy [`.env.example`](.env.example) to `.env.local` for local overrides. Never commit `.env` files, keys, or service-account JSON credentials.
- **Change discipline:** Implement only bounded, approved tasks for the active phase; update progress records, test evidence, and changelog before committing and pushing.
