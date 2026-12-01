# Phase 2 — Core Identity, Roles, Permissions and Account Foundation

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 28 November 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§2–§3, §11, §17, §21, §25, §28, §36, §42 Phase 2, Appendix B), [`../../architecture/IDENTITY_AND_AUTHORIZATION.md`](../../architecture/IDENTITY_AND_AUTHORIZATION.md), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY` (`phase/02-identity-and-security`) — `P2-01` (`ADR-0007`–`ADR-0010` `ACCEPTED`), `P2-01B` (`036800d`), `P2-02` (`3ce8fed`), `P2-03` (`f8c8ee6`), `P2-04` (`0109b06`), `P2-05` (`01f2923`), and `P2-06` complete locally; see [`../../progress/PHASE_02_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_02_ACCEPTANCE_AUDIT.md); Phase 3 (`P3-01`) ready next

## Phase Objective

Enable users to authenticate via server-verified Firebase Auth session cookies, manage one universal personal account supporting concurrent roles (`learner`, `student`, `teacher`, `institution_admin`, `creator`, `guardian`, `developer`, `support`, `platform_admin`), enforce tenant/membership isolation (`membership != admin`), evaluate access through a central Entitlement Service with redacted immutable audit logging, and establish the Parent/Guardian consent schema behind a legal-review feature gate (`ADR-0008`).

## Entry Gate Prerequisites

- [x] Phase 1 (`P1-01`–`P1-05`) owner visual spot-check completed and Phase 1 exit approved (`2026-11-28`); `ADR-0007`–`ADR-0010` approved (`ACCEPTED` on `2026-11-28`).
- [ ] Firebase Auth & Firestore live project provisioning (`set_up_firebase` interactive confirmation flow when live deployment credentials are configured; server/client fail-closed session verification implemented in `P2-02`).

## Bounded Sequential Tasks

### `P2-01` — Draft Phase 2 Architecture Decision Records (`ADR-0007`–`ADR-0010`)
- **Status:** **COMPLETE (`phase/02-identity-and-security` @ `8e3093a`; Owner Approved `ACCEPTED` on `2026-11-28`)** — `ADR-0007`–`ADR-0010` authored, cross-linked in `docs/INDEX.md` and `docs/architecture/TECHNICAL_ARCHITECTURE.md`, and transitioned to `ACCEPTED`.
- **Objective:** Draft the 4 Phase 2-blocking ADRs ([`ADR-0007`](../../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md) tenant/organisation model & scoped role inheritance, [`ADR-0008`](../../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md) parent/guardian consent & age-appropriate access with mandatory pre-release jurisdiction legal gate, [`ADR-0009`](../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md) central entitlement evaluation contract across UI/API/storage/jobs, [`ADR-0010`](../../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md) audit log retention & PII redaction) with status `PROPOSED` for project-owner review and acceptance.
- **Dependencies:** Phase 1 Exit Sign-Off (`P1-05`).
- **Acceptance Criteria:**
  1. All 4 ADRs include Context, Decision Drivers, >=3 Options, Recommended Decision, Security/Privacy/Data-Boundary Implications, Consequences, and Owner Sign-Off Checklist.
  2. Cross-linked in `docs/INDEX.md` and `docs/architecture/TECHNICAL_ARCHITECTURE.md` with zero broken relative links.
- **Verification:** Relative Markdown link check, required ADR section/status check, `npm run lint`, `npm run typecheck`, `npm test`.
- **Model / Thinking Policy:** `Gemini 4 Neon` — High (or coordinator pre-specified ADRs executed on `Gemini 4 Hydrogen` — Medium).

