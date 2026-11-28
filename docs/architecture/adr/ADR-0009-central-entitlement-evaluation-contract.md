# ADR-0009 — Central Entitlement Evaluation Contract Shared by UI, APIs, Storage, and Jobs (Appendix B #7)

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 2 / `P2-01` (blocks `P2-05`, Phases 4, 9–10, 13–18)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§3 #8, §17, §23, §25, §28, Appendix B #7); `docs/product/REQUIREMENTS_REGISTER.md` (`REQ-CORE-04`, `REQ-MKT-01`, `REQ-MKT-02`, `REQ-SEC-02`); [`../IDENTITY_AND_AUTHORIZATION.md`](../IDENTITY_AND_AUTHORIZATION.md); [`../DATA_MODEL.md`](../DATA_MODEL.md)

## Context

Study Buddy supports free public content, private personal drafts, selective institutional distribution, author invitations, bundles, subscriptions, and paid marketplace listings across study plans, syllabi, resources, question banks, tests, courses, live classes, and files. Without one authoritative server-side entitlement evaluation contract, UI routes, API handlers, storage download minters, and background jobs will drift—causing paid/private leaks or broken revocations. Phase 2 (`P2-05`) establishes this central contract ahead of all content/assessment/commerce modules.

## Decision Drivers

- **Single authoritative enforcement contract (`REQ-CORE-04`, Blueprint §17):** UI, Route Handlers, Server Actions, GCS signed-URL minters, and background jobs must share one server-side evaluation contract.
- **Strict resource non-transitivity (Blueprint §17, `IDENTITY_AND_AUTHORIZATION.md` §2):** Having access to a study plan or syllabus must NEVER implicitly grant access to paid, private, or institution-restricted resources referenced by that plan.
- **Ledger separation:** Access entitlements must remain separate from optional integrated AI inference credits, developer API request quotas, and commerce payment ledgers.
- **Idempotency & auditability (`REQ-SEC-02`):** Entitlement grants and revocations must be idempotent, server-timestamped, and backed by an append-only audit trail.

## Options Considered

### Option A — Per-Module Ad-Hoc Boolean Flags (`isPaid`, `enrolledUserIds`)
Check ad-hoc boolean flags or embedded user arrays inside individual feature route handlers and React components.

- **Advantages:**
  - Quick to prototype inside a single module.
- **Disadvantages:**
  - Causes authorization drift across UI vs API vs file downloads, fails usage-limit/expiry enforcement, leaks transitive links inside plans, and breaks cleanly audited revocation.
- **Operational/cost/security implications:** High risk of inconsistent paywall/tenant enforcement across surfaces. **Rejected.**

### Option B — Live Third-Party Payment-Gateway Calls on Every Access Check
Query external payment-gateway subscription APIs synchronously on each page load, download, or attempt request.

- **Advantages:**
  - Reads billing state directly from the payment processor.
- **Disadvantages:**
  - High latency, external single point of failure, rate-limit risk, and cannot model non-payment grants (institutional enrolments, author invitations, promo grants, or item-level revocations).
- **Operational/cost/security implications:** Unacceptable reliability, latency, and coupling; violates Phase 14 payment-staging boundary. **Rejected.**

### Option C — Central Server-Side `EntitlementService.evaluateAccess()` Contract Backed by `entitlements/{entitlementId}` + Append-Only Grant/Revocation Ledger (Recommended)
Implement one `server-only` `EntitlementService.evaluateAccess()` contract evaluating typed `EntitlementCheckInput` against `entitlements/{entitlementId}` and explicit resource ownership/visibility rules, backed by an append-only grant/revocation ledger and strict per-resource non-transitivity.

- **Advantages:**
  - Consistent deny-by-default evaluation across SSR pages, APIs, signed-URL storage generators, and background workers.
  - Supports all grant sources (`purchase`, `bundle`, `subscription`, `institution_enrolment`, `author_invitation`, `complimentary_promo`) with deterministic `reasonCode` diagnostics.
  - Cleanly prevents plan-to-resource transitive escalation and keeps commerce/AI/API ledgers separate.
- **Disadvantages:**
  - Requires every future resource module to pass explicit `resourceType`, `resourceId`, and `resourceVisibility` metadata into `evaluateAccess()`.
- **Operational/cost/security implications:** Low Firestore read cost (indexed single-principal/resource queries); high security consistency and testability.

## Recommended Decision

Adopt **Option C — Central Server-Side `EntitlementService.evaluateAccess()` Contract**:

1. **Canonical Server-Only Input (`EntitlementCheckInput`):**
   ```ts
   export interface EntitlementCheckInput {
     readonly principalUserId: string | null;
     readonly resourceType:
       | 'study_plan'
       | 'syllabus'
       | 'resource'
       | 'question_bank'
       | 'test'
       | 'test_series'
       | 'course'
       | 'live_class'
       | 'file';
     readonly resourceId: string;
     readonly action: 'read' | 'attempt' | 'download' | 'adopt' | 'join';
     readonly tenantId?: string | null;
     readonly resourceOwnerUserId?: string | null;
     readonly resourceVisibility?:
       | 'public_free'
       | 'public_paid'
       | 'private'
       | 'unlisted'
       | 'invite_only'
       | 'institution_restricted';
     readonly now?: Date;
   }
   ```
