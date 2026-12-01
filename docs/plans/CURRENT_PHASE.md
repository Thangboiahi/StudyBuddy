# Current Phase

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 28 November 2026  
**Active Phase:** Phase 3 — Universal Learner Shell and Personal Workspace ([`PHASES/PHASE_03_LEARNER_WORKSPACE.md`](PHASES/PHASE_03_LEARNER_WORKSPACE.md))  
**Roadmap Parent:** [`MASTER_ROADMAP.md`](MASTER_ROADMAP.md)  
**Previous Phase:** Phase 2 — Core Identity, Roles, Permissions and Account Foundation ([`PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](PHASES/PHASE_02_IDENTITY_AND_SECURITY.md)) — **COMPLETE LOCALLY (`2026-11-28`, `P2-01`–`P2-06` @ `01da51c`; see [`../progress/PHASE_02_ACCEPTANCE_AUDIT.md`](../progress/PHASE_02_ACCEPTANCE_AUDIT.md))**  
**Status:** PHASE 3 IN PROGRESS (`phase/03-learner-workspace`) — **`P3-01` (`660724d`) & `P3-02` Complete Locally (`P3-03` Next)**

## Active Phase Objective

Build the responsive universal learner dashboard, personal learning workspace foundations (`/app`, `/app/goals`, `/app/bookmarks`, `/app/history`), personal preferences/notification settings, and personal data workflows operating completely independently of institutional membership while preserving Phase 2 security, role isolation, entitlement, and redacted audit guarantees.

## Phase 3 Task Tracker

| Task ID | Objective | Status |
|---|---|---|
| `P3-01` | Universal learner dashboard (`/app`), personal learner workspace domain & in-memory/Firestore repositories (`src/server/learner-workspace/*`), `/api/workspace/learner/{dashboard,focus,goals}`, and `LearnerDashboardView` state resilience | **COMPLETE LOCALLY (`660724d` on `phase/03-learner-workspace`)** |
| `P3-02` | Personal goals CRUD/progress (`/app/goals`), personal bookmarks (`/app/bookmarks`), personal practice history (`/app/history`), `/api/workspace/learner/{goals,bookmarks,history}`, and learner `AppShell` sub-view navigation | **COMPLETE LOCALLY (`phase/03-learner-workspace`)** |
| `P3-03` | Personal preferences/notification controls, Phase 3 responsive/accessibility QA (`PHASE_03_ACCEPTANCE_AUDIT.md`), and Phase 4 readiness | **PLANNED (NEXT)** |

## Recorded Owner Approvals (`2026-11-28`)

1. **Brand Amendment `CHG-001` (`2026-11-28`):** Product name amended to **Study Buddy** under parent brand **DD oodle** (`by DD oodle` / `A DD oodle product`), with status-reactive 7-state `StudyBuddyLogo` (`MASTER_BLUEPRINT.md`).
2. **Phase 1 Exit Approved (`2026-11-28`):** Owner spot-check completed (`P1-01`–`P1-05`) and Phase 1 formally closed.
3. **Accepted Phase 2 ADRs (`ADR-0007`–`ADR-0010`, `2026-11-28`):**
   - [`ADR-0007`](../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md) — Tenant/organisation model and scoped role inheritance (`ACCEPTED`)
   - [`ADR-0008`](../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md) — Parent/guardian relationship, consent, and age-appropriate data access (`ACCEPTED`)
   - [`ADR-0009`](../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md) — Central entitlement evaluation contract across UI, APIs, storage, and jobs (`ACCEPTED`)
   - [`ADR-0010`](../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md) — Audit log retention and sensitive-data redaction (`ACCEPTED`)
4. **Accepted Phase 1 ADRs (`ADR-0002`–`ADR-0006`, `2026-11-28`, `P0-05`):** [`ADR-0002`](../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md)–[`ADR-0006`](../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md) (`ACCEPTED`).

## Pending GitHub Sync & Next Step

- Click **Push Changes** in the AI Studio GitHub UI panel to sync `phase/03-learner-workspace` (`P2-01`–`P3-02`) to GitHub when ready, then continue Phase 3 with **`P3-03`** (Personal preferences/notification controls, Phase 3 responsive/accessibility QA & exit audit).
- Full staged Appendix B ADR backlog (9 remaining `STAGED` ADRs `ADR-0011`–`ADR-0019` for Phases 4–18) is tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
