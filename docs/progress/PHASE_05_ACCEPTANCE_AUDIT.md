# Phase 5 — Prompt Studio and JSON Import Centre Acceptance Audit

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Audit Date:** 1 December 2026 (`P5-03`)  
**Branch:** `phase/04-syllabus-and-resources` (workspace synced ahead of GitHub UI push)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§3.10, §3.15, §19.1–§19.7, Principle 15, §42 Phase 5), [`../schemas/README.md`](../schemas/README.md), [`../architecture/DATA_MODEL.md`](../architecture/DATA_MODEL.md), [`../plans/PHASES/PHASE_05_PROMPT_STUDIO_AND_IMPORTS.md`](../plans/PHASES/PHASE_05_PROMPT_STUDIO_AND_IMPORTS.md)

> **Truthfulness Policy:** Every control marked `PASS (Automated)` is backed by passing Vitest unit/integration tests, ESLint boundary rules, strict TypeScript type-checking, or production Next.js builds recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). Items requiring external cloud provisioning, owner GitHub UI sync, or manual browser spot-check remain explicitly marked `OPEN (Pre-Release Gate)` below.

## 1. Phase 5 Deliverable & Verification Matrix

| Phase 5 Deliverable | Status | Implementation & Verification Evidence |
|---|---|---|
| `P5-01` — Core Contracts, Versioned Schemas & Zero-Credit External AI Workflow | `PASS (Automated)` | Authored [`docs/schemas/README.md`](../schemas/README.md) and 4 JSON Schema `2020-12` contracts (`schema_version: "1.0.0"`, `additionalProperties: true`) for `syllabus`, `book_syllabus_mapping`, `resource_manifest`, and `study_plan` (draft-only); implemented `server-only` `src/server/prompt-studio/*` (`types.ts`, zero-credit `buildExternalAiPrompt` across all 7 `PromptTaskKind` modes with `creditsConsumed: 0`, multi-stage `validateImportPayload` across `syntax -> schema_version -> fields -> references -> duplicates -> business_rules`, `MemoryImportRepository`, fail-closed `FirestoreImportRepository`, and `import-service.ts`). |
| `P5-02` — Prompt Studio & Import Centre API Routes, Interactive UI & Guidance Library | `PASS (Automated)` | Implemented fail-closed, CSRF-protected, Zod-validated `/api/workspace/prompt-studio` (`GET`/`POST`, `creditsConsumed: 0`, `zeroCreditExternalAi: true`) and `/api/workspace/imports` (`GET`/`POST` `stage`/`approve`, institutional `403`, cross-user non-leaking `404`, `503` fail-closed persistence, `Cache-Control: no-store`); built client-safe `promptStudioClientTypes.ts` (zero `@/server/` imports), `/app/prompt-studio` (`PromptStudioView` + printable/downloadable 6-guide Guidance Library), and `/app/imports` (`ImportCentreView` + paste/`.json` upload + report viewer + `.json` download + explicit approval), wired into `AppShell` and `/app`. |
| `P5-03` — Import-to-Workspace Draft Materialisation, Error Recovery & Acceptance Audit | `PASS (Automated)` | Implemented `materializeApprovedImportDraft` in `src/server/prompt-studio/import-service.ts`, wired `action: "materialize"` into `/api/workspace/imports` and `ImportCentreView.tsx` (with snapshot reload error recovery and explicit confirmation stating drafts are NOT auto-published or auto-scheduled), persisted materialisation tracking in `MemoryImportRepository` / `FirestoreImportRepository`, emitted redacted `import.draft.materialized` audit events, and expanded `tests/unit/prompt-studio-and-import.test.ts` (`17` tests; `15` test files, `167/167` tests passing). |

## 2. Invariant & Safety Verification

