# Phase 15 — Institutions and Academic Assignment Engine MVP

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 2 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§5–§6, §18, §21, §42 Phase 15, §46), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md`](../../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md), [`../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`](../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (P15-01–P15-03; Pending GitHub UI Push & Spot-Check)`

## Phase Objective

Deliver Phase 15 Institutions and Academic Assignment Engine MVP (`MASTER_BLUEPRINT.md` §18, §21, §42 Phase 15): enforce strict institutional tenant isolation (`ADR-0007`) where one universal learner account can hold concurrent distinct roles across multiple institutions, enforce `membership !== admin`, build institutional class/course/batch/group cohort rosters and selective non-broadcast distribution without ever pushing records indiscriminately or touching private personal learner plans/notes/attempts, support flexible academic assignment creation, multi-modal completion (`test_attempt`, `pdf_upload_ref`, `written_response`, `project_link`, `attendance`, `practice_set`, `other`), and authorised evaluation lifecycles, and implement explicit revocable learner-consent sharing plus non-destructive exit preserving personal learner workspaces.

## Entry Gate Prerequisites

- [x] Phase 2 (`P2-01`–`P2-06`) Identity, Security, Tenant Isolation & `ADR-0007`–`ADR-0010` complete locally ([`../../progress/PHASE_02_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_02_ACCEPTANCE_AUDIT.md)).
- [x] Phase 6 (`P6-01`–`P6-03`) Personal Study Plan Instances (`PersonalPlanInstance`) isolation complete locally ([`../../progress/PHASE_06_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_06_ACCEPTANCE_AUDIT.md)).
- [x] Phase 14 (`P14-01`–`P14-03`) Commerce, Subscriptions & Creator Monetisation complete locally ([`../../progress/PHASE_14_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_14_ACCEPTANCE_AUDIT.md)).

## Bounded Sequential Tasks

### `P15-01` — Institutions & Academic Assignment Engine MVP Core Contracts
- **Status:** **COMPLETE LOCALLY (`2026-12-02`)** — Implemented `server-only` [`src/server/institutions/`](../../../src/server/institutions/institution-service.ts) (`types.ts`, `memory-institution-repository.ts`, fail-closed `firestore-institution-repository.ts` with lazy env evaluation targeting `institutions`, `institutionMemberships`, `institutionCohorts`, `academicAssignments`, `assignmentSubmissions`, `institutionDistributions`, and `learnerInstitutionConsents`, and `institution-service.ts`), added 8 redacted `"institution.*"` audit events in [`src/server/audit/types.ts`](../../../src/server/audit/types.ts), updated [`DATA_MODEL.md`](../../architecture/DATA_MODEL.md), and added [`tests/unit/institutions-and-assignments.test.ts`](../../../tests/unit/institutions-and-assignments.test.ts) (`8` tests; `25` test files, `300/300` passing).
- **Objective:** Implement `server-only` core domain contracts, in-memory and fail-closed Firestore repositories, and service helpers for institution workspaces, scoped memberships, cohort rosters, selective academic distribution, flexible academic assignment completion/evaluation, explicit revocable learner share consents, and non-destructive exit.
- **Dependencies:** Phases 2, 4, 6, 9, 14.
- **Acceptance Criteria:**
  1. Universal account holders can hold concurrent distinct roles across multiple institutions while `membership !== admin` and last-active-admin protection are strictly enforced.
  2. Cross-tenant operations fail closed with `FORBIDDEN` or `NOT_FOUND`; cross-institution cohorts cannot be referenced.
  3. Selective distribution requires explicit non-empty cohorts or learner lists within the institution and never mutates any learner's personal `PersonalPlanInstance`.
  4. Assignments support multiple completion methods, enforce `dueAt` / `lateSubmissionAllowed`, track submission/evaluation history, and enforce `0 <= awardedPoints <= maxPoints` & evaluator authorisation.
  5. Explicit learner share consents (`topic_mastery_summary`, `study_plan_progress`, `practice_summary`) immediately reflect grant/revoke status in `getTeacherAuthorisedReport`, and `leaveInstitutionWorkspace` revokes institutional visibility without touching personal learner records.
  6. `FirestoreInstitutionRepository` evaluates env lazily and fails closed (`PERSISTENCE_NOT_CONFIGURED`) when unconfigured; all suites (`npm test`, `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`) pass cleanly.

### `P15-02` — Institution & Assignment API Routes + `/app/institutions` & `/app/assignments` UI
- **Status:** **COMPLETE LOCALLY (`2026-12-02`)** — Implemented fail-closed, authenticated, CSRF-protected, Zod `.strict()`-validated Institution API routes under [`src/app/api/workspace/institutions/`](../../../src/app/api/workspace/institutions/_helpers.ts) ([`workspaces/route.ts`](../../../src/app/api/workspace/institutions/workspaces/route.ts), [`assignments/route.ts`](../../../src/app/api/workspace/institutions/assignments/route.ts), [`consents/route.ts`](../../../src/app/api/workspace/institutions/consents/route.ts)), built responsive client-safe [`/app/institutions`](../../../src/app/%28app%29/app/institutions/page.tsx) ([`InstitutionWorkspaceView.tsx`](../../../src/components/workspace/InstitutionWorkspaceView.tsx)) and [`/app/assignments`](../../../src/app/%28app%29/app/assignments/page.tsx) ([`AssignmentsWorkspaceView.tsx`](../../../src/components/workspace/AssignmentsWorkspaceView.tsx)) using [`institutionClientTypes.ts`](../../../src/components/workspace/institutionClientTypes.ts) (zero `#hex`, zero `@/server/` client imports), wired navigation into [`AppShell.tsx`](../../../src/components/layout/AppShell.tsx) and [`LearnerDashboardView.tsx`](../../../src/components/workspace/LearnerDashboardView.tsx), and expanded [`tests/unit/institutions-and-assignments.test.ts`](../../../tests/unit/institutions-and-assignments.test.ts) (`11` tests) & [`tests/unit/learner-workspace.test.ts`](../../../tests/unit/learner-workspace.test.ts) (`17` tests; `25` test files, `304/304` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod `.strict()`-validated Institution & Assignment API routes (`/api/workspace/institutions/*`), build responsive `/app/institutions` and `/app/assignments` workspaces wired into `AppShell` and `/app`, and add API/UI unit and SSR integration tests.
- **Dependencies:** `P15-01`.
- **Acceptance Criteria:**
  1. API endpoints enforce fail-closed auth (`401`/`403`), CSRF, Zod `.strict()` validation, tenant isolation, non-leaking `404`, `503` when Firestore is unconfigured, and `Cache-Control: no-store`.
  2. Responsive `/app/institutions` and `/app/assignments` views use semantic CSS tokens only (zero `#hex`, zero `@/server/` client imports) with accessible controls and non-colour status badges.
  3. Vitest API/SSR integration tests and verification suite pass cleanly.

### `P15-03` — Phase 15 Resilience Tests & Phase 15 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-02`)** — Hardened [`InstitutionWorkspaceView.tsx`](../../../src/components/workspace/InstitutionWorkspaceView.tsx) and [`AssignmentsWorkspaceView.tsx`](../../../src/components/workspace/AssignmentsWorkspaceView.tsx) with retryable/dismissible inline error alerts preserving drafts, search & submission-status filters with `"Reset filters"` recovery `StateSurface` links, non-colour icon+text status & personal-boundary badges, and confirmation-gated Leave controls; expanded [`tests/unit/institutions-and-assignments.test.ts`](../../../tests/unit/institutions-and-assignments.test.ts) (`12` tests; `25` test files, `305/305` passing) covering concurrent cross-institution roles, multi-tenant isolation, `membership !== admin`, last-admin `409` guard, selective notice & assignment distribution without mutating `PersonalPlanInstance`, due-date/late & evaluator bounds, revocable consent isolation, non-destructive leave, and multi-tab SSR resilience; authored [`PHASE_15_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_15_ACCEPTANCE_AUDIT.md) and advanced roadmap tracking to Phase 16 (`P16-01` ready).
- **Objective:** Harden error/empty/draft recovery across institution and assignment views, expand `tests/unit/institutions-and-assignments.test.ts` with comprehensive tenant-isolation, selective-distribution, consent-revocation, and SSR resilience tests, author `docs/progress/PHASE_15_ACCEPTANCE_AUDIT.md`, and advance roadmap tracking to Phase 16 (`P16-01` ready).
- **Dependencies:** `P15-02`.
- **Acceptance Criteria:**
  1. Resilience tests pass with zero regressions across prior phases.
  2. `PHASE_15_ACCEPTANCE_AUDIT.md` records complete automated and manual verification evidence.
  3. Roadmap transitions cleanly to Phase 16 (`P16-01` ready).
