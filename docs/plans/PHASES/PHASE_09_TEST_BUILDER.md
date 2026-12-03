# Phase 9 — Test Builder and Assessment Configuration

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§14.1–§14.8, §14.12, §22.2, §42 Phase 9), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`](../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (P9-01–P9-03 COMPLETE LOCALLY 2026-12-01; Pending GitHub UI Push & Owner Spot-Check)`

## Phase Objective

Deliver Phase 9 Test Builder and Assessment Configuration (`MASTER_BLUEPRINT.md` §14.1–§14.8, §14.12, §42 Phase 9): draft test definitions across personal, institutional, and public scopes; configurable sections, timing modes (`overall`, `sectional`, `combined`), waiting lobby/countdown configuration, attempt and ranking rules (`officialRankingFirstAttemptOnly`), and release policies; immutable `publishedTestSnapshots/{snapshotId}` freezing question snapshots, mark overrides, and rubrics on publish; candidate-safe pre-release preview stripping answer keys, `isCorrect` flags, rubrics, and explanations; central `EntitlementService` integration separating discoverability from monetisation; and Test Builder API routes and `/app/tests` UI.

## Entry Gate Prerequisites

- [x] Phase 8 (`P8-01`–`P8-03`) complete locally ([`../../progress/PHASE_08_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_08_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P9-01` — Test Builder & Assessment Configuration Core Contracts & Immutable Published Snapshots
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `server-only` [`src/server/assessments/`](../../../src/server/assessments/assessment-service.ts) (`types.ts`, `memory-assessment-repository.ts`, fail-closed `firestore-assessment-repository.ts` targeting `tests` and `publishedTestSnapshots`, and `assessment-service.ts`), redacted assessment audit events in [`src/server/audit/types.ts`](../../../src/server/audit/types.ts), updated [`DATA_MODEL.md`](../../architecture/DATA_MODEL.md), and added [`tests/unit/test-builder.test.ts`](../../../tests/unit/test-builder.test.ts) (`5` tests; `19` test files, `209/209` passing).
- **Objective:** Implement `server-only` Test Builder & Assessment Configuration domain contracts, in-memory and fail-closed Firestore repositories, and service helpers (`tests/{testId}` draft definitions, configurable sections & timing modes, immutable `publishedTestSnapshots/{snapshotId}` freezing question snapshots/config/marking/rubrics on publish, candidate-safe preview stripping answer keys/rubrics before release, and central `EntitlementService` integration) plus unit tests.
- **Dependencies:** Phase 8 (`P8-01`–`P8-03`).
- **Acceptance Criteria:**
  1. `server-only` `src/server/assessments/*` implements draft test definitions, configurable sections & timing modes, immutable `PublishedTestSnapshot` versioning, candidate-safe preview stripping answer keys/rubrics, redacted audit logging, and `EntitlementService` integration separating discoverability from monetisation.
  2. Subsequent edits to source Question Bank questions or draft `TestDefinitionRecord` records never alter any previously published `PublishedTestSnapshot`.
  3. `tests/unit/test-builder.test.ts` passes and all existing tests continue to pass (`npm test`, `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`).

### `P9-02` — Test Builder API Routes & `/app/tests` Configuration, Preview & Publish UI
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented fail-closed, authenticated, CSRF-protected, Zod-validated API routes under [`src/app/api/workspace/assessments/`](../../../src/app/api/workspace/assessments/_helpers.ts) ([`tests/route.ts`](../../../src/app/api/workspace/assessments/tests/route.ts) `GET`/`POST` `create`/`update`/`publish`, and [`preview/route.ts`](../../../src/app/api/workspace/assessments/preview/route.ts) `GET` enforcing `checkTestAccessWithEntitlement` and returning `buildCandidateSafePreview` with zero answer-key/rubric leakage), client-safe [`testBuilderClientTypes.ts`](../../../src/components/workspace/testBuilderClientTypes.ts) and responsive [`TestBuilderView`](../../../src/components/workspace/TestBuilderView.tsx) at [`/app/tests`](../../../src/app/%28app%29/app/tests/page.tsx) (zero `#hex`, zero `@/server/` client imports), wired into [`AppShell`](../../../src/components/layout/AppShell.tsx) and [`LearnerDashboardView`](../../../src/components/workspace/LearnerDashboardView.tsx), and expanded [`tests/unit/test-builder.test.ts`](../../../tests/unit/test-builder.test.ts) (`10` tests; `19` test files, `214/214` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated Test Builder & Candidate-Safe Preview API routes (`/api/workspace/assessments/tests` and `/api/workspace/assessments/preview`), build an interactive `/app/tests` Test Builder, Section Configurator, Candidate-Safe Preview, and Immutable Publish workspace wired into `AppShell` and `/app`, and add API/UI unit and integration tests.
- **Dependencies:** `P9-01`.
- **Acceptance Criteria:**
  1. API endpoints enforce `401`/`403` CSRF, Zod `400` validation, cross-user/tenant non-leaking `404`/`403`, fail-closed `503` when persistence is unconfigured, zero answer-key leakage on candidate-safe preview endpoints, and `Cache-Control: no-store`.
  2. `/app/tests` components use semantic CSS tokens only (zero `#hex`), preserve zero `@/server/` client imports, and surface loading/empty/error/offline resilience states.
  3. Vitest unit/API/SSR tests, lint, strict type-check, and production build pass cleanly.

### `P9-03` — Phase 9 Resilience Tests & Phase 9 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Hardened [`TestBuilderView`](../../../src/components/workspace/TestBuilderView.tsx) with non-destructive `"Retry refresh"` / `"Retry preview"` recovery, dismissible inline `createActionError` & `editorActionError` alerts preserving unsaved draft edits, `"Create Test Draft"` / `"Reset filters"` / `/app/question-bank` empty & filter recovery, and explicit non-colour `Discoverability:` vs. `Monetisation:` badges; expanded [`tests/unit/test-builder.test.ts`](../../../tests/unit/test-builder.test.ts) (`14` tests; `19` test files, `218/218` passing); authored [`PHASE_09_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_09_ACCEPTANCE_AUDIT.md); and advanced roadmap tracking to Phase 10 (`P10-01` ready).
- **Objective:** Complete Phase 9 by hardening Test Builder authoring, section validation, candidate-safe preview, and snapshot immutability recovery and edge-case tests, authoring `docs/progress/PHASE_09_ACCEPTANCE_AUDIT.md`, and advancing active roadmap tracking to Phase 10 (`P10-01` Examination Delivery, Waiting Lobby & Attempt Engine Core Contracts).
- **Dependencies:** `P9-02`.
- **Acceptance Criteria:**
  1. Expanded API/UI resilience tests pass cleanly with zero regressions across prior phases.
  2. [`../../progress/PHASE_09_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_09_ACCEPTANCE_AUDIT.md) records complete automated and manual verification evidence.
  3. Roadmap transitions cleanly to Phase 10 (`P10-01` ready).
