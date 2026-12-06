# Phase 21 — Commercial Landing Page, Brand Storytelling & Public Experience Overhaul

- **Phase ID:** Phase 21
- **Status:** `COMPLETE` (`P21-01` & `P21-02` Complete — `2026-12-06`; audited in [`../../progress/PHASE_21_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_21_ACCEPTANCE_AUDIT.md))
- **Blueprint Alignment:** `docs/product/MASTER_BLUEPRINT.md` (Section 0.3 Non-Fabrication, Universal Learner Ownership, Multi-Role Experience, Zero-Credit External Prompt Studio, Responsive & Accessible Design System)
- **Prerequisite Phase:** Phase 20 — Interactive Multi-Role Sandbox & Realistic Seed Data ([`PHASE_20_INTERACTIVE_DEMO_AND_ENV.md`](PHASE_20_INTERACTIVE_DEMO_AND_ENV.md) — `COMPLETE`)

---

## 1. Phase 21 Objective

Replace the developer-scaffold public shell and homepage with an authentic, commercial-grade public experience for **Study Buddy (by DD oodle)** built strictly from semantic CSS design tokens (`src/app/globals.css`), preserving public-route isolation (`ADR-0002`), interactive 1-click Demo Mode launchers (`P20-01`), and existing design/QA showcase routes (`/theme`, `/ui-preview`, `/loading-preview`).

---

## 2. Task Breakdown

### `P21-01` — Commercial Public Header/Footer Refactor & Flagship Homepage Redesign (`COMPLETE` — 2026-12-06)

- **Scope Completed:**
  - Added client-safe `isPublicDemoModeEnabled()` (`src/lib/env/public.ts`) and client-safe 8-persona metadata catalog (`src/lib/demo/personas.ts`), updated `DemoModeBar.tsx` with `ResizeObserver` measuring `--sb-demo-bar-height` + updated `html` `scroll-padding-top` (`src/app/globals.css`) so sticky `PublicHeader` and `DemoModeBar` never overlap, and extended `DemoLaunchButton.tsx` (backward-compatible `personaId`, `label`, `loadingLabel`, `variant`, `fullWidth`, `className`, `onLaunched`).
  - Built modular commercial public shell and landing sections under `src/components/public/`: `PublicHeader`, `PublicFooter`, `HeroSection`, `HeroWorkspacePreview`, `RoleShowcaseSection`, `CapabilitiesBentoSection`, `WorkflowLoopSection`, `OwnershipTrustSection`, `FinalCtaSection`.
  - Refactored `src/app/(public)/layout.tsx` and `src/app/(public)/page.tsx` with zero `#hex` color literals and zero `@/server/` imports.
  - Added `tests/unit/public-landing-overhaul.test.ts` (`6` tests; `32` test files, `382/382` passing).

### `P21-02` — Dedicated Commercial Public Pages, Compact Demo Bar & Phase 21 Exit Audit (`COMPLETE` — 2026-12-06)

- **Scope Completed:**
  - Compacted [`DemoModeBar`](../../../src/components/demo/DemoModeBar.tsx) into a `48.8px` single-row utility ribbon across desktop (`1440x900`) and mobile (`390x844`) with an accessible 8-persona floating switcher (`fixed inset-x-3` on mobile `< sm` preventing viewport clipping; `sm:absolute sm:right-0` on desktop).
  - Upgraded [`PublicHeader`](../../../src/components/public/PublicHeader.tsx) (`Features`, `Institutions`, `Creators`, `Pricing`, `Tour` with `aria-current="page"` active states) and [`PublicFooter`](../../../src/components/public/PublicFooter.tsx) (keeping `Design & Developer Tools` discreetly linked to `/theme`, `/ui-preview`, `/loading-preview`).
  - Built 5 dedicated commercial routes and interactive client explorers: `/features` (`FeaturesExplorer`), `/for-institutions`, `/for-creators`, `/pricing` (`PricingFaqAccordion` + Launch Packaging Preview with zero fabricated prices), and `/tour` (5-step `InteractiveProductTour`).
  - Added `tests/unit/public-commercial-pages.test.ts` (`5` tests; `33` test files, `387/387` passing), verified production build (`52/52` static pages), ran real-browser Light/Dark Desktop/Mobile QA across all 6 routes ([`../../progress/PHASE_21_BROWSER_QA.md`](../../progress/PHASE_21_BROWSER_QA.md)), and closed Phase 21 with [`../../progress/PHASE_21_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_21_ACCEPTANCE_AUDIT.md).
