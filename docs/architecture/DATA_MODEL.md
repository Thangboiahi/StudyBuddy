# Core Data Model & Schema Conventions

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Status:** Phase 1 Baseline (`P1-05`) + Phase 2 Identity, Account, Scoped Access, Entitlements, Audit & Feature-Flagged Guardian Baseline (`P2-03`–`P2-06`) + Phase 3 Personal Learner Workspace Collections (`P3-01`–`P3-02`, 2026-11-28)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§3, §24–§28, §42 Phase 1–3), [`adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md`](adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md), [`adr/ADR-0005-theme-preference-persistence-and-export-import.md`](adr/ADR-0005-theme-preference-persistence-and-export-import.md), [`adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md`](adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md), [`adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md`](adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md), [`adr/ADR-0009-central-entitlement-evaluation-contract.md`](adr/ADR-0009-central-entitlement-evaluation-contract.md), [`adr/ADR-0010-audit-log-retention-and-pii-redaction.md`](adr/ADR-0010-audit-log-retention-and-pii-redaction.md), [`IDENTITY_AND_AUTHORIZATION.md`](IDENTITY_AND_AUTHORIZATION.md)  
**TypeScript Contracts:** [`src/server/persistence/types.ts`](../../src/server/persistence/types.ts), [`src/server/account/types.ts`](../../src/server/account/types.ts), [`src/server/access/types.ts`](../../src/server/access/types.ts), [`src/server/entitlements/types.ts`](../../src/server/entitlements/types.ts), [`src/server/audit/types.ts`](../../src/server/audit/types.ts), [`src/server/guardian/types.ts`](../../src/server/guardian/types.ts), [`src/server/learner-workspace/types.ts`](../../src/server/learner-workspace/types.ts), [`firestore.rules`](../../firestore.rules), [`firestore.indexes.json`](../../firestore.indexes.json)

## 1. Storage & Abstraction Principles

- **Initial Operational Store:** Cloud Firestore is the preferred initial operational database (`ADR-0004`) accessed strictly through server-only repository interfaces under `src/server/persistence/`, `src/server/account/`, `src/server/access/`, `src/server/entitlements/`, `src/server/audit/`, `src/server/guardian/`, `src/server/learner-workspace/`, and domain `repository` ports under `src/features/<domain>/`.
- **Zero Direct Privileged Client Writes:** Root [`firestore.rules`](../../firestore.rules) enforces strict default-deny (`allow read, write: if false;`) across all client SDK paths (`users`, `roleAssignments`, `institutions`, `guardianLinks`, `entitlements`, `auditEvents`, and operational collections). Browser clients interact through authenticated Next.js / Cloud Run server boundaries enforcing `ActorContext`, CSRF/origin protection, tenant scoping, and entitlements.
- **Server-Authoritative Timestamps & Transactions:** Creation/update timestamps, assessment timers, attempt submission transitions, entitlement grants, and ledger mutations are stamped and committed by trusted server transactions.
- **Selective Portability Seam:** Domain services depend on TypeScript repository ports (`ScopedRepository`, `TransactionContext`, `PaginatedResult` in `src/server/persistence/types.ts`, `AccountRepository` in `src/server/account/types.ts`, `AccessRepository` in `src/server/access/types.ts`, `EntitlementRepository` in `src/server/entitlements/types.ts`, strictly append-only `AuditEventRepository` in `src/server/audit/types.ts`, `GuardianRepository` in `src/server/guardian/types.ts`, and `LearnerWorkspaceRepository` in `src/server/learner-workspace/types.ts` with in-memory + fail-closed Firestore adapters) rather than raw Firestore SDK types. High-contention financial ledgers or exam attempt workloads may migrate to Cloud SQL (PostgreSQL) and analytical reporting to BigQuery only when verified workload scale justifies operational cost.

## 2. Standard Entity Envelope & Naming Conventions

