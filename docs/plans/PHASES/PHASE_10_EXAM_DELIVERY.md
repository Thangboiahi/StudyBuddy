# Phase 10 — Examination Delivery and Practice/Revision Modes

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§14.5–§14.6, §14.9, §14.11–§14.12, §22.2, §42 Phase 10), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`](../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (2026-12-01, P10-01–P10-03; Pending GitHub UI Push & Spot-Check)`

## Phase Objective

Deliver Phase 10 Examination Delivery, Practice, and Revision Modes (`MASTER_BLUEPRINT.md` §14.5–§14.6, §14.9, §14.11–§14.12, §42 Phase 10): `testAttempts/{attemptId}` bound to immutable `PublishedTestSnapshot` versions; waiting lobby and pre-test countdown enforcement; server-authoritative overall and sectional timers with explicit grace/recovery policy (`lateEntryPolicy === "grace_window"`) that never silently extend deadlines on client disconnect/reconnect; safe answer persistence with revision counters; section navigation, `lockOnExit`, and `allowRevisit` enforcement; idempotent submission and auto-expiry (`auto_submitted_expired`); first-eligible-attempt ranking flag (`isFirstEligibleRankingAttempt`); `examination` vs. `practice` vs. `revision` mode answer-visibility rules; and Exam Delivery API routes and candidate runner UI.

## Entry Gate Prerequisites

- [x] Phase 9 (`P9-01`–`P9-03`) complete locally ([`../../progress/PHASE_09_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_09_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P10-01` — Examination Delivery, Waiting Lobby, Server-Authoritative Timer & Attempt Lifecycle Core Contracts
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `server-only` [`src/server/exam-delivery/`](../../../src/server/exam-delivery/exam-delivery-service.ts) (`types.ts`, `memory-attempt-repository.ts`, fail-closed `firestore-attempt-repository.ts` targeting `testAttempts/{attemptId}`, and `exam-delivery-service.ts`), redacted attempt audit events in [`src/server/audit/types.ts`](../../../src/server/audit/types.ts), updated [`DATA_MODEL.md`](../../architecture/DATA_MODEL.md), and added [`tests/unit/exam-delivery.test.ts`](../../../tests/unit/exam-delivery.test.ts) (`5` tests; `20` test files, `223/223` passing).
- **Objective:** Implement `server-only` Examination Delivery, Practice & Revision domain contracts, in-memory and fail-closed Firestore repositories, and service helpers (`testAttempts/{attemptId}` bound to immutable `PublishedTestSnapshot`, waiting lobby & pre-test countdown, server-authoritative overall/sectional deadlines with explicit grace/recovery policy, safe idempotent answer persistence, section navigation/lock/revisit enforcement, idempotent submission & auto-expiry, first-eligible-attempt ranking flag, and `examination` vs `practice` vs `revision` mode answer-visibility rules) plus unit tests.
- **Dependencies:** Phase 9 (`P9-01`–`P9-03`).
- **Acceptance Criteria:**
  1. `server-only` `src/server/exam-delivery/*` implements waiting lobby & countdown, server-authoritative overall/sectional timers with auto-expiry and grace rules, safe answer persistence, section lock/revisit enforcement, idempotent submission, first-eligible-attempt ranking flag, `examination`/`practice`/`revision` mode rules, redacted audit logging, and `EntitlementService` integration.
  2. Client disconnects/reconnects never silently extend `officialDeadlineAt`, `graceDeadlineAt`, or sectional deadlines.
  3. `tests/unit/exam-delivery.test.ts` passes and all existing tests continue to pass (`npm test`, `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`).

### `P10-02` — Examination Delivery, Practice & Revision API Routes & `/app/exams` Workspace UI
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented fail-closed, authenticated, CSRF-protected, Zod-validated [`src/app/api/workspace/exams/`](../../../src/app/api/workspace/exams/_helpers.ts) ([`attempts/route.ts`](../../../src/app/api/workspace/exams/attempts/route.ts) `GET`/`POST` `enter_lobby`/`start`/`save_answer`/`switch_section`/`submit`/`practice_feedback`), client-safe [`examDeliveryClientTypes.ts`](../../../src/components/workspace/examDeliveryClientTypes.ts) and responsive [`ExamWorkspaceView`](../../../src/components/workspace/ExamWorkspaceView.tsx) at [`/app/exams`](../../../src/app/%28app%29/app/exams/page.tsx) wired into [`AppShell`](../../../src/components/layout/AppShell.tsx) and [`LearnerDashboardView`](../../../src/components/workspace/LearnerDashboardView.tsx), and expanded [`tests/unit/exam-delivery.test.ts`](../../../tests/unit/exam-delivery.test.ts) (`10` tests; `20` test files, `228/228` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated Exam Delivery & Practice/Revision API routes (`/api/workspace/exams/attempts`) and deliver a responsive, client-safe Waiting Lobby, Examination Runner & Practice/Revision Workspace UI at `/app/exams` wired into `AppShell` and `/app`, plus unit/integration tests.
- **Dependencies:** `P10-01`.
- **Acceptance Criteria:**
  1. API endpoints enforce `401`/`403` CSRF, Zod `400` validation, lifecycle conflict `409` responses, cross-user/tenant non-leaking `404`/`403`, fail-closed `503` when persistence is unconfigured, zero answer-key leakage in `examination` mode, and `Cache-Control: no-store`.
  2. Candidate runner UI uses semantic CSS tokens only (zero `#hex`), preserves zero `@/server/` client imports, and surfaces loading/empty/error/offline resilience states.
  3. Vitest unit/API/SSR tests, lint, strict type-check, and production build pass cleanly.

### `P10-03` — Phase 10 Resilience Tests & Phase 10 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Hardened [`ExamWorkspaceView`](../../../src/components/workspace/ExamWorkspaceView.tsx) with non-destructive `"Retry save"`, `"Refresh Server Clock"`, and `"Dismiss"` controls preserving unsaved answer drafts and active question selection, published test search filter + `"Reset filters"` / `/app/tests` empty & filter recovery, and explicit non-colour status badges; expanded [`tests/unit/exam-delivery.test.ts`](../../../tests/unit/exam-delivery.test.ts) (`14` tests; `20` test files, `232/232` passing); authored [`PHASE_10_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_10_ACCEPTANCE_AUDIT.md); and advanced roadmap tracking to Phase 11 (`P11-01` ready).
- **Objective:** Complete Phase 10 by hardening candidate runner disconnect/reconnect, timer expiry, section transition, and practice/revision feedback recovery and edge-case tests, authoring `docs/progress/PHASE_10_ACCEPTANCE_AUDIT.md`, and advancing active roadmap tracking to Phase 11 (`P11-01` Evaluation Engine, Scorecards, Rankings & Analytics Core Contracts).
- **Dependencies:** `P10-02`.
- **Acceptance Criteria:**
  1. Expanded API/UI resilience tests pass cleanly with zero regressions across prior phases.
  2. `docs/progress/PHASE_10_ACCEPTANCE_AUDIT.md` records complete automated and manual verification evidence.
  3. Roadmap transitions cleanly to Phase 11 (`P11-01` ready).