1. **Zero-Credit External-AI Guarantee (`MASTER_BLUEPRINT.md` §3.10, §19):**
   - Prompt generation (`buildExternalAiPrompt`, `GET`/`POST /api/workspace/prompt-studio`) uses deterministic server templates with `creditsConsumed: 0` and `zeroCreditExternalAi: true`. Zero `@google/genai` or paid inference calls occur anywhere in Prompt Studio or JSON Import Centre.
2. **Draft-Only & No Auto-Schedule Guardrails (`MASTER_BLUEPRINT.md` §19.4, Principle 15):**
   - `validateImportPayload` rejects `study_plan` payloads where `status !== "draft"` (`STUDY_PLAN_MUST_BE_DRAFT`) or `auto_schedule === true` (`AUTO_SCHEDULE_FORBIDDEN`), rejects unverified `officially_verified` claims (`UNVERIFIED_OFFICIAL_CLAIM`), and rejects large embedded `data:` base64 payloads (`EMBEDDED_BASE64_DISALLOWED`).
   - `materializeApprovedImportDraft` enforces `workspaceScope: "personal"`, `ownerUserId`, `tenantId: null`:
     - `syllabus` materialises as a personal unverified draft (`ai_generated_unverified` or `imported_unverified`, `hasOfficialEvidence: false`, never `officially_verified`).
     - `resource_manifest` materialises each entry with forced `visibility: "private"` (never auto-published) and explicit unverified import provenance notes.
     - `study_plan` materialises ONLY a personal goal draft (`createLearnerGoal`) with `"manual scheduling only"` and creates **zero** `PersonalFocusItem` or `PersonalDeadlineItem` calendar records.
     - `book_syllabus_mapping` materialises a personal study note draft (`saveLearnerNote`).
   - Repeated materialisation calls for the same `jobId` replay idempotently without duplicating target drafts.
3. **Unknown-Field Preservation & Fail-Closed Boundaries (`ADR-0002`, `ADR-0004`):**
   - Unrecognized keys are preserved in `rawInputSnapshot` and surfaced in `unsupportedFields` (`UNSUPPORTED_FIELD_PRESERVED` warning) without dropping user data.
   - Cross-user `approve`/`materialize` attempts fail closed with `404 IMPORT_JOB_NOT_FOUND` (no resource-existence leak), unconfigured Firestore fails closed with `503 PERSISTENCE_NOT_CONFIGURED`, all routes return `Cache-Control: no-store`, and all client components contain zero `#hex` literals and zero `@/server/` imports.

## 3. Explicit Open Pre-Release Gates (Not Defects)

1. **Live Firebase Project Provisioning (Environment Gate):**
   - `importJobs/{jobId}`, `syllabuses/{syllabusId}`, `resources/{resourceId}`, and `users/{userId}/personal*` repositories run on deterministic in-memory adapters during automated tests and fail closed (`503 PERSISTENCE_NOT_CONFIGURED`) until Firebase Admin credentials are provisioned.
2. **Owner GitHub UI Push & Preview Spot-Check (Environment / Owner Gate):**
   - The recycled AI Studio sandbox container does not contain `.git` locally; all Phase 5 code, schemas, tests, and docs are verified in the workspace and ready for owner sync via AI Studio's **Push Changes** UI panel and preview spot-check (`KNOWN_ISSUES.md` #1).

## 4. Exit Determination

- **Phase 5 Exit Status:** **COMPLETE LOCALLY (`2026-12-01`, `P5-01`–`P5-03`, Pending GitHub UI Push & Owner Spot-Check)** — All Phase 5 schemas, zero-credit Prompt Studio, multi-stage JSON Import validation, API routes, `/app/prompt-studio` & `/app/imports` UI, personal draft materialisation, linting, strict TypeScript typechecking, Vitest tests (`15` files / `167` tests), zero-hex check, secret scan, relative Markdown links, and production Next.js builds pass cleanly.
- **Next Active Phase:** **Phase 6 — Study Buddy Learning Planner (SBLP) MVP (`P6-01` ready)**.
