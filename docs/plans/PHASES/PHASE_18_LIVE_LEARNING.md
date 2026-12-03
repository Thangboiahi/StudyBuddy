# Phase 18 — Live Learning Rollout

- **Phase ID:** Phase 18
- **Status:** COMPLETE LOCALLY (`P18-01`–`P18-03` — `2026-12-02`; audited in [`../../progress/PHASE_18_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_18_ACCEPTANCE_AUDIT.md))
- **Blueprint Alignment:** `docs/product/MASTER_BLUEPRINT.md` (§15, §21, §42 Phase 18, §46, Appendix B #18), `docs/architecture/adr/ADR-0012-live-learning-provider-boundary-and-access-gating.md`, `docs/architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`, `docs/architecture/DATA_MODEL.md` (§1, §3)
- **Prerequisite Phase:** Phase 17 — DD-oodle and Coaching Ecosystem Integrations (`COMPLETE LOCALLY` — audited in `docs/progress/PHASE_17_ACCEPTANCE_AUDIT.md`)

---

## 1. Phase 18 Objective

Deliver Study Buddy's **Live Learning Rollout** starting with scheduled live classes/sessions, external meeting provider adapters behind a fail-closed `LiveProviderAdapter` seam, selective institutional cohort/learner targeting that never mutates learners' `PersonalPlanInstance.items` schedules, `ADR-0009` entitlement-gated join-URL and recording isolation, attendance tracking with host-only zero-PII summaries, and recording lifecycle revocation — deferring any native WebRTC classroom until operationally justified.

---

## 2. Task Breakdown

### `P18-01` — Live Learning Rollout Core Contracts (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - Minimal backward-compatible addition of `'live_session'` to `EntitlementResourceType` in `src/server/entitlements/types.ts` and `VALID_RESOURCE_TYPES` in `src/server/entitlements/firestore-entitlement-repository.ts`.
  - `src/server/live-learning/types.ts` — Core live-learning domain contracts (`LiveSessionRecord`, `LiveAttendanceRecord`, `LiveRecordingRecord`, `LiveSessionAttachmentRecord`, `LiveSessionAccessView`, `LiveSessionAttendanceSummary`), strict HTTPS + SSRF validator (`assertValidSafeHttpsUrl`), `LiveLearningError`, and `LiveLearningRepository`.
  - `src/server/live-learning/live-provider-adapter.ts` — Provider-neutral `LiveProviderAdapter` interface with fail-closed `UnconfiguredLiveProviderAdapter` (`LIVE_PROVIDER_NOT_CONFIGURED`) and deterministic `TestLiveProviderAdapter`.
  - `src/server/live-learning/memory-live-learning-repository.ts` & `src/server/live-learning/firestore-live-learning-repository.ts` — In-memory repository with deep-clone protection and unique `(sessionId, learnerUserId)` attendance enforcement, plus lazy-env fail-closed Firestore repository targeting `liveSessions`, `liveSessionAttendance`, `liveSessionRecordings`, and `liveSessionAttachments`.
  - `src/server/live-learning/live-learning-service.ts` — `createLiveSession`, `transitionLiveSessionStatus`, `listLiveSessionsForActor`, `getLiveSessionAccessView`, `recordLearnerSessionJoin`, `markLiveSessionAttendance`, `publishLiveRecording`, `revokeLiveRecording`, `addLiveSessionAttachment`, and `getLiveSessionAttendanceSummary`.
  - `src/server/audit/types.ts` — 7 redacted `"live.*"` audit event types (`live.session.created`, `live.session.started`, `live.session.ended`, `live.session.cancelled`, `live.attendance.recorded`, `live.recording.published`, `live.recording.revoked`).
  - `docs/architecture/adr/ADR-0012-live-learning-provider-boundary-and-access-gating.md` and `tests/unit/live-learning.test.ts` (`5` comprehensive test suites).

### `P18-02` — Live Learning API Routes & `/app/live` Workspace UI (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - Fail-closed, authenticated, CSRF-protected, Zod `.strict()`-validated workspace API routes under `src/app/api/workspace/live/` (`_helpers.ts`, `sessions/route.ts`, `attendance/route.ts`, `recordings/route.ts`) enforcing `401`/`403`/`400`/non-leaking `404`/`409`/`503` (`LIVE_PROVIDER_NOT_CONFIGURED` & `PERSISTENCE_NOT_CONFIGURED`), `Cache-Control: no-store`, and directory URL stripping via `toLiveSessionDirectoryItem()`.
  - Responsive, client-safe `/app/live` Live Learning workspace UI (`src/components/workspace/liveLearningClientTypes.ts`, `src/components/workspace/LiveLearningWorkspaceView.tsx`, `src/app/(app)/app/live/page.tsx`) using semantic CSS tokens only (zero `#hex`, zero `@/server/` client imports), Provider Readiness Notice (`ADR-0012`), entitlement/target-gated join & recordings, host scheduling/lifecycle/attachment controls, attendance tracking & host zero-PII summaries, confirmation-gated session cancel & recording revoke modals, and `AppShell` + `/app` wiring.
  - Expanded `tests/unit/live-learning.test.ts` (`9` tests) and `tests/unit/learner-workspace.test.ts` (`20` tests; `28` test files, `348/348` passing).

### `P18-03` — Phase 18 Resilience Tests & Phase 18 Acceptance Audit (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - Hardened `LiveLearningWorkspaceView.tsx` with retryable/dismissible inline `loadError` & `actionError` (`role="alert"`) preserving drafts/selection/filters, optional SSR filter hydration props, `isRevokingRecording` loading guard on confirmation-gated recording revocation, compact `StateSurface` empty & filtered-empty (`"Reset filters"`) recovery paths, and distinct non-colour icon+text badges across all session and 5 attendance statuses (`registered`/`joined`/`attended`/`absent`/`excused`).
  - Expanded `tests/unit/live-learning.test.ts` (`13` tests; `28` test files, `352/352` passing) covering directory URL stripping, fail-closed `503` provider/persistence, full HTTPS/SSRF rejection, selective targeting & byte-for-byte `PersonalPlanInstance.items` non-mutation, `ADR-0009` entitlement non-transitivity & dynamic revocation, terminal `ended`/`cancelled` join lockout, capacity/attendance/zero-PII/recording-revocation/`.strict()` matrices, and multi-tab SSR resilience.
  - Authored [`../../progress/PHASE_18_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_18_ACCEPTANCE_AUDIT.md) and advanced active roadmap tracking to Phase 19 (`P19-01` Advanced Platform, Analytics, Scale & Release Readiness Core Contracts ready).
