# Technical Architecture — Initial Specification Outline

**Version:** 0.2.0  
**Status:** Draft outline (Phase 0) — NOT an approved low-level architecture  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part V, Appendix B)  
**Target Finalisation:** Phase 0 (`P0-03`) through Phase 1 (`P1-01`–`P1-02`)

> **Governance Rule:** This document clearly separates **approved product preferences**, **initial architectural recommendations**, and **unresolved high-impact decisions requiring owner approval via ADRs**. Unverified package/SDK version numbers are intentionally omitted until verified against official documentation during `P0-03` / `P1-01`.

## 1. Purpose

Translate the Greenfield V1.0 Master Blueprint into a modular, cost-conscious, security-first technical foundation that enforces universal learner independence, concurrent roles, personal vs institutional tenant isolation, zero-credit external AI workflows, and future public API extensibility.

## 2. Preferred Technology Baseline (Approved Direction — Verify Versions in `P0-03` / `P1-01`)

| Layer | Preferred Baseline | Posture / Notes |
|---|---|---|
| **Web Application** | Next.js App Router + TypeScript (`strict: true`) | Approved preference; verify active LTS/framework constraints before `P1-01` |
| **Styling & Tokens** | Tailwind CSS + semantic CSS custom properties | Approved preference; 3 configurable brand channels + neutral/status scales |
| **Authentication** | Firebase Authentication behind a provider abstraction | Approved preference; server-side session/token verification mandatory |
| **Primary Operational Store** | Cloud Firestore (where access/consistency patterns fit) | Approved initial preference behind repository interfaces; evaluate high-transaction/ledger workloads before Phase 10/14 |
| **Backend / API Services** | Cloud Run (server-side application services & API workloads) | Approved preference; start inside modular monolith deployment topology |
| **Async / Background Work** | Cloud Tasks, Pub/Sub, Cloud Run Jobs | Adopted only when a phase genuinely requires asynchronous execution |
| **File & Media Storage** | Google Cloud Storage (GCS) | Server-authorised access and expiring signed URLs where appropriate |
| **Notifications** | Firebase Cloud Messaging (FCM) + in-app notification records | Staged starting Phase 6+ |
| **Optional Integrated AI** | Google Gemini API (server-side only, quota-controlled) | Strictly optional; Prompt Studio & JSON Import Centre operate at zero AI credit cost |
| **External Calendar** | Google Calendar API behind a provider adapter | Staged in Phase 7 |
| **API Contracts** | OpenAPI specification | Internal service contracts early; public developer API released in Phase 16 |
| **Analytics Warehouse** | BigQuery | Deferred until reporting scale genuinely justifies operational cost |

## 3. Architecture Style — Modular Monolith

**Recommendation:** Build Phase 1+ as a **modular monolith** with explicit domain module boundaries, application services, repository/data-access abstractions, and server-only authorization guards. Defer microservices until scale, independent deployment cadence, or operational ownership genuinely requires splitting.

### 3.1 Twelve Logical Domains (Aligned to Master Blueprint §25)

1. **Identity & Access:** universal accounts, profiles, concurrent roles, memberships, tenant scoping, parent/guardian consent relationships, and authorization policies.
2. **Entitlements & Commerce:** central entitlement evaluation, access grants, plan tiers, marketplace purchases, and financial ledger (commerce staged in Phase 14).
3. **Syllabus & Knowledge Structures:** flexible versioned hierarchies with provenance, authority, and verification status.
4. **Resource & Content Management:** reusable learning materials, file metadata, licensing, and topic mapping.
5. **Learning Planner & Calendar:** personal/derived study plans, scheduling, recurrence, progress vs mastery, Error Notebook, and calendar provider adapters.
6. **Question Bank & Authoring:** extensible question-type registry, media assets, versioning, and permissioned banks.
7. **Assessment Engine:** test configuration, immutable published snapshots, waiting lobby, server-authoritative timers, attempts, evaluation, rankings, and analytics.
8. **Academic Assignments & Institutions:** tenant-scoped rosters, selective institutional distribution, and assignment submission/review workflows.
9. **Prompt Studio, Imports & Optional AI:** zero-credit external AI prompt generation, versioned JSON schema registry, validation/preview/draft import pipeline, and optional quota-controlled Gemini services.
10. **Live Learning & Provider Integrations:** scheduled sessions and external meeting provider adapters first (Phase 18).
11. **Developer Platform & Public APIs:** versioned OpenAPI endpoints, OAuth/scopes, webhooks, and usage metering (Phase 16).
12. **Notifications, Audit, Admin & Observability:** in-app/FCM notifications, append-only audit trails, moderation, structured logs, metrics, and health monitoring.

### 3.2 Structural Layering Within Each Domain

- **UI / Route Layer (`app/` & presentation components):** renders semantic tokens, handles responsive/loading/accessible interaction; **never** holds authoritative business rules or secrets.
- **Application Service Layer (server-only):** orchestrates use cases, verifies authentication, concurrent-role workspace context, tenant scope, and central entitlements before delegating to domain logic.
- **Domain Model Layer:** pure TypeScript types, invariants, state transitions, and schema validators (shared validation contracts where safe).
- **Repository / Adapter Layer (server-only):** abstracts Firestore, GCS, Firebase Auth, Gemini, Calendar, and future SQL/BigQuery engines so data stores can evolve without leaking SDK calls into UI or domain logic.

