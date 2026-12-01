# Phase 3 — Universal Learner Shell and Personal Workspace

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 28 November 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§12.1–§12.2, §42 Phase 3), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../architecture/IDENTITY_AND_AUTHORIZATION.md`](../../architecture/IDENTITY_AND_AUTHORIZATION.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `IN PROGRESS` (`phase/03-learner-workspace`) — `P3-01` (`660724d`) & `P3-02` Complete Locally (`2026-11-28`); `P3-03` Next

## Phase Objective

Deliver the responsive universal learner dashboard, personal workspace data models and repositories (`workspaceScope: "personal"`, `ownerUserId`), dedicated personal sub-views (`/app/goals`, `/app/bookmarks`, `/app/history`), personal preferences/notification controls, and full state resilience (`loading`, `empty`, `error`, `denied`, `offline`) so an authenticated learner can use the coherent Study Buddy application shell without requiring any school or institution membership.

## Entry Gate Prerequisites

- [x] Phase 2 (`P2-01`–`P2-06`) complete locally on `phase/02-identity-and-security` (Owner Phase 2 exit & GitHub UI push tracked alongside Phase 3).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P3-01` — Universal Learner Dashboard, Personal Workspace Repository & API Routes
- **Status:** **COMPLETE LOCALLY (`660724d` on `phase/03-learner-workspace`)** — Implemented `src/server/learner-workspace/` (`types.ts`, `MemoryLearnerWorkspaceRepository`, fail-closed `FirestoreLearnerWorkspaceRepository`, `learner-workspace-service.ts`), `/api/workspace/learner/{dashboard,focus,goals}`, `LearnerDashboardView` on `/app`, and `tests/unit/learner-workspace.test.ts`.
- **Objective:** Implement the personal learner workspace data contract & repositories (`workspaceScope: "personal"`, `ownerUserId`, never conflating `tenantId`), build a responsive universal learner dashboard on `/app` (today's learning focus, active personal goals, upcoming deadlines/checkpoints, recent activity, workspace/platform quick links, and personal-vs-institutional separation notice), and support full loading, empty, error, denied, and offline states.
- **Dependencies:** Phase 2 (`P2-06`).
- **Verification:** `npm run lint`, `npm run typecheck`, `npm test`, `NODE_ENV=production npm run build`, zero-hex grep, relative Markdown link check.

### `P3-02` — Personal Goals Management, Bookmarks & Practice History Sub-Views
- **Status:** **COMPLETE LOCALLY (`phase/03-learner-workspace`)** — Extended `src/server/learner-workspace/` (`PersonalBookmark`, `PersonalPracticeSession`, `listGoals`/`updateGoal`/`deleteGoal`, `listBookmarks`/`addBookmark`/`removeBookmark`, `listPracticeHistory` under `users/{userId}/personalGoals`, `personalBookmarks`, `personalPracticeHistory`), added `GET`/`PATCH`/`DELETE` `/api/workspace/learner/goals`, `GET`/`POST`/`DELETE` `/api/workspace/learner/bookmarks`, `GET` `/api/workspace/learner/history`, wired `buildLearnerWorkspaceNav` (`workspaceMode="learner"`) in `AppShell` + `(app)/layout.tsx`, delivered `/app/goals` (`LearnerGoalsView`), `/app/bookmarks` (`LearnerBookmarksView`), and `/app/history` (`LearnerHistoryView`), linked from `/app`, and expanded `tests/unit/learner-workspace.test.ts`.
- **Objective:** Extend the `server-only` personal learner workspace domain, repositories, and fail-closed APIs to support personal goals CRUD/progress updates, personal bookmarks, and personal practice history, and deliver dedicated sub-views under `/app/goals`, `/app/bookmarks`, and `/app/history` cleanly wired into `AppShell` navigation.
- **Dependencies:** `P3-01`.
- **Acceptance Criteria:**
  1. Goals CRUD/progress updates, bookmarks add/remove/filter, and practice history retrieval enforce strict `ownerUserId` & `workspaceScope: "personal"` isolation, `401`/`403`/`400`/`404`/`503` guardrails, and `Cache-Control: no-store`.
  2. `/app/goals`, `/app/bookmarks`, and `/app/history` render cleanly with semantic CSS tokens only (zero `#hex`), responsive layout, empty/error states, and links from `/app`.
  3. Lint, strict TypeScript check, Vitest unit & integration tests, production Next.js build, zero-hex grep, Markdown link check, and secret scan all pass.

### `P3-03` — Personal Preferences, Notification Controls, Phase 3 Responsive/Accessibility QA & Exit Audit
- **Status:** **PLANNED (NEXT)**
- **Objective:** Extend `/app/account` with accessible notification/accessibility preferences & personal data portability summary, verify phone/tablet/desktop responsiveness and accessibility parity across `/app`, `/app/goals`, `/app/bookmarks`, `/app/history`, and `/app/account`, record `docs/progress/PHASE_03_ACCEPTANCE_AUDIT.md`, and prepare Phase 4 (Syllabus Hierarchy & Resource Library Foundations).
- **Dependencies:** `P3-02`.
