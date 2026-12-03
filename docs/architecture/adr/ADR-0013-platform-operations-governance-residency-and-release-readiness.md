# ADR-0013 — Platform Operations Governance, Data Residency, Privacy Lifecycle & Fail-Closed Release Readiness

- **Status:** Accepted
- **Date:** 2026-12-02
- **Phase / Task:** Phase 19 (`P19-01`)
- **Authoritative References:** `docs/product/MASTER_BLUEPRINT.md` (§28–§35, §42 Phase 19, §45–§47), `docs/architecture/DATA_MODEL.md` (§1, §3), `docs/architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`, `docs/architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md`, `docs/architecture/adr/ADR-0010-commerce-ledger-and-payment-gateway-boundary.md`, `docs/architecture/adr/ADR-0012-live-learning-provider-boundary-and-access-gating.md`, `src/server/platform-ops/types.ts`, `src/server/platform-ops/platform-ops-service.ts`

---

## 1. Context & Problem Statement

Study Buddy V1.0 enters **Phase 19 — Advanced Platform, Analytics, Scale & Release Readiness** as its final production-readiness capstone. Before enabling real production traffic across independent learners, creators, developer integrators, and coaching/school institutions, the platform needs server-enforced operational governance covering:

1. **Strict Separation of Platform Operator, Tenant Admin, and Learner Self-Service Authority:** Institutional admins (`institution_admin`) must never gain platform-wide SLO, feature-flag, incident, DR drill, or release-gate control, nor may they export or erase a learner's private personal workspace. Conversely, platform-operator authority must be strictly fail-closed (`PLATFORM_OPERATOR_USER_IDS`) and never implicitly granted to regular users or institution members.
2. **Deterministic Feature Flags & Fail-Closed Kill Switches:** Operational rollouts across core subsystems (`exam_delivery`, `ai_evaluation`, `commerce_checkout`, `developer_api`, `live_learning`, `partner_integrations`, `guardian_supervision`, `analytics_export`) require repeatable SHA-256 percentage bucketing, explicit allow-lists, and an immediate `killSwitchEngaged` override that disables traffic regardless of allow-list membership or rollout percentage.
3. **Regional Data Residency & Universal-Account-Preserving Privacy Lifecycle:** Regional storage residency policies (`ap-south1`, `us-central1`, `europe-west1`, `asia-southeast1`) must govern platform defaults and optional institution-scoped overrides (with strict `institution_admin` + tenant isolation). Privacy export/erasure/archive workflows must support idempotent learner self-service (`learner_personal_export`, `learner_personal_erasure`) and institutional record archival (`institution_records_archive`) while **unconditionally preserving learners' universal personal Study Buddy accounts and schedules** (`preserveUniversalPersonalAccount: true`).
4. **SLO Error Budgets, Immutable Incident Timelines, DR Drills & Zero-PII Operational Analytics:** Platform operators need deterministic SLO burn-rate evaluation (`healthy | warning | breached`), append-only incident timelines that cannot be mutated retroactively, backup/restore RPO/RTO drill verification, non-leaking health probes, and strictly aggregated operational analytics containing zero learner PII, email addresses, private notes, or raw assessment content.
5. **Fail-Closed Release Readiness Gate (`GO | CONDITIONAL_GO | NO_GO`):** Release sign-off must evaluate real persistence, payment-gateway, live-provider, commerce ledger reconciliation, active `sev1` incidents, DR drill results, SLO health, and platform residency policy checks—returning `NO_GO` whenever any blocking gate fails rather than assuming readiness.

---

## 2. Decision

### 2.1 Fail-Closed Platform Operator Boundary

