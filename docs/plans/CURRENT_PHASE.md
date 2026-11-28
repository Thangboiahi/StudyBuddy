# Current Phase

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Active Phase:** Phase 1 — Technical Architecture and Design System Foundation  
**Phase Plan:** [`PHASES/PHASE_01_FOUNDATION.md`](PHASES/PHASE_01_FOUNDATION.md)  
**Previous Phase:** Phase 0 — Product and Repository Governance ([`PHASES/PHASE_00_GOVERNANCE.md`](PHASES/PHASE_00_GOVERNANCE.md)) — **COMPLETE (`2026-11-28`, `P0-01`–`P0-05`)**  
**Status:** PHASE 1 AUTOMATED CHECKS COMPLETE (`P1-01`–`P1-05` on `phase/01-foundation` @ `0ed1adc`); `P2-01` ADRs (`ADR-0007`–`ADR-0010`) `PROPOSED` locally on `phase/02-identity-and-security` — Awaiting Owner GitHub Push, 3-Minute Visual Spot-Check & Phase 2 ADR Sign-Off before `P2-02`

## Active Phase Objective

Deliver the smallest runnable, strictly typed, accessible, responsive Next.js App Router modular monolith foundation aligned with accepted `ADR-0002`–`ADR-0006` and Master Blueprint Part II / Appendix A: modular domain/service/repository boundaries, core data model conventions (`DATA_MODEL.md`), public/protected route-group isolation with fail-closed server guard stubs, three-primary-colour semantic token & theme editor engine, branded animated SVG logo + 3-level loading/skeleton hierarchy, responsive shell primitives, accessible custom overlays/scrolling, and CI verification.

## Owner Exit & Approval Steps Before `P2-02`

1. **Sync to GitHub:** Click **Push Changes** in the AI Studio GitHub UI panel to publish `phase/02-identity-and-security` (carrying `P0-03`–`P2-01`) and verify CI green run on GitHub Actions.
2. **Complete Phase 1 3-Minute Preview Visual Spot-Check:** Follow the 5-URL checklist in [`../progress/PHASE_01_ACCEPTANCE_AUDIT.md`](../progress/PHASE_01_ACCEPTANCE_AUDIT.md) (`/`, `/theme`, `/loading-preview`, `/ui-preview`, `/app`).
3. **Review & Sign Off Phase 2 ADRs (`ADR-0007`–`ADR-0010`):** Approve [`ADR-0007`](../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md)–[`ADR-0010`](../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md) in [`PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](PHASES/PHASE_02_IDENTITY_AND_SECURITY.md) (`P2-01` complete locally) before unlocking `P2-02`.

## Phase 1 Task Snapshot

| Task ID | Objective | Status |
|---|---|---|
| `P1-01` | Modular monolith scaffold (`src/` + `tests/`), starter-file cleanup, strict TypeScript, route-group guard stubs, `GET /api/health`, Vitest & GitHub Actions CI | **COMPLETE LOCALLY (`phase/01-foundation` @ `bb92f63`)** |
| `P1-02` | Three-primary-colour semantic design tokens, light/dark/system pre-hydration engine, 6 WCAG 2.2 AA curated presets, `ADR-0005` JSON export/import, and accessible Custom Theme Editor (`/theme`) | **COMPLETE LOCALLY (`phase/01-foundation` @ `e9abcc7`)** |
| `P1-03` | Branded animated SVG logo (`prefers-reduced-motion` fallback), 3-level loading/skeleton hierarchy, `StateSurface` + `NetworkStatusBanner`, route `loading.tsx`/`error.tsx`/`global-error.tsx`, and `/loading-preview` | **COMPLETE LOCALLY (`phase/01-foundation` @ `f2d12f7`)** |
| `P1-04` | Responsive app shell, compact navigation, accessible custom overlays/controls & CSS-styled native scroll/sticky surfaces (Appendix A matrix) | **COMPLETE LOCALLY (`phase/01-foundation` @ `fb369c0`)** |
| `P1-05` | Core data model (`DATA_MODEL.md`), automated Appendix A audit tests (`phase1-foundation-audit.test.ts`), truthful audit log (`PHASE_01_ACCEPTANCE_AUDIT.md`), and Phase 2 plan (`PHASE_02_IDENTITY_AND_SECURITY.md`) | **AUTOMATED WORK COMPLETE (`phase/01-foundation` @ `0ed1adc`) — AWAITING OWNER SPOT-CHECK & GITHUB PUSH** |

## Recorded Phase 0 Owner Approvals (`2026-11-28`, `P0-05`)

1. **Accepted ADRs (`ADR-0002`–`ADR-0006`):** All five Phase 1-blocking ADRs approved and marked `ACCEPTED` on `2026-11-28`:
   - [`ADR-0002`](../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md) (Unified Cloud Run modular monolith & `server-only` boundaries)
   - [`ADR-0003`](../architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md) (HTTP-only server-verified Firebase session cookies & fail-closed guards)
   - [`ADR-0004`](../architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md) (`users/{uid}` vs `tenants/{tenantId}` Firestore roots, server repositories & default-deny rules)
   - [`ADR-0005`](../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md) (Hybrid local pre-hydration + personal sync + contrast-gated JSON export/import)
   - [`ADR-0006`](../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md) (Workspace route groups + on-demand `next/dynamic` loading paired with server layouts)
2. **Handover Archive Cleanup:** `study_buddy_handover_pack.zip` removed from Git tracking in `P0-05` after verbatim verification of all canonical handover documents.
3. **Untracked AI Studio Starter Files:** Discarded cleanly at the start of `P1-01`.
4. **`main` Branch Protection Policy:** PR-gated / no-force-push policy approved for `main`, with required CI status checks to be enabled once Phase 1 CI (`P1-05`) exit completes (owner to toggle in GitHub Settings UI).

## Drafted Phase 2 ADRs (`P2-01` — `PROPOSED` on `phase/02-identity-and-security`)

- [`ADR-0007`](../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md) — Tenant/organisation model and scoped role inheritance (`PROPOSED — Awaiting Project Owner Approval`)
- [`ADR-0008`](../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md) — Parent/guardian relationship, consent, and age-appropriate data access (`PROPOSED — Awaiting Project Owner Approval`)
- [`ADR-0009`](../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md) — Central entitlement evaluation contract across UI, APIs, storage, and jobs (`PROPOSED — Awaiting Project Owner Approval`)
- [`ADR-0010`](../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md) — Audit log retention and sensitive-data redaction (`PROPOSED — Awaiting Project Owner Approval`)

Full staged Appendix B ADR backlog (9 remaining `STAGED` ADRs `ADR-0011`–`ADR-0019` for Phases 4–18) is tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
