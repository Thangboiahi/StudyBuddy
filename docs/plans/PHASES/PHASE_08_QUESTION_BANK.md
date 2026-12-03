# Phase 8 — Question Bank and Authoring

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§14.7–§14.8, §19.4, §42 Phase 8), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (P8-01–P8-03; Pending GitHub UI Push & Owner Spot-Check)`

## Phase Objective

Deliver Phase 8 Question Bank and Authoring (`MASTER_BLUEPRINT.md` §14.7–§14.8, §19.4, §42 Phase 8): reusable personal, institutional, community, and verified Question Banks; an extensible 15-type Question Engine registry spanning objective, descriptive, case-study, and media questions; strict provenance and Principle 15 anti-auto-verification rules; versioned revisions that preserve point-in-time `ImmutableQuestionSnapshot` records for future published tests; Prompt Studio / JSON draft intake without auto-publishing; and authoring/import API routes and `/app/question-bank` UI.

## Entry Gate Prerequisites

- [x] Phase 7 (`P7-01`–`P7-03`) complete locally ([`../../progress/PHASE_07_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_07_ACCEPTANCE_AUDIT.md)).
- [x] Phase 4 (`P4-01`–`P4-03`) and Phase 5 (`P5-01`–`P5-03`) complete locally.
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P8-01` — Question Bank & Extensible Question Engine Core Contracts
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `server-only` [`src/server/question-bank/`](../../../src/server/question-bank/question-bank-service.ts) (`types.ts`, `memory-question-bank-repository.ts`, fail-closed `firestore-question-bank-repository.ts` targeting `questionBanks` and `questions`, and `question-bank-service.ts`), redacted Question Bank audit events in [`src/server/audit/types.ts`](../../../src/server/audit/types.ts), updated [`DATA_MODEL.md`](../../architecture/DATA_MODEL.md), and added [`tests/unit/question-bank.test.ts`](../../../tests/unit/question-bank.test.ts).
- **Objective:** Establish `server-only` Question Bank & Extensible Question Engine domain contracts (`QUESTION_TYPE_REGISTRY` covering 15 objective/descriptive/case-study/media question types, all 4 scopes `personal` / `institution` / `community` / `verified`, Principle 15 `normalizeQuestionVerificationStatus`, `buildImmutableQuestionSnapshot` frozen snapshots preserved across `reviseQuestionEntry`, Prompt Studio draft intake via `importQuestionDraftFromPromptStudio` without auto-publishing tests, and cross-user/tenant/entitlement access boundaries).
- **Dependencies:** Phases 4, 5, and 7.
- **Acceptance Criteria:**
  1. `QuestionBankScope` enforces `tenantId` rules (`institution` requires non-empty `tenantId`; `personal` forbids `tenantId`) and `QUESTION_TYPE_REGISTRY` covers all 15 `QuestionTypeKind` types with default/allowed evaluation methods and structural validation.
  2. `reviseQuestionEntry` increments `versionNumber` while previously captured `buildImmutableQuestionSnapshot` objects remain completely unchanged and deep-frozen.
  3. `importQuestionDraftFromPromptStudio` stages `imported_unverified` questions without auto-publishing tests or auto-granting `officially_verified`, cross-user/cross-tenant access is denied (`QUESTION_BANK_ACCESS_DENIED`), central `EntitlementService` grants are honored, and `FirestoreQuestionBankRepository` fails closed (`PERSISTENCE_NOT_CONFIGURED`) when unconfigured.

### `P8-02` — Question Bank API Routes & `/app/question-bank` Authoring & Import UI
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented fail-closed, authenticated, CSRF-protected, Zod-validated API routes under [`src/app/api/workspace/question-bank/`](../../../src/app/api/workspace/question-bank/_helpers.ts) ([`banks/route.ts`](../../../src/app/api/workspace/question-bank/banks/route.ts), [`questions/route.ts`](../../../src/app/api/workspace/question-bank/questions/route.ts)), delivered client-safe [`questionBankClientTypes.ts`](../../../src/components/workspace/questionBankClientTypes.ts) and responsive [`QuestionBankView`](../../../src/components/workspace/QuestionBankView.tsx) at [`/app/question-bank`](../../../src/app/%28app%29/app/question-bank/page.tsx), wired into [`AppShell`](../../../src/components/layout/AppShell.tsx) and [`LearnerDashboardView`](../../../src/components/workspace/LearnerDashboardView.tsx), and expanded [`tests/unit/question-bank.test.ts`](../../../tests/unit/question-bank.test.ts) (`12` tests; `18` test files, `200/200` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated API routes (`/api/workspace/question-bank/banks`, `/api/workspace/question-bank/questions`), build an interactive `/app/question-bank` UI (bank switcher across scopes, rich-text/media question editor across all 15 extensible types, filterable question catalogue, Prompt Studio draft batch import without auto-publish, and versioned revision preview) wired into `AppShell` and `/app`, and add unit/API/SSR integration tests.
- **Dependencies:** `P8-01`.
- **Acceptance Criteria:**
  1. API endpoints enforce `401`/`403` CSRF, Zod `400` validation, cross-user/tenant non-leaking `404`/`403`, fail-closed `503` when persistence is unconfigured, and `Cache-Control: no-store`.
  2. `/app/question-bank` components use semantic CSS tokens only (zero `#hex`), preserve zero `@/server/` client imports, and surface loading/empty/error/offline resilience states.
  3. Vitest unit/API/SSR tests, lint, strict type-check, and production build pass cleanly.

### `P8-03` — Phase 8 Resilience Tests & Phase 8 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Hardened [`QuestionBankView`](../../../src/components/workspace/QuestionBankView.tsx) with non-destructive `"Retry loading questions"`, `"Create Question Bank"`, `"Load sample draft"`, `"Reset filters"`, and inline dismissible `questionActionError`/`importActionError` alerts preserving user draft inputs; expanded [`tests/unit/question-bank.test.ts`](../../../tests/unit/question-bank.test.ts) (`16` tests; `18` test files, `204/204` passing); authored [`PHASE_08_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_08_ACCEPTANCE_AUDIT.md); and advanced roadmap tracking to Phase 9 (`P9-01` ready).
- **Objective:** Complete Phase 8 by hardening question authoring/import recovery and snapshot/filter edge-case tests, authoring `docs/progress/PHASE_08_ACCEPTANCE_AUDIT.md`, and advancing active roadmap tracking to Phase 9 (`P9-01` Test Builder and Assessment Configuration).
- **Dependencies:** `P8-02`.
- **Acceptance Criteria:**
  1. Expanded API/UI resilience tests pass cleanly with zero regressions across prior phases.
  2. [`docs/progress/PHASE_08_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_08_ACCEPTANCE_AUDIT.md) records complete automated and manual verification evidence.
  3. Roadmap transitions cleanly to Phase 9 (`P9-01` ready).
