# Identity, Roles, Tenancy, and Authorization Specification (Phase 0 Baseline)

**Version:** 0.3.0  
**Status:** Phase 2 Complete Locally (`ADR-0007`–`ADR-0010` `ACCEPTED` on `2026-11-28`; `P2-02`–`P2-06` server session, personal account persistence, scoped role/tenant isolation, central entitlement evaluator, redacted append-only audit logger, feature-flagged `GuardianLink`, and role-aware shell navigation implemented)  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§2, §3, §11, §17, §21, §28)  
**Related Architecture:** [`TECHNICAL_ARCHITECTURE.md`](TECHNICAL_ARCHITECTURE.md), [`adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md`](adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md), [`adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md`](adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md), [`adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md`](adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md), [`adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md`](adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md), [`adr/ADR-0009-central-entitlement-evaluation-contract.md`](adr/ADR-0009-central-entitlement-evaluation-contract.md), [`adr/ADR-0010-audit-log-retention-and-pii-redaction.md`](adr/ADR-0010-audit-log-retention-and-pii-redaction.md)

---

## 1. Universal Single-Account Identity & Concurrent Role Model

Study Buddy separates **who a person is** from **where they belong** and **what they are permitted to do**:

- **Universal Account (`UserIdentity` / `uid`):** One independent account per person across their entire learning lifetime. Never force separate accounts to hold multiple roles or join institutions.
- **Membership (`Membership`):** Records an active relationship between a `uid` and a scoped entity (e.g., an institution, class/batch, group, or guardian link). **Membership alone never grants administrative rights.**
- **Role Assignment (`RoleAssignment`):** Scoped grant attaching a canonical role to a `(uid, scopeType, scopeId)` tuple with lifecycle state (`active`, `suspended`, `revoked`), actor provenance, and audit history.
- **Workspace Context (`WorkspaceContext`):** The active UI/API operating context selected by the user (e.g., Personal Learner, Teacher in Institution A, Parent/Guardian for Dependent B, Creator Studio). Switching context changes visible tools and the server-verified permission boundary; **it never changes account identity or merges personal and institutional data.**

### 1.1 Canonical Concurrent Roles

| Role Key | Default Workspace Context | Primary Scope(s) | Summary & Boundary |
|---|---|---|---|
| `independent_learner` | Personal Learner | `personal` | Default role on every Universal Account. Full agency over personal goals, derived plans, notes, bookmarks, Error Notebook, and private practice. |
| `student` | Personal / Institutional Learner View | `institution`, `course_class_batch`, `group` | Learner enrolled in an institution/course. Receives selectively distributed institutional syllabi, assignments, and tests while personal data remains private. |
| `teacher` | Institution Staff | `institution`, `course_class_batch`, `group`, `resource`, `task` | Authorised educator within an institution. Creates/distributes institutional content/assessments to assigned classes/groups and views only permitted academic results. |
| `parent_guardian` | Guardian Supervision | `personal` (linked dependent), `institution` (where authorised) | Explicit, consent-bound supervisor for learners in Class 12 and below. Sees only permitted visibility tiers and executes only approval-gated actions. |
| `creator` | Creator Studio | `personal`, `resource` (published/marketplace) | Authors reusable syllabi, resources, plans, question banks, and tests for sharing or marketplace distribution under explicit licensing/provenance. |
| `institution_member` | Institution Member | `institution` | Baseline non-privileged affiliation with an institution. Proves affiliation only; carries no staff, distribution, or administrative privileges unless paired with an explicit scoped role. |
| `institution_admin` | Institution Admin | `institution` | Manages a single tenant's configuration, staff/student rosters, institutional policies, and selective distribution governance. Zero access to learners' private `users/{uid}` records or other tenants. |
| `developer` | Developer Portal | `global` (developer account), `resource` (OAuth app / API key) | Registers third-party/coaching/DD-oodle apps, manages scoped OAuth credentials/webhooks, and consumes versioned public APIs within granted scopes and usage limits (Phase 16+). |
| `platform_admin` | Platform Operations | `global` | Internal Study Buddy trust, safety, moderation, support, and operational administration. Subject to least privilege, explicit justification, and mandatory audit logging. |

