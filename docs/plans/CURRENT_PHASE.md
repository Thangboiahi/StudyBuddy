# Current Phase

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Active Phase:** Phase 0 — Product and Repository Governance  
**Phase Plan:** [`PHASES/PHASE_00_GOVERNANCE.md`](PHASES/PHASE_00_GOVERNANCE.md)  
**Status:** IN PROGRESS — `P0-01` (`0341453`) and `P0-02` governance templates committed locally on `phase/00-governance-bootstrap` (remote push blocked by missing shell GitHub credentials; `P0-03`–`P0-05` pending)

## Active Phase Objective

Establish `Thangboiahi/StudyBuddy` as a governed Greenfield V1.0 repository with authoritative product documentation, persistent coding-agent rules, GitHub issue/PR templates, tracking registers, initial architecture/design outlines, an explicit open-ADR register, and owner-approved Phase 0/1 execution boundaries before writing any application code.

## Task Progress Snapshot

| Task ID | Objective | Status |
|---|---|---|
| `P0-01` | Repository inspection, canonical handover placement, governance scaffolding, architecture/design outlines, and Phase 0/1 task breakdown | **COMPLETE (local commit `0341453`; pending remote push)** |
| `P0-02` | GitHub issue templates (`.github/ISSUE_TEMPLATE/`), branch protection checklist, owner decision checkpoints, and remote push verification | **PARTIAL — Issue templates & docs complete locally; remote push blocked by unauthenticated shell** |
| `P0-03` | Formalise Phase 1-blocking ADRs (deployment topology, Firebase Auth session verification, Firestore data-access abstraction, route bundle boundaries, theme persistence) | **NEXT (after remote push sync) / NOT STARTED** |
| `P0-04` | Author initial roles/membership/tenant permission matrix and Phase 0 requirement register | **NOT STARTED** |
| `P0-05` | Phase 0 exit review, owner sign-off on Phase 1-blocking ADRs, and PR merge to `main` | **NOT STARTED** |

## Recommended `main` Branch Protection Checklist (Owner Action on GitHub)

Before merging `phase/00-governance-bootstrap` or starting Phase 1 code, configure branch protection on `main` in GitHub repository settings:

- [ ] Require a pull request before merging to `main` (block direct pushes to `main`).
- [ ] Disallow force pushes and branch deletion on `main`.
- [ ] Require conversation resolution before merging.
- [ ] Enable required CI status checks (lint, strict TypeScript type-check, unit tests, production build) once Phase 1 CI (`P1-08`) is active.

## High-Impact Decisions Requiring Owner Sign-Off Before Phase 1 Code

No decisions have been invented or silently locked in during `P0-01` or `P0-02`. Owner confirmation is needed on:

1. **Authenticated GitHub Sync / Push:** Push `phase/00-governance-bootstrap` (containing `P0-01` `0341453` + `P0-02`) to `origin` via AI Studio's two-way GitHub sync panel or an authenticated Antigravity / local Git environment, and verify `refs/heads/phase/00-governance-bootstrap` on GitHub.
2. **Handover Archive Disposition (`study_buddy_handover_pack.zip`):** Approve whether to **(a) keep** `study_buddy_handover_pack.zip` archived at repo root or **(b) delete** it in a follow-up cleanup commit *after* `phase/00-governance-bootstrap` is merged into `main` (all canonical files are already unpacked verbatim).
3. **AI Studio Next.js Starter Files Reconciliation:** Approve whether to **(a) discard** the untracked default AI Studio Next.js starter files in the build sandbox (`app/`, `hooks/`, `lib/`, `package.json`, `next.config.ts`, `tsconfig.json`, `metadata.json`, `public/assets/aistudio/...`) and scaffold freshly in `P1-01`, or **(b) align and adopt** them as the Phase 1 baseline after `ADR-0002`–`ADR-0006` are approved.
4. **Phase 1-Blocking Appendix B ADRs (to be drafted in `P0-03`):**
   - **ADR-0002 (App B #1):** Next.js deployment topology (Cloud Run single service vs Firebase App Hosting / separate API service) and server/client boundary strategy.
   - **ADR-0003 (App B #2):** Firebase Auth server-side session verification pattern (HTTP-only session cookies vs verified token exchange) and protected route enforcement.
   - **ADR-0004 (App B #5):** Firestore collection/tenancy conventions, transactional boundaries, and repository/data-access abstraction.
   - **ADR-0005 (App B #14):** Theme preference persistence model (local pre-hydration + authenticated account sync + JSON export/import).
   - **ADR-0006 (App B #15):** Route group structure and workspace code-splitting/lazy-loading boundaries.

Full Appendix B backlog (all 18 items) is tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
