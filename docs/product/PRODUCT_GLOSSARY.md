# Product Glossary

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Authority:** [`MASTER_BLUEPRINT.md`](MASTER_BLUEPRINT.md)  
**Status:** Initial Phase 0 core terminology; expand as domain modules are specified.

| Term | Definition | Blueprint Reference |
|---|---|---|
| **Universal Learner Account** | A single person's independent AI Study Buddy identity. Remains owned by the user regardless of whether they join, leave, or switch institutions. | Part I (§1–§3) |
| **Concurrent Roles** | Multiple roles held simultaneously by one Universal Learner Account (e.g., Learner, Parent/Guardian, Creator, Teacher, Institution Admin, Developer, Platform Admin) with explicit context switching and scoped permissions. | Part I (§2.1–§2.2) |
| **Workspace Context** | The active personal, institutional, creator, parent/guardian, developer, or admin scope within which a user is operating. Determines visible navigation and server-checked authorization boundaries. | Part I (§2.2), Part II (§11) |
| **Personal vs Institutional Data Isolation** | Non-negotiable rule separating personal goals, notes, schedules, bookmarks, attempts, learning history, and portfolio from institutional memberships, rosters, assignments, and staff records. Joining an institution never silently overwrites personal data. | Part I (§3) |
| **Selective Institutional Distribution** | Principle that authorised teachers/admins explicitly choose which official academic resources, syllabi, plans, tests, or assignments are distributed to which learners or groups, rather than broadcasting every institutional record. | Part I (§3), Part IV (§21) |
| **Parent/Guardian Supervision** | Scoped oversight linked via explicit relationship and consent controls, tailored to age-appropriate legal and privacy boundaries without silently stripping learner agency. | Part I (§2.3) |
| **Syllabus Hierarchy** | Flexible, versioned tree of subjects, units, chapters, and topics carrying provenance, authority, and verification status (distinguishing official, institutional, community, and AI-drafted content). | Part III (§13.3) |
| **Resource Library** | Reusable collection of study materials, links, media, and file metadata mapped to syllabus topics with provenance, licensing, and access controls. | Part III (§13.4) |
| **Study Buddy Learning Planner (SBLP)** | Core planning module supporting manual and imported study plans, derived personal plan instances, scheduling, calendar sync adapters, coverage vs mastery tracking, and user-approved adaptive revision. | Part III (§13) |
| **Derived Personal Plan Instance** | A learner's personal, editable copy/instance derived from a shared, institutional, or marketplace source study plan so personal edits never mutate the upstream source and institutional updates never silently clobber personal schedules. | Part III (§13.1–§13.2) |
| **Prompt Studio** | First-class, zero-credit External AI Authoring Toolkit enabling users to configure task context, copy/download structured prompts for their own external AI subscription, and produce schema-compliant JSON outputs without consuming Study Buddy AI credits. | Part III (§19) |
| **JSON Import Centre** | Validation and ingestion pipeline for external AI or hand-authored JSON/ZIP payloads performing syntax, versioned-schema, and business-rule checks with field-level errors, human preview, and draft creation. | Part III (§19.4–§19.6) |
| **Study Buddy Assessment Engine (SBAE)** | Reusable assessment platform encompassing extensible question banks, test authoring, configurable sections, waiting lobby, server-authoritative exam delivery, practice/revision modes, deterministic/AI/manual evaluation, rankings, and audit trails. | Part III (§14) |
| **Immutable Assessment Snapshot** | Frozen, versioned copy of a published test's questions, scoring rules, and configuration captured at publish/attempt time so subsequent edits to source banks never corrupt completed or in-progress attempts. | Part III (§14.2, §14.12), Part V (§26) |
| **Academic Assignment Engine** | Institutional workflow module for creating, distributing, collecting, reviewing, and evaluating academic assignments under strict tenant isolation. | Part III (§15) |
| **Central Entitlement Management System** | Unified server-side authority evaluating access grants, plan tiers, marketplace purchases, institutional seats, and developer quotas consistently across UI, APIs, storage, and background jobs. | Part III (§17), Part V (§25) |
| **Three-Primary-Colour Design System** | Brand theming architecture exposing exactly three user-configurable brand channels (`Primary / Brand`, `Secondary / Support`, `Accent / Highlight`), separated from neutral surfaces/text and semantic status tokens, supporting light/dark/system modes, curated presets, and WCAG 2.2 AA contrast validation. | Part II (§5) |
| **Route-Level Isolation** | Splitting public and protected workspaces into separate route groups and lazy-loaded feature chunks for UX and performance—explicitly paired with server-side authentication, authorization, tenant, and entitlement enforcement. | Part II (§11) |
| **Modular Monolith** | Initial architecture style organising the platform into explicit domain modules with application-service and repository boundaries inside a cohesive deployable baseline, avoiding premature microservices. | Part V (§25) |
