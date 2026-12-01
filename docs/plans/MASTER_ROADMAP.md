# Study Buddy (by DD oodle) — Master Roadmap

**Version:** 1.0.0  
**Status:** Phase 0 COMPLETE (`2026-11-28`); Phase 1 COMPLETE (`2026-11-28`, Owner Pushed & Approved); Phase 2 COMPLETE LOCALLY (`2026-11-28`, `P2-01`–`P2-06` @ `01da51c`); Phase 3 IN PROGRESS (`P3-01`–`P3-02` complete locally on `phase/03-learner-workspace`, `P3-03` next)  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part IX)

This file is the dependency-aware navigational summary of Phases 0–19. Detailed bounded task plans are created in `docs/plans/PHASES/` ahead of each phase. Update this document only through documented change control when phases, dependencies, or exit criteria change.

| Phase | Scope | Dependencies | Detailed Plan | Status / Exit Condition |
|---|---|---|---|---|
| **0** | Product and repository governance, handover placement, architecture/design outlines, GitHub workflow, foundational ADRs (`ADR-0002`–`ADR-0006`) | None | [`PHASES/PHASE_00_GOVERNANCE.md`](PHASES/PHASE_00_GOVERNANCE.md) | **COMPLETE (`2026-11-28`, `P0-01`–`P0-05`)** — Authoritative repo records, phase plans, identity matrix, requirements register, and approved Phase 1 ADRs established |
| **1** | Technical architecture & design system foundation (modular monolith skeleton, route isolation, 3-colour theme engine, responsive/loading/accessible primitives, core data model, CI) | Phase 0 (`COMPLETE`) + `ADR-0002`–`ADR-0006` (`ACCEPTED`) | [`PHASES/PHASE_01_FOUNDATION.md`](PHASES/PHASE_01_FOUNDATION.md) | **COMPLETE (`2026-11-28`, Owner Pushed & Approved, `P1-01`–`P1-05`)** — Modular monolith scaffold, three-channel theme studio, loading/shell/UI primitives, core data model, and CI verified |
| **2** | Core identity, accounts, concurrent roles, memberships, tenant scoping, parent/guardian consent design, entitlements foundation | Phase 1 (`COMPLETE`) + `ADR-0007`–`ADR-0010` (`ACCEPTED`) | [`PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](PHASES/PHASE_02_IDENTITY_AND_SECURITY.md) | **COMPLETE LOCALLY (`2026-11-28`, `P2-01`–`P2-06`, Pending GitHub UI Push)** — Server-enforced identity, Firebase Auth session cookies, concurrent roles, tenant/workspace access model, central entitlements, redacted audit log, and feature-flagged guardian supervision |
| **3** | Universal learner shell and personal workspace | Phase 2 | [`PHASES/PHASE_03_LEARNER_WORKSPACE.md`](PHASES/PHASE_03_LEARNER_WORKSPACE.md) | **ACTIVE (IN PROGRESS — `P3-01`–`P3-02` COMPLETE LOCALLY, `P3-03` NEXT)** — Responsive public/protected route shells, learner dashboard, goals/bookmarks/practice history sub-views, preferences, and personal data foundation working without institution requirement |
| **4** | Syllabus hierarchy and Resource Library foundations | Phases 2–3 | Planned | Versioned syllabi and reusable resources with provenance, authority, and access controls |
| **5** | Prompt Studio and JSON Import Centre (zero-credit external AI workflow) | Phase 4 | Planned | External-AI prompt generation, versioned JSON schemas, syntax/schema/business validation, preview, and safe draft import |
| **6** | Study Buddy Learning Planner (SBLP) MVP | Phases 4–5 | Planned | Personal and derived study plans, topic association, scheduling CRUD, coverage vs mastery tracking, and internal reminders |
| **7** | Calendar integration and adaptive planning foundations | Phase 6 | Planned | Google Calendar provider adapter, conflict/duplicate handling, Error Notebook, and user-approved revision/workload proposals |
| **8** | Question Bank and extensible Question Engine | Phases 4–5 | Planned | Reusable question types, rich-text/media editor, metadata, versioning, and permissioned banks |
| **9** | Test Builder and Assessment configuration | Phase 8 | Planned | Draft/publish workflows, configurable sections, access grants, and immutable assessment snapshots |
| **10** | Examination delivery, practice, and revision modes | Phase 9 | Planned | Waiting lobby, server-authoritative timers, reliable attempt recovery, and idempotent submission integrity |
| **11** | Evaluation, results, rankings, and analytics | Phase 10 | Planned | Deterministic, AI-assisted (optional), and manual evaluation with audit trails and permitted rankings/analytics |
| **12** | Planner–Assessment integration | Phases 6–7, 11 | Planned | Schedules, resources, assessments, Error Notebook, and mastery state connected cleanly |
| **13** | Community sharing, content discovery, and marketplace foundation | Phases 4, 6, 9 | Planned | Discovery, creator controls, licensing/provenance, and entitlement-gated sharing |
| **14** | Commerce, subscriptions, and creator monetisation | Phase 13 + Commerce ADR | Planned | Purchase, financial ledger, and entitlement workflows; payment gateway staged after core stability |
| **15** | Institutions and Academic Assignment Engine MVP | Phases 2, 4, 9 | Planned | Tenant separation, selective institutional distribution, rosters, and assignment/evaluation lifecycle |
| **16** | Developer platform and public APIs | Phases 2, 15 + API ADR | Planned | Versioned OpenAPI contracts, OAuth/scopes, webhooks, usage metering, and developer portal |
| **17** | DD-oodle and coaching ecosystem integrations | Phase 16 | Planned | Scoped SSO/account linking and selected coaching/institutional services via public APIs/SDKs |
| **18** | Live learning rollout | Phases 7, 15 + Live ADR | Planned | Scheduled classes and external meeting provider integration first; native classroom only if later justified |
| **19** | Scale and future platform | Phases 14–18 | Planned | Advanced analytics/BigQuery (if justified), enterprise/white-label controls, broader SDKs, and operational maturity |

## Delivery Rules

- Phases are dependency-aware, never fixed calendar promises.
- Plan and document future contracts early, but implement strictly within the active approved phase.
- Keep modular monolith and API/application-service boundaries clean from Phase 1 so later modules and public APIs reuse shared engines.
- A phase exits only when acceptance criteria, automated/manual verification, documentation, progress records, milestone commit, and verified GitHub push (or explicitly documented blocker) are complete.
- Any scope or dependency change requires an explicit change-control record with rationale, impact, and approval status.