### `P2-02` — Server-Side Firebase Auth Session Verification & Sign-In/Out Flow
- **Status:** **COMPLETE LOCALLY (`phase/02-identity-and-security`)** — Implemented `FirebaseAdminSessionAdapter`, `CookieSessionProvider`, `validateCsrfAndOrigin`, `/api/auth/session` + `/api/auth/logout`, `/auth/sign-in`, `SignOutButton`, `AppShell` learner summary, and unit/API integration tests.
- **Objective:** Replace the Phase 1 deny-by-default stub with a real `CookieSessionProvider` + `FirebaseAdminSessionAdapter` verifying HTTP-only `__session` cookies server-side (`ADR-0003`), CSRF/origin validation on `/api/auth/session` and `/api/auth/logout` handlers, and safe `returnTo` redirect preservation while failing closed when Firebase env vars are unconfigured.
- **Dependencies:** `P2-01` (`ADR-0007`–`ADR-0010` `ACCEPTED`).
- **Acceptance Criteria:**
  1. Unauthenticated requests to `(app)`, `(institution)`, `(creator)`, `(admin)`, and protected `/api/*` endpoints fail closed (`401`/`403` / `WorkspaceAccessBoundary`).
  2. Valid HTTP-only session cookies resolve a verified `ActorContext`; invalid/expired/revoked tokens are rejected without silent fallback.
  3. Open-redirect attempts in `returnTo` are sanitized cleanly.
- **Verification:** Unit & integration tests with mock Firebase token verifier (`npm test`), `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`.
- **Model / Thinking Policy:** `Gemini 4 Hydrogen` — Medium (`Gemini 4 Neon` review if security-boundary changes arise).

### `P2-03` — Universal Account Profile Repository & Personal Preferences Sync
- **Status:** **COMPLETE (`phase/02-identity-and-security` @ `f8c8ee6`)** — Implemented default-deny `firestore.rules` + baseline `firestore.indexes.json`, `AccountProfile` & `PersonalThemePreference` repositories (`MemoryAccountRepository` + fail-closed `FirestoreAccountRepository`), `/api/account/profile` + `/api/account/preferences/theme` endpoints, `/app/account` UI (`AccountPreferencesPanel`), and unit/API tests.
- **Objective:** Implement the universal `UserAccount` and personal preferences repositories (`ADR-0004` interface + in-memory test adapter + Firestore server adapter under `users/{userId}`), including server-backed theme preference sync (`ADR-0005`), default-deny `firestore.rules`, and baseline `firestore.indexes.json`.
- **Dependencies:** `P2-02` + accepted `ADR-0004` / `ADR-0005`.
- **Acceptance Criteria:**
  1. Authenticated users create/read/update their universal profile and personal theme preferences under `users/{userId}` without requiring any institution membership.
  2. Leaving or having no institution never modifies or deletes `users/{userId}` data.
  3. `firestore.rules` enforces default-deny client access (`allow read, write: if false;`).
- **Verification:** Repository adapter unit tests (including `schemaVersion` & `workspaceScope: 'personal'` invariants), `npm run lint`, `npm run typecheck`, `npm test`, `NODE_ENV=production npm run build`.
- **Model / Thinking Policy:** `Gemini 4 Hydrogen` — Medium.

### `P2-04` — Concurrent Role Assignments, Workspace Context Switcher & Tenant Scoping Engine
- **Status:** **COMPLETE (`phase/02-identity-and-security` @ `0109b06`)** — Implemented `src/server/access/*` (`RoleAssignment`, `InstitutionSummary`, `InstitutionMembership`, `MemoryAccessRepository`, fail-closed `FirestoreAccessRepository`, `evaluateWorkspaceAccess`, `assertPersonalRecordAccess`, `buildAuthorizedWorkspaceNav`), updated `firestore.indexes.json`, hydrated `CookieSessionProvider` + `requireWorkspaceAccess`, added `GET /api/access/snapshot` (`no-store`), updated `WorkspaceAccessBoundary`, `/app`, `/app/account`, `/institution` (`?tenantId=` context switcher + `membership != admin` + personal-isolation boundary), `/creator`, `/admin`, and added `tests/unit/access-and-roles.test.ts`.
- **Objective:** Implement scoped `roleAssignments` (`global`, `institution`, `course`, `group`, `resource`), `institutions/{institutionId}/memberships/{membershipId}`, strict `membership != admin` enforcement, and the server-verified workspace context switcher across personal and institutional scopes (`IDENTITY_AND_AUTHORIZATION.md`).
- **Dependencies:** `P2-01` (`ADR-0007` accepted), `P2-03`.
- **Acceptance Criteria:**
  1. One universal user account can hold concurrent roles across personal, creator, and multiple institutions without separate accounts.
  2. Institution membership alone grants zero admin/teacher/cross-tenant privileges and zero access to another learner's personal `users/{userId}` data.
  3. Workspace context switching verifies membership/role server-side on every request (client role headers/cookies treated as untrusted).