- Platform operator identity is verified exclusively on the server via `isPlatformOperator(userId)` (`src/server/platform-ops/platform-ops-service.ts`), reading the optional comma-separated `PLATFORM_OPERATOR_USER_IDS` environment variable lazily at call time (declared as an empty placeholder in `.env.example`), with an isolated in-memory test override hook (`setPlatformOperatorUserIdsForTesting`).
- When `PLATFORM_OPERATOR_USER_IDS` is unset or empty, `isPlatformOperator()` returns `false` for every user (strictly fail-closed).
- Platform-wide controls (`upsertSloDefinition`, `evaluateSloSamples`, `upsertFeatureFlag`, `upsertDataResidencyPolicy` with `scope: 'platform_default'`, `completeDataLifecycleJob`, `openPlatformIncident`, `transitionPlatformIncident`, `recordDisasterRecoveryDrill`, `getPlatformAggregateAnalytics`, `evaluateReleaseReadiness`) require `isPlatformOperator(actorUserId) === true` and throw `PlatformOpsError('FORBIDDEN', ...)` otherwise.

### 2.2 Deterministic Feature Flags & Kill Switches

- `FeatureFlagRecord` is uniquely keyed by normalized slug (`key`) and evaluated via `evaluateFeatureFlag(input)`:
  - `killSwitchEngaged === true` **always** returns `{ enabled: false, reason: 'kill_switch_engaged' }`, overriding both `allowedUserIds`/`allowedInstitutionIds` and `rolloutPercentage`.
  - Inactive (`enabled: false`) flags return `{ enabled: false, reason: 'flag_disabled' }`.
  - Allow-listed `userId` or `institutionId` returns `{ enabled: true, reason: 'allowlist_match' }`.
  - Otherwise, `computeDeterministicFlagBucket(flagKey, subjectKey)` computes `SHA-256("${flagKey}:${subjectKey}")`, reads the first 8 hex digits mod `100` (`0..99`), and enables the subject iff `bucket < rolloutPercentage`.

### 2.3 Data Residency & Privacy Lifecycle Jobs

- `DataResidencyPolicyRecord` supports `platform_default` (operator-managed) and `institution_override` (requires active `institution_admin` in that exact `institutionId` or platform operator), enforcing valid region codes (`ap-south1 | us-central1 | europe-west1 | asia-southeast1`), `retentionDays` (`30..3650`), and `allowCrossRegionFailover`.
- `getEffectiveDataResidencyPolicy(institutionId?)` resolves an institution override when present, falling back to `platform_default` and finally a safe in-memory `ap-south1` / `365`-day baseline.
- `DataLifecycleJobRecord` enforces `(requestedByUserId, idempotencyKey)` uniqueness (replaying identical requests returns the existing record; conflicting kind/subject/institution throws `CONFLICT`):
  - `learner_personal_export` and `learner_personal_erasure` are strictly self-service (`subjectUserId === actorUserId`); cross-user or `institution_admin` requests are rejected with `FORBIDDEN`.
  - `institution_records_archive` requires active `institution_admin` in the target institution (or platform operator) and **unconditionally forces `preserveUniversalPersonalAccount = true`**, guaranteeing that archiving institutional data never deletes or mutates a learner's universal personal account or `PersonalPlanInstance.items` schedule.
  - Only platform operators may execute `completeDataLifecycleJob` (`queued`/`in_progress` → `completed`/`failed`/`cancelled`), attaching a deterministic SHA-256 `artifactChecksum` on completion and rejecting terminal state re-transitions with `INVALID_STATE_TRANSITION`.

### 2.4 SLOs, Immutable Incidents, DR Drills, Health Probes & Zero-PII Analytics

