# Phase 8 — Question Bank & Extensible Question Engine Acceptance Audit

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Audit Date:** 1 December 2026 (`P8-03`)  
**Branch:** `phase/04-syllabus-and-resources` (workspace synced ahead of GitHub UI push)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§14.7–§14.8, §19.4, §42 Phase 8), [`../architecture/DATA_MODEL.md`](../architecture/DATA_MODEL.md), [`../plans/PHASES/PHASE_08_QUESTION_BANK.md`](../plans/PHASES/PHASE_08_QUESTION_BANK.md)

> **Truthfulness Policy:** Every control marked `PASS (Automated)` is backed by passing Vitest unit/integration tests, ESLint boundary rules, strict TypeScript type-checking, or production Next.js builds recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). Items requiring external cloud provisioning, owner GitHub UI sync, or manual browser spot-check remain explicitly marked `OPEN (Pre-Release Gate)` below.

## 1. Phase 8 Deliverable & Verification Matrix

| Phase 8 Deliverable | Status | Implementation & Verification Evidence |
|---|---|---|
| `P8-01` — Question Bank & Extensible Question Engine Core Contracts | `PASS (Automated)` | Implemented `server-only` `src/server/question-bank/*` (`QUESTION_TYPE_REGISTRY` covering all 15 extensible objective, descriptive, case-study, and media question types with default/allowed evaluation methods; 4-scope `QuestionBankRecord` enforcing `tenantId` invariants across `personal`, `institution`, `community`, and `verified`; Principle 15 `normalizeQuestionVerificationStatus`; `InMemoryQuestionBankRepository`; fail-closed `FirestoreQuestionBankRepository` targeting `questionBanks` and `questions`; `buildImmutableQuestionSnapshot` + `reviseQuestionEntry` preserving prior snapshots deeply frozen; `importQuestionDraftFromPromptStudio` staging `imported_unverified` questions without auto-publishing tests; and cross-user/tenant + `ADR-0009` entitlement isolation), redacted audit events (`src/server/audit/types.ts`), and `tests/unit/question-bank.test.ts` (`7` initial tests). |
| `P8-02` — Question Bank API Routes & `/app/question-bank` Authoring & Import UI | `PASS (Automated)` | Exposed fail-closed, authenticated, CSRF-protected, Zod-validated `/api/workspace/question-bank/{banks,questions}` (`401`/`403` CSRF & active institutional tenant membership enforcement/`400`/`404` non-leaking cross-user isolation/`503` unconfigured persistence/`200`/`201`, `Cache-Control: no-store`); delivered client-safe `questionBankClientTypes.ts` and responsive `QuestionBankView.tsx` at `/app/question-bank` (`page.tsx`) wired into `AppShell` (`buildLearnerWorkspaceNav`) and `/app` (`LearnerDashboardView.tsx`) with zero `#hex` literals and zero `@/server/` client imports (`12` tests). |
| `P8-03` — Phase 8 Resilience Tests, Recovery Hardening & Acceptance Audit | `PASS (Automated)` | Hardened `QuestionBankView.tsx` with non-destructive `"Retry loading questions"` error recovery, `"Create Question Bank"` / `"Load sample draft"` / `"Reset filters"` empty & filter-recovery actions, and inline dismissible `questionActionError` / `importActionError` alerts that preserve in-progress question drafts and pasted Prompt Studio JSON; expanded `tests/unit/question-bank.test.ts` (`16` tests; `18` test files, `204/204` passing) covering multi-revision (`v1 -> v2 -> v3`) byte-for-byte snapshot immutability across objective, descriptive, case-study, and media types, draft-import malformed/invalid-type error recovery + Principle 15 downgrade (`autoPublished: false`, `creditsConsumed: 0`), cross-user `404` and unconfigured `503` across all endpoints, and SSR filtered-empty/empty-bank/error-recovery rendering. |

## 2. Invariant & Safety Verification

1. **Extensible 15-Type Question Engine & Immutable Published-Test Snapshots (`MASTER_BLUEPRINT.md` §14.7–§14.8):**
   - `QUESTION_TYPE_REGISTRY` validates all 15 extensible types across `objective` (`single_choice_mcq`, `multiple_choice_mcq`, `true_false`, `numerical`, `assertion_reason`, `matching`, `ordering`, `fill_in_blanks`), `descriptive` (`short_answer`, `long_answer`, `essay`, `derivation`), `case_study` (`case_study`, `passage_based`), and `media` (`media_question`).
   - `buildImmutableQuestionSnapshot` deep-clones and deep-freezes question records so subsequent `reviseQuestionEntry` mutations (`v1 -> v2 -> v3`) increment `versionNumber` on the live question while earlier captured snapshots remain byte-for-byte unchanged for future published tests.
2. **Principle 15 Provenance & Zero-Credit Draft Import Without Auto-Publish (`MASTER_BLUEPRINT.md` §14.8, §19.4):**
   - `normalizeQuestionVerificationStatus` and `importQuestionDraftFromPromptStudio` prevent user-authored or external-AI-imported questions from self-asserting `officially_verified` status without curator evidence, staging imported batches as `imported_unverified` with `autoPublished: false` and `creditsConsumed: 0`.
3. **Fail-Closed Access, Tenancy, Entitlements & Client Boundaries (`ADR-0002`, `ADR-0004`, `ADR-0007`, `ADR-0009`, `ADR-0010`):**
   - All `/api/workspace/question-bank/{banks,questions}` endpoints enforce session authentication (`401`), CSRF/origin validation (`403`), active institutional tenant membership (`403`), strict Zod validation (`400`), non-leaking cross-user `404`, unconfigured Firestore fail-closed `503`, and `Cache-Control: no-store`.
   - Client modules (`QuestionBankView.tsx`, `questionBankClientTypes.ts`) contain zero `#hex` literals and zero `@/server/` imports.

## 3. Explicit Open Pre-Release Gates (Not Defects)

1. **Live Firebase Project Credentials (`KI-001` Environment Gate):**
   - `questionBanks` and `questions` run on deterministic in-memory adapters during automated tests and fail closed (`503 PERSISTENCE_NOT_CONFIGURED`) in production paths until live Firebase Admin credentials are attached.
2. **Owner GitHub UI Push & Preview Spot-Check (Environment / Owner Gate):**
   - The recycled AI Studio sandbox container does not contain `.git` locally; all Phase 8 code, API routes, `/app/question-bank` UI, tests, and docs are verified in the workspace and ready for owner sync via AI Studio's **Push Changes** UI panel and preview spot-check (`KNOWN_ISSUES.md` #1).

## 4. Exit Determination

- **Phase 8 Exit Status:** **COMPLETE LOCALLY (`2026-12-01`, `P8-01`–`P8-03`, Pending GitHub UI Push & Owner Spot-Check)** — All Phase 8 Question Bank & Extensible Question Engine contracts, API routes, `/app/question-bank` authoring & import UI, resilience/recovery polish, linting, strict TypeScript typechecking, Vitest tests (`18` files / `204` tests), zero-hex check, secret scan, relative Markdown links, and production Next.js builds pass cleanly.
- **Next Active Phase:** **Phase 9 — Test Builder and Assessment Configuration (`P9-01` Test Builder & Assessment Configuration Core Contracts ready)**.