- **Verification:** Positive and negative authorization matrix unit tests (cross-tenant denial, membership != admin, role revocation), `npm run lint`, `npm run typecheck`, `npm test`, `NODE_ENV=production npm run build`.
- **Model / Thinking Policy:** `Gemini 4 Hydrogen` — Medium/High.

### `P2-05` — Central Entitlement Evaluation Service & Redacted Immutable Audit Logger
- **Status:** **COMPLETE (`phase/02-identity-and-security` @ `01f2923`)** — Implemented `src/server/entitlements/*` (`EntitlementService.evaluateAccess()`, idempotent `grantEntitlementIdempotent` & `revokeEntitlementById`, `MemoryEntitlementRepository`, fail-closed `FirestoreEntitlementRepository`, strict non-transitivity across resources) and `src/server/audit/*` (`AuditEventLogger`, `redactAuditMetadata()`, strictly append-only `MemoryAuditRepository` & fail-closed `FirestoreAuditRepository` with zero update/delete methods), wired best-effort audit emission into `/api/auth/session`, `/api/auth/logout`, `/api/account/profile`, and `/api/account/preferences/theme`, and added `tests/unit/entitlements-and-audit.test.ts`.
- **Objective:** Implement the shared server-side `EntitlementEvaluationService` (`ADR-0009`) used across UI routes, API handlers, and future storage/job guards, plus the append-only, PII-redacted `AuditEventLogger` (`ADR-0010`) recording role changes, session revocations, denied access attempts, and entitlement grants.
- **Dependencies:** `P2-01` (`ADR-0009` & `ADR-0010` accepted), `P2-04`.
- **Acceptance Criteria:**
  1. Every protected workspace and API guard delegates authorization/entitlement decisions through the central service rather than ad-hoc checks.
  2. Audit events are strictly append-only (`immutable-append-only`) and automatically redact tokens, passwords, secrets, and unnecessary PII.
  3. Negative tests verify denied entitlements, revoked roles, and cross-tenant isolation produce explicit denials + redacted audit records.
- **Verification:** Unit & boundary denial tests (`npm test`), `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`.
- **Model / Thinking Policy:** `Gemini 4 Hydrogen` — Medium/High.

### `P2-06` — Parent/Guardian Consent Model (Feature-Flagged), Role-Aware Shell & Phase 2 Exit Audit
- **Status:** **COMPLETE LOCALLY (`phase/02-identity-and-security`)** — Implemented `isGuardianSupervisionEnabled()` (`ENABLE_GUARDIAN_SUPERVISION=false` default), `src/server/guardian/*` (`MemoryGuardianRepository`, fail-closed `FirestoreGuardianRepository`, `evaluateGuardianAccess`, `assertGuardianExcludedFromPrivateData`, `revokeGuardianLinkWithAudit`), role-aware `AppShell` navigation (`WorkspaceSessionNavProvider`, `buildRoleAwareWorkspaceNav`) wired across `(app)`, `(institution)`, `(creator)`, and `(admin)` layouts & pages, `/app/account` supervision legal-gate notice, `tests/unit/guardian-and-phase2-audit.test.ts`, and `docs/progress/PHASE_02_ACCEPTANCE_AUDIT.md`.
- **Objective:** Implement the `guardianLinks` & consent data model strictly behind a disabled-by-default feature flag until jurisdiction legal review (`ADR-0008`), wire role-aware workspace navigation across `(app)`, `(institution)`, `(creator)`, and `(admin)` shells (`AppShell`), and execute the Phase 2 security & exit audit.
- **Dependencies:** `P2-01` (`ADR-0008` accepted), `P2-05`.
- **Acceptance Criteria:**
  1. Guardian supervision routes/actions fail closed when the legal-gate feature flag is off, and enforce explicit scoped consent when enabled in test harnesses.
  2. Authenticated users see only authorized workspace links in `AppShell`, while direct URLs to unauthorized workspaces still enforce server-side denial.
  3. Full lint, strict typecheck, security/authorization test suite, production build, and Phase 2 audit records pass.
- **Verification:** Full test suite + security boundary tests (`npm test`), `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`, Phase 2 acceptance audit log.
- **Model / Thinking Policy:** `Gemini 4 Hydrogen` — Medium (`Gemini 4 Neon` High recommended for Phase 2 security exit review).
