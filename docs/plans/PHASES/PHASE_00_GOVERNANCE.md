# Phase 0 — Product and Repository Governance

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (Part VII, Part IX §42, Appendices A–B)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** READY FOR OWNER SIGN-OFF (`P0-05`) — `P0-01` & `P0-02` COMPLETE on remote `main @ b7240f0`; `P0-03` (`b20f67e`) & `P0-04` COMPLETE locally pending GitHub UI push

## Phase Objective

Establish an authoritative, auditable Greenfield V1.0 repository structure, governance workflow, tracking registers, initial architecture/design outlines, and owner-approved Phase 1 blocking ADRs—without introducing speculative application features.

## Bounded Sequential Tasks

### `P0-01` — Repository Assessment & Governance Bootstrap
- **Status:** COMPLETE (local commit `0341453`; synced and verified on remote `main @ b7240f0` via AI Studio GitHub UI: `a8f54d0` → `1d106dd` → `b7240f0`).
- **Dependencies:** None.
- **Recommended Model / Thinking:** Antigravity Orchestrator (`Gemini 4 Neon` High planner + `Gemini 4 Hydrogen` Medium executor), or highest-reasoning Gemini planning model available in AI Studio Build picker.
- **In Scope:**
  - Inspect live `Thangboiahi/StudyBuddy` repository (`main`, remotes, commits, `study_buddy_handover_pack.zip`) and current workspace state.
  - Place canonical handover artifacts verbatim (`docs/product/MASTER_BLUEPRINT.md`, `PROJECT_HANDOVER.md`, `GEMINI.md`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/prompt-library/*`).
  - Create/update `README.md`, `.gitignore`, `.env.example`, `CHANGELOG.md`, `docs/changelog/2026-11.md`, `docs/INDEX.md`, `docs/product/PRODUCT_GLOSSARY.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/plans/*`, `docs/progress/*`, `docs/architecture/adr/ADR-0001-template.md`, `docs/architecture/TECHNICAL_ARCHITECTURE.md`, and `docs/design/*`.
- **Out of Scope:** Installing npm packages, writing Next.js/Firebase application code, building UI components, deleting `study_buddy_handover_pack.zip`, or finalizing Appendix B ADRs without owner approval.
- **Acceptance Criteria:**
  1. Live repo and archive state accurately recorded in `docs/progress/STATUS.md`.
  2. All canonical handover files placed intact and `GEMINI.md` / `AGENTS.md` aligned.
  3. All governance, roadmap, phase, progress, changelog, architecture, and design outlines cross-link without broken relative links.
  4. No application code, deleted owner files, or secrets introduced.
- **Verification:** `git status --short`, `git branch -vv`, `git remote -v`, archive listing (`unzip -l`), relative Markdown link check, and `git diff --cached --stat` secret/artifact scan.

### `P0-02` — GitHub Integration, Branch Protection & Repository Hygiene
- **Status:** COMPLETE (local commit `3b32e54`; synced and verified on remote `main @ b7240f0` via AI Studio GitHub UI).
- **Dependencies:** `P0-01`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (or equivalent fast executor).
- **In Scope:**
  - Verify authenticated GitHub two-way sync (AI Studio Build UI or Antigravity) and sync governance commits to GitHub.
  - Add `.github/ISSUE_TEMPLATE/` templates (`bug_report.yml`, `task_milestone.yml`, `architecture_decision.yml`, `config.yml`) and index them in `docs/INDEX.md`.
  - Document recommended `main` branch protection checklist (PR required, no force-push, CI status checks enabled once Phase 1 CI exists) and explicit owner-approval checkpoints for (a) archiving/deleting `study_buddy_handover_pack.zip`, and (b) discarding vs aligning untracked AI Studio Next.js starter files in `P1-01`.
- **Out of Scope:** Deleting `study_buddy_handover_pack.zip`, committing/modifying untracked starter code or `metadata.json`, drafting ADRs, or cloud provisioning.
- **Acceptance Criteria:**
  1. Valid `.github/ISSUE_TEMPLATE/` files added and indexed from `docs/INDEX.md` with zero broken relative links.
  2. Branch protection checklist and owner-approval checkpoints documented in `CURRENT_PHASE.md`, `STATUS.md`, and `KNOWN_ISSUES.md`.
  3. Remote sync verified on `https://github.com/Thangboiahi/StudyBuddy` (`main @ b7240f0`).
- **Verification:** YAML syntax validation, Markdown link check, `git diff --cached --stat`, secret scan, and remote GitHub UI sync verification.

### `P0-03` — Phase 1-Blocking Architecture Decision Records (ADRs)
- **Status:** COMPLETE locally (`b20f67e`; all 5 ADRs drafted with status `PROPOSED — Awaiting Project Owner Approval`; pending AI Studio GitHub UI Push Changes).
- **Dependencies:** `P0-01`, `P0-02`.
- **Recommended Model / Thinking:** `Gemini 4 Neon` — High (architecture trade-offs and security boundaries).
- **In Scope:**
  - Reconcile Phase 0 progress records with verified remote `main @ b7240f0`.
  - Author `PROPOSED` ADRs using [`../../architecture/adr/ADR-0001-template.md`](../../architecture/adr/ADR-0001-template.md) for the five decisions that block safe Phase 1 implementation:
    - [`ADR-0002`](../../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md): Next.js deployment topology and server/client boundary strategy (Appendix B #1).
    - [`ADR-0003`](../../architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md): Firebase Auth server-side session verification and protected route enforcement (Appendix B #2).
    - [`ADR-0004`](../../architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md): Firestore collection/tenancy conventions, transactional boundaries, and data-access abstraction (Appendix B #5).
    - [`ADR-0005`](../../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md): Theme preference persistence and custom theme export/import (Appendix B #14).
    - [`ADR-0006`](../../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md): Route group boundaries and workspace lazy-loading strategy (Appendix B #15).
  - Cross-link all 5 ADRs from `docs/INDEX.md`, `docs/architecture/TECHNICAL_ARCHITECTURE.md`, `docs/plans/CURRENT_PHASE.md`, `CHANGELOG.md`, and `docs/changelog/2026-11.md`.
- **Out of Scope:** Implementing code for these ADRs; marking ADRs `ACCEPTED`; drafting the remaining 13 staged Appendix B ADRs; pinning unverified SDK/framework versions.
- **Acceptance Criteria:**
  1. Each ADR documents context, decision drivers linked to Blueprint invariants, 3 considered options with pros/cons and operational/cost/security trade-offs, recommended decision, security/privacy/data-boundary implications, consequences, and explicit owner sign-off checklist.
  2. `docs/architecture/TECHNICAL_ARCHITECTURE.md`, `docs/INDEX.md`, `CURRENT_PHASE.md`, and changelogs link to all five ADRs with zero broken relative links.
- **Verification:** ADR presence & section verification, relative Markdown link check, `git diff --cached --stat`, and secret scan.

### `P0-04` — Initial Roles, Membership Matrix & Requirement Traceability Register
- **Status:** COMPLETE locally (pending AI Studio GitHub UI Push Changes).
- **Dependencies:** `P0-01`, `P0-03`.
- **Recommended Model / Thinking:** `Gemini 4 Neon` — High (authorization/tenancy boundary design).
- **In Scope:**
  - Author [`../../architecture/IDENTITY_AND_AUTHORIZATION.md`](../../architecture/IDENTITY_AND_AUTHORIZATION.md) defining the universal single-account model, 9 concurrent roles, 7-level scope hierarchy, server-side authorization & central entitlement contract, personal-vs-institutional guarantees, Class 12 & below guardian supervision boundary (with mandatory pre-release legal gate), and Role × Resource/Action permission matrix.
  - Author [`../../product/REQUIREMENTS_REGISTER.md`](../../product/REQUIREMENTS_REGISTER.md) mapping stable `REQ-*` IDs across invariants, UX/design, core identity, planner, Prompt Studio, assessment, assignments, marketplace, institutions, developer APIs, live learning, and security/governance to Blueprint sections, Phases 0–19, verification methods, and truthful status.
  - Consolidate the **Phase 0 Exit & Owner Sign-Off Checklist** in [`../CURRENT_PHASE.md`](../CURRENT_PHASE.md).
- **Out of Scope:** Writing RBAC code or Firestore security rules (deferred to Phase 2); marking `ADR-0002`–`ADR-0006` as `ACCEPTED`; drafting Phase 2 ADRs (`ADR-0007`–`ADR-0010`).
- **Acceptance Criteria:**
  1. Every non-negotiable product invariant from Master Blueprint §3 is explicitly traceable in both documents.
  2. Parent/guardian consent and age-appropriate privacy rules clearly flag jurisdiction-specific legal review as a mandatory pre-release gate without fabricating legal claims.
  3. Zero broken relative Markdown links, zero secrets, zero untracked starter files staged.
- **Verification:** Section/table verification across both new documents, relative Markdown link check, `git diff --cached --stat`, and secret scan.

### `P0-05` — Phase 0 Exit Review & Owner Sign-Off Gate
- **Status:** NEXT — Awaiting explicit owner decisions on the checklist in [`../CURRENT_PHASE.md`](../CURRENT_PHASE.md).
- **Dependencies:** `P0-02`, `P0-03`, `P0-04`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (checklist verification and status update).
- **In Scope:**
  - Record owner approvals on `ADR-0002` through `ADR-0006` (updating status from `PROPOSED` to `ACCEPTED` or documenting revisions).
  - Update `docs/plans/CURRENT_PHASE.md` to transition active phase to Phase 1.
  - Update `docs/progress/STATUS.md`, `MILESTONE_LOG.md`, `TEST_EVIDENCE.md`, and `CHANGELOG.md`; verify milestone push and PR merge readiness.
- **Out of Scope:** Beginning `P1-01` implementation until sign-off is recorded.
- **Acceptance Criteria:**
  1. All Phase 0 exit criteria in Master Blueprint §42 and Appendix A (Repository & Delivery) pass.
  2. All Phase 1-blocking ADRs carry explicit owner sign-off.
- **Verification:** Complete documentation link check, `git status`, verified remote commit SHA.

## Open High-Impact Decisions (Appendix B) Flagged for Owner Sign-Off

The following unresolved decisions from Master Blueprint Appendix B are intentionally kept open until formal ADR review and owner approval:

- **Phase 0/1 Blocking (resolve in `P0-03`/`P0-05`):** Appendix B #1 (deployment topology & server/client boundaries), #2 (Firebase Auth session verification & protected routes), #5 (Firestore model & data-access abstraction), #14 (theme preference persistence/import/export), #15 (route bundle & lazy-loading boundaries).
- **Phase 2 Blocking (resolve before Phase 2):** Appendix B #3 (tenant/organisation model & scoped role inheritance), #4 (parent/guardian consent & age-appropriate access), #7 (central entitlement evaluation contract), #13 (audit log retention & redaction).
- **Module-Staged (resolve before respective phase):** #6 (immutable assessment snapshots — Phase 8/9), #8 (GCS signed URLs & upload validation — Phase 4), #9 (background jobs/retry/DLQ — Phase 5–7), #10 (calendar sync conflict policy — Phase 7), #11 (external AI JSON schema registry — Phase 5), #12 (API auth/OAuth/metering — Phase 16), #16 (search/discovery — Phase 13), #17 (payment provider & financial ledger — Phase 14), #18 (live meeting provider & recording permissions — Phase 18).
