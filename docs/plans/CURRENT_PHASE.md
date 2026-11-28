# Current Phase

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 28 November 2026  
**Active Phase:** Phase 2 — Core Identity, Roles, Permissions and Account Foundation  
**Phase Plan:** [`PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](PHASES/PHASE_02_IDENTITY_AND_SECURITY.md)  
**Previous Phase:** Phase 1 — Technical Architecture and Design System Foundation ([`PHASES/PHASE_01_FOUNDATION.md`](PHASES/PHASE_01_FOUNDATION.md)) — **COMPLETE (`2026-11-28`, `P1-01`–`P1-05`, Owner Exit Approved)**  
**Status:** PHASE 2 ACTIVE (`P2-01`, `P2-01B`, and `P2-02` complete locally on `phase/02-identity-and-security`; `ADR-0007`–`ADR-0010` `ACCEPTED` on `2026-11-28`; **`P2-03` Next**)

## Active Phase Objective

Enable users to authenticate via server-verified Firebase Auth HttpOnly session cookies, manage one universal personal account supporting concurrent roles (`independent_learner`, `student`, `teacher`, `institution_member`, `institution_admin`, `creator`, `parent_guardian`, `developer`, `platform_admin`), enforce tenant/membership isolation (`membership != admin`), evaluate access through a central Entitlement Service with redacted immutable audit logging, and establish the Parent/Guardian consent schema behind a legal-review feature gate (`ADR-0008`).

## Phase 2 Task Snapshot

| Task ID | Objective | Status |
|---|---|---|
| `P2-01` | Draft Phase 2 Architecture Decision Records (`ADR-0007`–`ADR-0010`) and cross-link across repository docs | **COMPLETE (`phase/02-identity-and-security` @ `8e3093a`) — `ADR-0007`–`ADR-0010` `ACCEPTED` (`2026-11-28`)** |
| `P2-01B` | Brand Amendment `CHG-001`: rebrand webapp to **Study Buddy** (by **DD oodle**) and upgrade `StudyBuddyLogo` to 7-state status-reactive SVG (`idle`, `loading`, `syncing`, `success`, `warning`, `error`, `offline`) | **COMPLETE LOCALLY (`phase/02-identity-and-security`)** |
| `P2-02` | Record Phase 1 exit & `ADR-0007`–`ADR-0010` approvals; implement server-side Firebase Auth `__session` cookie verification, CSRF/origin validation, `/api/auth/session` + `/api/auth/logout`, `/auth/sign-in`, and fail-closed `CookieSessionProvider` | **COMPLETE (`phase/02-identity-and-security` @ `3ce8fed`)** |
| `P2-03` | Universal `UserAccount` & personal theme preference repositories (`users/{userId}`), default-deny `firestore.rules`, and baseline `firestore.indexes.json` | **NEXT** |
| `P2-04` | Concurrent role assignments, workspace context switcher & strict tenant isolation (`membership != admin`) | **NOT STARTED** |
| `P2-05` | Central `EntitlementEvaluationService` (`ADR-0009`) & redacted immutable `AuditEventLogger` (`ADR-0010`) | **NOT STARTED** |
| `P2-06` | Feature-flagged `GuardianLink` consent model (`ADR-0008`), role-aware `AppShell` navigation & Phase 2 security exit audit | **NOT STARTED** |

## Recorded Owner Approvals (`2026-11-28`)

1. **Brand Amendment `CHG-001` (`2026-11-28`):** Product name amended to **Study Buddy** under parent brand **DD oodle** (`by DD oodle` / `A DD oodle product`), with status-reactive 7-state `StudyBuddyLogo` (`MASTER_BLUEPRINT.md`).
2. **Phase 1 Exit Approved (`2026-11-28`):** Owner spot-check completed (`P1-01`–`P1-05`) and Phase 1 formally closed.
2. **Accepted Phase 2 ADRs (`ADR-0007`–`ADR-0010`, `2026-11-28`):**
   - [`ADR-0007`](../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md) — Tenant/organisation model and scoped role inheritance (`ACCEPTED`)
   - [`ADR-0008`](../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md) — Parent/guardian relationship, consent, and age-appropriate data access (`ACCEPTED`)
   - [`ADR-0009`](../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md) — Central entitlement evaluation contract across UI, APIs, storage, and jobs (`ACCEPTED`)
   - [`ADR-0010`](../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md) — Audit log retention and sensitive-data redaction (`ACCEPTED`)
3. **Accepted Phase 1 ADRs (`ADR-0002`–`ADR-0006`, `2026-11-28`, `P0-05`):** [`ADR-0002`](../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md)–[`ADR-0006`](../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md) (`ACCEPTED`).

## Pending GitHub Sync & Next Step

- Click **Push Changes** in the AI Studio GitHub UI panel to sync `phase/02-identity-and-security` (`P2-01`–`P2-02`) to GitHub when ready, then proceed to **`P2-03`**.
- Full staged Appendix B ADR backlog (9 remaining `STAGED` ADRs `ADR-0011`–`ADR-0019` for Phases 4–18) is tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
