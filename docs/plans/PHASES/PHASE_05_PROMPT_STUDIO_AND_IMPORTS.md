# Phase 5 — Prompt Studio and JSON Import Centre

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§3.10, §3.15, §19.1–§19.7, §42 Phase 5), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../schemas/README.md`](../../schemas/README.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY` (`2026-12-01`, `P5-01`–`P5-03` verified locally; see [`../../progress/PHASE_05_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_05_ACCEPTANCE_AUDIT.md) — Pending AI Studio GitHub UI Push & Owner Spot-Check)

## Phase Objective

Deliver Study Buddy's zero-credit External-AI Prompt Studio and JSON Import Centre (`MASTER_BLUEPRINT.md` §19): enabling learners, educators, and creators to generate structured prompts for external AI tools (consuming **zero** Study Buddy AI inference credits), validate pasted or uploaded JSON payloads against versioned contracts (`v1.0.0`) with field-level reports and unknown-field preservation, inspect draft previews, and approve safe draft-only imports without auto-publishing or silently scheduling calendars.

## Entry Gate Prerequisites

- [x] Phase 4 (`P4-01`–`P4-03`) complete locally on `phase/04-syllabus-and-resources` ([`../../progress/PHASE_04_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_04_ACCEPTANCE_AUDIT.md)).
- [x] Phase 3 (`P3-01`–`P3-03`) complete locally on `phase/03-learner-workspace` ([`../../progress/PHASE_03_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_03_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P5-01` — Core Contracts, Versioned Schemas & Zero-Credit External AI Workflow
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Authored [`../../schemas/README.md`](../../schemas/README.md) and 4 versioned `schema_version: "1.0.0"` JSON Schemas (`syllabus`, `book_syllabus_mapping`, `resource_manifest`, `study_plan`), implemented `server-only` `src/server/prompt-studio/*` (`types.ts`, `prompt-builder.ts`, `import-pipeline.ts`, `memory-import-repository.ts`, fail-closed `firestore-import-repository.ts`, `import-service.ts`), and added [`../../../tests/unit/prompt-studio-and-import.test.ts`](../../../tests/unit/prompt-studio-and-import.test.ts).
- **Objective:** Establish versioned JSON Schema contracts under `docs/schemas/`, implement the zero-credit external-AI prompt generator (`creditsConsumed: 0`, all 8 Master Blueprint §19.3 sections & provenance/no-fabrication rules), and implement the multi-stage validation + preview + draft-only import pipeline (`syntax -> schema_version -> fields -> references -> duplicates -> business_rules -> preview -> approval`) preserving unknown fields in `rawInputSnapshot` & `unsupportedFields`.
- **Dependencies:** Phase 4 (`P4-03`).
- **Acceptance Criteria:**
  1. Zero-credit prompt builder consumes `0` Study Buddy AI inference credits and supports all 7 task kinds with provenance/uncertainty and batching rules.
  2. Multi-stage pipeline validates syntax, schema version (`"1.0.0"`), required fields, references/base64 guards, duplicates, and business rules (`study_plan` draft-only & `auto_schedule: false`; Principle 15 anti-auto-verification), preserving unknown fields as non-fatal warnings.
  3. Staging and approval enforce owner/tenant isolation, idempotency, validity gates, and fail-closed Firestore behavior.

### `P5-02` — Prompt Studio & Import Centre API Routes, UI & Printable/Downloadable Guidance Library
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Added fail-closed, CSRF-protected, Zod-validated [`/api/workspace/prompt-studio`](../../../src/app/api/workspace/prompt-studio/route.ts) (`GET`/`POST`, `creditsConsumed: 0`, `zeroCreditExternalAi: true`) and [`/api/workspace/imports`](../../../src/app/api/workspace/imports/route.ts) (`GET`/`POST` `stage`/`approve`, cross-user non-leaking `404`), delivered interactive [`/app/prompt-studio`](../../../src/app/%28app%29/app/prompt-studio/page.tsx) (`PromptStudioView` + printable/downloadable 6-guide Guidance Library) and [`/app/imports`](../../../src/app/%28app%29/app/imports/page.tsx) (`ImportCentreView` + paste/`.json` upload + report viewer + explicit draft approval), wired into `AppShell` and `/app`, and expanded [`tests/unit/prompt-studio-and-import.test.ts`](../../../tests/unit/prompt-studio-and-import.test.ts) (`15` tests).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated API routes under `/api/workspace/prompt-studio` and `/api/workspace/imports`, build responsive `/app/prompt-studio` (prompt generator, copy-to-clipboard, batch continuation, downloadable/printable external-AI usage checklist & schema cards) and `/app/imports` (paste/upload `.json`, multi-stage validation report, unknown-field review, draft preview, explicit approval trigger) wired into `AppShell` and `/app`, and add API/UI unit tests.
- **Dependencies:** `P5-01`.
- **Acceptance Criteria:**
  1. API routes enforce fail-closed auth (`401`/`403`), CSRF/origin protection, Zod validation (`400`), fail-closed `503`, and `Cache-Control: no-store`.
  2. `/app/prompt-studio` and `/app/imports` use semantic CSS tokens only (zero `#hex`), preserve full responsive usability (`320px+`), and cover loading/empty/error/offline states.
  3. Guidance templates and printable checklists clearly communicate zero credit usage and manual review expectations.

### `P5-03` — Import-to-Workspace Draft Materialisation, Error Recovery & Phase 5 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Added `materializeApprovedImportDraft` in `src/server/prompt-studio/import-service.ts`, wired `action: "materialize"` into [`/api/workspace/imports`](../../../src/app/api/workspace/imports/route.ts) and [`ImportCentreView`](../../../src/components/workspace/ImportCentreView.tsx) (plus `"Load snapshot to fix"` recovery), emitted redacted `import.draft.materialized` audit events, expanded [`tests/unit/prompt-studio-and-import.test.ts`](../../../tests/unit/prompt-studio-and-import.test.ts) (`17` tests; `15` test files, `167/167` passing), and authored [`../../progress/PHASE_05_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_05_ACCEPTANCE_AUDIT.md).
- **Objective:** Connect approved draft import jobs to safe draft-only creation/linking in Syllabus & Resource repositories (never auto-publishing or auto-scheduling), expand round-trip validation/error-recovery tests, author `docs/progress/PHASE_05_ACCEPTANCE_AUDIT.md`, and advance roadmap tracking to Phase 6 (`P6-01` Learning Planner MVP ready).
- **Dependencies:** `P5-02`.
- **Acceptance Criteria:**
  1. Approved `syllabus` and `resource_manifest` drafts materialize cleanly as drafts/private resources without altering `officially_verified` provenance or granting implicit entitlements (`ADR-0009`).
  2. Phase 5 Acceptance Audit records complete automated & manual check evidence.
  3. Roadmap transitions to Phase 6 (`P6-01` ready).
