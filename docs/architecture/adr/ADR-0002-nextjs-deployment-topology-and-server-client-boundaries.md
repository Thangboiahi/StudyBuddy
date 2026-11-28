# ADR-0002 — Next.js Deployment Topology and Server/Client Boundary Strategy

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 0 / `P0-03` (blocks Phase 1 `P1-01`, `P1-02`)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§3, §11, §24–§25, §28–§29, Appendix B #1); `docs/architecture/TECHNICAL_ARCHITECTURE.md`

## Context

AI Study Buddy is a Greenfield V1.0 universal learner platform targeting a Google-centric stack (Next.js App Router, TypeScript, Tailwind CSS, Firebase Auth, Cloud Firestore, Cloud Run, GCS, FCM, optional server-side Gemini). Before scaffolding application code in `P1-01`, we must lock the initial deployment topology and enforce crisp boundaries between server-only business/security code and browser-delivered client components.

## Decision Drivers

- **Modular monolith first (Blueprint §25):** Deliver cohesive domain boundaries, application services, and repository abstractions without premature microservice operational overhead.
- **Server-side authorization invariant (Blueprint §3, §11.2, §28):** Authentication, concurrent-role permissions, personal vs institutional tenant isolation, and entitlements must execute strictly server-side; client code is untrusted.
- **Zero-credit external AI & controlled integrated AI (Blueprint §19–§20):** Prompt Studio / JSON Import Centre run with zero Study Buddy AI credits; optional Gemini calls must remain server-only with quota enforcement.
- **Cost-conscious staged delivery (Blueprint §3, §24):** Minimise idle cloud spend, duplicate CI pipelines, and cross-service latency during Phases 1–10 while preserving a clean extraction seam for async workers or dedicated API services later.

## Options Considered

### Option A — Unified Next.js App Router Modular Monolith on Google Cloud Run (Recommended)
Deploy a single stateless Next.js App Router container (standalone server build) on Google Cloud Run serving SSR/RSC pages, Server Actions, and internal/public HTTP Route Handlers (`/api/*`). Organise business logic under server-only modular domain packages (`modules/<domain>/{domain,application,infrastructure}`) with strict `server-only` import guards. Offload long-running async work to Cloud Tasks / Cloud Run Jobs only when later phases (Phases 5–7+) require it.

- **Advantages:**
  - Single deployable artifact, unified TypeScript types, and zero cross-service network hops during Phases 1–12.
  - Same-origin cookie handling simplifies secure server-side session verification (`ADR-0003`) and CSRF protection.
  - Scale-to-zero / autoscaling Cloud Run billing keeps early infrastructure cost low.
  - Explicit domain/service/repository boundaries allow extracting a standalone Cloud Run API or worker service later without rewriting domain logic.
- **Disadvantages:**
  - Web UI and API workloads share container scaling limits until explicitly split.
  - Requires discipline (ESLint + `server-only` guards) to prevent client components from importing server code.
- **Operational/cost/security implications:** Low ops complexity; secrets reside exclusively in Cloud Run / Secret Manager runtime env vars; clean container boundary.

### Option B — Split Web Frontend (Firebase App Hosting / Cloud Run) + Separate Cloud Run API Service from Day 1
Run Next.js purely as a BFF/UI tier and deploy a separate Node/TypeScript API service on Cloud Run from Phase 1.

- **Advantages:**
  - Independent scaling and deployment lifecycles between UI and backend APIs immediately.
  - Hard process separation between UI bundle build and backend secrets.
- **Disadvantages:**
  - Doubles CI/CD pipelines, local dev orchestration, cold starts, and contract/versioning boilerplate during early phases.
  - Complicates cookie/session forwarding, distributed tracing, and atomic schema iteration in Phases 1–6.
- **Operational/cost/security implications:** Higher baseline cost and coordination overhead without verified traffic justifying microservices; contradicts Blueprint §25 ("Start as a modular monolith").

### Option C — Static/Client-Heavy SPA on Firebase Hosting + Direct Client SDK Calls & Ad-Hoc Cloud Functions
Serve a client-rendered app on Firebase Hosting with direct client-to-Firestore reads/writes and isolated Cloud Functions for privileged actions.

- **Advantages:**
  - Cheap static hosting for public assets and low initial server compute.
- **Disadvantages:**
  - Forces complex multi-role, concurrent-workspace, entitlement, and selective institutional distribution rules into brittle Firestore Security Rules or untrusted client code.
  - Poor fit for protected SSR/RSC route gating on direct URL loads and server-authoritative assessment timers/evaluations.
- **Operational/cost/security implications:** High risk of permission drift and data-isolation bugs; fails Master Blueprint §11.2 and §25 server-authoritative principles.

## Recommended Decision

Adopt **Option A — Unified Next.js App Router Modular Monolith on Google Cloud Run**, paired with strict server/client boundary conventions:

1. **Server Components by default:** Every route page and layout in `app/` is a React Server Component unless browser interactivity, hooks, or DOM APIs require a leaf `'use client'` component.
2. **Hard server-only isolation:** All Firebase Admin SDK wrappers, Firestore repositories (`ADR-0004`), GCS signed-URL minters, Gemini API callers, and authorization/entitlement services import the `server-only` boundary marker and are forbidden in client bundles (enforced via lint/build checks in `P1-01`).
3. **API-first internal contracts:** Route Handlers (`/api/v1/...`) and Server Actions delegate directly to domain application services—never embedding business rules inside UI components or route handlers—so OpenAPI contracts (Phase 16) expose the same tested application services.
4. **Environment separation:** Separate `development`, `staging`, and `production` GCP/Firebase projects before any real user data is stored. Exact Next.js, Node, and SDK versions will be verified against current official documentation at `P1-01` start (no unverified version pins here).

## Security, Privacy, and Data-Boundary Implications

- Server secrets (`GEMINI_API_KEY`, Firebase Admin credentials, OAuth client secrets) MUST never use the `NEXT_PUBLIC_` prefix and must never enter client props or serialized RSC payloads.
- All RSC data loaders, Server Actions, and Route Handlers treat incoming params, headers, cookies, and form payloads as untrusted and validate inputs at the server boundary.
- Container filesystem is treated as ephemeral; all persistent user/institutional files reside in access-controlled GCS buckets, never local disk.

## Consequences

- **Positive:** Fast, predictable Phase 1–12 velocity; single-repo type safety; low Cloud Run spend; clean extraction path to separate API/worker services if traffic justifies it.
- **Negative / trade-offs:** Long-running tasks (large ZIP imports, batch evaluations, calendar sync retries) must not block HTTP request threads and will adopt Cloud Tasks / Cloud Run Jobs in Phases 5–7 (`ADR-0013`).
- **Follow-up work:** Verify active Next.js/Cloud Run standalone container requirements and implement `server-only` lint rules during `P1-01`.

## Owner Sign-Off Checklist

- [x] Approve **Option A** (Unified Next.js App Router Modular Monolith on Cloud Run) as Phase 1 topology.
- [x] Approve strict `server-only` enforcement on all domain services, repositories, and secret-bearing adapters.
- [x] Confirm separate dev/staging/prod GCP & Firebase projects will be provisioned prior to real user data.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P0-05`)
- **Implementation milestone:** `P1-01`, `P1-02`
- **Verification/evidence:** `P1-01` build/lint/boundary test evidence in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P0-03` | Coding Agent (`P0-03`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P0-05` | Project Owner / Coding Agent (`P0-05`) |