2. **Canonical Evaluation Output (`EntitlementCheckResult`):**
   ```ts
   export interface EntitlementCheckResult {
     readonly allowed: boolean;
     readonly reasonCode:
       | 'GRANTED_OWNER'
       | 'GRANTED_PUBLIC_FREE'
       | 'GRANTED_ENTITLEMENT'
       | 'DENIED_UNAUTHENTICATED'
       | 'DENIED_NO_ENTITLEMENT'
       | 'DENIED_EXPIRED'
       | 'DENIED_REVOKED'
       | 'DENIED_SUSPENDED'
       | 'DENIED_USAGE_LIMIT_REACHED'
       | 'DENIED_TENANT_MISMATCH';
     readonly matchedEntitlementId?: string;
     readonly effectiveUntil?: string | null;
     readonly remainingUsage?: number | null;
   }
   ```
3. **`Entitlement` Record Contract (`entitlements/{entitlementId}`):**
   - `id` (`string`, opaque URL-safe ID)
   - `schemaVersion`: `1`
   - `principalUserId` (`string`)
   - `resourceType` (union matching `EntitlementCheckInput['resourceType']`)
   - `resourceId` (`string`)
   - `grantSource`: `'purchase' | 'bundle' | 'subscription' | 'institution_enrolment' | 'author_invitation' | 'complimentary_promo'`
   - `grantedBy` (`string` actor/service ID)
   - `tenantId`: `string | null`
   - `status`: `'active' | 'expired' | 'revoked' | 'suspended'`
   - `startsAt` (ISO-8601 UTC), `endsAt?` (ISO-8601 UTC), `usageLimit?` (`number`), `usageCount` (`number`)
   - `idempotencyKey` (`string`)
   - `createdAt` (ISO-8601 UTC), `updatedAt` (ISO-8601 UTC), `revokedAt?` (ISO-8601 UTC).
4. **Non-Transitivity Invariant:**
   - Access to a `study_plan` or `syllabus` NEVER implicitly grants access to a paid, private, or institution-restricted `resource`, `test`, or `file` referenced inside that plan. Every resource, file, and assessment evaluation invokes `EntitlementService.evaluateAccess()` independently for its own `resourceType` and `resourceId`.
5. **Ledger Separation Invariant:**
   - Access entitlements under `entitlements/{entitlementId}` remain strictly separate from optional integrated AI credit balances, developer API request quotas (`Phase 16`), and financial/refund ledgers (`Phase 14`).
6. **Uniform Cross-Surface Enforcement:**
   - Next.js Server Components, Route Handlers, Server Actions, GCS signed-URL generators (`ADR-0011`), and background workers MUST all call `EntitlementService.evaluateAccess()`—never ad-hoc UI checks.

## Security, Privacy, and Data-Boundary Implications

- Unauthenticated principals requesting non-`public_free` resources fail closed with `DENIED_UNAUTHENTICATED`.
- When `resourceVisibility === 'institution_restricted'`, requests without matching verified tenant membership (`ADR-0007`) fail closed with `DENIED_TENANT_MISMATCH`.
- Grant/revocation mutations require an `idempotencyKey` inside a server transaction (`DATA_MODEL.md` §4) and emit immutable audit events (`ADR-0010`).

## Consequences

- **Positive:** One testable, deterministic contract governs all future modules (`Phases 4–18`), eliminates paywall/file-download drift, and delivers clear denial diagnostics.
- **Negative / trade-offs:** Every protected read/download/attempt path incurs a central entitlement check (can be request-memoised safely per request lifecycle).
- **Cost / Quota / Migration:** Indexed `(principalUserId, resourceType, resourceId, status)` lookups keep Firestore reads minimal; ledger-backed design maps cleanly to Cloud SQL in Phase 14 commerce if transactional volume justifies migration.
- **Follow-up work:** Implement `EntitlementService.evaluateAccess()` and negative expiry/revocation/usage-limit/tenant-mismatch tests in `P2-05`.

## Owner Sign-Off Checklist

- [x] Approve **Option C** (`EntitlementService.evaluateAccess()` central server contract + `entitlements/{entitlementId}` schema).
- [x] Confirm strict non-transitivity (plan/syllabus access never unlocks referenced paid/private/restricted resources).
- [x] Confirm separation of access entitlements from AI credits, developer API quotas, and commerce payment ledgers.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P2-02`)
- **Implementation milestone:** Phase 2 / `P2-05` (consumed by Phases 4, 9–10, 13–18)
- **Verification/evidence:** Entitlement unit & negative denial tests in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P2-01` | Coding Agent (`P2-01`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P2-02` | Project Owner / Coding Agent (`P2-02`) |
