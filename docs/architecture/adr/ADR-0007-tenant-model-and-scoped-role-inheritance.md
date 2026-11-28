# ADR-0007 — Tenant/Organisation Model and Scoped Role Inheritance (Appendix B #3)

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 2 / `P2-01` (blocks `P2-04`, Phase 15 institutional tenancy)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§2.1–§2.2, §3 #1–#7, §12.2, §21, Appendix B #3); `docs/product/REQUIREMENTS_REGISTER.md` (`REQ-INV-01`, `REQ-INV-02`, `REQ-INV-03`, `REQ-CORE-02`, `REQ-INST-01`); [`../IDENTITY_AND_AUTHORIZATION.md`](../IDENTITY_AND_AUTHORIZATION.md); [`../DATA_MODEL.md`](../DATA_MODEL.md)

## Context

AI Study Buddy is an independent universal learner platform where one person may hold multiple concurrent roles (`independent_learner`, `student`, `teacher`, `parent_guardian`, `creator`, `institution_member`, `institution_admin`, `developer`, `platform_admin`) across personal and institutional contexts without ever being forced into separate accounts. Phase 2 (`P2-04`) implements the scoped role assignment and institutional membership engine. Before writing authorization code or Firestore composite indexes, we must lock the tenant/membership schema, anti-escalation inheritance boundaries, and workspace-switching verification rules.

## Decision Drivers

- **One universal account (`REQ-INV-02`, Blueprint §2.1):** Users must never need separate accounts to hold concurrent personal, creator, guardian, or multi-institution roles.
- **Membership is not privilege (`IDENTITY_AND_AUTHORIZATION.md` §2):** Institutional affiliation (`institution_member` / `student`) must confer zero implicit staff, teaching, distribution, or tenant-administration privileges.
- **Strict personal vs institutional isolation (`REQ-INV-03`, Blueprint §3):** Leaving or being removed from an institution must revoke tenant-scoped access while leaving `users/{userId}` and all personal Study Buddy data 100% intact.
- **Zero cross-tenant or upward privilege leakage (`REQ-CORE-02`, Blueprint §21):** Assigned teachers in one class must never inherit privileges over sibling classes, institution settings, other institutions, or platform administration.

## Options Considered

### Option A — Flat Global Role Array on `users/{userId}`
Store a single `roles: string[]` array directly on `users/{userId}` (or inside Firebase custom claims) without scoped `roleAssignments` or separate institutional membership records.

- **Advantages:**
  - Simple to read in a single `users/{userId}` lookup.
- **Disadvantages:**
  - Cannot scope a `teacher` to Class A in Institution 1 while acting as a `student` in Institution 2.
  - Causes cross-tenant privilege leakage and violates `membership != admin` because role strings lack `scopeType`, `scopeId`, and `tenantId` separation.
- **Operational/cost/security implications:** High authorization-leakage risk; incompatible with Blueprint §2.1–§3 and §21. **Rejected.**

### Option B — Separate Accounts per Institution or Role
Require users to register distinct email/auth accounts for personal learning, creator authoring, and each institution they join.

- **Advantages:**
  - Isolates each tenant behind separate credentials automatically.
- **Disadvantages:**
  - Directly violates the Blueprint §2.1 one-universal-account invariant (`REQ-INV-02`), fragments learner progress/derived plans, and breaks concurrent workspace switching.
- **Operational/cost/security implications:** Poor learner UX, duplicate identity support overhead, and blocked multi-role workflows. **Rejected.**

### Option C — Explicit Scoped `roleAssignments` + Explicit `institutions/{institutionId}/memberships/{membershipId}` with No Implicit Cross-Tenant or Upward Inheritance (Recommended)
Maintain universal account identity under `users/{userId}` strictly separate from scoped `roleAssignments/{assignmentId}` and `institutions/{institutionId}/memberships/{membershipId}`. Enforce zero implicit upward or cross-boundary inheritance and verify `(userId, action, scopeType, scopeId, tenantId)` server-side on every request.

- **Advantages:**
  - Supports arbitrary concurrent roles across personal, creator, and multiple institutions under one `userId`.
  - Enforces `membership != admin` structurally and makes institution departure cleanly revocable without touching `users/{userId}`.
  - Keeps UI workspace switching strictly as a presentation filter backed by independent server-side authorization checks.
- **Disadvantages:**
  - Requires explicit server queries over `roleAssignments` and `memberships` (mitigated with indexed queries and request-scoped `ActorContext` resolution).
- **Operational/cost/security implications:** Minimal read overhead (2 indexed queries per protected request/session resolution); maximises tenant isolation and auditability.

## Recommended Decision

Adopt **Option C — Explicit Scoped `roleAssignments` + Explicit `institutions/{institutionId}/memberships/{membershipId}` with No Implicit Cross-Tenant or Upward Inheritance**:

1. **Structural Identity Separation:**
   - Universal account identity lives under `users/{userId}` (`workspaceScope: "personal"`).
   - Institutional memberships live under `institutions/{institutionId}/memberships/{membershipId}`.
   - Scoped role grants live in `roleAssignments/{assignmentId}`.