- **Identifier Format:** Use opaque, URL-safe, non-guessable string IDs (Firebase UID, UUIDv7, ULID, or Firestore auto-generated document IDs). Never use PII (email addresses, phone numbers, government IDs) or sequential integers as primary keys.
- **Standard Persisted Metadata Envelope:** Every persisted entity conforms to `PersistedDocumentMetadata` (`src/server/persistence/types.ts`) plus standard audit attribution:
  - `id` (`string`) — immutable entity identifier.
  - `schemaVersion` (`number`) — positive integer starting at `1`.
  - `workspaceScope` (`'personal' | 'institution' | 'platform'`, aligned with `OwnerScope`: `'personal' | 'institutional' | 'platform'`).
  - `ownerUserId` (`string`, required when `workspaceScope === 'personal'`).
  - `tenantId` (`string`, required when `workspaceScope === 'institution'`; never conflate with `ownerUserId`).
  - `createdAt` (`string`, ISO-8601 UTC) & `updatedAt` (`string`, ISO-8601 UTC).
  - `createdBy` (`string` actor user ID) & `updatedBy` (`string` actor user ID).
  - `deletedAt` (`string | null`, nullable soft-delete timestamp where retention or recovery rules apply).
  - Optional provenance fields where applicable: `sourceId`, `sourceVersion`, `provenance`.
- **Personal vs Institutional Separation Invariant:**
  - Personal records MUST carry `workspaceScope: "personal"` and `ownerUserId`, stored under personal ownership boundaries (`users/{userId}/...` or personal-scoped collections).
  - Concrete Phase 2 personal records (`P2-03`):
    - `users/{userId}` (`AccountProfile`): `id`, `userId`, `ownerUserId`, `workspaceScope: "personal"`, `ownerScope: "personal"`, `schemaVersion: 1`, `email`, `emailVerified`, `displayName`, `preferredLocale`, `timezone`, `institutionIds`, plus standard timestamps (`createdAt`, `updatedAt`, `createdBy`, `updatedBy`, `deletedAt`).
    - `users/{userId}/preferences/theme` (`PersonalThemePreference`): `id: "theme"`, `userId`, `ownerUserId`, `workspaceScope: "personal"`, `ownerScope: "personal"`, `schemaVersion: 1`, `preference` (`ThemePreferenceV1` validated via `importThemeJson`), plus standard timestamps.
  - Institutional records MUST carry `workspaceScope: "institution"` and `tenantId`, stored under institutional tenant boundaries (`institutions/{institutionId}/...` / `tenants/{tenantId}/...`).
  - Leaving, suspension, or deletion of an institution membership revokes tenant-scoped access and MUST NEVER cascade deletes into or transfer ownership of a learner's personal Study Buddy records.

## 3. Top-Level Logical Collection Map (Phases 1–15 Baseline)

> Logical collection paths follow `ADR-0004` root partitioning (`users/{userId}/...`, `institutions/{institutionId}/...` or `tenants/{tenantId}/...`, and top-level scoped operational/immutable collections). Root default-deny rules (`firestore.rules`) and baseline indexes (`firestore.indexes.json`) are established in `P2-03` and expanded in later phases.

