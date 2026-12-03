# Phase 7 — Calendar Integration and Adaptive Planning Foundations

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§13.5–§13.7, §24, §42 Phase 7), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (2026-12-01, P7-01–P7-03, Pending GitHub UI Push & Spot-Check)`

## Phase Objective

Deliver Phase 7 Calendar Integration and Adaptive Planning Foundations (`MASTER_BLUEPRINT.md` §13.5–§13.7, §24): keeping Study Buddy's internal calendar as the strict architectural source of truth behind an external provider adapter boundary (`GoogleCalendarAdapter` / `CalendarProviderAdapter`), preventing duplicate external events and surfacing external edit/deletion conflicts without overwriting personal schedules, capturing Error Notebook entries across all 7 blueprint categories, and enabling explicit learner-approved adaptive planning proposals (`pending` -> `accept` / `reject`).

## Entry Gate Prerequisites

- [x] Phase 6 (`P6-01`–`P6-03`) complete locally ([`../../progress/PHASE_06_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_06_ACCEPTANCE_AUDIT.md)).
- [x] Phase 5 (`P5-01`–`P5-03`) complete locally ([`../../progress/PHASE_05_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_05_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P7-01` — Calendar Provider Adapter, Error Notebook & Adaptive Planning Contracts
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `server-only` [`src/server/calendar-sync/`](../../../src/server/calendar-sync/calendar-sync-service.ts) (`types.ts`, `google-calendar-adapter.ts` with fail-closed `GoogleCalendarAdapter` / `PROVIDER_NOT_CONFIGURED`, `memory-calendar-sync-repository.ts`, fail-closed `firestore-calendar-sync-repository.ts` targeting `syncedCalendarBindings`, and `calendar-sync-service.ts` preserving Study Buddy's internal schedule as source of truth while detecting duplicates, `time_or_title_mismatch`, and `external_deleted` conflicts), `server-only` [`src/server/adaptive-planning/`](../../../src/server/adaptive-planning/adaptive-planning-service.ts) (`types.ts`, `memory-adaptive-repository.ts`, fail-closed `firestore-adaptive-repository.ts` targeting `errorNotebookEntries` and `adaptivePlanningProposals`, and `adaptive-planning-service.ts` supporting all 7 blueprint Error Notebook categories plus approval-gated `pending` -> `accept`/`reject` proposals), redacted audit events (`src/server/audit/types.ts`), and [`tests/unit/calendar-and-adaptive-planning.test.ts`](../../../tests/unit/calendar-and-adaptive-planning.test.ts) (`5` tests; `17` test files, `182/182` passing).
- **Objective:** Establish `server-only` calendar provider adapter contracts, conflict/duplicate reconciliation preserving internal schedules as source of truth, personal Error Notebook contracts across all 7 categories (`conceptual`, `factual`, `recall`, `application`, `calculation`, `carelessness`, `time_management`), and explicit-approval-gated adaptive planning proposal workflows.
- **Dependencies:** Phase 6 (`P6-03`).
- **Acceptance Criteria:**
  1. `GoogleCalendarAdapter` fails closed (`isConfigured() === false` -> `PROVIDER_NOT_CONFIGURED`) when OAuth/transport configuration is absent, prevents duplicate bindings/events, surfaces upstream edits/deletions as conflicts without mutating `PersonalPlanInstance.items`, and enforces owner isolation (`SYNC_ACCESS_DENIED`).
  2. Error Notebook entries support all 7 blueprint categories with owner isolation, and `generateRevisionProposalFromError` / `createAdaptivePlanningProposal` never mutate `PersonalPlanInstance.items` until `reviewPlanningProposal(..., "accept")` is explicitly invoked.
  3. `FirestoreCalendarSyncRepository` and `FirestoreAdaptivePlanningRepository` fail closed (`PERSISTENCE_NOT_CONFIGURED`) when Firebase Admin is unconfigured.

### `P7-02` — Calendar Sync, Error Notebook & Adaptive Planning Proposals API Routes & UI
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented fail-closed, authenticated, CSRF-protected, Zod-validated API routes under [`src/app/api/workspace/planner/`](../../../src/app/api/workspace/planner/_helpers.ts) ([`calendar-sync/route.ts`](../../../src/app/api/workspace/planner/calendar-sync/route.ts), [`error-notebook/route.ts`](../../../src/app/api/workspace/planner/error-notebook/route.ts), [`proposals/route.ts`](../../../src/app/api/workspace/planner/proposals/route.ts)) enforcing `401`/`403` CSRF, `400` validation, non-leaking `404` cross-user isolation, `503` unconfigured provider/persistence, and `Cache-Control: no-store`; extended [`plannerClientTypes.ts`](../../../src/components/workspace/plannerClientTypes.ts), [`/app/planner`](../../../src/app/%28app%29/app/planner/page.tsx), and [`LearningPlannerView`](../../../src/components/workspace/LearningPlannerView.tsx) with External Calendar Sync & conflict diagnostics, Error Notebook logging/filtering across all 7 categories, and explicit `"Accept & apply"` / `"Reject"` adaptive proposal reviews (zero `#hex` literals, zero `@/server/` client imports); and expanded [`tests/unit/calendar-and-adaptive-planning.test.ts`](../../../tests/unit/calendar-and-adaptive-planning.test.ts) (`8` tests; `17` test files, `185/185` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated API routes (`/api/workspace/planner/calendar-sync`, `/api/workspace/planner/error-notebook`, `/api/workspace/planner/proposals`), build responsive UI panels integrated into `/app/planner` (`LearningPlannerView`) for Google Calendar sync status/conflict review, Error Notebook capture/resolution, and explicit Accept/Reject adaptive planning proposal cards, and add API/SSR integration tests.
- **Dependencies:** `P7-01`.
- **Acceptance Criteria:**
  1. New API endpoints enforce `401`/`403` CSRF/origin protection, Zod validation (`400`), cross-user non-leaking `404`, fail-closed `503`, and `Cache-Control: no-store`.
  2. `/app/planner` UI sections use semantic CSS tokens only (zero `#hex`), preserve zero `@/server/` client imports, and surface sync conflict alerts, Error Notebook category filters, and non-destructive Accept/Reject proposal reviews.
  3. Automated Vitest unit, API, and SSR tests pass cleanly alongside lint, strict type-check, and production build.

### `P7-03` — Phase 7 Resilience Tests & Phase 7 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Hardened [`LearningPlannerView`](../../../src/components/workspace/LearningPlannerView.tsx) (`"Retry sync"` non-destructive recovery preserving target calendar input, Error Notebook category filter `"Reset filters"` `StateSurface`, and dismissible inline `proposalActionError`/`errorNotebookError` alerts preserving draft inputs); expanded [`tests/unit/calendar-and-adaptive-planning.test.ts`](../../../tests/unit/calendar-and-adaptive-planning.test.ts) (`11` tests; `17` test files, `188/188` passing); authored [`docs/progress/PHASE_07_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_07_ACCEPTANCE_AUDIT.md); and advanced roadmap tracking to Phase 8 (`P8-01` ready).
- **Objective:** Complete Phase 7 by adding resilience/recovery tests for calendar conflict resolution, Error Notebook filtering, and adaptive proposal idempotency, authoring `docs/progress/PHASE_07_ACCEPTANCE_AUDIT.md`, and advancing active roadmap tracking to Phase 8 (`P8-01` Question Bank & Extensible Question Engine).
- **Dependencies:** `P7-02`.
- **Acceptance Criteria:**
  1. Expanded API/UI resilience tests pass cleanly with zero regressions across prior phases.
  2. `docs/progress/PHASE_07_ACCEPTANCE_AUDIT.md` records complete automated and manual check evidence.
  3. Roadmap transitions cleanly to Phase 8 (`P8-01` ready).
