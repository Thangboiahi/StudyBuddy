# Phase 10 — Examination Delivery and Practice/Revision Modes Acceptance Audit

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Audit Date:** 1 December 2026 (`P10-03`)  
**Branch:** `phase/04-syllabus-and-resources` (workspace synced ahead of GitHub UI push)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§14.5–§14.6, §14.9, §14.11–§14.12, §22.2, §42 Phase 10), [`../architecture/DATA_MODEL.md`](../architecture/DATA_MODEL.md), [`../plans/PHASES/PHASE_10_EXAM_DELIVERY.md`](../plans/PHASES/PHASE_10_EXAM_DELIVERY.md)

> **Truthfulness Policy:** Every control marked `PASS (Automated)` is backed by passing Vitest unit/integration tests, ESLint boundary rules, strict TypeScript type-checking, or production Next.js builds recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). Items requiring external cloud provisioning, owner GitHub UI sync, or manual browser spot-check remain explicitly marked `OPEN (Pre-Release Gate)` below.

## 1. Phase 10 Deliverable & Verification Matrix

| Phase 10 Deliverable | Status | Implementation & Verification Evidence |
|---|---|---|
| `P10-01` — Examination Delivery, Waiting Lobby, Server-Authoritative Timer & Attempt Lifecycle Core Contracts | `PASS (Automated)` | Implemented `server-only` `src/server/exam-delivery/*` (`TestAttemptRecord` bound to immutable `PublishedTestSnapshot`; `MemoryAttemptRepository`; fail-closed `FirestoreAttemptRepository` targeting `testAttempts/{attemptId}`; `enterWaitingLobby` enforcing `checkTestAccessWithEntitlement` `"attempt"`, `maxAttempts`, and `isFirstEligibleRankingAttempt`; `startAttemptFromLobby` enforcing `lobbyCountdownEndsAt` and stamping server-authoritative `officialDeadlineAt` / `graceDeadlineAt` and sectional `deadlineAt`; `computeServerTimer` and auto-expiry `auto_submitted_expired` without extending deadlines on client disconnect/reconnect; `saveAttemptAnswer` and `switchAttemptSection` enforcing `lockOnExit` and `allowRevisit`; `submitAttemptIdempotent`; and `getCandidateAttemptView` vs. `getPracticeImmediateFeedback` mode answer-visibility rules), redacted attempt audit events (`src/server/audit/types.ts`), and `tests/unit/exam-delivery.test.ts` (`5` initial tests). |
| `P10-02` — Examination Delivery, Practice & Revision API Routes & `/app/exams` Workspace UI | `PASS (Automated)` | Exposed fail-closed, authenticated, CSRF-protected, Zod-validated `/api/workspace/exams/attempts` (`GET` candidate attempt view / attempt list & `POST` `enter_lobby`/`start`/`save_answer`/`switch_section`/`submit`/`practice_feedback`, sharing `_helpers.ts`) enforcing `401`/`403` CSRF & entitlement boundaries, `400` validation, `409` lifecycle conflicts (`LOBBY_COUNTDOWN_ACTIVE`, `SECTION_LOCKED`, `PRACTICE_FEEDBACK_NOT_ALLOWED`, `MAX_ATTEMPTS_REACHED`), non-leaking `404` cross-user isolation, `503` unconfigured persistence, zero pre-release answer-key leakage in `examination` mode, and `Cache-Control: no-store`; delivered client-safe `examDeliveryClientTypes.ts` and responsive `ExamWorkspaceView.tsx` at `/app/exams` (`page.tsx`) wired into `AppShell` (`buildLearnerWorkspaceNav`) and `/app` (`LearnerDashboardView.tsx`) with zero `#hex` literals and zero `@/server/` client imports (`10` tests). |
| `P10-03` — Phase 10 Resilience Tests, Interruption/Recovery Hardening & Acceptance Audit | `PASS (Automated)` | Hardened `ExamWorkspaceView.tsx` with non-destructive `"Retry save"`, `"Refresh Server Clock"`, and `"Dismiss"` controls on `runnerError` that preserve unsaved answer drafts and active question selection, published test search filter + `"Reset filters"` / `/app/tests` empty & filter-recovery states, and explicit non-colour status indicators across waiting lobby, active, grace window, locked section, answered/flagged/bookmarked, first-eligible ranking attempt, pre-release protection, and submitted/auto-expired banners; expanded `tests/unit/exam-delivery.test.ts` (`14` tests; `20` test files, `232/232` passing) covering server-clock progression across `officialDeadlineAt -> inGraceWindow -> graceDeadlineAt` (`auto_submitted_expired`, section lock, `ATTEMPT_EXPIRED`, prior answer preservation), API idempotent submission & `maxAttempts` ranking governance, sectional `lockOnExit` / timer expiry (`409 SECTION_LOCKED`), zero pre-release leakage across objective, numerical, descriptive, and explanation-slot media in `examination` mode vs. immediate feedback in `practice`/`revision` modes, `ADR-0009` `"study_plan"` -> `"test"` non-transitivity, and SSR resilience checks. |

