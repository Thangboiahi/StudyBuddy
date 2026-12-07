# Documentation Index

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 28 November 2026  
**Status:** **Phases 0–25 COMPLETE (`P0-01`–`P25-02`, [`progress/PHASE_25_ACCEPTANCE_AUDIT.md`](progress/PHASE_25_ACCEPTANCE_AUDIT.md))** — Engineering, Commercial UX & E2E Readiness COMPLETE; Live Production GA Launch remains fail-closed `NO_GO` pending external GCP/Firebase provisioning per [`setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md) and [`progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md)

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
- `ADR-0010` / `ADR-0017` (ACCEPTED — 2026-12-02, Appendix B #17): [`architecture/adr/ADR-0010-commerce-ledger-and-payment-gateway-boundary.md`](architecture/adr/ADR-0010-commerce-ledger-and-payment-gateway-boundary.md)
- `ADR-0011` / `ADR-0012` (ACCEPTED — 2026-12-02, Appendix B #12): [`architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md`](architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md)
- `ADR-0012` / `ADR-0019` (ACCEPTED — 2026-12-02, Appendix B #18): [`architecture/adr/ADR-0012-live-learning-provider-boundary-and-access-gating.md`](architecture/adr/ADR-0012-live-learning-provider-boundary-and-access-gating.md)
- `ADR-0013` (ACCEPTED — 2026-12-02, Phase 19 Operations & Release Readiness): [`architecture/adr/ADR-0013-platform-operations-governance-residency-and-release-readiness.md`](architecture/adr/ADR-0013-platform-operations-governance-residency-and-release-readiness.md)
- `ADR-0014` (ACCEPTED — 2026-12-07, Phase 24 Study Buddy AI Companion): [`architecture/adr/ADR-0014-study-buddy-ai-companion-dual-mode-and-exam-lockout.md`](architecture/adr/ADR-0014-study-buddy-ai-companion-dual-mode-and-exam-lockout.md)

## Design System & Experience Standards

- Design system tokens & theme engine: [`design/DESIGN_SYSTEM.md`](design/DESIGN_SYSTEM.md)
- Component patterns, overlays & scroll surfaces: [`design/COMPONENT_PATTERNS.md`](design/COMPONENT_PATTERNS.md)
- Responsive rules: [`design/RESPONSIVE_RULES.md`](design/RESPONSIVE_RULES.md)
- Motion and loading: [`design/MOTION_AND_LOADING.md`](design/MOTION_AND_LOADING.md)
- Accessibility standards: [`design/ACCESSIBILITY.md`](design/ACCESSIBILITY.md)

## Roadmap & Phase Plans

- Master roadmap (Phases 0–26): [`plans/MASTER_ROADMAP.md`](plans/MASTER_ROADMAP.md)
- Current phase status and next actions: [`plans/CURRENT_PHASE.md`](plans/CURRENT_PHASE.md)
- Phase 0 detailed task plan: [`plans/PHASES/PHASE_00_GOVERNANCE.md`](plans/PHASES/PHASE_00_GOVERNANCE.md)
- Phase 1 detailed task plan: [`plans/PHASES/PHASE_01_FOUNDATION.md`](plans/PHASES/PHASE_01_FOUNDATION.md)
- Phase 2 detailed task plan: [`plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md)
- Phase 3 detailed task plan: [`plans/PHASES/PHASE_03_LEARNER_WORKSPACE.md`](plans/PHASES/PHASE_03_LEARNER_WORKSPACE.md)
- Phase 4 detailed task plan: [`plans/PHASES/PHASE_04_SYLLABUS_AND_RESOURCES.md`](plans/PHASES/PHASE_04_SYLLABUS_AND_RESOURCES.md)
- Phase 5 detailed task plan: [`plans/PHASES/PHASE_05_PROMPT_STUDIO_AND_IMPORTS.md`](plans/PHASES/PHASE_05_PROMPT_STUDIO_AND_IMPORTS.md)
- Phase 6 detailed task plan: [`plans/PHASES/PHASE_06_LEARNING_PLANNER.md`](plans/PHASES/PHASE_06_LEARNING_PLANNER.md)
- Phase 7 detailed task plan: [`plans/PHASES/PHASE_07_CALENDAR_AND_ADAPTIVE_PLANNING.md`](plans/PHASES/PHASE_07_CALENDAR_AND_ADAPTIVE_PLANNING.md)
- Phase 8 detailed task plan: [`plans/PHASES/PHASE_08_QUESTION_BANK.md`](plans/PHASES/PHASE_08_QUESTION_BANK.md)
- Phase 9 detailed task plan: [`plans/PHASES/PHASE_09_TEST_BUILDER.md`](plans/PHASES/PHASE_09_TEST_BUILDER.md)
- Phase 10 detailed task plan: [`plans/PHASES/PHASE_10_EXAM_DELIVERY.md`](plans/PHASES/PHASE_10_EXAM_DELIVERY.md)
- Phase 11 detailed task plan: [`plans/PHASES/PHASE_11_EVALUATION_AND_RANKINGS.md`](plans/PHASES/PHASE_11_EVALUATION_AND_RANKINGS.md)
- Phase 12 detailed task plan: [`plans/PHASES/PHASE_12_PLANNER_ASSESSMENT_INTEGRATION.md`](plans/PHASES/PHASE_12_PLANNER_ASSESSMENT_INTEGRATION.md)
- Phase 13 detailed task plan: [`plans/PHASES/PHASE_13_COMMUNITY_AND_MARKETPLACE.md`](plans/PHASES/PHASE_13_COMMUNITY_AND_MARKETPLACE.md)
- Phase 14 detailed task plan: [`plans/PHASES/PHASE_14_COMMERCE_AND_MONETISATION.md`](plans/PHASES/PHASE_14_COMMERCE_AND_MONETISATION.md)
- Phase 15 detailed task plan: [`plans/PHASES/PHASE_15_INSTITUTIONS_AND_ASSIGNMENTS.md`](plans/PHASES/PHASE_15_INSTITUTIONS_AND_ASSIGNMENTS.md)
- Phase 16 detailed task plan: [`plans/PHASES/PHASE_16_DEVELOPER_PLATFORM.md`](plans/PHASES/PHASE_16_DEVELOPER_PLATFORM.md)
- Phase 17 detailed task plan: [`plans/PHASES/PHASE_17_DDOODLE_INTEGRATIONS.md`](plans/PHASES/PHASE_17_DDOODLE_INTEGRATIONS.md)
- Phase 18 detailed task plan: [`plans/PHASES/PHASE_18_LIVE_LEARNING.md`](plans/PHASES/PHASE_18_LIVE_LEARNING.md)
- Phase 19 detailed task plan: [`plans/PHASES/PHASE_19_ADVANCED_PLATFORM_AND_SCALE.md`](plans/PHASES/PHASE_19_ADVANCED_PLATFORM_AND_SCALE.md)
- Phase 20 detailed task plan: [`plans/PHASES/PHASE_20_INTERACTIVE_DEMO_AND_ENV.md`](plans/PHASES/PHASE_20_INTERACTIVE_DEMO_AND_ENV.md)
- Phase 21 detailed task plan: [`plans/PHASES/PHASE_21_COMMERCIAL_PUBLIC_EXPERIENCE.md`](plans/PHASES/PHASE_21_COMMERCIAL_PUBLIC_EXPERIENCE.md)
- Phase 22 detailed task plan: [`plans/PHASES/PHASE_22_WORKSPACE_UX_REDESIGN.md`](plans/PHASES/PHASE_22_WORKSPACE_UX_REDESIGN.md)
- Phase 23 detailed task plan: [`plans/PHASES/PHASE_23_TUTORIALS_ONBOARDING_AND_HELP.md`](plans/PHASES/PHASE_23_TUTORIALS_ONBOARDING_AND_HELP.md)
- Phase 24 detailed task plan: [`plans/PHASES/PHASE_24_AI_COMPANION.md`](plans/PHASES/PHASE_24_AI_COMPANION.md)
- Phase 25 detailed task plan: [`plans/PHASES/PHASE_25_E2E_SIMULATION_AND_LAUNCH.md`](plans/PHASES/PHASE_25_E2E_SIMULATION_AND_LAUNCH.md)
- Firebase setup, Local Emulators & runtime modes guide: [`setup/FIREBASE_SETUP_AND_EMULATORS.md`](setup/FIREBASE_SETUP_AND_EMULATORS.md)
- Production deployment packaging & turnkey launch runbook (Cloud Run / Vercel): [`setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md)

## Schemas, Public API Contracts & SDKs (`v1.0.0`)

- Import & Prompt Studio schema overview: [`schemas/README.md`](schemas/README.md)
- Syllabus import schema (`v1.0.0`): [`schemas/syllabus/syllabus-import.v1.schema.json`](schemas/syllabus/syllabus-import.v1.schema.json)
- Book-to-syllabus mapping schema (`v1.0.0`): [`schemas/syllabus/book-syllabus-mapping.v1.schema.json`](schemas/syllabus/book-syllabus-mapping.v1.schema.json)
- Resource manifest schema (`v1.0.0`): [`schemas/resource-manifest/resource-manifest.v1.schema.json`](schemas/resource-manifest/resource-manifest.v1.schema.json)
- Study plan draft schema (`v1.0.0`): [`schemas/study-plan/study-plan-draft.v1.schema.json`](schemas/study-plan/study-plan-draft.v1.schema.json)
- Canonical Public REST API OpenAPI 3.1.0 contract (`/api/v1/*`): [`api/openapi-v1.json`](api/openapi-v1.json)
- Official TypeScript SDK reference & usage guide: [`../sdk/typescript/README.md`](../sdk/typescript/README.md), [`../sdk/typescript/study-buddy-sdk.ts`](../sdk/typescript/study-buddy-sdk.ts)
- Official Python SDK reference & usage guide: [`../sdk/python/README.md`](../sdk/python/README.md), [`../sdk/python/study_buddy_sdk.py`](../sdk/python/study_buddy_sdk.py)

## Progress, Evidence & Changelog

- Actual project status: [`progress/STATUS.md`](progress/STATUS.md)
- Phase 1 Appendix A acceptance audit: [`progress/PHASE_01_ACCEPTANCE_AUDIT.md`](progress/PHASE_01_ACCEPTANCE_AUDIT.md)
- Phase 2 security & exit acceptance audit: [`progress/PHASE_02_ACCEPTANCE_AUDIT.md`](progress/PHASE_02_ACCEPTANCE_AUDIT.md)
- Phase 3 learner workspace acceptance audit: [`progress/PHASE_03_ACCEPTANCE_AUDIT.md`](progress/PHASE_03_ACCEPTANCE_AUDIT.md)
- Phase 4 syllabus & resource acceptance audit: [`progress/PHASE_04_ACCEPTANCE_AUDIT.md`](progress/PHASE_04_ACCEPTANCE_AUDIT.md)
- Phase 5 prompt studio & import acceptance audit: [`progress/PHASE_05_ACCEPTANCE_AUDIT.md`](progress/PHASE_05_ACCEPTANCE_AUDIT.md)
- Phase 6 learning planner acceptance audit: [`progress/PHASE_06_ACCEPTANCE_AUDIT.md`](progress/PHASE_06_ACCEPTANCE_AUDIT.md)
- Phase 7 calendar & adaptive planning acceptance audit: [`progress/PHASE_07_ACCEPTANCE_AUDIT.md`](progress/PHASE_07_ACCEPTANCE_AUDIT.md)
- Phase 8 question bank & extensible engine acceptance audit: [`progress/PHASE_08_ACCEPTANCE_AUDIT.md`](progress/PHASE_08_ACCEPTANCE_AUDIT.md)
- Phase 9 test builder & assessment configuration acceptance audit: [`progress/PHASE_09_ACCEPTANCE_AUDIT.md`](progress/PHASE_09_ACCEPTANCE_AUDIT.md)
- Phase 10 examination delivery & practice/revision modes acceptance audit: [`progress/PHASE_10_ACCEPTANCE_AUDIT.md`](progress/PHASE_10_ACCEPTANCE_AUDIT.md)
- Phase 11 evaluation, results, rankings & analytics acceptance audit: [`progress/PHASE_11_ACCEPTANCE_AUDIT.md`](progress/PHASE_11_ACCEPTANCE_AUDIT.md)
- Phase 12 planner–assessment integration acceptance audit: [`progress/PHASE_12_ACCEPTANCE_AUDIT.md`](progress/PHASE_12_ACCEPTANCE_AUDIT.md)
- Phase 13 community discovery & marketplace foundation acceptance audit: [`progress/PHASE_13_ACCEPTANCE_AUDIT.md`](progress/PHASE_13_ACCEPTANCE_AUDIT.md)
- Phase 14 commerce, subscriptions & creator monetisation acceptance audit: [`progress/PHASE_14_ACCEPTANCE_AUDIT.md`](progress/PHASE_14_ACCEPTANCE_AUDIT.md)
- Phase 15 institutions & academic assignment engine acceptance audit: [`progress/PHASE_15_ACCEPTANCE_AUDIT.md`](progress/PHASE_15_ACCEPTANCE_AUDIT.md)
- Phase 16 developer platform & public APIs acceptance audit: [`progress/PHASE_16_ACCEPTANCE_AUDIT.md`](progress/PHASE_16_ACCEPTANCE_AUDIT.md)
- Phase 17 DD-oodle & coaching ecosystem integrations acceptance audit: [`progress/PHASE_17_ACCEPTANCE_AUDIT.md`](progress/PHASE_17_ACCEPTANCE_AUDIT.md)
- Phase 18 live learning rollout acceptance audit: [`progress/PHASE_18_ACCEPTANCE_AUDIT.md`](progress/PHASE_18_ACCEPTANCE_AUDIT.md)
- Phase 19 advanced platform, analytics, scale & release readiness acceptance audit: [`progress/PHASE_19_ACCEPTANCE_AUDIT.md`](progress/PHASE_19_ACCEPTANCE_AUDIT.md)
- Final platform release readiness sign-off (Phases 0–25): [`progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md)
- Phase 20 real-browser multi-role sandbox baseline: [`progress/PHASE_20_BROWSER_BASELINE.md`](progress/PHASE_20_BROWSER_BASELINE.md)
- Phase 20 interactive demo & local emulator acceptance audit: [`progress/PHASE_20_ACCEPTANCE_AUDIT.md`](progress/PHASE_20_ACCEPTANCE_AUDIT.md)
- Phase 21 real-browser commercial public experience QA: [`progress/PHASE_21_BROWSER_QA.md`](progress/PHASE_21_BROWSER_QA.md)
- Phase 21 commercial public experience acceptance audit: [`progress/PHASE_21_ACCEPTANCE_AUDIT.md`](progress/PHASE_21_ACCEPTANCE_AUDIT.md)
- Phase 22 real-browser workspace UX & AppShell QA: [`progress/PHASE_22_BROWSER_QA.md`](progress/PHASE_22_BROWSER_QA.md)
- Phase 22 workspace UX redesign & multi-breakpoint audit acceptance: [`progress/PHASE_22_ACCEPTANCE_AUDIT.md`](progress/PHASE_22_ACCEPTANCE_AUDIT.md)
- Phase 23 real-browser onboarding, spotlight tour & help center QA: [`progress/PHASE_23_BROWSER_QA.md`](progress/PHASE_23_BROWSER_QA.md)
- Phase 23 onboarding, tours & contextual help acceptance audit: [`progress/PHASE_23_ACCEPTANCE_AUDIT.md`](progress/PHASE_23_ACCEPTANCE_AUDIT.md)
- Phase 24 real-browser AI Companion, Exam Lockout & 4-viewport QA: [`progress/PHASE_24_BROWSER_QA.md`](progress/PHASE_24_BROWSER_QA.md)
- Phase 24 Study Buddy AI Companion acceptance audit: [`progress/PHASE_24_ACCEPTANCE_AUDIT.md`](progress/PHASE_24_ACCEPTANCE_AUDIT.md)
- Phase 25 multi-role Playwright E2E simulation report (`P25-01`): [`progress/PHASE_25_E2E_SIMULATION_REPORT.md`](progress/PHASE_25_E2E_SIMULATION_REPORT.md)
- Phase 25 E2E simulation, iframe sign-in UX & production packaging acceptance audit: [`progress/PHASE_25_ACCEPTANCE_AUDIT.md`](progress/PHASE_25_ACCEPTANCE_AUDIT.md)
- Milestone log: [`progress/MILESTONE_LOG.md`](progress/MILESTONE_LOG.md)
- Test and verification evidence: [`progress/TEST_EVIDENCE.md`](progress/TEST_EVIDENCE.md)
- Known issues and open items: [`progress/KNOWN_ISSUES.md`](progress/KNOWN_ISSUES.md)
- Root changelog: [`../CHANGELOG.md`](../CHANGELOG.md)
- November 2026 changelog: [`changelog/2026-11.md`](changelog/2026-11.md)
- December 2026 changelog: [`changelog/2026-12.md`](changelog/2026-12.md)

## Planned Future Documentation (Do Not Create Empty Stubs Ahead of Phase)

- `docs/architecture/adr/ADR-0002+` — formal ADRs for Appendix B open decisions (Phases 0–2).
- `docs/modules/` — module-specific functional specs as each phase opens.
