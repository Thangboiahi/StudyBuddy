# Technical Architecture — Initial Specification Outline

**Version:** 0.4.0  
**Status:** Phase 0 COMPLETE (`2026-11-28`); Phase 1 Automated Foundation COMPLETE (`P1-01`–`P1-05`; `ADR-0002`–`ADR-0006` `ACCEPTED`); Phase 2 `P2-01` ADRs (`ADR-0007`–`ADR-0010`) `PROPOSED` (Phase 3–18 ADRs staged)  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part V, Appendix B)  
**Target Finalisation:** Phase 1 baseline approved (`P0-05`) and scaffolded (`P1-01`); remaining module ADRs staged per phase

> **Governance Rule:** This document clearly separates **approved product preferences**, **implemented Phase 1 foundation choices**, and **staged ADRs for Phase 2+**. Phase 1 toolchain versions below were verified against the active runtime and registry during `P1-01` (`2026-11-28`).

## 1. Purpose

Translate the Greenfield V1.0 Master Blueprint into a modular, cost-conscious, security-first technical foundation that enforces universal learner independence, concurrent roles, personal vs institutional tenant isolation, zero-credit external AI workflows, and future public API extensibility.

## 2. Preferred Technology Baseline (Phase 1 Versions Verified in `P1-01`)

| Layer | Preferred Baseline | Posture / Verified Version (`P1-01`) |
|---|---|---|
| **Web Application** | Next.js App Router + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) | Implemented (`P1-01`): `Node 22.23.5`, `Next.js 15.5.29` (`output: 'standalone'`), `React 19.3.1`, `TypeScript 5.9.3` |
| **Styling & Tokens** | Tailwind CSS + semantic CSS custom properties | Implemented baseline (`P1-01`): `Tailwind CSS 4.1.11` (`@tailwindcss/postcss 4.1.11`); 3-channel tokens in `P1-02`/`P1-03` |
| **Lint, Validation & Unit Tests** | ESLint 9 flat config + Zod + Vitest | Implemented (`P1-01`): `ESLint 9.39.1` (`eslint-config-next 16.0.8` + ADR import-boundary rules), `Zod 4.6.7`, `Vitest 5.1.2`, `server-only 0.0.1` |
| **Authentication** | Firebase Authentication behind a provider abstraction | Fail-closed `AuthSessionPort` stub implemented in `P1-01` (`src/server/auth/`); live Firebase Auth wired in Phase 2 |
| **Primary Operational Store** | Cloud Firestore (where access/consistency patterns fit) | Repository port contracts (`src/server/persistence/`) & [`DATA_MODEL.md`](DATA_MODEL.md) baseline (`P1-01`/`P1-05`); default-deny rules & adapters in Phase 2 |
| **Backend / API Services** | Cloud Run (server-side application services & API workloads) | Approved preference (`ADR-0002`); unified standalone Next.js container with `GET /api/health` |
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

### 3.2 Structural Layering & Finalized Root Layout (`P1-01`)

- **UI / Route Layer (`src/app/` & `src/components/`):** Next.js App Router route groups (`(public)`, `(app)`, `(institution)`, `(creator)`, `(admin)`, plus `/api/*`) and shared presentation components; renders semantic tokens and accessible surfaces; **never** holds authoritative business rules or secrets.
- **Feature Domain Layer (`src/features/<domain>/`):** Modular domain packages (`domain/`, `application/`, `infrastructure/`, `ui/`) added as Phases 2–18 open.
- **Shared Client-Safe Layer (`src/lib/`):** Pure helpers (`cn.ts`), `NEXT_PUBLIC_*` env parsing (`src/lib/env/public.ts`), and pure security utilities (`src/lib/security/redirect.ts`).
- **Server-Only Core Layer (`src/server/`):** Protected with `import 'server-only'` and ESLint `no-restricted-imports` rules; houses typed server env config (`src/server/config/env.ts`), fail-closed `AuthSessionPort` & workspace guards (`src/server/auth/`), and `ADR-0004` repository ports (`src/server/persistence/`).
- **Test Layer (`tests/`):** Fast Vitest unit tests (`tests/unit/`) using `@/*` path aliases mapped to `src/*`.

## 4. Critical Security, Tenancy & Data-Integrity Boundaries

- **Server/Client Security Clarification:** Route-level code splitting, protected route groups, and hidden navigation improve performance and UX only. Every Server Component data fetch, Route Handler, Server Action, Cloud Run endpoint, storage signed-URL minting path, and background job MUST enforce authentication, authorization, workspace/tenant scope, and entitlements server-side.
- **Personal vs Institutional Data Isolation:** Every record carries explicit ownership scope (`personal` owned by `userId` vs `institutional` scoped by `tenantId`) as formalised in [`DATA_MODEL.md`](DATA_MODEL.md). Joining or leaving an institution never transfers ownership of personal data or silently alters personal study plans.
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

