# Phase 0 — Product and Repository Governance

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (Part VII, Part IX §42, Appendices A–B)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** COMPLETE (`2026-11-28`, `P0-01`–`P0-05`) — Active phase transitioned to Phase 1 ([`PHASE_01_FOUNDATION.md`](PHASE_01_FOUNDATION.md))

## Phase Objective

Establish an authoritative, auditable Greenfield V1.0 repository structure, governance workflow, tracking registers, initial architecture/design outlines, and owner-approved Phase 1 blocking ADRs—without introducing speculative application features.

## Bounded Sequential Tasks

### `P0-01` — Repository Assessment & Governance Bootstrap
- **Status:** COMPLETE (`0341453`; verified on remote `main @ b7240f0` via AI Studio GitHub UI: `a8f54d0` → `1d106dd` → `b7240f0`).
- **Dependencies:** None.
- **Recommended Model / Thinking:** Antigravity Orchestrator (`Gemini 4 Neon` High planner + `Gemini 4 Hydrogen` Medium executor), or highest-reasoning Gemini planning model available in AI Studio Build picker.
- **In Scope:**
  - Inspect live `Thangboiahi/StudyBuddy` repository (`main`, remotes, commits, handover archive) and current workspace state.
  - Place canonical handover artifacts verbatim (`docs/product/MASTER_BLUEPRINT.md`, `PROJECT_HANDOVER.md`, `GEMINI.md`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/prompt-library/*`).
  - Create/update `README.md`, `.gitignore`, `.env.example`, `CHANGELOG.md`, `docs/changelog/2026-11.md`, `docs/INDEX.md`, `docs/product/PRODUCT_GLOSSARY.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/plans/*`, `docs/progress/*`, `docs/architecture/adr/ADR-0001-template.md`, `docs/architecture/TECHNICAL_ARCHITECTURE.md`, and `docs/design/*`.
- **Out of Scope:** Installing npm packages, writing Next.js/Firebase application code, building UI components, removing the handover archive before approval, or finalizing Appendix B ADRs without owner approval.
- **Acceptance Criteria:**
  1. Live repo and archive state accurately recorded in `docs/progress/STATUS.md`.
  2. All canonical handover files placed intact and `GEMINI.md` / `AGENTS.md` aligned.
  3. All governance, roadmap, phase, progress, changelog, architecture, and design outlines cross-link without broken relative links.
  4. No application code, deleted owner files, or secrets introduced.
- **Verification:** `git status --short`, `git branch -vv`, `git remote -v`, archive listing (`unzip -l`), relative Markdown link check, and `git diff --cached --stat` secret/artifact scan.

### `P0-02` — GitHub Integration, Branch Protection & Repository Hygiene
- **Status:** COMPLETE (`3b32e54`; verified on remote `main @ b7240f0` via AI Studio GitHub UI).
- **Dependencies:** `P0-01`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (or equivalent fast executor).
- **In Scope:**
  - Verify authenticated GitHub two-way sync (AI Studio Build UI or Antigravity) and sync governance commits to GitHub.
  - Add `.github/ISSUE_TEMPLATE/` templates (`bug_report.yml`, `task_milestone.yml`, `architecture_decision.yml`, `config.yml`) and index them in `docs/INDEX.md`.
  - Document recommended `main` branch protection checklist (PR required, no force-push, CI status checks enabled once Phase 1 CI exists) and explicit owner-approval checkpoints for handover archive disposition and AI Studio starter reconciliation.
- **Out of Scope:** Removing the handover archive prior to approval, committing/modifying untracked starter code or `metadata.json`, drafting ADRs, or cloud provisioning.
- **Acceptance Criteria:**
  1. Valid `.github/ISSUE_TEMPLATE/` files added and indexed from `docs/INDEX.md` with zero broken relative links.
  2. Branch protection checklist and owner-approval checkpoints documented in `CURRENT_PHASE.md`, `STATUS.md`, and `KNOWN_ISSUES.md`.
  3. Remote sync verified on `https://github.com/Thangboiahi/StudyBuddy` (`main @ b7240f0`).
- **Verification:** YAML syntax validation, Markdown link check, `git diff --cached --stat`, secret scan, and remote GitHub UI sync verification.

### `P0-03` — Phase 1-Blocking Architecture Decision Records (ADRs)
- **Status:** COMPLETE (`b20f67e`; all 5 ADRs drafted and subsequently approved as `ACCEPTED` on `2026-11-28` in `P0-05`).
- **Dependencies:** `P0-01`, `P0-02`.
- **Recommended Model / Thinking:** `Gemini 4 Neon` — High (architecture trade-offs and security boundaries).
- **In Scope:**
  - Reconcile Phase 0 progress records with verified remote `main @ b7240f0`.
  - Author ADRs using [`../../architecture/adr/ADR-0001-template.md`](../../architecture/adr/ADR-0001-template.md) for the five decisions that block safe Phase 1 implementation:
    - [`ADR-0002`](../../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md): Next.js deployment topology and server/client boundary strategy (Appendix B #1) — **ACCEPTED (`2026-11-28`)**.
    - [`ADR-0003`](../../architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md): Firebase Auth server-side session verification and protected route enforcement (Appendix B #2) — **ACCEPTED (`2026-11-28`)**.
    - [`ADR-0004`](../../architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md): Firestore collection/tenancy conventions, transactional boundaries, and data-access abstraction (Appendix B #5) — **ACCEPTED (`2026-11-28`)**.
    - [`ADR-0005`](../../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md): Theme preference persistence and custom theme export/import (Appendix B #14) — **ACCEPTED (`2026-11-28`)**.
    - [`ADR-0006`](../../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md): Route group boundaries and workspace lazy-loading strategy (Appendix B #15) — **ACCEPTED (`2026-11-28`)**.
  - Cross-link all 5 ADRs from `docs/INDEX.md`, `docs/architecture/TECHNICAL_ARCHITECTURE.md`, `docs/plans/CURRENT_PHASE.md`, `CHANGELOG.md`, and `docs/changelog/2026-11.md`.
- **Out of Scope:** Implementing code for these ADRs; drafting the remaining 13 staged Appendix B ADRs; pinning unverified SDK/framework versions.
- **Acceptance Criteria:**
  1. Each ADR documents context, decision drivers linked to Blueprint invariants, 3 considered options with pros/cons and operational/cost/security trade-offs, recommended decision, security/privacy/data-boundary implications, consequences, and explicit owner sign-off checklist.
  2. `docs/architecture/TECHNICAL_ARCHITECTURE.md`, `docs/INDEX.md`, `CURRENT_PHASE.md`, and changelogs link to all five ADRs with zero broken relative links.
- **Verification:** ADR presence & section verification, relative Markdown link check, `git diff --cached --stat`, and secret scan.

### `P0-04` — Initial Roles, Membership Matrix & Requirement Traceability Register
- **Status:** COMPLETE (`5bfc816`).
- **Dependencies:** `P0-01`, `P0-03`.
- **Recommended Model / Thinking:** `Gemini 4 Neon` — High (authorization/tenancy boundary design).
- **In Scope:**
  - Author [`../../architecture/IDENTITY_AND_AUTHORIZATION.md`](../../architecture/IDENTITY_AND_AUTHORIZATION.md) defining the universal single-account model, 9 concurrent roles, 7-level scope hierarchy, server-side authorization & central entitlement contract, personal-vs-institutional guarantees, Class 12 & below guardian supervision boundary (with mandatory pre-release legal gate), and Role × Resource/Action permission matrix.
  - Author [`../../product/REQUIREMENTS_REGISTER.md`](../../product/REQUIREMENTS_REGISTER.md) mapping stable `REQ-*` IDs across invariants, UX/design, core identity, planner, Prompt Studio, assessment, assignments, marketplace, institutions, developer APIs, live learning, and security/governance to Blueprint sections, Phases 0–19, verification methods, and truthful status.
  - Consolidate the Phase 0 Exit & Owner Sign-Off Checklist.
- **Out of Scope:** Writing RBAC code or Firestore security rules (deferred to Phase 2); drafting Phase 2 ADRs (`ADR-0007`–`ADR-0010`).
- **Acceptance Criteria:**
  1. Every non-negotiable product invariant from Master Blueprint §3 is explicitly traceable in both documents.
  2. Parent/guardian consent and age-appropriate privacy rules clearly flag jurisdiction-specific legal review as a mandatory pre-release gate without fabricating legal claims.
  3. Zero broken relative Markdown links, zero secrets, zero untracked starter files staged.
- **Verification:** Section/table verification across both new documents, relative Markdown link check, `git diff --cached --stat`, and secret scan.

### `P0-05` — Phase 0 Exit Review & Owner Sign-Off Gate
- **Status:** COMPLETE (`2026-11-28`; pending AI Studio GitHub UI Push Changes).
- **Dependencies:** `P0-02`, `P0-03`, `P0-04`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (or `Gemini 4 Neon` Medium fallback).
- **In Scope:**
  - Record Project Owner approvals (`2026-11-28`) transitioning `ADR-0002` through `ADR-0006` to `ACCEPTED`.
  - Remove `study_buddy_handover_pack.zip` from Git tracking via `git rm` after verifying all canonical handover files are intact.
  - Record approved disposition to discard untracked AI Studio starter files cleanly at the start of `P1-01` and approved PR-gated / no-force-push `main` branch protection policy (to be toggled in GitHub Settings UI).
  - Transition `MASTER_ROADMAP.md`, `CURRENT_PHASE.md`, `PHASE_01_FOUNDATION.md`, `STATUS.md`, `MILESTONE_LOG.md`, `TEST_EVIDENCE.md`, `KNOWN_ISSUES.md`, and changelogs to Phase 0 `COMPLETE` / Phase 1 `ACTIVE (P1-01 next)`.
- **Out of Scope:** Starting `P1-01` application code, installing packages, or deleting/committing untracked AI Studio starter files during `P0-05`.
- **Acceptance Criteria:**
  1. All Phase 0 exit criteria in Master Blueprint §42 and Appendix A (Repository & Delivery) pass.
  2. `ADR-0002`–`ADR-0006` show `ACCEPTED` with `2026-11-28` approval and 0 remaining `PROPOSED` markers.
  3. `study_buddy_handover_pack.zip` removed from working tree and Git index with zero broken links.

## Completed Phase 0 Exit & Owner Sign-Off Record (`2026-11-28`)

- [x] **`ADR-0002` through `ADR-0006`:** Approved and accepted by Project Owner (`2026-11-28`).
- [x] **Baseline Specs:** `IDENTITY_AND_AUTHORIZATION.md` and `REQUIREMENTS_REGISTER.md` established (Phase 2 jurisdiction legal/child-safety gate preserved).
- [x] **Handover Archive (`study_buddy_handover_pack.zip`):** Owner-approved removal executed via `git rm` in `P0-05`.
- [x] **Untracked AI Studio Starter Files:** Owner-approved to be discarded cleanly at the start of `P1-01` (kept untouched and unstaged through `P0-05`).
- [x] **`main` Branch Protection Policy:** PR-gated / no-force-push policy approved (CI checks enabled once `P1-08` CI exists; owner to toggle in GitHub Settings UI).

## Staged Appendix B Decisions (Phases 2–18)

- **Phase 1 Blocking (`P0-03` → `P0-05`):** Appendix B #1 (`ADR-0002`), #2 (`ADR-0003`), #5 (`ADR-0004`), #14 (`ADR-0005`), #15 (`ADR-0006`) — **ALL `ACCEPTED` (`2026-11-28`)**.
- **Phase 2 Blocking (resolve before Phase 2):** Appendix B #3 (`ADR-0007`), #4 (`ADR-0008`), #7 (`ADR-0009`), #13 (`ADR-0010`) — **STAGED**.
- **Module-Staged (resolve before respective phase):** #6, #8, #9, #10, #11, #12, #16, #17, #18 (`ADR-0011`–`ADR-0019`) — **STAGED**.
