# Core Data Model & Schema Conventions

**Project:** AI Study Buddy — Greenfield V1.0  
**Status:** Phase 1 Baseline (`P1-05`, 2026-11-28)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§3, §24–§28, §42 Phase 1), [`adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md`](adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md), [`IDENTITY_AND_AUTHORIZATION.md`](IDENTITY_AND_AUTHORIZATION.md)  
**TypeScript Contracts:** [`src/server/persistence/types.ts`](../../src/server/persistence/types.ts)

## 1. Storage & Abstraction Principles

- **Initial Operational Store:** Cloud Firestore is the preferred initial operational database (`ADR-0004`) accessed strictly through server-only repository interfaces under `src/server/persistence/` and domain `repository` ports under `src/features/<domain>/`.
- **Zero Direct Privileged Client Writes:** Firestore client security rules default to deny (`allow read, write: if false;` in Phase 2 `firestore.rules`). Browser clients interact through authenticated Next.js / Cloud Run server boundaries enforcing `ActorContext`, tenant scoping, and entitlements.
- **Server-Authoritative Timestamps & Transactions:** Creation/update timestamps, assessment timers, attempt submission transitions, entitlement grants, and ledger mutations are stamped and committed by trusted server transactions.
- **Selective Portability Seam:** Domain services depend on TypeScript repository ports (`ScopedRepository`, `TransactionContext`, `PaginatedResult` in `src/server/persistence/types.ts`) rather than raw Firestore SDK types. High-contention financial ledgers or exam attempt workloads may migrate to Cloud SQL (PostgreSQL) and analytical reporting to BigQuery only when verified workload scale justifies operational cost.

## 2. Standard Entity Envelope & Naming Conventions

- **Identifier Format:** Use opaque, URL-safe, non-guessable string IDs (UUIDv7, ULID, or Firestore auto-generated document IDs). Never use PII (email addresses, phone numbers, government IDs) or sequential integers as primary keys.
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
  - Institutional records MUST carry `workspaceScope: "institution"` and `tenantId`, stored under institutional tenant boundaries (`institutions/{institutionId}/...` / `tenants/{tenantId}/...`).
  - Leaving, suspension, or deletion of an institution membership revokes tenant-scoped access and MUST NEVER cascade deletes into or transfer ownership of a learner's personal Study Buddy records.

## 3. Top-Level Logical Collection Map (Phases 1–15 Baseline)

> Logical collection paths follow `ADR-0004` root partitioning (`users/{userId}/...`, `institutions/{institutionId}/...` or `tenants/{tenantId}/...`, and top-level scoped operational/immutable collections). Concrete Firestore indexes (`firestore.indexes.json`) and security rules (`firestore.rules`) are authored in Phase 2+.

| Logical Collection / Path | Owning Domain | Scope | Mutability | Target Phase |
|---|---|---|---|---|
| `users/{userId}` & `users/{userId}/preferences/theme` | Identity & Core | `personal` (`ownerUserId`) | `mutable` | Phase 2–3 |
| `roleAssignments/{assignmentId}` | Identity & Authorization | `global` / `institution` / `course` / `group` / `resource` | `mutable` + audited | Phase 2 |
| `institutions/{institutionId}` & `institutions/{institutionId}/memberships/{membershipId}` | Institutions / Tenancy | `institution` (`tenantId`) | `mutable` + audited | Phase 2 & 15 |
| `guardianLinks/{linkId}` | Supervision | `personal` + scoped relationship | `mutable` + consent-audited | Phase 2 |
| `entitlements/{entitlementId}` | Central Entitlements | `personal` / `institution` / `resource` | `versioned` + append-only ledger events | Phase 2 & 13–14 |
| `auditEvents/{eventId}` | Security & Compliance | `global` / `institution` / `personal` | `immutable-append-only` (redacted payload) | Phase 2 |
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
