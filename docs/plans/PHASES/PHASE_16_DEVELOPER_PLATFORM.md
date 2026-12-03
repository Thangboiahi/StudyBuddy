# Phase 16 — Developer Platform and API Release

- **Phase ID:** Phase 16
- **Status:** COMPLETE LOCALLY (`2026-12-02`, `P16-01`–`P16-03` — audited in `docs/progress/PHASE_16_ACCEPTANCE_AUDIT.md`)
- **Blueprint Alignment:** `docs/product/MASTER_BLUEPRINT.md` (§22, §27, §28, §42 Phase 16, Appendix B #12), `docs/architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md`, `docs/architecture/DATA_MODEL.md` (§1, §3)
- **Prerequisite Phase:** Phase 15 — Institution and Assignment Engine MVP (`COMPLETE LOCALLY` — audited in `docs/progress/PHASE_15_ACCEPTANCE_AUDIT.md`)

---

## 1. Phase 16 Objective

Deliver Study Buddy's Developer Platform and versioned Public REST API (`/api/v1/*`), including hashed-only developer credentials, OAuth 2.0 Authorization Code + PKCE (`S256`) and Client Credentials flows, restricted non-admin API scopes, per-app rate limiting, request idempotency, signed webhook endpoints (`HMAC-SHA256`) with retry/dead-letter lifecycle, service-specific usage metering, OpenAPI 3.1 contract + TypeScript/Python SDK clients, and the `/app/developers` portal workspace.

---

## 2. Task Breakdown

### `P16-01` — Developer Platform & Public REST API Core Contracts (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - `src/server/developer-platform/types.ts` — 8 core entity contracts (`DeveloperAppRecord`, `DeveloperCredentialRecord`, `OAuthAuthorizationCodeRecord`, `DeveloperAccessTokenRecord`, `DeveloperWebhookEndpointRecord`, `WebhookDeliveryRecord`, `ApiIdempotencyRecord`, `DeveloperUsageMeterRecord`), restricted 13-scope allowlist (`DeveloperScope`), plan tiers (`DeveloperPlanTier`), webhook event taxonomy (`WebhookEventName`), usage units (`DeveloperUsageUnit`), `DeveloperPlatformError`, and `DeveloperRepository`.
  - `src/server/developer-platform/crypto-utils.ts` — SHA-256 hashing (`computeSha256Hex`), constant-time comparison (`constantTimeEqualHexOrString`), prefixed CSPRNG secret generation (`generateDeveloperSecret`), RFC 7636 PKCE `S256` challenge/verification (`computePkceS256Challenge`, `verifyPkceS256Challenge`), HMAC-SHA256 webhook signing/verification (`createWebhookSignatureHeader`, `verifyWebhookSignature`), and canonical JSON payload hashing (`hashCanonicalJsonPayload`).
  - `src/server/developer-platform/memory-developer-repository.ts` & `src/server/developer-platform/firestore-developer-repository.ts` — In-memory repository and lazy-env fail-closed Firestore adapter across all 8 Phase 16 collections + fixed-window rate-limit counter.
  - `src/server/developer-platform/developer-platform-service.ts` — Server-authoritative app registration (with `institution_admin` verification for tenant-scoped apps and SSRF/HTTPS URL guards), credential issuance/rotation/revocation, OAuth 2.0 PKCE code generation & single-use exchange, client-credentials token issuance, Bearer token & scope verification, per-app rate limiting, idempotency replay/conflict enforcement, webhook registration/signing/retry/dead-letter transitions, and service-specific usage metering.
  - `src/server/audit/types.ts` — 9 redacted `"developer.*"` audit event types.
  - `tests/unit/developer-platform.test.ts` — 6 comprehensive unit test suites verifying all Phase 16 core invariants.
  - `docs/architecture/adr/ADR-0011-developer-api-auth-oauth-scopes-and-usage-metering.md` — Fulfilling Master Blueprint Appendix B #12.

### `P16-02` — Versioned `/api/v1/*` Public REST APIs, OpenAPI 3.1 Contract, SDKs & `/app/developers` Portal UI (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - Versioned public REST API endpoints (`/api/v1/{openapi,oauth/token,syllabuses,study-plans,tests,test-attempts,results,analytics,webhooks}`) and authenticated portal management routes (`/api/workspace/developers/apps`) with Bearer token auth, rate-limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`), `Idempotency-Key` support, zero pre-release answer-key/result leakage, and CSRF/Zod validation.
  - Canonical OpenAPI 3.1.0 specification (`src/server/developer-platform/openapi-v1.ts` & `docs/api/openapi-v1.json`) and dependency-free TypeScript (`sdk/typescript/{study-buddy-sdk.ts,README.md}`) & Python (`sdk/python/{study_buddy_sdk.py,README.md}`) SDK clients with HMAC-SHA256 webhook signature verification helpers.
  - Responsive, client-safe `/app/developers` Developer Portal UI (`src/components/workspace/{developerClientTypes.ts,DeveloperPortalView.tsx}`, `src/app/(app)/app/developers/page.tsx`) wired into `AppShell` and `/app`.
  - API, SDK, OpenAPI & UI unit/integration tests in `tests/unit/developer-platform.test.ts` (13 suites total) and `tests/unit/learner-workspace.test.ts` (18 suites total).

### `P16-03` — Phase 16 Resilience Tests & Phase 16 Acceptance Audit (`COMPLETE LOCALLY` — 2026-12-02)

- **Scope:**
  - Hardened error/empty/filter/confirmation recovery and draft preservation in `DeveloperPortalView.tsx` (retryable/dismissible `loadError` & `actionError` banners, `initialActiveTab` / `initialOneTimeSecretBanner` / `initialActionError` SSR hydration props, search/environment/status filters with `"Reset filters"` `StateSurface`, confirmation-gated credential & app revocation modal, and non-colour icon+text badges).
  - Expanded `tests/unit/developer-platform.test.ts` (`17` tests total) with OAuth 2.0 PKCE error paths, restricted non-admin 13-scope matrix, Bearer revocation/expiry & cross-user `client_credentials` isolation, monthly quota `429` + `Idempotency-Key` replay/`409` conflict, strict Zod `.strict()`/`403`/`503` portal routes, live webhook HMAC parity & `dead_letter` audit trail, OpenAPI `3.1.0` disk-vs-live parity, and multi-tab SSR resilience checks, plus Python `3.11.2` SDK compile & HMAC signature verification.
  - Authored `docs/progress/PHASE_16_ACCEPTANCE_AUDIT.md` and advanced active roadmap tracking to Phase 17 (`P17-01` — DD-oodle & Coaching Ecosystem Integrations Core Contracts).