---

## 2. Scope Hierarchy & Anti-Escalation Invariants

Every permission check evaluates a concrete `(principal, action, targetResource, scopeType, scopeId)` tuple across seven scope levels:

| Level | Scope Key | Example Target | Isolation Rule |
|---|---|---|---|
| 1 | `global` | Platform config, public catalogue, developer portal | Only `platform_admin` (for ops) or explicitly scoped self-service principals (`developer` own apps). |
| 2 | `personal` | `users/{uid}/...` (goals, derived plans, notes, bookmarks, private attempts, theme) | Owned exclusively by `uid`. Institutions and guardians cannot read/write unless an explicit, scoped, revocable share or consent rule permits it. |
| 3 | `institution` | `tenants/{tenantId}/...` (rosters, tenant settings, institutional banks) | Strict tenant isolation. No cross-tenant queries or leakage between institutions. |
| 4 | `course_class_batch` | Specific class, cohort, or academic batch inside a tenant | Staff assigned to Class A cannot access rosters, assignments, or submissions in Class B unless granted. |
| 5 | `group` | Sub-group, study batch, or targeted distribution cohort | Enables selective institutional distribution to a subset of learners. |
| 6 | `resource` | Specific syllabus, study plan, resource item, question bank, or published test | Governed by ownership + Central Entitlement / Distribution Grant evaluation. |
| 7 | `task` | Specific assignment submission, test attempt, evaluation task, or review item | Scoped to assigned learner, authorised evaluator/teacher, and release policy (no early answer-key or restricted-result leaks). |

### Non-Negotiable Anti-Escalation Rules
1. **Membership ≠ Admin:** Holding `institution_member` or `student` never implies `teacher` or `institution_admin` privileges.
2. **Role ≠ Unrestricted Visibility:** Holding `teacher`, `institution_admin`, or `parent_guardian` never grants blanket read access to a learner's private personal records.
3. **Plan Access ≠ Implicit Resource Access:** Access to a study plan never implicitly grants access to paid or private resources referenced inside that plan (Blueprint §17).
4. **Subscription ≠ Blanket Access:** Holding any subscription tier never bypasses explicit item-level entitlements, institutional tenant boundaries, or release policies.

---

## 3. Server-Side Authorization & Central Entitlement Contract

Per [`ADR-0003`](adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md) and [`ADR-0004`](adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md), **all authorization is deny-by-default and strictly enforced on trusted server boundaries** (RSC loaders, Server Actions, Route Handlers, Cloud Run services, GCS signed-URL minters, and background jobs).

### 3.1 Server Evaluation Pipeline (Every Protected Request)
1. **Authenticate session:** Verify HTTP-only Firebase session cookie (`__session`) server-side (`checkRevoked: true` on privileged mutations).
2. **Resolve authoritative `ActorContext`:** Load universal account status, active memberships, scoped role assignments, and guardian links from server stores. **Never trust client-submitted role names, `tenantId` claims without membership verification, or hidden UI state.**
3. **Enforce data-ownership & tenant boundary:** Confirm requested `personal` path belongs to `actor.uid` (or holds an explicit share/guardian grant) and requested `institution` path belongs to an authorised `tenantId`.
4. **Evaluate Role × Action permission:** Check scoped role permission against the matrix in Section 5.
5. **Evaluate Central Entitlement / Distribution Grant:** Where resource access, downloads, paid content, or institutional distribution apply, invoke the Central Entitlement service checking:
   - `principal` (`uid` / `tenantId` / `groupId`)
   - `resource` (ID + version/type)
   - `grantSource` (`purchase` | `invitation` | `institution` | `subscription` | `bundle` | `complimentary`)
   - `grantingActor`, `effectiveFrom` / `expiresAt`, `status` (`active` | `suspended` | `revoked`), `usageLimits`, `conditions`, `scope`, and `revocationHistory`.