2. **`RoleAssignment` Record Contract:**
   - `id` (`string`, opaque URL-safe ID)
   - `schemaVersion`: `1`
   - `userId` (`string`)
   - `role`: `'independent_learner' | 'student' | 'teacher' | 'parent_guardian' | 'creator' | 'institution_member' | 'institution_admin' | 'platform_admin' | 'developer'`
   - `scopeType`: `'global' | 'personal' | 'institution' | 'course_class_batch' | 'group' | 'resource' | 'task'`
   - `scopeId` (`string`)
   - `tenantId`: `string | null`
   - `status`: `'active' | 'suspended' | 'revoked' | 'expired'`
   - `grantedBy` (`string`), `grantedAt` (ISO-8601 UTC), `revokedAt?` (ISO-8601 UTC), `createdAt` (ISO-8601 UTC), `updatedAt` (ISO-8601 UTC).
3. **`InstitutionMembership` Record Contract:**
   - `id` (`string`)
   - `schemaVersion`: `1`
   - `institutionId` (`string`)
   - `userId` (`string`)
   - `membershipStatus`: `'invited' | 'active' | 'suspended' | 'departed'`
   - `joinedAt?` (ISO-8601 UTC), `departedAt?` (ISO-8601 UTC), `createdAt` (ISO-8601 UTC), `updatedAt` (ISO-8601 UTC).
   - **Rule:** Membership alone grants ZERO administrative or teacher privileges.
4. **Inheritance & Scope Traversal Rules:**
   - **Zero implicit upward inheritance:** A `teacher` assigned to a `course_class_batch` or `group` NEVER inherits `institution_admin`; an `institution_admin` NEVER inherits `platform_admin`.
   - **Zero cross-boundary inheritance:** No institutional role (`teacher`, `institution_admin`, `institution_member`) ever grants read/write access to a learner's `workspaceScope: "personal"` records (`users/{userId}/...`).
   - **Narrow downward scope within institution-owned hierarchy only:** An active `institution_admin` may administer institution-owned courses, memberships, and institutional distribution governance strictly inside their own `tenantId`; a `teacher` acts only inside their explicitly assigned `course_class_batch` or `group` scopes.
5. **Workspace Context Switcher Enforcement:**
   - UI workspace context selection is a **presentation filter only**; every Server Component, Route Handler, Server Action, and API endpoint MUST independently verify `(userId, action, scopeType, scopeId, tenantId)` server-side (`ADR-0003`).
6. **Institution Departure Invariant:**
   - Leaving or being removed from an institution sets `membershipStatus = "departed"` (recording `departedAt`) and transitions institution-scoped `roleAssignments` for that `tenantId` to `revoked`, leaving `users/{userId}` and all personal Study Buddy data completely intact.
7. **Firestore Composite Index Plan (`firestore.indexes.json` in Phase 2):**
   - `roleAssignments`: `(userId ASC, status ASC, tenantId ASC)` for resolving a principal's active workspace/tenant roles.
   - `roleAssignments`: `(tenantId ASC, scopeType ASC, scopeId ASC, status ASC)` for tenant staff/roster administration.

## Security, Privacy, and Data-Boundary Implications

- Client-submitted `role`, `tenantId`, or workspace-context headers/cookies are treated as untrusted hints only; server code resolves authoritative grants from `roleAssignments` and `memberships`.
- All role grants, suspensions, and revocations emit immutable `auditEvents` entries (`ADR-0010`).
- Cross-tenant queries are structurally blocked by mandatory `tenantId` scoping in repository ports (`ADR-0004`).

## Consequences

- **Positive:** Clean concurrent role model, deterministic tenant isolation, safe multi-institution support on one account, and testable anti-escalation boundaries.
- **Negative / trade-offs:** Requires composite indexes on `roleAssignments` and explicit revocation synchronization when a membership transitions to `departed`.
- **Cost / Quota / Migration:** Negligible Firestore index overhead in Phase 2; two indexed queries per auth-context lookup; cleanly portable to PostgreSQL relational joins later behind `src/server/persistence/` repository interfaces if institutional scale warrants it.
- **Follow-up work:** Implement scoped `roleAssignments` + `memberships` engine, workspace switcher guard, and negative cross-tenant/departure tests in `P2-04`.

## Owner Sign-Off Checklist

- [x] Approve **Option C** (Scoped `roleAssignments` + `institutions/{institutionId}/memberships/{membershipId}` with zero upward/cross-boundary inheritance).
- [x] Confirm `membershipStatus = "departed"` + institution role revocation preserves all personal `users/{userId}` records without deletion.
- [x] Approve planned composite indexes on `roleAssignments` for Phase 2 `firestore.indexes.json`.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P2-02`)
- **Implementation milestone:** Phase 2 / `P2-04` (extended for full classroom workflows in Phase 15)
- **Verification/evidence:** Unit & negative cross-tenant/departure tests in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P2-01` | Coding Agent (`P2-01`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P2-02` | Project Owner / Coding Agent (`P2-02`) |