| Logical Collection / Path | Owning Domain | Scope | Mutability | Target Phase |
|---|---|---|---|---|
| `users/{userId}` & `users/{userId}/preferences/theme` | Identity & Core | `personal` (`ownerUserId`) | `mutable` (implemented in `P2-03`) | Phase 2–3 |
| `users/{userId}/personalGoals`, `personalFocus`, `personalDeadlines`, `personalActivity`, `personalBookmarks`, `personalPracticeHistory` | Personal Learner Workspace | `personal` (`ownerUserId`, `workspaceScope: "personal"`, never conflated with `tenantId`) | `mutable` per owner (implemented in `P3-01`–`P3-02`) | Phase 3 |
| `roleAssignments/{assignmentId}` | Identity & Authorization | `global` / `personal` / `institution` / `course_class_batch` / `group` / `resource` / `task` (`tenantId \| null`, composite indexes in `firestore.indexes.json`) | `mutable` + audited (implemented in `P2-04`) | Phase 2 |
| `institutions/{institutionId}` & `institutions/{institutionId}/memberships/{membershipId}` | Institutions / Tenancy | `institution` (`tenantId`, `memberships` `COLLECTION_GROUP` `userId` index in `firestore.indexes.json`) | `mutable` + audited (implemented in `P2-04`) | Phase 2 & 15 |
| `guardianLinks/{linkId}` | Supervision | `personal` + scoped relationship (`guardianUserId`, `learnerUserId`, `legalReviewSignedOff`, `visibilityPermissions`, `approvalGates`) | `mutable` + consent-audited (implemented behind `ENABLE_GUARDIAN_SUPERVISION=false` in `P2-06`) | Phase 2 |
| `entitlements/{entitlementId}` | Central Entitlements | `personal` / `institution` / `resource` (`principalUserId`, `resourceType`, `resourceId`, `grantSource`, `status`, `usageLimits`, `idempotencyKey`) | `versioned` + idempotent grants/revocations (implemented in `P2-05`) | Phase 2 & 13–14 |
| `auditEvents/{eventId}` | Security & Compliance | `global` / `institution` / `personal` (`eventType`, `outcome`, redacted allow-listed `metadata`, `correlationId`) | `immutable-append-only` (redacted payload; zero `update`/`delete` repository methods, implemented in `P2-05`) | Phase 2 |
| `syllabuses/{syllabusId}` & `resources/{resourceId}` | Syllabus & Resources | `personal` / `institution` / `public` | `versioned` with provenance | Phase 4 |
| `importJobs/{jobId}` & `promptTemplates/{templateId}` | Prompt Studio & Imports | `personal` / `institution` | `versioned` | Phase 5 |
| `studyPlans/{planId}` (source) vs `personalPlanInstances/{instanceId}` (derived) | Learning Planner | Source (`personal`/`institution`/`public`); Derived (`personal`) | Source `versioned`; Derived `mutable` (never overwritten by source updates) | Phase 6–7 |
| `questionBanks/{bankId}` & `questions/{questionId}` | Question Bank | `personal` / `institution` / `creator` | `versioned` | Phase 8 |
| `tests/{testId}` | Test Builder | `personal` / `institution` / `creator` | `versioned` | Phase 9 |
| `publishedTestSnapshots/{snapshotId}` | Assessment Engine | `resource` / `institution` | `immutable-append-only` | Phase 9–10 |
| `testAttempts/{attemptId}` | Assessment Engine | `personal` / `institution` (scoped to attempt context) | `mutable` in progress → `immutable-append-only` on submit | Phase 10 |
| `evaluations/{evaluationId}` | Evaluation & Analytics | Scoped to `attemptId` | `versioned` (stores original response, AI suggestion, and human correction independently) | Phase 11 |
| `assignments/{assignmentId}` | Academic Assignments | `institution` (`tenantId`) | `versioned` + selective distribution grants | Phase 15 |

## 4. Consistency, Idempotency & Immutability Rules

- **Mandatory Idempotency Keys (`idempotencyKey`):** All retryable or side-effect-bearing operations—test attempt submissions, JSON/ZIP draft imports, marketplace purchases, entitlement grants/revocations, selective distribution grants, and external calendar/webhook syncs—MUST require a caller- or server-scoped `idempotencyKey` committed inside the same server transaction as the state transition (`idempotency_keys/{scope}:{key}`). Replaying a key returns the prior deterministic outcome without duplicate side effects.
- **Immutable Snapshots & Append-Only Records:**
  - `publishedTestSnapshots/{snapshotId}` freezes question text, options, media references, section timings, marking schemes, and rubrics at publish time; subsequent edits to source `questions` or `tests` create new versions rather than mutating published snapshots.
  - Completed `testAttempts` and `auditEvents` are write-once/append-only; post-submission evaluations write separate `evaluations` records preserving original learner answers, optional AI suggestions (with confidence metadata), and independent human corrections without silent overwrites.
- **Derived Instance Isolation:** Adopting a published or shared `studyPlans/{planId}` creates a learner-owned `personalPlanInstances/{instanceId}` record. Updates to the upstream source plan may trigger optional diff/upgrade prompts, never silent overwrites of personal schedules or completion history.

## 5. Schema Versioning & Migration Policy

- **Explicit Schema Version:** Every persisted Firestore document includes `schemaVersion: number` (`1` initially), and every external Prompt Studio / Import Centre JSON payload carries `schemaVersion` (or `schema_version` in external JSON contracts documented under `docs/schemas/` starting in Phase 5).
- **Read-Time Upcasters & Versioned Migrations:** Backward-compatible additive fields are normalized via typed read-time upcasters in repository adapters before returning domain entities. Breaking structural changes require an explicit versioned migration script with dry-run verification and rollback plan.
- **Preserve Unknown External Fields:** External JSON import validation uses strict Zod schema contracts per `schemaVersion` while retaining or explicitly surfacing unknown/extension fields during preview rather than silently discarding user-authored metadata.