- `evaluateSloSamples` computes `errorBudgetRemainingPct`, `errorBudgetBurnRate`, and `status` (`healthy`, `warning` when burn rate exceeds `75%` of `maxErrorBudgetBurnRate`, or `breached` on availability/latency/burn-rate violation) across configured `PlatformSloDefinitionRecord` entries.
- `PlatformIncidentRecord` transitions (`investigating` → `identified` → `mitigated` → `resolved`) append immutable `PlatformIncidentTimelineEntry` objects without mutating prior entries; `resolved` is terminal (`INVALID_STATE_TRANSITION`).
- `recordDisasterRecoveryDrill` validates backup/restore RPO and RTO timings against `targetRpoMinutes` and `targetRtoMinutes`, computing `passed: actualRpoMinutes <= targetRpoMinutes && actualRtoMinutes <= targetRtoMinutes`.
- `getPlatformHealthProbe` returns strictly non-sensitive subsystem readiness (`firestorePersistenceConfigured`, `paymentGatewayConfigured`, `liveProviderConfigured`, `openSev1IncidentCount`, `activeKillSwitchCount`) with zero credentials, private keys, or internal stack traces.
- `getPlatformAggregateAnalytics` returns operator-only aggregated counts and revenue/usage totals with zero learner PII, emails, notes, or raw assessment answers.

### 2.5 Fail-Closed Release Readiness Gate & Persistence Isolation

- `evaluateReleaseReadiness` evaluates 8 mandatory gates:
  1. `firestore_persistence` (blocking): active repository configured (`repo.isConfigured()`).
  2. `payment_gateway_readiness` (blocking): live payment gateway adapter configured (`ADR-0010`).
  3. `live_provider_readiness` (non-blocking warning unless required): live meeting provider adapter configured (`ADR-0012`).
  4. `commerce_ledger_balanced` (blocking): zero-discrepancy commerce reconciliation report.
  5. `no_open_sev1_incidents` (blocking): zero unresolved `sev1` incidents.
  6. `dr_drill_passed` (blocking): at least one passing DR drill recorded.
  7. `slo_targets_healthy` (blocking): zero `breached` SLO evaluations.
  8. `platform_residency_policy` (blocking): explicit `platform_default` residency policy configured.
- Any failing blocking gate yields `overallStatus: 'NO_GO'`; zero blocking failures with warning gates yields `'CONDITIONAL_GO'`; all gates passing yields `'GO'`.
- `FirestorePlatformOpsRepository` evaluates `getFirebaseAdminConfig()` lazily inside `isConfigured()` / `assertDb()` (never calling `getServerEnv()` at import time) across all 7 collections (`platformSloDefinitions`, `platformFeatureFlags`, `dataResidencyPolicies`, `dataLifecycleJobs`, `platformIncidents`, `drDrillRecords`, `releaseReadinessEvaluations`) and fails closed with `PlatformOpsError('PERSISTENCE_NOT_CONFIGURED', ...)` when unconfigured.

### 2.6 Redacted Audit Trail

- All 8 mutating/evaluation workflows emit best-effort redacted audit events (`ADR-0010`) using `platform.slo.updated`, `platform.flag.updated`, `platform.residency.updated`, `platform.lifecycle_job.requested`, `platform.lifecycle_job.completed`, `platform.incident.updated`, `platform.dr_drill.recorded`, and `platform.release_gate.evaluated` (`src/server/audit/types.ts`).

---

## 3. Consequences & Trade-Offs

- **Positive:** Prevents premature production launch claims by encoding persistence, payment, incident, DR, SLO, and residency gates as deterministic, testable code; guarantees institutional admins cannot violate learner personal workspace sovereignty; keeps operational Firestore data cleanly decoupled from any future analytical export sink (e.g., BigQuery if workload later justifies it).
- **Trade-Off:** Operators must explicitly provision `PLATFORM_OPERATOR_USER_IDS` in production secret configuration before accessing `/app/platform-ops` operator tabs; institutional admins and learners continue to access their own scoped residency/privacy workflows without operator privileges.
- **Follow-Up (`P19-02` & `P19-03`):** Expose authenticated, CSRF-protected, Zod `.strict()`-validated `/api/workspace/platform-ops/*` routes and `/app/platform-ops` workspace UI in `P19-02`, followed by full Phase 19 resilience testing, acceptance audit, and final platform release readiness sign-off in `P19-03`.