## 4. Critical Security, Tenancy & Data-Integrity Boundaries

- **Server/Client Security Clarification:** Route-level code splitting, protected route groups, and hidden navigation improve performance and UX only. Every Server Component data fetch, Route Handler, Server Action, Cloud Run endpoint, storage signed-URL minting path, and background job MUST enforce authentication, authorization, workspace/tenant scope, and entitlements server-side.
- **Personal vs Institutional Data Isolation:** Every record carries explicit ownership scope (`personal` owned by `userId` vs `institutional` scoped by `tenantId`). Joining or leaving an institution never transfers ownership of personal data or silently alters personal study plans.
- **Selective Institutional Distribution:** Institutional records remain invisible to learners until explicitly distributed via an authorised distribution/assignment record targeting specific learners or groups.
- **Data Consistency Principles (Master Blueprint §26):**
  - Server-authoritative transactions for sensitive state changes (submissions, grants, entitlements, financial events).
  - Idempotency keys for test submissions, imports, webhooks, purchases, and grants.
  - Immutable snapshots for published assessments and completed attempts.
  - Append-only audit logs for permission changes, sensitive access, test publication, result overrides, and financial actions.
- **Domain Events (Master Blueprint §27):** Use synchronous calls when simpler and safer; adopt versioned, idempotent domain events (e.g., `study_plan.created`, `test.published`, `test_attempt.submitted`, `entitlement.granted`, `resource.imported`) with retry and dead-letter handling only where async decoupling is required.
- **Secrets & Privacy:** Secrets live exclusively in managed secret storage / server-side environment variables; never commit `.env` files, keys, or service accounts. Validate and safely handle all untrusted uploads and JSON imports.

## 5. Quality Attributes & Performance Baseline

- **Performance:** Route-based code splitting, on-demand loading of protected workspaces, paginated/sliced queries (never fetch entire question banks or histories), responsive skeletons matching content geometry, and resilient low-bandwidth/offline feedback.
- **Observability:** Structured JSON logs with PII/secret redaction, error tracking, request correlation IDs, and clear staging/production project separation before real user data is introduced.
- **Portability:** Data-access abstraction ensures high-transaction workloads (e.g., ledgers, high-concurrency exam attempts) can move to Cloud SQL/PostgreSQL and reporting to BigQuery if verified scale demands it.

## 6. Open Architecture Decisions Requiring Owner Sign-Off (Master Blueprint Appendix B)

All 18 unresolved Appendix B decisions are tracked below. Do **not** silently finalize these in code; author ADRs using [`adr/ADR-0001-template.md`](adr/ADR-0001-template.md) and obtain owner sign-off ahead of the blocking phase.

| Planned ADR | Appendix B # | Decision Topic | Blocking Phase | Status |
|---|---|---|---|---|
| [`ADR-0002`](adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md) | #1 | Next.js deployment topology and server/client boundary strategy | **Phase 1 (`P1-01`)** | **PROPOSED** — Awaiting owner approval (`P0-03`) |
| [`ADR-0003`](adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md) | #2 | Firebase Auth session verification and protected route implementation | **Phase 1 (`P1-02`)** | **PROPOSED** — Awaiting owner approval (`P0-03`) |
| [`ADR-0004`](adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md) | #5 | Firestore collection strategy, indexes, transactions, and data-access abstraction | **Phase 1 (`P1-01`)** | **PROPOSED** — Awaiting owner approval (`P0-03`) |
| [`ADR-0005`](adr/ADR-0005-theme-preference-persistence-and-export-import.md) | #14 | Theme preference persistence and custom theme export/import | **Phase 1 (`P1-03`)** | **PROPOSED** — Awaiting owner approval (`P0-03`) |
| [`ADR-0006`](adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md) | #15 | Route bundle boundaries and lazy-loading strategy | **Phase 1 (`P1-02`)** | **PROPOSED** — Awaiting owner approval (`P0-03`) |
| `ADR-0007` | #3 | Tenant/organisation model and scoped role inheritance | Phase 2 | OPEN |
| `ADR-0008` | #4 | Parent/guardian relationship, consent, and age-appropriate data access | Phase 2 | OPEN |
| `ADR-0009` | #7 | Central entitlement evaluation contract (UI, APIs, storage, jobs) | Phase 2 | OPEN |
| `ADR-0010` | #13 | Audit log retention and sensitive-data redaction | Phase 2 | OPEN |
| `ADR-0011` | #8 | File storage access, malware/content validation, and signed URL strategy | Phase 4 | OPEN |
| `ADR-0012` | #11 | External AI JSON schema registry and migration strategy | Phase 5 | OPEN |
| `ADR-0013` | #9 | Background processing, retries, idempotency, and dead-letter handling | Phase 5–7 | OPEN |
| `ADR-0014` | #10 | Calendar provider adapter and sync conflict policy | Phase 7 | OPEN |
| `ADR-0015` | #6 | Immutable assessment snapshot and attempt data model | Phase 8–9 | OPEN |
| `ADR-0016` | #16 | Search and content discovery approach | Phase 13 | OPEN |
| `ADR-0017` | #17 | Payment provider and financial ledger design | Phase 14 | OPEN |
| `ADR-0018` | #12 | API authentication, OAuth scopes, developer tenancy, and usage metering | Phase 16 | OPEN |
| `ADR-0019` | #18 | Live meeting provider and recording/transcript permissions | Phase 18 | OPEN |