6. **Emit audit trail:** Record append-only `audit_events` for permission denials, role/membership changes, consent updates, selective distribution actions, result overrides, and sensitive exports.

### 3.2 Personal vs Institutional Lifecycle Guarantees
- **No silent takeover:** Joining an institution never overwrites personal goals, theme preferences, calendars, or study plans (`users/{uid}/...`). Source institutional plans spawn personal **derived plan instances** owned by the learner.
- **Selective institutional distribution:** Institutional items stay hidden from learners until an authorised `teacher` or `institution_admin` creates an explicit `distribution_grant` targeting specific learners, classes, or groups.
- **Voluntary learner sharing:** Learners may voluntarily share selected personal items (e.g., a personal plan or portfolio highlight) via explicit, scoped, revocable share grants.
- **Leaving an institution:** Revoking or ending an institutional membership removes access to `tenants/{tenantId}` staff/private records and future institutional grants, while **preserving 100% of the learner's Universal Account, personal workspace, derived plans, notes, bookmarks, private practice history, and entitled exports.**

---

## 4. Parent/Guardian Supervision Boundary (Class 12 and Below)

Modelled as explicit, consent-governed relationships (`GuardianLink`) — detailed technical schema deferred to staged Phase 2 `ADR-0008`.

### 4.1 Consent & Relationship Lifecycle
`invited` → `identity_and_consent_verified` → `active` → (`scope_updated` | `temporarily_paused` | `revoked` | `aged_out_transition`)

Every state transition records `actorUid`, `timestamp`, `consentVersion`, `effectiveScopes`, and `reason` in the append-only audit log.

### 4.2 Age-Appropriate Visibility Matrix (Policy Baseline)

| Data Category | Default Guardian Visibility | Rule & Privacy Boundary |
|---|---|---|
| Institutional assignments, due dates & released official results | **Permitted (if linked & policy allows)** | Scoped to linked dependent's enrolled classes/distributed items; follows institutional release policy. |
| High-level study schedule adherence & attendance/completion summary | **Consent-Scoped** | Configurable by age band and institutional/family policy; summary metrics first rather than raw surveillance. |
| Personal notes, private bookmarks, raw Error Notebook entries, private chat/reflections | **Hidden by Default** | Private to learner unless explicitly shared by learner or required under a disclosed, age-appropriate legal/safety policy. |
| Account credentials, security tokens, unrelated peer/student data | **Always Denied** | Never exposed to guardians. |

### 4.3 Approval-Gated Actions (Configurable by Age Band)
- Paid marketplace purchases or subscription billing commitments.
- Public sharing of personal content or public profile/leaderboard visibility.
- Joining external institutions, third-party developer OAuth account links, or external live-meeting links.
- Modifying supervision scope or disabling safety/notification guardrails.

### 4.4 Mandatory Pre-Release Legal & Child-Safety Gate
> **Explicit Gate (No Fabricated Legal Claims):** Study Buddy does **not** assume universal minor-consent laws. Jurisdiction-specific child-safety, age-of-digital-consent, verifiable parental consent, data-minimisation, and retention/deletion rules MUST undergo qualified legal review for each launch jurisdiction before guardian supervision or minor accounts are enabled in production (tracked as a Phase 2 pre-release gate in `ADR-0008`).

---

## 5. Role × Resource/Action Permission Matrix

