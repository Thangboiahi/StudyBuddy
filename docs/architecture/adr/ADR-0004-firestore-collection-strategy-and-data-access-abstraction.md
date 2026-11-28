# ADR-0004 — Firestore Collection Strategy, Indexes, Transactions, and Data-Access Abstraction

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 0 / `P0-03` (blocks Phase 1 `P1-01`, Phase 2+ persistence)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§3, §13–§15, §24–§26, §28, Appendix B #5); `docs/architecture/TECHNICAL_ARCHITECTURE.md`

## Context

Study Buddy's preferred initial operational store is Cloud Firestore, but the platform has strict invariants: personal vs institutional data separation, selective institutional distribution, immutable published assessment snapshots, idempotent submissions/imports/grants, append-only audit trails, and future portability of high-transaction or analytical workloads (e.g., commerce ledgers or BigQuery reporting). We must establish collection boundaries, security posture, and data-access abstractions before any domain code writes to a database.

## Decision Drivers

- **Personal vs institutional isolation (Blueprint §3):** Physical/logical path separation must make accidental cross-tenant or personal-data leakage structurally difficult.
- **Server-authoritative integrity (Blueprint §25–§26):** Sensitive mutations, entitlements, test submissions, and audit records require server-side validation, transactions, and idempotency.
- **Data-access portability (Blueprint §26):** Domain services must depend on repository interfaces—not raw Firestore SDK calls—so high-concurrency/ledger workloads can selectively migrate to Cloud SQL/PostgreSQL or BigQuery when justified.
- **Query predictability & cost control (Blueprint §29):** Avoid full-collection scans; mandate pagination, scoped slices, and version-controlled composite indexes.

## Options Considered

### Option A — Scope-Partitioned Firestore Collections Behind Server-Only Repositories + Default-Deny Client Rules (Recommended)
Partition Firestore strictly by ownership boundary:
- **Personal root:** `users/{userId}/...` (profile, theme/notification preferences, personal goals, personal/derived study plans, personal schedules, personal notes, bookmarks, Error Notebook, personal practice history).
- **Institutional root:** `tenants/{tenantId}/...` (institution metadata, rosters/memberships, institutional syllabi/resources, selective distribution manifests, assignments, institutional classes).
- **Platform / immutable / operational roots:** `published_snapshots/{snapshotId}` (write-once published test/plan snapshots), `entitlements/{entitlementId}`, `distribution_grants/{grantId}` (explicit links granting selected learners read access to specific institutional items), `idempotency_keys/{key}`, and `audit_events/{eventId}` (append-only).

All reads and writes execute through server-only TypeScript repository classes implementing domain `*Repository` interfaces via Firebase Admin SDK. Firestore Security Rules default to **deny all client SDK access** (`allow read, write: if false;`), eliminating client-side rule drift.

- **Advantages:**
  - Structural isolation between `users/{userId}` and `tenants/{tenantId}` directly mirrors the Master Blueprint data-ownership invariant: leaving a tenant revokes membership under `tenants/{tenantId}` without touching `users/{userId}`.
  - Domain services stay 100% decoupled from Firestore SDK types, enabling unit testing with in-memory repositories and selective future Cloud SQL/BigQuery adoption.
  - Default-deny client rules remove the entire attack surface of direct browser-to-Firestore tampering or missed query-filter leaks.
  - Transactions, idempotency keys, and schema validation run consistently in TypeScript on trusted server boundaries.
- **Disadvantages:**
  - Every data fetch routes through Next.js server / Cloud Run rather than direct browser-to-Firestore WebSocket listeners (where real-time updates are genuinely needed later, scoped SSE/polling or explicitly reviewed read-only rules can be introduced via a dedicated ADR).
  - Cross-collection queries require intentional denormalised projections or distribution grant indexes.
- **Operational/cost/security implications:** Maximises security and tenant isolation; predictable read/write metering; composite indexes tracked cleanly in `firestore.indexes.json`.

### Option B — Flat Collections with `tenantId` / `ownerId` Fields + Direct Client Firestore SDK Access
Store shared collections (`study_plans`, `resources`, `attempts`, `assignments`) at top level filtered by `ownerId`/`tenantId` and accessed directly from browsers using Firestore Security Rules.

- **Advantages:**
  - Native client real-time subscriptions and offline SDK cache out of the box.
