# Current Phase

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Active Phase:** Phase 0 — Product and Repository Governance  
**Phase Plan:** [`PHASES/PHASE_00_GOVERNANCE.md`](PHASES/PHASE_00_GOVERNANCE.md)  
**Status:** IN PROGRESS — `P0-01` governance bootstrap complete (pending verified remote push & remaining Phase 0 tasks `P0-02`–`P0-05`)

## Active Phase Objective

Establish `Thangboiahi/StudyBuddy` as a governed Greenfield V1.0 repository with authoritative product documentation, persistent coding-agent rules, tracking registers, initial architecture/design outlines, an explicit open-ADR register, and owner-approved Phase 0/1 execution boundaries before writing any application code.

## Task Progress Snapshot

| Task ID | Objective | Status |
|---|---|---|
| `P0-01` | Repository inspection, canonical handover placement, governance scaffolding, architecture/design outlines, and Phase 0/1 task breakdown | **COMPLETE (local commit pending remote push verification)** |
| `P0-02` | Repository hygiene, GitHub two-way sync / branch protection confirmation, and owner decision on `study_buddy_handover_pack.zip` & AI Studio starter shell alignment | **NEXT / NOT STARTED** |
| `P0-03` | Formalise Phase 1-blocking ADRs (deployment topology, Firebase Auth session verification, Firestore data-access abstraction, route bundle boundaries, theme persistence) | **NOT STARTED** |
| `P0-04` | Author initial roles/membership/tenant permission matrix and Phase 0 requirement register | **NOT STARTED** |
| `P0-05` | Phase 0 exit review, owner sign-off on Phase 1-blocking ADRs, and PR merge to `main` | **NOT STARTED** |

## High-Impact Decisions Requiring Owner Sign-Off Before Phase 1 Code

No decisions have been invented or silently locked in during `P0-01`. Before `P1-01` begins, owner approval is needed on:

1. **GitHub Sync & Workspace Alignment:** Confirm whether `Thangboiahi/StudyBuddy` will be linked directly via AI Studio Build two-way GitHub sync or pushed via Antigravity/local authenticated Git, and confirm whether pre-existing AI Studio starter files in the build sandbox should be reconciled or replaced during `P1-01`.
2. **Archive Cleanup:** Confirm whether `study_buddy_handover_pack.zip` should remain archived on `main` or be removed in `P0-02` now that its files are unpacked at canonical paths.
3. **Phase 1-Blocking Appendix B ADRs (to be drafted in `P0-03`):**
   - **ADR-0002 (App B #1):** Next.js deployment topology (Cloud Run single service vs Firebase App Hosting / separate API service) and server/client boundary strategy.
   - **ADR-0003 (App B #2):** Firebase Auth server-side session verification pattern (HTTP-only session cookies vs verified token exchange) and protected route enforcement.
   - **ADR-0004 (App B #5):** Firestore collection/tenancy conventions, transactional boundaries, and repository/data-access abstraction.
   - **ADR-0005 (App B #14):** Theme preference persistence model (local pre-hydration + authenticated account sync + JSON export/import).
   - **ADR-0006 (App B #15):** Route group structure and workspace code-splitting/lazy-loading boundaries.

Full Appendix B backlog (all 18 items) is tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
