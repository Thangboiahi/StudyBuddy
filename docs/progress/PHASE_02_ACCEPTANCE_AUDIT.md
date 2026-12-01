# Phase 2 — Security, Identity, Roles & Exit Acceptance Audit

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Audit Date:** 28 November 2026 (`P2-06`)  
**Branch:** `phase/02-identity-and-security`  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§2–§3, §11, §17, §21, §25, §28, §42 Phase 2), [`../architecture/IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md), [`../plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](../plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md)

> **Truthfulness Policy:** Every control marked `PASS (Automated)` is backed by passing Vitest unit/integration tests, ESLint boundary rules, strict TypeScript type-checking, or production Next.js builds recorded in [`TEST_EVIDENCE.md`](TEST_EVIDENCE.md). Items requiring external cloud provisioning, legal sign-off, or owner GitHub UI sync remain explicitly marked `OPEN (Pre-Release Gate)` below.

## 1. Phase 2 Deliverable & Security Verification Matrix

| Phase 2 Deliverable | Status | Implementation & Verification Evidence |
|---|---|---|
| `P2-01` — Phase 2 ADRs (`ADR-0007`–`ADR-0010`) | `PASS (Owner Accepted 2026-11-28)` | [`ADR-0007`](../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md), [`ADR-0008`](../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md), [`ADR-0009`](../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md), and [`ADR-0010`](../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md) marked `ACCEPTED`; verified in `tests/unit/guardian-and-phase2-audit.test.ts` |
| `P2-01B` — Brand Amendment `CHG-001` & 7-state `StudyBuddyLogo` | `PASS (Automated)` | Product named **Study Buddy** (`by DD oodle`); zero legacy `"AI Study Buddy"` strings in `src/`; 7 token-driven states (`idle`, `loading`, `syncing`, `success`, `warning`, `error`, `offline`) + reduced-motion support verified in `tests/unit/loading-and-feedback.test.ts` |
| `P2-02` — Firebase Auth `__session` Cookie & CSRF Protection | `PASS (Automated)` | `FirebaseAdminSessionAdapter`, `CookieSessionProvider`, `validateCsrfAndOrigin`, `POST`/`GET`/`DELETE` `/api/auth/session`, `POST /api/auth/logout`, open-redirect `returnTo` sanitization, and `/auth/sign-in` verified in `tests/unit/session-guard.test.ts` and `tests/unit/auth-api.test.ts` |
| `P2-03` — Universal `AccountProfile`, Personal Theme & Default-Deny `firestore.rules` | `PASS (Automated)` | Root `firestore.rules` enforces `allow read, write: if false;`; `users/{userId}` & `users/{userId}/preferences/theme` repositories (`MemoryAccountRepository` + fail-closed `FirestoreAccountRepository`), `/api/account/*`, and `/app/account` verified in `tests/unit/account-and-firestore-rules.test.ts` |
| `P2-04` — Concurrent Roles, `membership != admin` & Tenant Isolation | `PASS (Automated)` | `roleAssignments/{assignmentId}`, `institutions/{institutionId}/memberships/{membershipId}`, `evaluateWorkspaceAccess`, `assertPersonalRecordAccess`, `GET /api/access/snapshot`, and guarded `/institution` (`?tenantId=` switcher), `/creator`, `/admin` verified in `tests/unit/access-and-roles.test.ts` |
| `P2-05` — Central `EntitlementService` & Redacted Append-Only `AuditEventLogger` | `PASS (Automated)` | `EntitlementService.evaluateAccess()` (`public_free`, owner, strict `(principalUserId, resourceType, resourceId)` non-transitivity, tenant matching, expiry, usage limits, `idempotencyKey`) and strictly append-only `AuditEventLogger` (`redactAuditMetadata` scrubbing tokens/secrets/emails, zero `update`/`delete` methods) wired across auth/account mutations and verified in `tests/unit/entitlements-and-audit.test.ts` |
| `P2-06` — Feature-Flagged `GuardianLink` & Role-Aware `AppShell` Nav | `PASS (Automated)` | `isGuardianSupervisionEnabled()` defaults to `false`; `evaluateGuardianAccess` enforces feature flag + `legalReviewSignedOff` + verified consent + explicit permissions; `assertGuardianExcludedFromPrivateData` unconditionally denies private notes/scratchpads/bookmarks/Error Notebook/drafts; `revokeGuardianLinkWithAudit` emits redacted audit log; `AppShell` + protected layouts surface role-aware navigation verified in `tests/unit/guardian-and-phase2-audit.test.ts` |

## 2. Explicit Open Pre-Release Gates (Not Defects)

1. **Live Firebase Project Credentials (Environment Gate):**
   - `firebase` and `firebase-admin` SDKs are installed and fail closed (`503 AUTH_NOT_CONFIGURED` / `503 PERSISTENCE_NOT_CONFIGURED`) until `NEXT_PUBLIC_FIREBASE_*` and `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` are provisioned via `set_up_firebase` or deployment environment secrets.
2. **Jurisdiction Minor-Consent & Child-Safety Legal Sign-Off (`ADR-0008` Gate):**
   - `ENABLE_GUARDIAN_SUPERVISION` defaults to `"false"` across all environments. Production/staging enablement remains blocked pending external legal sign-off per launch jurisdiction covering age-of-digital-consent thresholds, verifiable parental consent, and retention policies.
3. **GitHub Remote Sync (Container Auth Constraint):**
   - Local commits on `phase/02-identity-and-security` must be synced via AI Studio's **Push Changes** UI button (`KNOWN_ISSUES.md` #1).

## 3. Exit Determination

- **Phase 2 Exit Status:** **COMPLETE LOCALLY (`2026-11-28`, `P2-01`–`P2-06`)** — All automated security, isolation, entitlement, redaction, guardian feature-flag, lint, strict TypeScript, and standalone Next.js production build checks pass.
- **Next Active Phase:** **Phase 3 — Universal Learner Shell and Personal Workspace (`P3-01`)**.
