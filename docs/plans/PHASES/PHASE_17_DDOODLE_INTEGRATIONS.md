# Phase 17 — DD-oodle and Coaching Ecosystem Integrations

- **Phase ID:** Phase 17
- **Status:** COMPLETE LOCALLY (`P17-01`–`P17-03` — `2026-12-02`; audited in `docs/progress/PHASE_17_ACCEPTANCE_AUDIT.md`)
- **Blueprint Alignment:** `docs/product/MASTER_BLUEPRINT.md` (§21, §22, §42 Phase 17, §46), `docs/architecture/IDENTITY_AND_AUTHORIZATION.md`, `docs/architecture/DATA_MODEL.md` (§1, §3)
- **Prerequisite Phase:** Phase 16 — Developer Platform and API Release (`COMPLETE LOCALLY` — audited in `docs/progress/PHASE_16_ACCEPTANCE_AUDIT.md`)

---

## 1. Phase 17 Objective

Enable institutional and coaching ecosystem platforms — led by **DD-oodle** — to consume selected Study Buddy capabilities (`syllabuses`, `assignments`, `assessments`, `question_banks`, `online_examinations`, `practice`, `progress_analytics`, `resources`, `recommendations`, `academic_schedules`) through scoped OAuth/SSO account linking, selective non-broadcast assignment/assessment distribution, candidate-safe learner attempt/result flows, consent-intersected teacher reporting scopes, signed webhook notifications, monitoring telemetry, and pilot consent rules without duplicate user accounts or personal data boundary violations.

---

## 2. Task Breakdown

### `P17-01` — DD-oodle & Coaching Ecosystem Integrations Core Contracts (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - `src/server/integrations/types.ts` — Core integration domain contracts (`InstitutionIntegrationConnectionRecord`, `PartnerSsoStateRecord`, `PartnerAccountLinkRecord`, `IntegrationDistributionDispatchRecord`, `IntegrationMonitoringEventRecord`, `PartnerLearnerAttemptResultView`, `PartnerTeacherScopedReportView`, `IntegrationMonitoringSummaryView`), `PartnerKind`, `IntegrationConsumableModule`, `TeacherReportingScope`, `PartnerLinkMethod`, `IntegrationRepositoryError`, and `IntegrationRepository`.
  - `src/server/integrations/memory-integration-repository.ts` & `src/server/integrations/firestore-integration-repository.ts` — In-memory repository with deep cloning + uniqueness enforcement and lazy-env fail-closed Firestore adapter targeting 5 collections (`institutionIntegrationConnections`, `partnerSsoStates`, `partnerAccountLinks`, `integrationDistributionDispatches`, `integrationMonitoringEvents`).
  - `src/server/integrations/integration-service.ts` — `registerInstitutionIntegrationConnection` (enforcing `institution_admin`, pilot consent, same-tenant developer app binding, and uniqueness), `initiatePartnerSsoLink` & `completePartnerSsoLink` (single-use hashed state/nonce <= 600s, universal account binding without duplicate users, explicit learner consent, takeover/replay prevention), `revokePartnerAccountLink` & `revokeInstitutionIntegrationConnection` (with cascading subject/app token revocation via `revokeTokensForAppAndSubject` in `src/server/developer-platform/developer-platform-service.ts` while preserving universal learner accounts and personal records), `dispatchPartnerAssignmentOrAssessment` (selective cohort/learner distribution without mutating `PersonalPlanInstance`, plus optional signed webhook enqueueing), `getPartnerLearnerAttemptResultFlow` (zero pre-release leakage via `getCandidateResultView`), `getPartnerTeacherScopedReport` (intersection of connection `allowedReportingScopes` and active revocable learner `PersonalShareConsentRecord`s), and `getIntegrationMonitoringSummary`.
  - `src/server/audit/types.ts` — 5 redacted `"integration.*"` audit event types (`integration.connection.registered`, `integration.connection.revoked`, `integration.sso.linked`, `integration.sso.revoked`, `integration.distribution.dispatched`).
  - `tests/unit/ddoodle-integrations.test.ts` — 6 end-to-end integration test suites verifying all Phase 17 core contracts and invariants.

### `P17-02` — DD-oodle Integration API Routes & `/app/integrations` Portal UI (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - Authenticated, CSRF-protected, Zod `.strict()`-validated workspace API routes (`/api/workspace/integrations/{connections,sso,dispatch,reports}` sharing `_helpers.ts`) enforcing `401`/`403`/`400`/non-leaking `404`/`409`/`503` and `Cache-Control: no-store`.
  - Responsive, client-safe `/app/integrations` workspace UI (`IntegrationsPortalView` + `integrationClientTypes.ts` using semantic CSS tokens only — zero `#hex`, zero `@/server/` client imports) for institution admins, teachers, and learners (managing partner connections, pilot consent status, SSO account linking/revocation without duplicate accounts, selective dispatches, candidate-safe learner result & consent-scoped teacher reports, and webhook/integration monitoring), wired into `AppShell` and `/app`.
  - API & SSR integration tests in `tests/unit/ddoodle-integrations.test.ts` (`9` tests) and `tests/unit/learner-workspace.test.ts` (`19` tests).

### `P17-03` — Phase 17 Resilience Tests & Phase 17 Acceptance Audit (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - Hardened `src/components/workspace/IntegrationsPortalView.tsx` with retryable/dismissible inline alerts preserving unsaved drafts, consent checkboxes, active tab/selection, and search/status/kind filters, plus `"Reset filters"` `StateSurface` recovery, quick workspace links (`/app/institutions`, `/app/assignments`, `/app/developers`), distinct non-colour icon+text connection/SSO/webhook badges, confirmation-gated revocation copy clarifying personal account/data preservation, and backward-compatible SSR hydration props (zero `#hex`, zero `@/server/`).
  - Expanded `tests/unit/ddoodle-integrations.test.ts` to `14` passing tests (`27` files / `338` total tests passing) covering pilot-consent/tenant/membership-before-status isolation, SSO expiry/replay/takeover prevention, disabled-module gating, byte-for-byte `PersonalPlanInstance.items` non-mutation, HMAC-SHA256 webhook verification, zero pre-release leakage, revocable consent intersection, `pending`/`delivered`/`retrying`/`dead_letter` monitoring hygiene, cascading token revocation (`revoke_link` & `revoke_connection`), fail-closed `503`/`400`/`403` matrices, and multi-tab SSR resilience.
  - Authored `docs/progress/PHASE_17_ACCEPTANCE_AUDIT.md` and advanced active roadmap tracking to Phase 18 (`P18-01` Live Learning Rollout Core Contracts).
