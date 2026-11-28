# Current Phase

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Active Phase:** Phase 0 — Product and Repository Governance  
**Phase Plan:** [`PHASES/PHASE_00_GOVERNANCE.md`](PHASES/PHASE_00_GOVERNANCE.md)  
**Status:** READY FOR OWNER SIGN-OFF (`P0-05`) — `P0-01` & `P0-02` COMPLETE on remote `main @ b7240f0`; `P0-03` (`b20f67e`) & `P0-04` COMPLETE locally (pending AI Studio GitHub UI Push Changes & owner exit approvals)

## Active Phase Objective

Establish `Thangboiahi/StudyBuddy` as a governed Greenfield V1.0 repository with authoritative product documentation, persistent coding-agent rules, GitHub issue/PR templates, tracking registers, initial architecture/design outlines, owner-reviewed Phase 1-blocking ADRs, identity/authorization matrix, and requirements traceability before writing any application code.

## Task Progress Snapshot

| Task ID | Objective | Status |
|---|---|---|
| `P0-01` | Repository inspection, canonical handover placement, governance scaffolding, architecture/design outlines, and Phase 0/1 task breakdown | **COMPLETE (verified remote `main @ b7240f0`)** |
| `P0-02` | GitHub issue templates (`.github/ISSUE_TEMPLATE/`), branch protection checklist, owner decision checkpoints, and remote sync verification | **COMPLETE (verified remote `main @ b7240f0`)** |
| `P0-03` | Reconcile remote `main @ b7240f0` and draft Phase 1-blocking ADRs (`ADR-0002`–`ADR-0006`, `PROPOSED`) | **COMPLETE locally (`b20f67e`; pending AI Studio GitHub UI Push Changes)** |
| `P0-04` | Author [`IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md), [`REQUIREMENTS_REGISTER.md`](../product/REQUIREMENTS_REGISTER.md), and consolidated Phase 0 Exit & Owner Sign-Off Checklist | **COMPLETE locally (pending AI Studio GitHub UI Push Changes)** |
| `P0-05` | Phase 0 exit review, record owner approvals from checklist below, and transition active phase to Phase 1 (`P1-01`) | **NEXT / AWAITING OWNER SIGN-OFF** |

## Phase 0 Exit & Owner Sign-Off Checklist (Required Before `P1-01`)

Complete the following owner decisions to close Phase 0 cleanly in `P0-05` and unlock Phase 1 implementation (`P1-01`). All ADRs remain `PROPOSED` until explicit owner approval is recorded.

### 1. Remote Sync Gate
- [ ] Click **Push Changes** in AI Studio's GitHub sync UI (or push via authenticated Git) to publish `P0-03` and `P0-04` to `Thangboiahi/StudyBuddy` and verify remote commit SHA.

### 2. Phase 1-Blocking Architecture Decisions (`ADR-0002`–`ADR-0006`)
- [ ] **Approve [`ADR-0002`](../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md)** (App B #1): Unified Next.js App Router modular monolith on Cloud Run + strict `server-only` boundaries + separate dev/staging/prod projects.
- [ ] **Approve [`ADR-0003`](../architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md)** (App B #2): Server-verified HTTP-only Firebase session cookies (`__session`) + fail-closed server guard layer + open-redirect/CSRF protections.
- [ ] **Approve [`ADR-0004`](../architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md)** (App B #5): Scope-partitioned Firestore roots (`users/{uid}` vs `tenants/{tenantId}`), server-only repository interfaces, and default-deny client `firestore.rules`.
- [ ] **Approve [`ADR-0005`](../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md)** (App B #14): Hybrid local pre-hydration + personal account theme sync (`users/{uid}`) + HEX-only WCAG 2.2 AA contrast-gated JSON export/import.
- [ ] **Approve [`ADR-0006`](../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md)** (App B #15): App Router workspace route groups (`(public)` + `(app)` in Phase 1) + on-demand `next/dynamic` feature loading paired with server-guarded layouts.
- [ ] **Confirm Baseline Specs:** Review [`IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md) and [`REQUIREMENTS_REGISTER.md`](../product/REQUIREMENTS_REGISTER.md) (noting that Phase 2 legal/child-safety review for guardian supervision remains a mandatory pre-release gate).

### 3. Repository Hygiene & Workspace Disposition
- [ ] **`study_buddy_handover_pack.zip` disposition:** Choose **(a) Keep archived** at repo root OR **(b) Remove** in `P0-05` now that all canonical files are unpacked and verified.
- [ ] **Untracked AI Studio Next.js starter files (`app/`, `hooks/`, `lib/`, `package.json`, `next.config.ts`, `tsconfig.json`, `metadata.json`, `bun.lock`, `public/assets/aistudio/...`):** Choose **(a) Discard/replace cleanly** in `P1-01` OR **(b) Align and adopt** as the `P1-01` starter baseline after checking live framework/SDK versions.
- [ ] **`main` branch protection on GitHub:** Confirm policy compatible with your push workflow — require PR/review for Phase 1+ feature work, disallow force pushes & branch deletion on `main`, require conversation resolution, and enable CI status checks once `P1-08` is active.

Full Appendix B backlog (13 remaining staged ADRs for Phases 2–18) is tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
