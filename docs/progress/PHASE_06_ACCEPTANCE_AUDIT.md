# Phase 6 — Study Buddy Learning Planner (SBLP) MVP Acceptance Audit

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Audit Date:** 1 December 2026 (`P6-03`)  
**Branch:** `phase/04-syllabus-and-resources` (workspace synced ahead of GitHub UI push)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§13.1–§13.6, §42 Phase 6), [`../architecture/DATA_MODEL.md`](../architecture/DATA_MODEL.md), [`../plans/PHASES/PHASE_06_LEARNING_PLANNER.md`](../plans/PHASES/PHASE_06_LEARNING_PLANNER.md)

> **Truthfulness Policy:** Every control marked `PASS (Automated)` is backed by passing Vitest unit/integration tests, ESLint boundary rules, strict TypeScript type-checking, or production Next.js builds recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). Items requiring external cloud provisioning, owner GitHub UI sync, or manual browser spot-check remain explicitly marked `OPEN (Pre-Release Gate)` below.

## 1. Phase 6 Deliverable & Verification Matrix

| Phase 6 Deliverable | Status | Implementation & Verification Evidence |
|---|---|---|
| `P6-01` — Core Contracts, Personal/Derived Plan Instances & Scheduling Foundation | `PASS (Automated)` | Implemented `server-only` `src/server/learning-planner/*` (`types.ts`, `memory-planner-repository.ts`, fail-closed `firestore-planner-repository.ts` targeting `studyPlans` & `personalPlanInstances`, `planner-service.ts` supporting `createStudyPlanSource`, `publishNewSourceVersion`, `adoptStudyPlan` with `ADR-0009` visibility/entitlements, `applySourcePlanUpdate` `"accept_merge"` / `"reject"`, `upsertScheduleItem`, `recordScheduleProgress`, `computeProgressCoveragePercent` separate from `masteryPercent`), redacted audit events (`src/server/audit/types.ts`), and `tests/unit/learning-planner.test.ts` (`5` tests). |
| `P6-02` — Planner API Routes, `/app/planner` Schedule UI & Internal Reminders | `PASS (Automated)` | Exposed fail-closed, authenticated, CSRF-protected, Zod-validated `/api/workspace/planner/{plans,instances,schedule}` (`_helpers.ts`, `401`/`403` CSRF/`400`/`404` non-leaking cross-user isolation/`503` unconfigured/`200`/`201`, `Cache-Control: no-store`); delivered responsive `LearningPlannerView` & client-safe `plannerClientTypes.ts` at `/app/planner` (overdue/due-today/upcoming internal reminders, Schedule Coverage vs Subject Mastery meters, `pendingSourceUpdate` `"Accept & merge"` / `"Keep my schedule"`, schedule CRUD & progress logging, zero `#hex` / zero `@/server/` leaks), wired into `AppShell` and `LearnerDashboardView`. |
| `P6-03` — Planner Resilience, Recurrence/Reminder Tests & Acceptance Audit | `PASS (Automated)` | Hardened `plannerClientTypes.ts` (`formatRecurrenceLabel` across all 5 `RecurrencePattern` values) and `LearningPlannerView.tsx` (non-destructive inline `loadError` alert banner with `"Retry refresh"` preserving populated state, reminder recurrence labels, inline `"Quick status for ..."` selectors across all 6 `ScheduleItemStatus` values, and filtered `"Reset filters"` recovery); expanded `tests/unit/learning-planner.test.ts` (`10` tests; `16` test files, `177/177` tests passing) covering all recurrence & status values, API `400`/`404` validation, `accept_merge`/`reject` edit preservation, and SSR resilience checks. |

## 2. Invariant & Safety Verification

1. **Source vs. Derived Personal Plan Separation (`MASTER_BLUEPRINT.md` §13.1–§13.2):**
   - `adoptStudyPlan` creates an independent `PersonalPlanInstance` (`workspaceScope: "personal"`, `ownerUserId: learnerUserId`, `sourcePlanId`, `sourceVersionNumber`). Learner edits, schedule additions, and progress updates modify only the personal instance and never alter upstream `StudyPlanSource` documents.
   - `publishNewSourceVersion` increments the source `versionNumber` and flags derived instances via `pendingSourceUpdate` (`newVersionNumber`, `changeSummary`, `detectedAt`) without ever silently overwriting learner schedule items or completed history.
   - `applySourcePlanUpdate` supports explicit learner approval (`"accept_merge"` merges new/unmodified source items while keeping customized/started/completed learner items untouched; `"reject"` dismisses the notification while preserving existing schedule state).
2. **Schedule Coverage vs. Subject Mastery Separation (`MASTER_BLUEPRINT.md` §13.5):**
   - `computeProgressCoveragePercent` (mirrored on the client by `computeClientCoveragePercent` without `@/server/` imports) computes weighted schedule activity completion across all 6 `ScheduleItemStatus` values (`not_started`, `in_progress`, `partially_completed`, `completed`, `rescheduled`, `skipped`) cleanly separate from `masteryPercent`.
3. **Fail-Closed Access & Persistence Boundaries (`ADR-0002`, `ADR-0004`, `ADR-0009`):**
   - All `/api/workspace/planner/*` endpoints enforce session auth (`401`), CSRF/origin protection (`403`), Zod validation (`400`), cross-user non-leaking `404`, unconfigured persistence fail-closed `503 PERSISTENCE_NOT_CONFIGURED`, and `Cache-Control: no-store`.
   - `FirestorePlannerRepository` fails closed (`PERSISTENCE_NOT_CONFIGURED`) when Firebase Admin credentials are unconfigured. Client files contain zero `#hex` color literals and zero `@/server/` imports.
   - Internal reminders (`overdue`, `due_today`, `upcoming`) and recurrence metadata (`One-time`, `Daily`, `Weekly`, `Monthly`, `Custom cadence`) run natively inside Study Buddy without hard-coding Google Calendar dependencies (reserved for Phase 7's adapter).

## 3. Explicit Open Pre-Release Gates (Not Defects)

1. **Live Firebase Project Provisioning (Environment Gate):**
   - `studyPlans/{planId}` and `personalPlanInstances/{instanceId}` repositories run on deterministic in-memory adapters during automated tests and fail closed (`503 PERSISTENCE_NOT_CONFIGURED`) until Firebase Admin credentials are provisioned.
2. **Owner GitHub UI Push & Preview Spot-Check (Environment / Owner Gate):**
   - The recycled AI Studio sandbox container does not contain `.git` locally; all Phase 6 code, API routes, `/app/planner` UI, tests, and docs are verified in the workspace and ready for owner sync via AI Studio's **Push Changes** UI panel and preview spot-check (`KNOWN_ISSUES.md` #1).

## 4. Exit Determination

- **Phase 6 Exit Status:** **COMPLETE LOCALLY (`2026-12-01`, `P6-01`–`P6-03`, Pending GitHub UI Push & Owner Spot-Check)** — All Phase 6 Learning Planner domain contracts, source/derived version update workflows, API routes, `/app/planner` UI, internal reminders, recurrence & resilience polish, linting, strict TypeScript typechecking, Vitest tests (`16` files / `177` tests), zero-hex check, secret scan, relative Markdown links, and production Next.js builds pass cleanly.
- **Next Active Phase:** **Phase 7 — Calendar Integration and Adaptive Planning Foundations (`P7-01` Calendar Provider Adapter & Error Notebook / Adaptive Planning Foundations ready)**.