## 6. Architecture Decision Register (Master Blueprint Appendix B)

All 5 Phase 1-blocking ADRs (`ADR-0002`–`ADR-0006`) were approved and marked `ACCEPTED` by the Project Owner on `2026-11-28` (`P0-05`). The 4 Phase 2 ADRs (`ADR-0007`–`ADR-0010`) are drafted with status `PROPOSED — Awaiting Project Owner Approval` (`P2-01`, `2026-11-28`). The remaining 9 Appendix B decisions (`ADR-0011`–`ADR-0019`) remain `STAGED` / deferred to their respective roadmap phases and must be authored using [`adr/ADR-0001-template.md`](adr/ADR-0001-template.md) and approved ahead of each blocking phase.

| Planned ADR | Appendix B # | Decision Topic | Blocking Phase | Status |
|---|---|---|---|---|
| [`ADR-0002`](adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md) | #1 | Next.js deployment topology and server/client boundary strategy | **Phase 1 (`P1-01`)** | **ACCEPTED** (`2026-11-28`, Project Owner) |
| [`ADR-0003`](adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md) | #2 | Firebase Auth session verification and protected route implementation | **Phase 1 (`P1-02`)** | **ACCEPTED** (`2026-11-28`, Project Owner) |
| [`ADR-0004`](adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md) | #5 | Firestore collection strategy, indexes, transactions, and data-access abstraction | **Phase 1 (`P1-01`)** | **ACCEPTED** (`2026-11-28`, Project Owner) |
| [`ADR-0005`](adr/ADR-0005-theme-preference-persistence-and-export-import.md) | #14 | Theme preference persistence and custom theme export/import | **Phase 1 (`P1-03`)** | **ACCEPTED** (`2026-11-28`, Project Owner) |
| [`ADR-0006`](adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md) | #15 | Route bundle boundaries and lazy-loading strategy | **Phase 1 (`P1-02`)** | **ACCEPTED** (`2026-11-28`, Project Owner) |
| [`ADR-0007`](adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md) | #3 | Tenant/organisation model and scoped role inheritance | **Phase 2 (`P2-04`)** | **PROPOSED — Awaiting Project Owner Approval** (`2026-11-28`) |
| [`ADR-0008`](adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md) | #4 | Parent/guardian relationship, consent, and age-appropriate data access | **Phase 2 (`P2-06`)** | **PROPOSED — Awaiting Project Owner Approval** (`2026-11-28`) |
| [`ADR-0009`](adr/ADR-0009-central-entitlement-evaluation-contract.md) | #7 | Central entitlement evaluation contract (UI, APIs, storage, jobs) | **Phase 2 (`P2-05`)** | **PROPOSED — Awaiting Project Owner Approval** (`2026-11-28`) |
| [`ADR-0010`](adr/ADR-0010-audit-log-retention-and-pii-redaction.md) | #13 | Audit log retention and sensitive-data redaction | **Phase 2 (`P2-05`)** | **PROPOSED — Awaiting Project Owner Approval** (`2026-11-28`) |
| `ADR-0011` | #8 | File storage access, malware/content validation, and signed URL strategy | Phase 4 | STAGED (Deferred to Phase 4) |
| `ADR-0012` | #11 | External AI JSON schema registry and migration strategy | Phase 5 | STAGED (Deferred to Phase 5) |
| `ADR-0013` | #9 | Background processing, retries, idempotency, and dead-letter handling | Phase 5–7 | STAGED (Deferred to Phase 5–7) |
| `ADR-0014` | #10 | Calendar provider adapter and sync conflict policy | Phase 7 | STAGED (Deferred to Phase 7) |
| `ADR-0015` | #6 | Immutable assessment snapshot and attempt data model | Phase 8–9 | STAGED (Deferred to Phase 8–9) |
| `ADR-0016` | #16 | Search and content discovery approach | Phase 13 | STAGED (Deferred to Phase 13) |
| `ADR-0017` | #17 | Payment provider and financial ledger design | Phase 14 | STAGED (Deferred to Phase 14) |
| `ADR-0018` | #12 | API authentication, OAuth scopes, developer tenancy, and usage metering | Phase 16 | STAGED (Deferred to Phase 16) |
| `ADR-0019` | #18 | Live meeting provider and recording/transcript permissions | Phase 18 | STAGED (Deferred to Phase 18) |
