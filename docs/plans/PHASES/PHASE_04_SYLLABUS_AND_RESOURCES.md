# Phase 4 — Syllabus and Resource Foundations

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§13.3–§13.4, §42 Phase 4), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`](../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY — P4-01–P4-03` (`2026-12-01`, Pending Owner GitHub UI Push & Spot-Check; Phase 5 `P5-01` Ready)

## Phase Objective

Deliver the flexible syllabus hierarchy and versioning engine (`Syllabus → Subject → Unit → Topic → Subtopic → LearningObjective`), source/provenance and verification lifecycle (guarding against auto-labelling AI or imported content as official without authorized evidence per Principle 15), reusable Resource Library and topic mapping foundations (preventing duplicate files per plan), and central entitlement enforcement (`ADR-0009` non-transitivity), plus management APIs and responsive user interfaces (`/app/syllabus`, `/app/resources`).

## Entry Gate Prerequisites

- [x] Phase 3 (`P3-01`–`P3-03`) complete locally on `phase/03-learner-workspace` ([`../../progress/PHASE_03_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_03_ACCEPTANCE_AUDIT.md)).
- [x] Phase 2 (`P2-01`–`P2-06`) complete locally on `phase/02-identity-and-security` ([`../../progress/PHASE_02_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_02_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P4-01` — Syllabus Hierarchy, Provenance & Resource Library Core
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `src/server/syllabus-resources/` (`types.ts`, `memory-syllabus-resource-repository.ts`, fail-closed `firestore-syllabus-resource-repository.ts`, `syllabus-resource-service.ts`) and `tests/unit/syllabus-and-resources.test.ts` (18 tests; 14 test files, 141/141 total tests passing).
- **Objective:** Implement `server-only` syllabus & resource library domain models, in-memory and fail-closed Firestore repositories, and service contracts (`Syllabus → Subject → Unit → Topic → Subtopic → LearningObjective` hierarchy, source/version/provenance/verification lifecycle without auto-labelling AI output as official, and reusable topic-mapped resources with explicit visibility/access metadata and strict non-transitivity via `EntitlementService`).
- **Dependencies:** Phase 2 (`P2-05`), Phase 3 (`P3-03`).
- **Verification:** `npm run lint`, `npm run typecheck`, `npm test`, `NODE_ENV=production npm run build`, zero-hex check, relative Markdown link check.

### `P4-02` — Syllabus & Resource Library API Routes and Management UI
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Exposed fail-closed, CSRF-protected, Zod-validated `/api/workspace/syllabus` (`GET`/`POST` create + immutable version bump) and `/api/workspace/resources` (`GET` with `ADR-0009` evaluated access / `POST` create + topic mapping without duplication), built `/app/syllabus` (`SyllabusManagerView`) and `/app/resources` (`ResourceLibraryView`) with zero `#hex` tokens, wired into `AppShell` (`buildLearnerWorkspaceNav`) and `/app` (`LearnerDashboardView`), and expanded `tests/unit/syllabus-and-resources.test.ts` (24 tests; 14 test files, 147/147 total tests passing).
- **Objective:** Expose authenticated, CSRF-protected, Zod-validated API routes under `/api/workspace/syllabus` and `/api/workspace/resources`, and deliver interactive management interfaces under `/app/syllabus` and `/app/resources` wired into `AppShell` with full state resilience (`loading`, `empty`, `error`, `offline`), topic search, filtering, and provenance badges.
- **Dependencies:** `P4-01`.
- **Acceptance Criteria:**
  1. Syllabus & Resource API routes enforce authentication, CSRF validation, input validation, and `Cache-Control: no-store`.
  2. `/app/syllabus` and `/app/resources` render cleanly with semantic CSS tokens only (zero `#hex`), responsive layouts, and empty/error states.
  3. Lint, typecheck, tests, and production Next.js build all pass.

### `P4-03` — Topic-Resource Mapping, Search/Filter Resilience & Phase 4 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Added multi-level hierarchy/mapping search and `"Reset filters"` resilience across `SyllabusManagerView` and `ResourceLibraryView`, canonical multi-topic/multi-syllabus resource mapping UI & API integration tests (`tests/unit/syllabus-and-resources.test.ts` 27 tests; 14 test files, 150/150 total tests passing), authored [`../../progress/PHASE_04_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_04_ACCEPTANCE_AUDIT.md), and transitioned roadmap tracking to Phase 5 (`P5-01` ready).
- **Objective:** Verify cross-syllabus topic-resource mapping edge cases, search/filter resilience, export-ready data structures for Phase 5 prompt/JSON import workflows, and author the Phase 4 acceptance audit (`PHASE_04_ACCEPTANCE_AUDIT.md`).
- **Dependencies:** `P4-02`.
- **Acceptance Criteria:**
  1. Topic-to-resource mapping updates maintain non-transitivity and preserve source history.
  2. Phase 4 Acceptance Audit records verified automated and manual check evidence.
  3. Roadmap transitions to Phase 5 (`P5-01` ready).
