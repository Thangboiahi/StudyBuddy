# Phase 6 — Study Buddy Learning Planner (SBLP) MVP

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§13.1–§13.6, §42 Phase 6), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (2026-12-01, P6-01–P6-03)` ([`../../progress/PHASE_06_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_06_ACCEPTANCE_AUDIT.md))

## Phase Objective

Deliver the Study Buddy Learning Planner (SBLP) MVP (`MASTER_BLUEPRINT.md` §13.1–§13.6): enabling learners to create manual study plans or adopt published/shared source plans into independent `personalPlanInstances` (`workspaceScope: "personal"`), review upstream source version notifications (`accept_merge` / `reject`) without ever silently overwriting customized personal schedules or completed history, manage calendar/schedule items with recurrence, status, actual time, and confidence, and track schedule coverage separately from topic mastery alongside internal reminders.

## Entry Gate Prerequisites

- [x] Phase 5 (`P5-01`–`P5-03`) complete locally ([`../../progress/PHASE_05_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_05_ACCEPTANCE_AUDIT.md)).
- [x] Phase 4 (`P4-01`–`P4-03`) complete locally on `phase/04-syllabus-and-resources` ([`../../progress/PHASE_04_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_04_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P6-01` — Core Contracts, Personal/Derived Plan Instances & Scheduling Foundation
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `server-only` [`src/server/learning-planner/`](../../../src/server/learning-planner/planner-service.ts) (`types.ts`, `memory-planner-repository.ts`, fail-closed `firestore-planner-repository.ts` targeting `studyPlans` and `personalPlanInstances`, `planner-service.ts` with `createStudyPlanSource`, `publishNewSourceVersion`, `adoptStudyPlan`, `createPersonalPlanInstance`, `applySourcePlanUpdate` `"accept_merge"` / `"reject"`, `upsertScheduleItem`, `recordScheduleProgress`, `computeProgressCoveragePercent`), redacted audit events (`src/server/audit/types.ts`), and [`tests/unit/learning-planner.test.ts`](../../../tests/unit/learning-planner.test.ts) (`5` tests; `16` test files, `172/172` passing).
- **Objective:** Establish `server-only` Learning Planner domain models (`StudyPlanSource`, `ScheduleActivityItem`, `PersonalPlanInstance`), in-memory and fail-closed Firestore repositories, derived instance isolation, non-destructive source version notifications (`pendingSourceUpdate`, `accept_merge` / `reject`), and `computeProgressCoveragePercent` separated from `masteryPercent`.
- **Dependencies:** Phase 5 (`P5-03`).
- **Acceptance Criteria:**
  1. Adopting a `StudyPlanSource` creates an independent `PersonalPlanInstance` (`workspaceScope: "personal"`, `ownerUserId`) enforcing private/entitlement checks (`ADR-0009`), and personal edits never mutate the source plan.
  2. Publishing a new source version notifies derived personal instances via `pendingSourceUpdate` without silently overwriting learner schedule items or history, and both `"accept_merge"` and `"reject"` preserve learner customizations and progress.
  3. `computeProgressCoveragePercent` computes completion across all 6 `ScheduleItemStatus` values independently of `masteryPercent`, cross-user isolation is enforced, and `FirestorePlannerRepository` fails closed when unconfigured.

### `P6-02` — Learning Planner API Routes, `/app/planner` Calendar/Schedule UI & Internal Reminders
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Exposed authenticated, CSRF-protected, Zod-validated planner routes under [`src/app/api/workspace/planner/`](../../../src/app/api/workspace/planner/plans/route.ts) (`_helpers.ts`, `plans/route.ts`, `instances/route.ts`, `schedule/route.ts` with non-leaking `404` on unknown/cross-user IDs, `503` unconfigured persistence, and `Cache-Control: no-store`); delivered responsive [`LearningPlannerView`](../../../src/components/workspace/LearningPlannerView.tsx) and client-safe [`plannerClientTypes.ts`](../../../src/components/workspace/plannerClientTypes.ts) on [`/app/planner`](../../../src/app/%28app%29/app/planner/page.tsx) (overdue/due-today/upcoming internal reminders, Schedule Coverage vs Subject Mastery separation, pending source update `"Accept & merge"` / `"Keep my schedule"`, schedule CRUD & progress tracking, zero `#hex` / zero `@/server/` leaks); wired into [`AppShell`](../../../src/components/layout/AppShell.tsx) and [`LearnerDashboardView`](../../../src/components/workspace/LearnerDashboardView.tsx); expanded [`tests/unit/learning-planner.test.ts`](../../../tests/unit/learning-planner.test.ts) (`7` tests; `16` test files, `174/174` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated API routes under `/api/workspace/planner` (source plan listing/creation/adoption, personal plan instances CRUD, pending source update review `accept_merge`/`reject`, schedule item creation/progress updates, and internal reminders), build responsive `/app/planner` UI (agenda/calendar view, progress coverage vs mastery meters, source update review controls, and internal reminder alerts) wired into `AppShell` and `/app`, and add unit/integration tests.
- **Dependencies:** `P6-01`.
- **Acceptance Criteria:**
  1. `/api/workspace/planner` endpoints enforce fail-closed auth (`401`/`403`), CSRF/origin protection, Zod validation (`400`), cross-user non-leaking `404`, fail-closed `503`, and `Cache-Control: no-store`.
  2. `/app/planner` uses semantic CSS tokens only (zero `#hex`), works cleanly across `320px+` mobile, tablet, and desktop layouts, and preserves coverage vs. mastery distinction and loading/empty/error/offline states.
  3. Internal reminder surfaces and due-today/overdue/upcoming tracking operate reliably without hard-coding Google Calendar dependencies (reserved for Phase 7 adapter).

### `P6-03` — Planner Resilience, Reminder Tests & Phase 6 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Added `formatRecurrenceLabel` (`plannerClientTypes.ts`) and hardened `LearningPlannerView.tsx` (inline non-destructive `loadError` alert banner + `"Retry refresh"`, recurrence cadence badges across reminders & schedule rows, quick status selectors across all 6 statuses on Overdue & Due Today reminder cards, and `"Reset filters"` recovery); expanded `tests/unit/learning-planner.test.ts` (`10` tests; `16` test files, `177/177` passing) covering all 5 `RecurrencePattern` & 6 `ScheduleItemStatus` values, API `400`/`404` checks, `"accept_merge"`/`"reject"`, and SSR resilience; authored [`docs/progress/PHASE_06_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_06_ACCEPTANCE_AUDIT.md) and advanced active roadmap tracking to Phase 7 (`P7-01` ready).
- **Objective:** Complete Phase 6 with expanded recurrence/reminder edge-case & API recovery tests, author `docs/progress/PHASE_06_ACCEPTANCE_AUDIT.md`, and advance active roadmap tracking to Phase 7 (`P7-01` Google Calendar adapter & Error Notebook foundation).
- **Dependencies:** `P6-02`.
- **Acceptance Criteria:**
  1. Expanded API/UI & recurrence/reminder resilience tests pass cleanly.
  2. `docs/progress/PHASE_06_ACCEPTANCE_AUDIT.md` records complete automated and manual check evidence.
  3. Roadmap transitions cleanly to Phase 7 (`P7-01` ready).
