# Phase 13 — Community Sharing, Content Discovery and Marketplace Foundation

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (§13.2, §14.2–§14.3, §16, §17, §42 Phase 13), [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md), [`../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`](../../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md), [`../../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md`](../../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** `COMPLETE LOCALLY (2026-12-02, P13-01–P13-03; progress/PHASE_13_ACCEPTANCE_AUDIT.md)`

## Phase Objective

Deliver Phase 13 Community Sharing, Content Discovery, and Marketplace Foundation (`MASTER_BLUEPRINT.md` §16, §17, §42 Phase 13): establish creator profiles with Principle 15 anti-auto-verification, multi-type marketplace listings (`test`, `test_series`, `study_plan`, `syllabus`, `question_bank`, `resource`, `revision_package`, `course`) preserving creator ownership and non-transferable licensing (`redistributionAllowed: false`), strict visibility isolation (`public_discoverable`, `unlisted`, `private`, `invite_only`), candidate-safe previews that never leak share tokens or protected keys, `ADR-0009` central-entitlement-backed free/invite/complimentary access grants without Phase 14 payment execution, eligible-user-only ratings/reviews (`entitlement_grant`, `completed_attempt`, `adopted_plan`), and owner-only aggregated creator analytics with zero learner PII.

## Entry Gate Prerequisites

- [x] Phase 4 (`P4-01`–`P4-03`) Syllabus & Resource Library complete locally ([`../../progress/PHASE_04_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_04_ACCEPTANCE_AUDIT.md)).
- [x] Phase 6 (`P6-01`–`P6-03`) Learning Planner MVP complete locally ([`../../progress/PHASE_06_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_06_ACCEPTANCE_AUDIT.md)).
- [x] Phase 9–12 (`P9-01`–`P12-03`) Assessment Builder, Exam Delivery, Evaluation & Planner–Assessment Integration complete locally ([`../../progress/PHASE_12_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_12_ACCEPTANCE_AUDIT.md)).
- [x] `ADR-0002`–`ADR-0010` accepted (`ACCEPTED` on `2026-11-28`).

## Bounded Sequential Tasks

### `P13-01` — Community Sharing, Content Discovery & Marketplace Foundation Core Contracts
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented `server-only` [`src/server/marketplace/`](../../../src/server/marketplace/marketplace-service.ts) (`types.ts`, `memory-marketplace-repository.ts`, fail-closed `firestore-marketplace-repository.ts` targeting `creatorProfiles/{profileId}`, `marketplaceListings/{listingId}`, and `marketplaceReviews/{reviewId}`, and `marketplace-service.ts`), extended `EntitlementResourceType` minimally with `"revision_package"` ([`src/server/entitlements/types.ts`](../../../src/server/entitlements/types.ts), [`src/server/entitlements/firestore-entitlement-repository.ts`](../../../src/server/entitlements/firestore-entitlement-repository.ts)), added 5 redacted marketplace audit event types in [`src/server/audit/types.ts`](../../../src/server/audit/types.ts), updated [`DATA_MODEL.md`](../../architecture/DATA_MODEL.md), and added [`tests/unit/marketplace-discovery.test.ts`](../../../tests/unit/marketplace-discovery.test.ts).
- **Objective:** Implement `server-only` core domain contracts, in-memory and fail-closed Firestore repositories, and service helpers for creator profiles, multi-type marketplace listings, strict 4-visibility discovery & candidate-safe preview isolation, central-entitlement access grant flows (free self-enrolment, creator invite, creator complimentary — no Phase 14 payment execution), eligible-user-only ratings/reviews, and owner-only basic creator analytics.
- **Dependencies:** Phases 2, 4, 6, 9–12.
- **Acceptance Criteria:**
  1. Creator profiles normalize/enforce unique handles and enforce Principle 15 anti-auto-verification (never allowing self-assignment of `"officially_verified"`).
  2. Discovery returns ONLY published `public_discoverable` listings; previews enforce `unlisted` share-token verification and `private`/`invite_only` owner/entitlement checks while never leaking `unlistedShareToken`.
  3. `grantListingAccessFlow` rejects free self-enrolment on paid/subscription/institution listings (`PAYMENT_OR_INVITE_REQUIRED`), restricts `creator_invite`/`creator_complimentary` to listing owners, and preserves `ADR-0009` non-transitivity.
  4. Reviews reject creator self-reviews (`SELF_REVIEW_NOT_ALLOWED`) and unentitled users (`REVIEW_NOT_ELIGIBLE`), deduplicate per `(listingId, reviewerUserId)`, and recompute ratings; creator analytics are owner-only with zero learner PII.
  5. `tests/unit/marketplace-discovery.test.ts` passes alongside all existing tests (`npm test`, `npm run lint`, `npm run typecheck`, `NODE_ENV=production npm run build`).

### `P13-02` — Marketplace Discovery, Creator Workspace, Access Grant & Review API Routes + `/app/discover` & `/app/creator` UI
- **Status:** **COMPLETE LOCALLY (`2026-12-01`)** — Implemented fail-closed, authenticated, CSRF-protected, Zod-validated API routes under [`src/app/api/workspace/marketplace/`](../../../src/app/api/workspace/marketplace/_helpers.ts) ([`discover/route.ts`](../../../src/app/api/workspace/marketplace/discover/route.ts), [`creator/route.ts`](../../../src/app/api/workspace/marketplace/creator/route.ts), [`access/route.ts`](../../../src/app/api/workspace/marketplace/access/route.ts), [`reviews/route.ts`](../../../src/app/api/workspace/marketplace/reviews/route.ts)), delivered client-safe [`marketplaceClientTypes.ts`](../../../src/components/workspace/marketplaceClientTypes.ts), [`MarketplaceDiscoveryView.tsx`](../../../src/components/workspace/MarketplaceDiscoveryView.tsx) at [`/app/discover`](../../../src/app/%28app%29/app/discover/page.tsx), and [`CreatorWorkspaceView.tsx`](../../../src/components/workspace/CreatorWorkspaceView.tsx) at [`/app/creator`](../../../src/app/%28app%29/app/creator/page.tsx) (zero `#hex`, zero `@/server/` client imports), wired navigation into [`AppShell.tsx`](../../../src/components/layout/AppShell.tsx) and [`LearnerDashboardView.tsx`](../../../src/components/workspace/LearnerDashboardView.tsx), and expanded [`tests/unit/marketplace-discovery.test.ts`](../../../tests/unit/marketplace-discovery.test.ts) (`8` tests) & [`tests/unit/learner-workspace.test.ts`](../../../tests/unit/learner-workspace.test.ts) (`23` test files, `264/264` passing).
- **Objective:** Expose fail-closed, authenticated, CSRF-protected, Zod-validated API routes for public/token discovery, creator profile & listing management, access grants, eligible reviews, and creator analytics, and deliver responsive, client-safe `/app/discover` and `/app/creator` UI views wired into `AppShell` and `/app` using semantic CSS tokens only (zero `#hex`, zero `@/server/` client imports).
- **Dependencies:** `P13-01`.
- **Acceptance Criteria:**
  1. API endpoints enforce `401`/`403` CSRF, Zod `400` validation, `ADR-0009` entitlement & non-transitivity checks, non-leaking `404` visibility isolation, fail-closed `503` when persistence is unconfigured, and `Cache-Control: no-store`.
  2. `/app/discover` and `/app/creator` views expose discovery filters, candidate-safe previews with explicit licence/attribution & non-transferable ownership notices, free/invite access flows, eligible review submission, and owner-only analytics without leaking private learner PII or `unlistedShareToken`.
  3. Vitest API/SSR integration tests, lint, strict type-check, and production build pass cleanly.

### `P13-03` — Phase 13 Resilience Tests & Phase 13 Acceptance Audit
- **Status:** **COMPLETE LOCALLY (`2026-12-02`)** — Hardened recovery and draft preservation in [`MarketplaceDiscoveryView.tsx`](../../../src/components/workspace/MarketplaceDiscoveryView.tsx) and [`CreatorWorkspaceView.tsx`](../../../src/components/workspace/CreatorWorkspaceView.tsx) (dismissible/retryable alerts preserving form drafts, accessible non-colour badges, `StateSurface` recovery links), expanded [`tests/unit/marketplace-discovery.test.ts`](../../../tests/unit/marketplace-discovery.test.ts) (`12` tests covering visibility isolation, zero shareToken leakage, ADR-0009 dynamic revocation, non-free fail-closed self-enrolment, eligible-only review recalculation, and SSR recovery checks), and delivered [`PHASE_13_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_13_ACCEPTANCE_AUDIT.md).
- **Objective:** Harden error/empty/filter recovery and draft preservation in `/app/discover` and `/app/creator`, expand `tests/unit/marketplace-discovery.test.ts` with end-to-end resilience, visibility-token, entitlement-revocation, and SSR recovery coverage, author `docs/progress/PHASE_13_ACCEPTANCE_AUDIT.md`, and advance roadmap tracking to Phase 14.
- **Dependencies:** `P13-02`.
- **Acceptance Criteria:**
  1. Expanded API/UI resilience tests pass cleanly with zero regressions across prior phases.
  2. `docs/progress/PHASE_13_ACCEPTANCE_AUDIT.md` records complete automated and manual verification evidence.
  3. Roadmap transitions cleanly to Phase 14 (`P14-01` ready).
