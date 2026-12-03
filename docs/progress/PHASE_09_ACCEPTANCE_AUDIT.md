# Phase 9 — Test Builder & Assessment Configuration Acceptance Audit

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Audit Date:** 1 December 2026 (`P9-03`)  
**Branch:** `phase/04-syllabus-and-resources` (workspace synced ahead of GitHub UI push)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§14.1–§14.8, §14.12, §22.2, §42 Phase 9), [`../architecture/DATA_MODEL.md`](../architecture/DATA_MODEL.md), [`../plans/PHASES/PHASE_09_TEST_BUILDER.md`](../plans/PHASES/PHASE_09_TEST_BUILDER.md)

> **Truthfulness Policy:** Every control marked `PASS (Automated)` is backed by passing Vitest unit/integration tests, ESLint boundary rules, strict TypeScript type-checking, or production Next.js builds recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). Items requiring external cloud provisioning, owner GitHub UI sync, or manual browser spot-check remain explicitly marked `OPEN (Pre-Release Gate)` below.

## 1. Phase 9 Deliverable & Verification Matrix

| Phase 9 Deliverable | Status | Implementation & Verification Evidence |
|---|---|---|
| `P9-01` — Test Builder & Assessment Configuration Core Contracts & Immutable Published Snapshots | `PASS (Automated)` | Implemented `server-only` `src/server/assessments/*` (`TestDefinitionRecord` drafts across `personal`, `institution`, and `public` scopes enforcing `tenantId` rules; configurable `TestSectionConfig` & timing modes `overall`/`sectional`/`combined`; `MemoryAssessmentRepository`; fail-closed `FirestoreAssessmentRepository` targeting `tests` and `publishedTestSnapshots`; `publishTestVersion` freezing point-in-time `ImmutableQuestionSnapshot` + mark overrides into write-once `PublishedTestSnapshot`; `buildCandidateSafePreview` stripping answer keys/rubrics/explanations pre-release; and `checkTestAccessWithEntitlement` delegating to `EntitlementService` while separating discoverability from monetisation), redacted assessment audit events (`src/server/audit/types.ts`), and `tests/unit/test-builder.test.ts` (`5` initial tests). |
| `P9-02` — Test Builder API Routes & `/app/tests` Configuration, Preview & Publish UI | `PASS (Automated)` | Exposed fail-closed, authenticated, CSRF-protected, Zod-validated `/api/workspace/assessments/{tests,preview}` (`401`/`403` CSRF, active institutional tenant membership check, and unentitled paid preview denial/`400` validation/`404` non-leaking cross-user isolation/`503` unconfigured persistence/`200`/`201`, `Cache-Control: no-store`); delivered client-safe `testBuilderClientTypes.ts` and responsive `TestBuilderView.tsx` at `/app/tests` (`page.tsx`) wired into `AppShell` (`buildLearnerWorkspaceNav`) and `/app` (`LearnerDashboardView.tsx`) with zero `#hex` literals and zero `@/server/` client imports (`10` tests). |
| `P9-03` — Phase 9 Resilience Tests, Recovery Hardening & Acceptance Audit | `PASS (Automated)` | Hardened `TestBuilderView.tsx` with non-destructive `"Retry refresh"` and `"Retry preview"` error recovery, dismissible inline `createActionError` and `editorActionError` alerts that preserve unsaved draft configuration and section edits, `"Create Test Draft"` / `"Reset filters"` / `/app/question-bank` empty & filter-recovery states, and explicit non-colour `Discoverability:` vs. `Monetisation:` badges; expanded `tests/unit/test-builder.test.ts` (`14` tests; `19` test files, `218/218` passing) covering multi-version (`v1 -> v2 -> v3`) byte-for-byte snapshot immutability across source Question Bank revisions and draft updates, zero pre-release leakage across objective MCQ, numerical range, descriptive rubric, and explanation-slot media, the full `ADR-0009` entitlement & non-transitivity matrix (`public_discoverable` + `free` vs. `paid` with `"study_plan"` non-transitivity), fail-closed `503` across endpoints, and SSR zero-tests/zero-banks/error-recovery rendering. |

## 2. Invariant & Safety Verification

1. **Immutable Published Test Snapshots (`MASTER_BLUEPRINT.md` §4, §14.8):**
   - `publishTestVersion` resolves every referenced Question Bank question into a deep-frozen `ImmutableQuestionSnapshot` alongside section timers, shuffle rules, mark overrides, and rubrics inside an append-only `PublishedTestSnapshot`.
   - Subsequent edits to source Question Bank items (`reviseQuestionEntry`) or draft `TestDefinitionRecord` properties/sections (`updateTestDraft` / `POST /api/workspace/assessments/tests` `action: "update"`) never mutate previously published snapshots (`v1`, `v2`, `v3` verified byte-for-byte identical after later edits).
2. **Zero Pre-Release Answer Key, Rubric & Explanation Leakage (`MASTER_BLUEPRINT.md` §7, §14.12):**
   - `buildCandidateSafePreview` and `GET /api/workspace/assessments/preview?snapshotId=...` strip `isCorrect`, `answerKeySummary`, `acceptedAnswers`, `numericalRange`, `rubricText`, `rubricSummary`, `explanationRichText`, and explanation-slot media attachments across objective, numerical, and descriptive question types.
3. **Discoverability vs. Entitlement Separation & Fail-Closed Boundaries (`ADR-0002`, `ADR-0004`, `ADR-0007`, `ADR-0009`, `ADR-0010`):**
   - `mapTestToEntitlementVisibility` and `checkTestAccessWithEntitlement` enforce that `public_discoverable` + `paid` tests remain locked (`403`) to unentitled users even if they hold an entitlement for another resource type (`"study_plan"` non-transitivity), unlocking only for `free` tests or explicit `"test"` grants.
   - Client modules (`TestBuilderView.tsx`, `testBuilderClientTypes.ts`) contain zero `#hex` literals and zero `@/server/` imports.

## 3. Explicit Open Pre-Release Gates (Not Defects)

1. **Live Firebase Project Credentials (`KI-001` Environment Gate):**
   - `tests` and `publishedTestSnapshots` run on deterministic in-memory adapters during automated tests and fail closed (`503 PERSISTENCE_NOT_CONFIGURED`) in production paths until live Firebase Admin credentials are attached.
2. **Owner GitHub UI Push & Preview Spot-Check (Environment / Owner Gate):**
   - The recycled AI Studio sandbox container does not contain `.git` locally; all Phase 9 code, API routes, `/app/tests` UI, tests, and docs are verified in the workspace and ready for owner sync via AI Studio's **Push Changes** UI panel and preview spot-check (`KNOWN_ISSUES.md` #1).

## 4. Exit Determination

- **Phase 9 Exit Status:** **COMPLETE LOCALLY (`2026-12-01`, `P9-01`–`P9-03`, Pending GitHub UI Push & Owner Spot-Check)** — All Phase 9 Test Builder & Assessment Configuration contracts, immutable published snapshot workflows, candidate-safe preview endpoints, `/app/tests` UI, resilience/recovery polish, linting, strict TypeScript typechecking, Vitest tests (`19` files / `218` tests), zero-hex check, secret scan, relative Markdown links, and production Next.js builds pass cleanly.
- **Next Active Phase:** **Phase 10 — Examination Delivery, Practice, and Revision Modes (`P10-01` Examination Delivery, Waiting Lobby, Server-Authoritative Timer & Attempt Lifecycle Core Contracts ready)**.
