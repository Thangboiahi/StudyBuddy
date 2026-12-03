# Phase 7 — Calendar Integration & Adaptive Planning Foundations Acceptance Audit

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Audit Date:** 1 December 2026 (`P7-03`)  
**Branch:** `phase/04-syllabus-and-resources` (workspace synced ahead of GitHub UI push)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§13.5–§13.7, §24, §42 Phase 7), [`../architecture/DATA_MODEL.md`](../architecture/DATA_MODEL.md), [`../plans/PHASES/PHASE_07_CALENDAR_AND_ADAPTIVE_PLANNING.md`](../plans/PHASES/PHASE_07_CALENDAR_AND_ADAPTIVE_PLANNING.md)

> **Truthfulness Policy:** Every control marked `PASS (Automated)` is backed by passing Vitest unit/integration tests, ESLint boundary rules, strict TypeScript type-checking, or production Next.js builds recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). Items requiring external cloud provisioning, owner GitHub UI sync, or manual browser spot-check remain explicitly marked `OPEN (Pre-Release Gate)` below.

## 1. Phase 7 Deliverable & Verification Matrix

| Phase 7 Deliverable | Status | Implementation & Verification Evidence |
|---|---|---|
| `P7-01` — Calendar Provider Adapter, Error Notebook & Adaptive Planning Contracts | `PASS (Automated)` | Implemented `server-only` `src/server/calendar-sync/*` (`GoogleCalendarAdapter` behind `CalendarProviderAdapter`, `MemoryCalendarSyncRepository`, fail-closed `FirestoreCalendarSyncRepository` targeting `syncedCalendarBindings`, duplicate prevention, upstream `time_or_title_mismatch` & `external_deleted` conflict tracking preserving Study Buddy's internal schedule as strict source of truth), `server-only` `src/server/adaptive-planning/*` (`ErrorNotebookEntry` across all 7 blueprint categories, `MemoryAdaptivePlanningRepository`, fail-closed `FirestoreAdaptivePlanningRepository` targeting `errorNotebookEntries` & `adaptivePlanningProposals`, approval-gated `pending` -> `accept`/`reject` proposals), redacted audit events (`src/server/audit/types.ts`), and `tests/unit/calendar-and-adaptive-planning.test.ts` (`5` initial tests). |
| `P7-02` — Calendar Sync, Error Notebook & Adaptive Planning API Routes & UI | `PASS (Automated)` | Exposed fail-closed, authenticated, CSRF-protected, Zod-validated `/api/workspace/planner/{calendar-sync,error-notebook,proposals}` (`401`/`403` CSRF/`400`/`404` non-leaking cross-user isolation/`503` unconfigured provider & persistence/`200`/`201`, `Cache-Control: no-store`); extended `plannerClientTypes.ts`, `/app/planner` (`page.tsx`), and `LearningPlannerView.tsx` with External Calendar Sync diagnostics, Error Notebook logging/filtering across all 7 categories, and explicit `"Accept & apply"` / `"Reject"` proposal reviews (zero `#hex` literals, zero `@/server/` client imports; `8` tests). |
| `P7-03` — Phase 7 Resilience, Recovery Hardening & Acceptance Audit | `PASS (Automated)` | Hardened `LearningPlannerView.tsx` with a non-destructive `"Retry sync"` action on `calendarSyncError` (preserving `calendarIdInput`), `"Reset filters"` `StateSurface` recovery when Error Notebook category filters match zero entries, and dismissible inline `proposalActionError` / `errorNotebookError` alerts preserving user draft inputs; expanded `tests/unit/calendar-and-adaptive-planning.test.ts` (`11` tests; `17` test files, `188/188` passing) covering upstream mismatch/deletion reconciliation & re-sync clearing without duplicates, skipped-item exclusion, Error Notebook resolution toggle cycles, cross-user `404` on `propose_revision`, proposal replay idempotency vs conflicting decision `400` denial, and SSR conflict/status checks. |

## 2. Invariant & Safety Verification

1. **Study Buddy Internal Calendar as Strict Source of Truth (`MASTER_BLUEPRINT.md` §13.5, §24):**
   - `syncPlanInstanceToCalendar` exports non-skipped sessions through `CalendarProviderAdapter` (`GoogleCalendarAdapter`), links matching upstream events without creating duplicates (`duplicate_detected`), and flags upstream edits (`time_or_title_mismatch`) or deletions (`external_deleted`) while leaving `PersonalPlanInstance.items` untouched.
   - Re-syncing after upstream reconciliation clears conflict flags (`syncStatus: "none"`, `lastError: null`) without duplicate creation, and absent provider credentials fail closed (`503 PROVIDER_NOT_CONFIGURED`).
2. **Error Notebook & Explicit-Approval-Gated Adaptive Planning (`MASTER_BLUEPRINT.md` §13.7):**
   - Error Notebook supports all 7 diagnostic categories (`conceptual`, `factual`, `recall`, `application`, `calculation`, `carelessness`, `time_management`) with strict `ownerUserId` isolation and resolution toggling.
   - Generating an adaptive proposal creates a `pending` record without altering `PersonalPlanInstance.items`. Only explicit `"accept"` mutates the learner schedule; `"reject"` leaves the schedule unchanged; same-decision replay is idempotent (`instance: null`), and conflicting post-resolution transitions fail closed (`400`).
3. **Fail-Closed Access, Persistence & Client Boundaries (`ADR-0002`, `ADR-0004`, `ADR-0009`, `ADR-0010`):**
   - All `/api/workspace/planner/{calendar-sync,error-notebook,proposals}` routes enforce session auth (`401`), CSRF/origin validation (`403`), strict Zod validation (`400`), non-leaking cross-user `404`, unconfigured provider/Firestore fail-closed `503`, and `Cache-Control: no-store`.
   - Client modules (`LearningPlannerView.tsx`, `plannerClientTypes.ts`) contain zero `#hex` literals and zero `@/server/` imports.

## 3. Explicit Open Pre-Release Gates (Not Defects)

1. **Live Firebase Project & Google Calendar OAuth Credentials (Environment Gate):**
   - `syncedCalendarBindings`, `errorNotebookEntries`, and `adaptivePlanningProposals` run on deterministic in-memory adapters during automated tests and fail closed (`503 PERSISTENCE_NOT_CONFIGURED` / `503 PROVIDER_NOT_CONFIGURED`) until live Firebase Admin and Google Calendar OAuth credentials are provisioned.
2. **Owner GitHub UI Push & Preview Spot-Check (Environment / Owner Gate):**
   - The recycled AI Studio sandbox container does not contain `.git` locally; all Phase 7 code, API routes, `/app/planner` UI, tests, and docs are verified in the workspace and ready for owner sync via AI Studio's **Push Changes** UI panel and preview spot-check (`KNOWN_ISSUES.md` #1).

## 4. Exit Determination

- **Phase 7 Exit Status:** **COMPLETE LOCALLY (`2026-12-01`, `P7-01`–`P7-03`, Pending GitHub UI Push & Owner Spot-Check)** — All Phase 7 Calendar Integration & Adaptive Planning contracts, API routes, `/app/planner` UI, resilience/error-recovery polish, linting, strict TypeScript typechecking, Vitest tests (`17` files / `188` tests), zero-hex check, secret scan, relative Markdown links, and production Next.js builds pass cleanly.
- **Next Active Phase:** **Phase 8 — Question Bank and Extensible Question Engine (`P8-01` Question Bank & Extensible Question Engine Core Contracts ready)**.
