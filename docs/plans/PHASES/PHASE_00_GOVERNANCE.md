# Phase 0 — Product and Repository Governance

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (Part VII, Part IX §42, Appendices A–B)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** IN PROGRESS (`P0-01` `0341453` complete locally; `P0-02` issue templates & checkpoints complete locally, remote push blocked by unauthenticated shell; `P0-03`–`P0-05` pending)

## Phase Objective

Establish an authoritative, auditable Greenfield V1.0 repository structure, governance workflow, tracking registers, initial architecture/design outlines, and owner-approved Phase 1 blocking ADRs—without introducing speculative application features.

## Bounded Sequential Tasks

### `P0-01` — Repository Assessment & Governance Bootstrap
- **Status:** COMPLETE (local commit `0341453` on `phase/00-governance-bootstrap`; remote push pending authenticated GitHub credentials — see `docs/progress/KNOWN_ISSUES.md`).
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
- **Status:** PARTIAL — `.github/ISSUE_TEMPLATE/` forms (`bug_report.yml`, `task_milestone.yml`, `architecture_decision.yml`, `config.yml`), `main` branch protection checklist, and owner decision checkpoints completed locally; remote push to `origin` still blocked by unauthenticated shell (see `docs/progress/KNOWN_ISSUES.md`).
- **Dependencies:** `P0-01`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (or equivalent fast executor).
- **In Scope:**
  - Verify authenticated GitHub two-way sync (AI Studio Build or Antigravity) and push `phase/00-governance-bootstrap` to `origin`.
  - Add `.github/ISSUE_TEMPLATE/` templates (`bug_report.yml`, `task_milestone.yml`, `architecture_decision.yml`, `config.yml`) and index them in `docs/INDEX.md`.
  - Document recommended `main` branch protection checklist (PR required, no force-push, CI status checks enabled once Phase 1 CI exists) and explicit owner-approval checkpoints for (a) archiving/deleting `study_buddy_handover_pack.zip` after `phase/00-governance-bootstrap` merges to `main`, and (b) discarding vs aligning untracked AI Studio Next.js starter files in `P1-01`.
- **Out of Scope:** Deleting `study_buddy_handover_pack.zip`, committing/modifying untracked starter code or `metadata.json`, drafting ADRs, or cloud provisioning.
- **Acceptance Criteria:**
  1. Valid `.github/ISSUE_TEMPLATE/` files added and indexed from `docs/INDEX.md` with zero broken relative links.
  2. Branch protection checklist and owner-approval checkpoints documented in `CURRENT_PHASE.md`, `STATUS.md`, and `KNOWN_ISSUES.md`.
  3. Remote branch and commit SHA verified on `https://github.com/Thangboiahi/StudyBuddy` (or exact auth blocker recorded while preserving local commit).
- **Verification:** YAML syntax validation, Markdown link check, `git diff --cached --stat`, secret scan, `git push -u origin phase/00-governance-bootstrap`, and `git ls-remote origin refs/heads/phase/00-governance-bootstrap`.

### `P0-03` — Phase 1-Blocking Architecture Decision Records (ADRs)
- **Status:** NOT STARTED.
- **Dependencies:** `P0-01`, `P0-02`.
- **Recommended Model / Thinking:** `Gemini 4 Neon` — High (architecture trade-offs and security boundaries).
- **In Scope:**
  - Author `PROPOSED` ADRs using `docs/architecture/adr/ADR-0001-template.md` for the five decisions that block safe Phase 1 implementation:
    - `ADR-0002`: Next.js deployment topology and server/client boundary strategy (Appendix B #1).
    - `ADR-0003`: Firebase Auth server-side session verification and protected route enforcement (Appendix B #2).
    - `ADR-0004`: Firestore collection/tenancy conventions, transactional boundaries, and data-access abstraction (Appendix B #5).
    - `ADR-0005`: Theme preference persistence and custom theme export/import (Appendix B #14).
    - `ADR-0006`: Route group boundaries and workspace lazy-loading strategy (Appendix B #15).
  - Verify current official documentation for Next.js, Tailwind CSS, Firebase Auth, Firestore, and Cloud Run before citing version/API constraints.
- **Out of Scope:** Implementing code for these ADRs; locking in Phase 14+ commerce or Phase 18+ live-class vendors prematurely.
- **Acceptance Criteria:**
  1. Each ADR documents context, drivers, at least two options with cost/security/operational trade-offs, recommendation, consequences, and explicit owner-approval block.
  2. `docs/architecture/TECHNICAL_ARCHITECTURE.md` and `docs/INDEX.md` link to all five ADRs.
- **Verification:** Link integrity check, cross-check against Master Blueprint Parts II & V and Appendix B.

### `P0-04` — Initial Roles, Membership Matrix & Requirement Traceability Register
- **Status:** NOT STARTED.
- **Dependencies:** `P0-01`.
- **Recommended Model / Thinking:** `Gemini 4 Neon` — Medium/High.
- **In Scope:**
  - Create `docs/product/ROLES_AND_PERMISSIONS_MATRIX.md` mapping concurrent roles (Learner, Parent/Guardian, Creator, Teacher, Institution Admin, Developer, Platform Admin), workspace contexts, personal vs institutional boundaries, and selective institutional distribution rules.
  - Create `docs/product/REQUIREMENTS_REGISTER.md` mapping high-level requirement IDs from `MASTER_BLUEPRINT.md` to Phases 0–19.
- **Out of Scope:** Writing RBAC code or Firestore security rules (deferred to Phase 2).
- **Acceptance Criteria:**
  1. Every non-negotiable product invariant from Master Blueprint §3 is explicitly traceable in the matrix and register.
  2. Parent/guardian consent and age-appropriate privacy placeholders are clearly marked for legal/policy review prior to Phase 2 activation.
- **Verification:** Cross-check against Master Blueprint Parts I, III, IV; Markdown link verification.

### `P0-05` — Phase 0 Exit Review & Owner Sign-Off Gate
- **Status:** NOT STARTED.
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