## 2. Invariant & Safety Verification

1. **Server-Authoritative Deadlines & Interruption/Reconnection Integrity (`MASTER_BLUEPRINT.md` §14.5–§14.6, §14.11):**
   - `startAttemptFromLobby` computes `officialDeadlineAt`, `graceDeadlineAt` (when `lateEntryPolicy === "grace_window"`), and initial sectional `deadlineAt` exclusively on the server.
   - Client disconnects or reconnects (`clientDisconnectedSinceLastSave: true`) increment `clientDisconnectEvents` for telemetry/audit without ever extending server deadlines.
   - Advancing past `graceDeadlineAt` deterministically transitions the attempt to `auto_submitted_expired`, locks all sections, rejects late saves (`ATTEMPT_EXPIRED`), and preserves all previously saved answers intact.
2. **First-Eligible-Attempt Official Ranking & Mode Isolation (`MASTER_BLUEPRINT.md` §4, §14.9, §14.12):**
   - Only the first examination-mode attempt on a test (`attemptNumber === 1` when `officialRankingFirstAttemptOnly` is enabled) receives `isFirstEligibleRankingAttempt: true`; subsequent examination attempts (up to `maxAttempts`) and all `practice`/`revision` attempts have `isFirstEligibleRankingAttempt: false` and remain available for personal practice.
   - `examination` mode strips all `isCorrect`, `answerKeySummary`, `acceptedAnswers`, `numericalRange`, `rubricText`, `rubricSummary`, `explanationRichText`, and explanation-slot media attachments across lobby, active, and unreleased-submitted views and denies `practice_feedback` (`403`), whereas `practice` and `revision` modes return immediate per-question feedback.
3. **Entitlement Non-Transitivity & Client/Server Boundaries (`ADR-0002`, `ADR-0004`, `ADR-0007`, `ADR-0009`, `ADR-0010`):**
   - `enterWaitingLobby` and `POST /api/workspace/exams/attempts` delegate to `checkTestAccessWithEntitlement` (`action: "attempt"`), ensuring `public_discoverable` + `paid` tests deny unentitled users (`403`) even if they hold an active `"study_plan"` grant for the same ID.
   - Client modules (`ExamWorkspaceView.tsx`, `examDeliveryClientTypes.ts`) contain zero `#hex` literals and zero `@/server/` imports.

## 3. Explicit Open Pre-Release Gates (Not Defects)

1. **Live Firebase Project Credentials (`KI-001` Environment Gate):**
   - `testAttempts/{attemptId}` runs on deterministic in-memory adapters during automated tests and fails closed (`503 PERSISTENCE_NOT_CONFIGURED`) in production paths until live Firebase Admin credentials are attached.
2. **Owner GitHub UI Push & Preview Spot-Check (Environment / Owner Gate):**
   - The recycled AI Studio sandbox container does not contain `.git` locally; all Phase 10 code, API routes, `/app/exams` UI, tests, and docs are verified in the workspace and ready for owner sync via AI Studio's **Push Changes** UI panel and preview spot-check (`KNOWN_ISSUES.md` #1).

## 4. Exit Determination

- **Phase 10 Exit Status:** **COMPLETE LOCALLY (`2026-12-01`, `P10-01`–`P10-03`, Pending GitHub UI Push & Owner Spot-Check)** — All Phase 10 Examination Delivery, Waiting Lobby, Server-Authoritative Timer, Attempt Lifecycle, and Practice/Revision Mode contracts, `/api/workspace/exams/attempts` endpoints, `/app/exams` UI, resilience/recovery polish, linting, strict TypeScript typechecking, Vitest tests (`20` files / `232` tests), zero-hex check, secret scan, relative Markdown links, and production Next.js builds pass cleanly.
- **Next Active Phase:** **Phase 11 — Evaluation, Results, Rankings, and Analytics (`P11-01` Evaluation Engine, Scorecards, Rankings & Analytics Core Contracts ready)**.
