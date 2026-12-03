# Phase 12 — Planner and Assessment Integration

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§4, §13, §14, §42 Phase 12), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`](../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md), [`../../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md`](../../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (2026-12-01, P12-01–P12-03; see ../../progress/PHASE_12_ACCEPTANCE_AUDIT.md — Phase 13 P13-01 READY NEXT)`

## Phase Objective

Deliver Phase 12 Planner–Assessment Integration (`MASTER_BLUEPRINT.md` §13, §14, §42 Phase 12): connect personal study schedule activities to published assessments/practice (`planActivityLinks/{linkId}`) while preserving strict `ADR-0009` entitlement non-transitivity; feed **released** assessment outcomes into measured topic mastery (`topicMasteryRecords/{recordId}`) tracked strictly separately from self-reported schedule coverage; idempotently capture Error Notebook entries and stage approval-gated `"pending"` `AdaptivePlanningProposal` weak-topic recovery suggestions without ever silently mutating a learner's personal schedule; and expose a unified Learning Loop & Progress API + `/app/progress` dashboard UI.

## Entry Gate Prerequisites

- [x] Phases 6–7 (`P6-01`–`P7-03`) Learning Planner, Calendar Sync, Error Notebook & Adaptive Planning complete locally ([`../../progress/PHASE_06_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_06_ACCEPTANCE_AUDIT.md), [`../../progress/PHASE_07_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_07_ACCEPTANCE_AUDIT.md)).
- [x] Phase 11 (`P11-01`–`P11-03`) Evaluation, Results, Rankings & Analytics complete locally ([`../../progress/PHASE_11_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_11_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P12-01` — Planner–Assessment Loop, Topic Mastery & Error Notebook Integration Core Contracts
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `server-only` [`src/server/learning-loop/`](../../../src/server/learning-loop/learning-loop-service.ts) (`types.ts`, `memory-learning-loop-repository.ts`, fail-closed `firestore-learning-loop-repository.ts` targeting `planActivityLinks/{linkId}` & `topicMasteryRecords/{recordId}`, and `learning-loop-service.ts`), added `learning_loop.activity_linked` & `learning_loop.evaluation_synced` audit event types in [`src/server/audit/types.ts`](../../../src/server/audit/types.ts), updated [`DATA_MODEL.md`](../../architecture/DATA_MODEL.md), and added [`tests/unit/planner-assessment-integration.test.ts`](../../../tests/unit/planner-assessment-integration.test.ts) (`5` tests; `22` test files, `249/249` passing).
- **Objective:** Implement `server-only` Planner–Assessment Integration core domain contracts, in-memory and fail-closed Firestore repositories, and service helpers connecting `PersonalPlanInstance` schedule activities to assessments/practice (`planActivityLinks`), feeding released assessment outcomes into measured `topicMasteryRecords` (strictly separate from self-reported schedule coverage), idempotently staging Error Notebook entries and approval-gated `AdaptivePlanningProposal` weak-topic recovery suggestions (never silently mutating schedules), and computing a unified `LearnerLearningLoopSummary` enforcing `ADR-0009` entitlement non-transitivity and zero pre-release leakage.
- **Dependencies:** Phases 6–7 (`P6-01`–`P7-03`) & Phase 11 (`P11-01`–`P11-03`).
- **Acceptance Criteria:**
  1. `server-only` `src/server/learning-loop/*` enforces `ADR-0009` entitlement non-transitivity on linking and dynamically re-checks entitlements in `buildLearnerLearningLoopSummary`.
  2. Unreleased evaluations are rejected (`EVALUATION_NOT_RELEASED`) on sync and omitted from `LearnerLearningLoopSummary` (zero pre-release leakage).
  3. Measured topic mastery stays strictly separate from self-reported schedule coverage; syncing released evaluations idempotently updates mastery, records Error Notebook items, and stages `"pending"` proposals without silently mutating `PersonalPlanInstance.items`.
  4. `tests/unit/planner-assessment-integration.test.ts` passes alongside all prior tests (`npm test`, `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`).

### `P12-02` — Planner–Assessment Integration API Routes & `/app/progress` Dashboard UI
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented fail-closed, authenticated, CSRF-protected, Zod-validated Learning Loop API routes ([`src/app/api/workspace/learning-loop/_helpers.ts`](../../../src/app/api/workspace/learning-loop/_helpers.ts), [`summary/route.ts`](../../../src/app/api/workspace/learning-loop/summary/route.ts), [`links/route.ts`](../../../src/app/api/workspace/learning-loop/links/route.ts), [`sync/route.ts`](../../../src/app/api/workspace/learning-loop/sync/route.ts)), delivered client-safe [`learningLoopClientTypes.ts`](../../../src/components/workspace/learningLoopClientTypes.ts) and responsive [`LearningProgressView.tsx`](../../../src/components/workspace/LearningProgressView.tsx) at [`/app/progress`](../../../src/app/%28app%29/app/progress/page.tsx) wired into [`AppShell.tsx`](../../../src/components/layout/AppShell.tsx) and [`LearnerDashboardView.tsx`](../../../src/components/workspace/LearnerDashboardView.tsx), and expanded [`tests/unit/planner-assessment-integration.test.ts`](../../../tests/unit/planner-assessment-integration.test.ts) (`8` tests) & [`tests/unit/learner-workspace.test.ts`](../../../tests/unit/learner-workspace.test.ts) (`22` test files, `252/252` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated Learning Loop API routes (`/api/workspace/learning-loop/summary`, `/api/workspace/learning-loop/links`, and `/api/workspace/learning-loop/sync`), build a responsive, client-safe `/app/progress` unified Coverage vs. Mastery, Linked Assessments, Weak Topics, Error Notebook & Approval-Gated Recovery Proposals UI wired into `AppShell` and `/app`, and add API/UI unit and integration tests.
- **Dependencies:** `P12-01`.
- **Acceptance Criteria:**
  1. API endpoints enforce `401`/`403` CSRF, Zod `400` validation, `ADR-0009` entitlement checks, pre-release zero-leakage gating (`409 EVALUATION_NOT_RELEASED`), non-leaking `404` cross-user isolation, fail-closed `503` when persistence is unconfigured, and `Cache-Control: no-store`.
  2. `/app/progress` dashboard uses semantic CSS tokens only (zero `#hex`), preserves zero `@/server/` client imports, clearly distinguishes self-reported schedule coverage from measured assessment mastery, and never silently mutates schedules.
  3. Vitest unit/API/SSR tests, lint, strict type-check, and production build pass cleanly.

### `P12-03` — Phase 12 Resilience Tests & Phase 12 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Hardened [`LearningProgressView.tsx`](../../../src/components/workspace/LearningProgressView.tsx) with non-colour coverage/mastery/entitlement/weak-topic/approval-gated badges, zero-data & filtered-empty `StateSurface` recovery paths, and draft-preserving dismissible/retryable inline error alerts; expanded [`tests/unit/planner-assessment-integration.test.ts`](../../../tests/unit/planner-assessment-integration.test.ts) (`12` tests; `22` test files, `256/256` passing); authored [`PHASE_12_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_12_ACCEPTANCE_AUDIT.md); and advanced roadmap tracking to Phase 13 (`P13-01` ready).
- **Objective:** Complete Phase 12 by hardening error/empty/filter recovery and input preservation in the `/app/progress` workspace UI, expanding `tests/unit/planner-assessment-integration.test.ts` with end-to-end resilience, entitlement revocation, zero-leakage, idempotency, and SSR recovery coverage, authoring `docs/progress/PHASE_12_ACCEPTANCE_AUDIT.md`, and advancing active roadmap tracking to Phase 13 (`P13-01` Community Sharing, Discovery & Marketplace Foundation Core Contracts).
- **Dependencies:** `P12-02`.
- **Acceptance Criteria:**
  1. Expanded API/UI resilience tests pass cleanly with zero regressions across prior phases.
  2. `docs/progress/PHASE_12_ACCEPTANCE_AUDIT.md` records complete automated and manual verification evidence.
  3. Roadmap transitions cleanly to Phase 13 (`P13-01` ready).
