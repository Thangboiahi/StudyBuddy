# Changelog

All notable product, governance, architecture, and implementation changes are recorded in this file. Detailed monthly notes live under [`docs/changelog/`](docs/changelog/2026-11.md) and milestone verification records live under [`docs/progress/`](docs/progress/MILESTONE_LOG.md).

## [Unreleased] — 2026-11-28

### Added
- **Task P0-04 — Identity permission matrix, requirements register, and Phase 0 sign-off checklist:**
  - Authored [`docs/architecture/IDENTITY_AND_AUTHORIZATION.md`](docs/architecture/IDENTITY_AND_AUTHORIZATION.md) covering the universal single-account model, 9 concurrent roles, 7-level scope hierarchy, server-side authorization & central entitlement contract, personal-vs-institutional data guarantees, Class 12 & below guardian supervision boundary (with mandatory pre-release legal gate), and Role × Resource/Action permission matrix.
  - Authored [`docs/product/REQUIREMENTS_REGISTER.md`](docs/product/REQUIREMENTS_REGISTER.md) mapping stable `REQ-*` IDs across invariants, UX/design, identity, planner, Prompt Studio, assessment, assignments, marketplace, institutions, developer APIs, live learning, and security/governance to Phases 0–19 with truthful `SPECIFIED` / `NOT STARTED` status.
  - Consolidated the actionable **Phase 0 Exit & Owner Sign-Off Checklist** in [`docs/plans/CURRENT_PHASE.md`](docs/plans/CURRENT_PHASE.md) and cross-linked both documents in `docs/INDEX.md`.
- **Task P0-03 — Remote `main @ b7240f0` reconciliation and Phase 1-blocking ADRs (`b20f67e`, `PROPOSED`):**
  - Reconciled `docs/progress/STATUS.md`, `MILESTONE_LOG.md`, and `KNOWN_ISSUES.md` with verified remote GitHub state (`main @ b7240f0` synced via AI Studio GitHub UI: `a8f54d0` → `1d106dd` → `b7240f0`), marking `P0-01` and `P0-02` COMPLETE.
  - Drafted 5 `PROPOSED` Phase 1-blocking ADRs awaiting owner sign-off: [`ADR-0002`](docs/architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md), [`ADR-0003`](docs/architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md), [`ADR-0004`](docs/architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md), [`ADR-0005`](docs/architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md), and [`ADR-0006`](docs/architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md).
  - Cross-linked all 5 ADRs from `docs/INDEX.md`, `docs/architecture/TECHNICAL_ARCHITECTURE.md`, `docs/plans/CURRENT_PHASE.md`, and `docs/plans/PHASES/PHASE_00_GOVERNANCE.md`.
- **Task P0-02 — GitHub issue templates, branch protection checklist, and remote sync check (`3b32e54`, synced on `main @ b7240f0`):**
  - Added structured GitHub Issue Form templates under `.github/ISSUE_TEMPLATE/` (`bug_report.yml`, `task_milestone.yml`, `architecture_decision.yml`, `config.yml`) and indexed them in `docs/INDEX.md`.
  - Documented recommended `main` branch protection checklist and explicit owner-approval checkpoints for `study_buddy_handover_pack.zip` disposition and untracked AI Studio Next.js starter reconciliation.
  - Verified remote Git sync state on `phase/00-governance-bootstrap` and documented shell authentication blocker in `docs/progress/KNOWN_ISSUES.md` and `docs/progress/TEST_EVIDENCE.md`.
- **Task P0-01 — Phase 0 repository assessment and governance bootstrap (`0341453`):**
  - Inspected live `Thangboiahi/StudyBuddy` repository (`main` at `a384813`) and `study_buddy_handover_pack.zip` (36 archive entries).
  - Placed canonical handover artifacts verbatim at `docs/product/MASTER_BLUEPRINT.md`, `PROJECT_HANDOVER.md`, `GEMINI.md`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/prompt-library/GEMINI_SOURCE_PROMPT.md`, `docs/prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md`, and `docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md`.
  - Established core Phase 0 governance and tracking documents: `README.md`, `.env.example`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/INDEX.md`, `docs/product/PRODUCT_GLOSSARY.md`, `docs/changelog/2026-11.md`, `docs/plans/MASTER_ROADMAP.md`, `docs/plans/CURRENT_PHASE.md`, `docs/plans/PHASES/PHASE_00_GOVERNANCE.md`, `docs/plans/PHASES/PHASE_01_FOUNDATION.md`, `docs/progress/STATUS.md`, `docs/progress/MILESTONE_LOG.md`, `docs/progress/TEST_EVIDENCE.md`, and `docs/progress/KNOWN_ISSUES.md`.
  - Published initial architecture and design-system outlines aligned with Master Blueprint Appendices A & B: `docs/architecture/adr/ADR-0001-template.md`, `docs/architecture/TECHNICAL_ARCHITECTURE.md`, `docs/design/DESIGN_SYSTEM.md`, `docs/design/RESPONSIVE_RULES.md`, `docs/design/MOTION_AND_LOADING.md`, and `docs/design/ACCESSIBILITY.md`.
- **Initial Greenfield V1.0 Handover Pack (baseline 28 November 2026):**
  - Master Product, Design & Development Blueprint V1.0, project handover, persistent coding-agent rules, coordinator prompt, bootstrap prompt, and response template.

### Not Yet Implemented
- No Study Buddy application features, Firebase integrations, UI components, or production infrastructure have been implemented in Phase 0. Application foundation work is deferred to Phase 1 after architecture/ADR sign-off.