**Legend:**
- `Own` — Full CRUD on records owned by self (`users/{uid}` or self-authored creator drafts)
- `Scoped` — Read/write strictly within assigned `institution` / `course_class_batch` / `group` / `task` scope
- `Dist` — Read/use only when explicitly targeted via Selective Institutional Distribution (`distribution_grants`)
- `Entitled` — Access gated by Central Entitlement Management System (never implicit)
- `Consent` — Visibility/action gated by active, audited `GuardianLink` scope & approval rules
- `Audit` — Read/moderate with least-privilege operational scope and mandatory audit logging
- `Deny` — Explicitly denied by default

| Domain / Resource Area | `independent_learner` | `student` | `teacher` | `parent_guardian` | `creator` | `institution_member` | `institution_admin` | `developer` | `platform_admin` |
|---|---|---|---|---|---|---|---|---|---|
| **1. Personal Workspace, Goals, Notes, Theme** | `Own` | `Own` (self only) | `Own` (self only; `Deny` learners' personal data) | `Own` (self); `Consent` (summary only for dependent; private notes `Deny`) | `Own` (self only) | `Own` (self only) | `Own` (self only; `Deny` learners' personal data) | `Own` (self only) | `Deny` (except lawful/audited support/safety export) |
| **2. Syllabus & Resource Library** | `Own` + `Entitled` | `Own` + `Dist` + `Entitled` | `Scoped` CRUD + selective `Dist` to assigned groups | `Consent` (view dependent's `Dist` syllabus/resources) | `Own` authoring + publish with provenance/licence | `Dist` (if explicitly shared) | `Scoped` tenant library governance | Scoped API read/write via OAuth (`Phase 16`) | `Audit` moderation / provenance takedown |
| **3. Prompt Studio & JSON Import Centre** | `Own` (0 AI credits for copy/import; creates personal drafts) | `Own` (personal drafts) | `Scoped` (import into assigned institutional drafts) | `Deny` (unless `independent_learner` self) | `Own` (import into creator drafts) | `Own` (personal drafts only) | `Scoped` (tenant draft imports / policy) | Schema/API consumption (`Phase 16`) | `Audit` schema registry management |
| **4. Learning Planner & Calendar** | `Own` plans, derived instances & personal calendar sync | `Own` derived instances from `Dist` plans (source immutable) | `Scoped` author/publish source plans & `Dist` (cannot mutate learner's personal schedule) | `Consent` (view summary; approval-gated where configured) | `Own` publish source study plans | `Own` personal planner only | `Scoped` tenant academic calendar publishing | Scoped schedule API via OAuth (`Phase 16`) | `Audit` support diagnostics only |
| **5. Question Bank, Tests, Attempts & Results** | `Own` practice attempts & entitled/public tests | `Dist` / `Entitled` attempts; view own released results only (`Deny` unreleased keys) | `Scoped` bank/test authoring, publish immutable snapshot, `Dist`, manual review/override (preserving original & AI marks) | `Consent` (view dependent's released results/analytics) | `Own` question banks & published tests (`Entitled` marketplace) | `Deny` (unless also `student`/`teacher` with scope) | `Scoped` tenant bank governance & authorised aggregate reports | Scoped assessment API/webhooks (`Phase 16`) | `Audit` integrity/abuse review |
| **6. Academic Assignments** | `Deny` (unless enrolled as `student`) | `Dist` view, submit, view own feedback/marks | `Scoped` create, `Dist` to class/group, collect, evaluate, release | `Consent` (view dependent's assigned due dates & released marks) | `Deny` | `Deny` | `Scoped` tenant assignment oversight & policy | Scoped assignment API (`Phase 16`) | `Audit` support/abuse only |
| **7. Marketplace & Central Entitlements** | Browse/discover + `Own` purchases/grants | `Own` grants + institutional seat grants | View own/institutional entitlements | `Consent` (approve dependent's paid purchases) | `Own` listings, pricing proposals, creator ledger views (`Phase 14`) | View own institutional seat status | `Scoped` manage tenant seat allocations/grants | View API quota/metering (`Phase 16`) | `Audit` commerce/entitlement & revocation governance |
| **8. Institution & Platform Administration** | `Deny` | `Deny` | `Deny` (except assigned class/group management) | `Deny` | `Deny` | `Deny` (`membership != admin`) | `Scoped` single-tenant settings, rosters, roles, distribution policy | `Own` OAuth apps, API keys, webhooks (`Phase 16`) | `Audit` global moderation, security, platform ops |

---

## 6. Staged Implementation & ADR Dependencies

- **Phase 1 (`P1-01`):** Implemented fail-closed `AuthSessionPort` / `ActorContext` server guard stubs and route-group boundaries (`ADR-0003`, `ADR-0006`).
- **Phase 2 (`P2-01`, COMPLETE):** Authored and obtained owner approval (`2026-11-28`) for `ADR-0007` (tenant/organisation model & role inheritance), `ADR-0008` (parent/guardian consent & legal gate), `ADR-0009` (Central Entitlement contract), and `ADR-0010` (audit retention & redaction).
- **Phase 2 (`P2-02`, COMPLETE):** Implemented server-side Firebase Admin `__session` HttpOnly cookie verification (`src/server/auth/`), CSRF/origin validation (`src/server/security/csrf.ts`), `/api/auth/session` + `/api/auth/logout`, `/auth/sign-in`, open-redirect `returnTo` sanitization, and fail-closed `CookieSessionProvider` / `WorkspaceAccessBoundary`.
- **Phase 2 (`P2-03`, COMPLETE LOCALLY):** Implemented default-deny `firestore.rules`, `users/{userId}` (`AccountProfile`) and `users/{userId}/preferences/theme` (`PersonalThemePreference`) repositories (`src/server/account/`), `/api/account/*` endpoints, and `/app/account` personal workspace UI.
- **Phase 2 (`P2-04`, COMPLETE LOCALLY):** Implemented scoped `RoleAssignment` (`roleAssignments/{assignmentId}`), `InstitutionSummary` (`institutions/{institutionId}`), and `InstitutionMembership` (`institutions/{institutionId}/memberships/{membershipId}`) under `src/server/access/` (`MemoryAccessRepository` + fail-closed `FirestoreAccessRepository`), deterministic server-side `evaluateWorkspaceAccess` and `assertPersonalRecordAccess`, `CookieSessionProvider` snapshot hydration, `GET /api/access/snapshot` (`Cache-Control: no-store`), `buildAuthorizedWorkspaceNav`, and guarded `/institution` (`?tenantId=` context switcher + `membership != admin` + personal-isolation boundary), `/creator`, and `/admin` views.
- **Phase 2 (`P2-05`, COMPLETE):** Implemented central server-only `EntitlementService.evaluateAccess()` (`ADR-0009`, `entitlements/{entitlementId}`, strict `(principalUserId, resourceType, resourceId)` non-transitivity, idempotent `grantEntitlementIdempotent` & `revokeEntitlementById`) under `src/server/entitlements/` and strictly append-only PII/secret-redacted `AuditEventLogger` (`ADR-0010`, `auditEvents/{eventId}`, `redactAuditMetadata`, zero update/delete repository methods) under `src/server/audit/`, wired best-effort across `/api/auth/session`, `/api/auth/logout`, `/api/account/profile`, and `/api/account/preferences/theme`.
- **Phase 2 (`P2-06`, COMPLETE LOCALLY):** Implemented feature-flagged `GuardianLink` consent & visibility evaluator (`ADR-0008`, `src/server/guardian/*`, `ENABLE_GUARDIAN_SUPERVISION=false` default, `legalReviewSignedOff` gate, `assertGuardianExcludedFromPrivateData`, `revokeGuardianLinkWithAudit`), role-aware `AppShell` workspace navigation (`WorkspaceSessionNavProvider`, `buildRoleAwareWorkspaceNav`), `/app/account` supervision notice, and `docs/progress/PHASE_02_ACCEPTANCE_AUDIT.md`.
