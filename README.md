# Study Buddy (by DD oodle)

**Status:** Greenfield V1.0 — Phase 0 & Phase 1 COMPLETE (`2026-11-28`); Phase 2 ACTIVE (`P2-01`, `P2-01B`, `P2-02` complete locally on `phase/02-identity-and-security`; `P2-03` next)  
**Baseline:** 28 November 2026  
**Canonical Product Authority:** [`docs/product/MASTER_BLUEPRINT.md`](docs/product/MASTER_BLUEPRINT.md) (`CHG-001` Brand Amendment: **Study Buddy** by **DD oodle**)

Study Buddy (a product of **DD oodle**) is a greenfield, universal learner platform designed to support independent learners, educators, content creators, parents/guardians, institutions, and third-party developers through one universal account with concurrent roles, strict personal vs institutional data isolation, modular adoption, and first-class zero-credit external AI workflows.

> **Important:** This repository is a **Greenfield V1.0** build (baseline 28 November 2026). It is not a migration, refactor, renovation, or V2.0 upgrade. Phase 0 governance, Phase 1 foundation (`ADR-0002`–`ADR-0006`), and Phase 2 ADRs (`ADR-0007`–`ADR-0010`) are accepted, and `P2-01B` / `P2-02` established the **Study Buddy by DD oodle** status-reactive brand system and Firebase Auth server-side session verification.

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

# Run Vitest unit test suite
npm test

# Run production Next.js standalone build
# (If your shell exports NODE_ENV=development, prefix with NODE_ENV=production)
NODE_ENV=production npm run build
```

### Modular Monolith Layout (`ADR-0002`, `ADR-0004`, `ADR-0006`)
- `src/app/` — Next.js App Router root (`(public)` landing, server-guarded `(app)`, `(institution)`, `(creator)`, `(admin)` route groups, and `GET /api/health`).
- `src/components/` — Shared presentation UI components (`WorkspaceAccessBoundary` and Phase 1 UI primitives).
- `src/features/` — Future domain modules (`domain/`, `application/`, `infrastructure/`, `ui/`).
- `src/lib/` — Safe shared utilities, `NEXT_PUBLIC_*` env parsing, and pure security helpers (open-redirect sanitizer).
- `src/server/` — `server-only` configuration, fail-closed auth/workspace guards, and persistence repository ports.
- `tests/` — Unit tests (`env.test.ts`, `session-guard.test.ts`, `health-route.test.ts`).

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
| **Roadmap & Phase Plans** | [`docs/plans/MASTER_ROADMAP.md`](docs/plans/MASTER_ROADMAP.md), [`docs/plans/CURRENT_PHASE.md`](docs/plans/CURRENT_PHASE.md), [`docs/plans/PHASES/PHASE_00_GOVERNANCE.md`](docs/plans/PHASES/PHASE_00_GOVERNANCE.md), [`docs/plans/PHASES/PHASE_01_FOUNDATION.md`](docs/plans/PHASES/PHASE_01_FOUNDATION.md) |
| **Progress & Evidence** | [`docs/progress/STATUS.md`](docs/progress/STATUS.md), [`docs/progress/MILESTONE_LOG.md`](docs/progress/MILESTONE_LOG.md), [`docs/progress/TEST_EVIDENCE.md`](docs/progress/TEST_EVIDENCE.md), [`docs/progress/KNOWN_ISSUES.md`](docs/progress/KNOWN_ISSUES.md) |
| **Prompt Library** | [`docs/prompt-library/GEMINI_SOURCE_PROMPT.md`](docs/prompt-library/GEMINI_SOURCE_PROMPT.md), [`docs/prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md`](docs/prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md), [`docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md`](docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md) |
| **Changelog** | [`CHANGELOG.md`](CHANGELOG.md), [`docs/changelog/2026-11.md`](docs/changelog/2026-11.md) |

## Repository Conventions

- **Single source of truth:** GitHub holds canonical specifications, ADRs, roadmap, code, progress, and verification evidence.
- **Environment variables:** Copy [`.env.example`](.env.example) to `.env.local` for local overrides. Never commit `.env` files, keys, or service-account JSON credentials.
- **Change discipline:** Implement only bounded, approved tasks for the active phase; update progress records, test evidence, and changelog before committing and pushing.