- **Disadvantages:**
  - High risk of cross-tenant leakage or personal/institutional boundary confusion when concurrent roles and selective distribution grants interact.
  - Complex Firestore Rules become hard to audit, test, and keep in sync with central entitlements and server-authoritative timers.
  - Couples UI components directly to Firestore document schemas, blocking future Cloud SQL migration for ledgers/assessments.
- **Operational/cost/security implications:** Elevated security and maintainability risk; conflicts with Blueprint §25 ("Avoid direct client-side privileged database access where server-side enforcement is required").

### Option C — Adopt Cloud SQL (PostgreSQL) as Primary Database from Phase 1
Skip Firestore entirely and provision Cloud SQL + relational ORM in Phase 1.

- **Advantages:**
  - Strong relational integrity, arbitrary joins, and multi-table ACID transactions from Day 1.
- **Disadvantages:**
  - Contradicts Blueprint §24 preferred initial Firestore direction.
  - Adds connection pooling, migration lifecycle, and always-on relational DB operational overhead before core learner MVP validates workload shape.
- **Operational/cost/security implications:** Premature infrastructure complexity in Phase 1; better kept as a targeted portability target behind repository interfaces for Phase 10/14+ if verified scale demands it.

## Recommended Decision

Adopt **Option A — Scope-Partitioned Firestore Collections Behind Server-Only Repository Interfaces + Default-Deny Client Rules**:

1. **Mandatory document metadata conventions:** Every persisted document carries explicit `schemaVersion`, `ownerScope` (`personal` | `institutional` | `platform`), `createdAt`, `updatedAt`, and—where applicable—`tenantId`, `sourceId`, `sourceVersion`, and `provenance`.
2. **Repository abstraction (`P1-01`):** Define base repository interfaces, pagination cursor types, transaction runner abstraction (`TransactionContext`), and error mapping in `src/shared/persistence/` (exact folder finalized in `P1-01`). Domain modules expose pure repository ports; Firestore implementations live strictly under `infrastructure/firestore/`.
3. **Transactions & idempotency:** All state-critical mutations (attempt submission, entitlement grants, imports, selective distribution) execute inside bounded Firestore transactions guarded by `idempotency_keys/{scope}:{key}` with deterministic replay semantics.
4. **Immutability & auditability:** Published assessment snapshots and audit events are write-once/append-only at the repository layer; updates to source banks create new versions rather than mutating published snapshots.
5. **Index & query hygiene:** Commit `firestore.indexes.json` and `firestore.rules` in source control; enforce bounded page sizes (never unbounded collection reads).

## Security, Privacy, and Data-Boundary Implications

- Default-deny `firestore.rules` (`allow read, write: if false;`) ensures zero unauthenticated or direct client-SDK database access.
- Every repository method accepting a `tenantId` or `userId` requires a verified server `ActorContext` (produced by `ADR-0003`)—never raw unvalidated client parameters.
- Selective institutional distribution uses explicit `distribution_grants` records so institutional rosters never silently expose all institutional records to learners or overwrite personal `users/{userId}` plans.
- Supports GDPR/portability exports by cleanly scoping all personal user subcollections under `users/{userId}`.

## Consequences

- **Positive:** Ironclad personal/institutional separation, fast unit testing with fake repositories, simple security auditing, and clean migration seam to Cloud SQL/BigQuery if future phases require it.
- **Negative / trade-offs:** Real-time push UI (e.g., exam lobby status in Phase 10) will require an explicit transport decision (SSE/polling/scoped listener) when that phase opens; denormalised read models require documented rebuild/consistency rules.
- **Follow-up work:** Scaffold repository port conventions in `P1-01`; author `firestore.rules` (default-deny) and `firestore.indexes.json` in Phase 2; define immutable assessment snapshot schema in `ADR-0015`.

## Owner Sign-Off Checklist

- [x] Approve **Option A** (Scope-partitioned Firestore roots + server-only repository interfaces + default-deny client rules).
- [x] Approve deferring Cloud SQL / BigQuery unless verified transactional/analytical workloads in Phases 10–19 justify them.
- [x] Confirm `users/{userId}` vs `tenants/{tenantId}` structural separation as mandatory baseline for all future module specs.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P0-05`)
- **Implementation milestone:** `P1-01` (repository interface conventions), Phase 2 (Firestore rules/indexes & first repositories)
- **Verification/evidence:** Repository unit tests & boundary isolation tests recorded in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P0-03` | Coding Agent (`P0-03`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P0-05` | Project Owner / Coding Agent (`P0-05`) |
