# Documentation Index

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 28 November 2026  
**Status:** Phase 0 COMPLETE (`2026-11-28`) — Phase 1 COMPLETE (`P1-01`–`P1-05`, Owner Approved `2026-11-28`) — Phase 2 COMPLETE LOCALLY (`P2-01`–`P2-06` on `phase/02-identity-and-security`; `ADR-0007`–`ADR-0010` `ACCEPTED`) — Phase 3 IN PROGRESS (`P3-01`–`P3-02` complete locally on `phase/03-learner-workspace`, `P3-03` next)  

This index is the authoritative navigation map for all repository documentation. Every document added in later phases must be registered here with valid relative links.

## Project Authority & Governance

- Canonical product specification: [`product/MASTER_BLUEPRINT.md`](product/MASTER_BLUEPRINT.md)
- Product glossary: [`product/PRODUCT_GLOSSARY.md`](product/PRODUCT_GLOSSARY.md)
- Requirements traceability register: [`product/REQUIREMENTS_REGISTER.md`](product/REQUIREMENTS_REGISTER.md)
- Project handover: [`../PROJECT_HANDOVER.md`](../PROJECT_HANDOVER.md)
- Persistent coding-agent rules: [`../GEMINI.md`](../GEMINI.md)
- Agent discovery companion: [`../AGENTS.md`](../AGENTS.md)
- Repository overview: [`../README.md`](../README.md)
- Contribution rules: [`../CONTRIBUTING.md`](../CONTRIBUTING.md)
- Pull request template: [`../.github/PULL_REQUEST_TEMPLATE.md`](../.github/PULL_REQUEST_TEMPLATE.md)
- Issue templates: [`../.github/ISSUE_TEMPLATE/bug_report.yml`](../.github/ISSUE_TEMPLATE/bug_report.yml), [`../.github/ISSUE_TEMPLATE/task_milestone.yml`](../.github/ISSUE_TEMPLATE/task_milestone.yml), [`../.github/ISSUE_TEMPLATE/architecture_decision.yml`](../.github/ISSUE_TEMPLATE/architecture_decision.yml), [`../.github/ISSUE_TEMPLATE/config.yml`](../.github/ISSUE_TEMPLATE/config.yml)
- Environment variable template: [`../.env.example`](../.env.example)

## Prompt Library

- Gemini coordinator source prompt: [`prompt-library/GEMINI_SOURCE_PROMPT.md`](prompt-library/GEMINI_SOURCE_PROMPT.md)
- Coding-agent bootstrap prompt: [`prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md`](prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md)
- Concise agent response template: [`prompt-library/AGENT_RESPONSE_TEMPLATE.md`](prompt-library/AGENT_RESPONSE_TEMPLATE.md)

## Architecture & Decision Records

- Technical architecture outline: [`architecture/TECHNICAL_ARCHITECTURE.md`](architecture/TECHNICAL_ARCHITECTURE.md)
- Core data model & schema conventions: [`architecture/DATA_MODEL.md`](architecture/DATA_MODEL.md)
- Default-deny Firestore security rules & baseline indexes: [`../firestore.rules`](../firestore.rules), [`../firestore.indexes.json`](../firestore.indexes.json)
- Identity, roles, tenancy & authorization baseline: [`architecture/IDENTITY_AND_AUTHORIZATION.md`](architecture/IDENTITY_AND_AUTHORIZATION.md)
- ADR template: [`architecture/adr/ADR-0001-template.md`](architecture/adr/ADR-0001-template.md)
- `ADR-0002` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md`](architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md)
- `ADR-0003` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md`](architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md)
- `ADR-0004` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md`](architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md)
- `ADR-0005` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md`](architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md)
- `ADR-0006` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md`](architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md)
- `ADR-0007` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md`](architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md)
- `ADR-0008` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md`](architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md)
- `ADR-0009` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`](architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md)
- `ADR-0010` (ACCEPTED — 2026-11-28): [`architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md`](architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md)

## Design System & Experience Standards

- Design system tokens & theme engine: [`design/DESIGN_SYSTEM.md`](design/DESIGN_SYSTEM.md)
- Component patterns, overlays & scroll surfaces: [`design/COMPONENT_PATTERNS.md`](design/COMPONENT_PATTERNS.md)
- Responsive rules: [`design/RESPONSIVE_RULES.md`](design/RESPONSIVE_RULES.md)
- Motion and loading: [`design/MOTION_AND_LOADING.md`](design/MOTION_AND_LOADING.md)
- Accessibility standards: [`design/ACCESSIBILITY.md`](design/ACCESSIBILITY.md)

## Roadmap & Phase Plans

- Master roadmap (Phases 0–19): [`plans/MASTER_ROADMAP.md`](plans/MASTER_ROADMAP.md)
- Current phase status and next actions: [`plans/CURRENT_PHASE.md`](plans/CURRENT_PHASE.md)
- Phase 0 detailed task plan: [`plans/PHASES/PHASE_00_GOVERNANCE.md`](plans/PHASES/PHASE_00_GOVERNANCE.md)
- Phase 1 detailed task plan: [`plans/PHASES/PHASE_01_FOUNDATION.md`](plans/PHASES/PHASE_01_FOUNDATION.md)
- Phase 2 detailed task plan: [`plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md)
- Phase 3 detailed task plan: [`plans/PHASES/PHASE_03_LEARNER_WORKSPACE.md`](plans/PHASES/PHASE_03_LEARNER_WORKSPACE.md)

## Progress, Evidence & Changelog

- Actual project status: [`progress/STATUS.md`](progress/STATUS.md)
- Phase 1 Appendix A acceptance audit: [`progress/PHASE_01_ACCEPTANCE_AUDIT.md`](progress/PHASE_01_ACCEPTANCE_AUDIT.md)
- Phase 2 security & exit acceptance audit: [`progress/PHASE_02_ACCEPTANCE_AUDIT.md`](progress/PHASE_02_ACCEPTANCE_AUDIT.md)
- Milestone log: [`progress/MILESTONE_LOG.md`](progress/MILESTONE_LOG.md)
- Test and verification evidence: [`progress/TEST_EVIDENCE.md`](progress/TEST_EVIDENCE.md)
- Known issues and open items: [`progress/KNOWN_ISSUES.md`](progress/KNOWN_ISSUES.md)
- Root changelog: [`../CHANGELOG.md`](../CHANGELOG.md)
- November 2026 changelog: [`changelog/2026-11.md`](changelog/2026-11.md)

## Planned Future Documentation (Do Not Create Empty Stubs Ahead of Phase)

- `docs/architecture/adr/ADR-0002+` — formal ADRs for Appendix B open decisions (Phases 0–2).
- `docs/modules/` — module-specific functional specs as each phase opens.
- `docs/schemas/` — versioned JSON schemas and migration guides for Prompt Studio / Import Centre (Phase 5+).
- `docs/api/` — OpenAPI contracts and webhook specifications (Phase 16+, early internal contracts in Phase 1+).
