# ADR-0012 — Live Learning Provider Boundary, Selective Targeting & Access Gating

- **Status:** Accepted
- **Date:** 2026-12-02
- **Phase / Task:** Phase 18 (`P18-01`)
- **Authoritative References:** `docs/product/MASTER_BLUEPRINT.md` (§15, §21, §42 Phase 18, §46, Appendix B #18), `docs/architecture/DATA_MODEL.md` (§1, §3), `docs/architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`, `src/server/live-learning/types.ts`, `src/server/live-learning/live-provider-adapter.ts`, `src/server/live-learning/live-learning-service.ts`

---

## 1. Context & Problem Statement

Study Buddy V1.0 introduces **Live Learning Rollout** (Phase 18) supporting scheduled live classes, doubt-clearing sessions, mentoring, workshops, and revision live sessions across both independent personal creators and institutional coaching/school workspaces.

Per `MASTER_BLUEPRINT.md` (§15, §21, §42 Phase 18, §46) and Appendix B #18, live learning must start with scheduled sessions and external meeting provider adapters before considering any native video classroom, while enforcing strict privacy, tenant, and access invariants:

1. **Provider-Neutral Fail-Closed Boundary:** Study Buddy must not couple core domain logic to any single video/WebRTC vendor (Zoom, LiveKit, Google Meet, Jitsi) or expose unverified/unconfigured room provisioning in production.
2. **Strict Join-URL & Recording Isolation:** Join URLs and session recordings must never leak to unauthenticated, untargeted, unentitled, cross-tenant, or post-session callers.
3. **Selective Institutional Targeting Without Personal-Plan Mutation:** Institutional staff must target specific cohorts or learners rather than broadcasting indiscriminately, and creating or starting a live session must never silently mutate any learner's personal `PersonalPlanInstance.items` schedule.
4. **Central Entitlement (`ADR-0009`) Non-Transitivity & Dynamic Revocation:** Paid or entitlement-gated live sessions must evaluate `"live_session"` (or linked resource) entitlements dynamically at read/join time, never unlocking unrelated paid tests/courses, and revoking an entitlement must immediately block join URLs and recordings.
5. **Attendance & Recording Lifecycle Governance:** Attendance summaries must remain restricted to authorised host/staff roles with zero exposure of private learner study plans, notes, or exam attempts, and revoking a recording must immediately remove it from access views.

---

## 2. Decision

### 2.1 Provider-Neutral Fail-Closed `LiveProviderAdapter`

- All provider-managed room creation and teardown run strictly behind `LiveProviderAdapter` (`src/server/live-learning/live-provider-adapter.ts`) exposing `providerKind`, `isConfigured()`, `provisionRoom(input)`, and `endRoom(input)`.
- `UnconfiguredLiveProviderAdapter` is the default production adapter and fails closed with `LiveLearningError('LIVE_PROVIDER_NOT_CONFIGURED', ...)` whenever `provisioningMode === 'provider_managed'` is requested without configured provider credentials and readiness sign-off.
- `TestLiveProviderAdapter` provides a deterministic in-memory adapter for unit/integration tests only.
- When `provisioningMode === 'external_https_link'` is used, `joinUrl` (as well as `recordingUrl` and optional attachment `externalUrl`) must pass `assertValidSafeHttpsUrl`, enforcing strict `https://` protocol, rejecting embedded credentials, `http://`, `javascript:`, `data:`, and blocking localhost, loopback (`127.*`, `::1`), RFC 1918 private networks (`10.*`, `172.16-31.*`, `192.168.*`), link-local/cloud metadata (`169.254.169.254`, `metadata.google.internal`), and IPv6 ULA/link-local SSRF targets.

### 2.2 Selective Institutional Targeting & Zero Personal-Plan Mutation

- Institutional live sessions (`workspaceScope: 'institution'`) require an existing `institutionId`, an active `institution_admin` or `teacher` membership in that exact institution (`FORBIDDEN` for students or cross-tenant actors), `accessModel: 'institution_targeted'`, and explicit non-empty `targetCohortIds` or `targetLearnerUserIds` validated against that same institution.
- Indiscriminate institutional broadcast is rejected with `VALIDATION_ERROR`.
- Creating, starting, ending, or cancelling a live session writes exclusively to the four live-learning collections (`liveSessions`, `liveSessionAttendance`, `liveSessionRecordings`, `liveSessionAttachments`) and **never** mutates any learner's `PersonalPlanInstance.items` schedule.

### 2.3 Join-URL, Recording & Attachment Isolation + `ADR-0009` Gating

- `LiveSessionAccessView` omits `joinUrl` from `session` (`Omit<LiveSessionRecord, 'joinUrl'>`) and returns top-level `joinUrl: string | null` **only** when `canJoin === true` AND `session.status` is `'scheduled'` or `'live'`. Ended or cancelled sessions always return `joinUrl: null` and `canJoin: false`, even for hosts and previously authorised learners.
- `EntitlementResourceType` (`src/server/entitlements/types.ts` and `FirestoreEntitlementRepository`) includes `'live_session'`. For `entitlement_required` (and entitlement-backed `invite_only`) sessions, `evaluateSessionAccessForActor` dynamically calls `EntitlementService.evaluateAccess` against `(linkedResourceType ?? 'live_session', linkedResourceId ?? session.id, action: 'join')`.
- Per `ADR-0009`, granting a `'live_session'` entitlement never unlocks unrelated `'test'`, `'study_plan'`, or `'course'` resources, and revoking the entitlement immediately denies `canJoin` and hides both `joinUrl` and all `recordings`.
- Revoked recordings (`visibility: 'revoked'` or `revokedAt !== null`) are never returned in `getLiveSessionAccessView` or `listLiveSessionsForActor`. Recordings with `visibility: 'session_participants_only'` require both active content access and session participation (or host/staff status).

### 2.4 Lifecycle Transitions, Capacity Guards, Attendance & Redacted Audits

- Only host, co-host, or active same-institution `institution_admin` may transition `scheduled -> live -> ended` or `scheduled | live -> cancelled` (`INVALID_STATE_TRANSITION` on illegal jumps; `provider_managed` teardown calls `endRoom`).
- `recordLearnerSessionJoin` requires `canJoin === true`, active `'live'` status (or explicit `allowEarlyJoin` while `'scheduled'`), enforces `maxParticipants` (`SESSION_FULL`), and is idempotent for already-joined learners.
- `markLiveSessionAttendance` and `getLiveSessionAttendanceSummary` are strictly restricted to host, co-host, or active institutional `institution_admin`/`teacher` (`FORBIDDEN` for students or cross-tenant callers) and never surface personal study plans, notes, or exam attempts.
- Seven redacted `"live.*"` audit events (`live.session.created`, `live.session.started`, `live.session.ended`, `live.session.cancelled`, `live.attendance.recorded`, `live.recording.published`, `live.recording.revoked`) record lifecycle and governance transitions without logging sensitive `joinUrl` or `recordingUrl` strings.

---

## 3. Consequences

- **Positive:** Clean provider-neutral seam ready for future LiveKit/Zoom/Google Meet/Jitsi integrations without vendor lock-in; airtight join-URL and recording access isolation; deterministic in-memory unit testing and lazy-env fail-closed Firestore persistence (`PERSISTENCE_NOT_CONFIGURED`).
- **Follow-up (`P18-02` & `P18-03`):** Expose authenticated, CSRF-protected `/api/workspace/live/*` API routes and responsive `/app/live` workspace UI (`P18-02`), followed by Phase 18 resilience tests and acceptance audit (`P18-03`).
