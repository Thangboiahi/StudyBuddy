# Phase 21 — Commercial Landing Page, Brand Storytelling & Public Experience Overhaul

- **Phase ID:** Phase 21
- **Status:** `ACTIVE` (`P21-01` Complete — `2026-12-06`; `P21-02` Next)
- **Blueprint Alignment:** `docs/product/MASTER_BLUEPRINT.md` (Universal Learner Ownership, Multi-Role Experience, Zero-Credit External Prompt Studio, Responsive & Accessible Design System)
- **Prerequisite Phase:** Phase 20 — Interactive Multi-Role Sandbox & Realistic Seed Data ([`PHASE_20_INTERACTIVE_DEMO_AND_ENV.md`](PHASE_20_INTERACTIVE_DEMO_AND_ENV.md) — `COMPLETE`)

---

## 1. Phase 21 Objective

Replace the developer-scaffold public shell and homepage with an authentic, commercial-grade public experience for **Study Buddy (by DD oodle)** built strictly from semantic CSS design tokens (`src/app/globals.css`), preserving public-route isolation (`ADR-0002`), interactive 1-click Demo Mode launchers (`P20-01`), and existing design/QA showcase routes (`/theme`, `/ui-preview`, `/loading-preview`).

---

## 2. Task Breakdown

### `P21-01` — Commercial Public Header/Footer Refactor & Flagship Homepage Redesign (`COMPLETE` — 2026-12-06)

- **Scope Completed:**
  - Added client-safe `isPublicDemoModeEnabled()` (`src/lib/env/public.ts`) and client-safe 8-persona metadata catalog (`src/lib/demo/personas.ts`), updated `DemoModeBar.tsx` with `ResizeObserver` measuring `--sb-demo-bar-height` + updated `html` `scroll-padding-top` (`src/app/globals.css`) so sticky `PublicHeader` and `DemoModeBar` never overlap, and extended `DemoLaunchButton.tsx` (backward-compatible `personaId`, `label`, `loadingLabel`, `variant`, `fullWidth`, `className`, `onLaunched`).
  - Built modular commercial public shell and landing sections under `src/components/public/`:
    - `PublicHeader.tsx`: Sticky header with `StudyBuddyLogo` ("Study Buddy / by DD oodle"), focused commercial nav (`Features`, `For Roles`, `How It Works`, `Trust & Privacy`), light/dark theme toggle, `Sign in`, conditional `Try Live Demo` / `Open Workspace` CTA, and accessible mobile `Drawer`; removed `/loading-preview`, `/ui-preview`, and `/theme` from top navbar.
    - `PublicFooter.tsx`: Multi-column commercial footer preserving discreet `Design & QA` links (`/theme`, `/ui-preview`, `/loading-preview`).
    - `HeroSection.tsx` + `HeroWorkspacePreview.tsx`: Editorial hero with interactive 3-tab workspace preview (`Today's Study Plan`, `Error Notebook & Mastery`, `Zero-Credit Prompt Studio`).
    - `RoleShowcaseSection.tsx`: Interactive 6-role explorer (`Independent Learners`, `School & Coaching Students`, `Teachers & Evaluators`, `Institution Admins`, `Edu-Creators`, `Parents & Developers`) with 1-click `Launch Demo as [Persona]` buttons when Demo Mode is active.
    - `CapabilitiesBentoSection.tsx`, `WorkflowLoopSection.tsx`, `OwnershipTrustSection.tsx`, `FinalCtaSection.tsx`.
  - Refactored `src/app/(public)/layout.tsx` and `src/app/(public)/page.tsx` with zero `#hex` color literals and zero `@/server/` imports.
  - Added `tests/unit/public-landing-overhaul.test.ts` (`6` tests; `32` test files, `382/382` passing) and recorded real-browser Light/Dark & Desktop (`1440x900`) / Mobile (`390x844`) QA in [`../../progress/PHASE_21_BROWSER_QA.md`](../../progress/PHASE_21_BROWSER_QA.md).

### `P21-02` — Dedicated Commercial Public Pages & Phase 21 Exit Audit (`NEXT`)

- **Planned Scope:**
  - Dedicated commercial sub-pages: `/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour`.
  - Link top-bar and footer navigation to the dedicated pages while retaining smooth section anchors on `/`.
  - Run Phase 21 exit acceptance audit (`docs/progress/PHASE_21_ACCEPTANCE_AUDIT.md`) and verify cross-page responsive/theme/a11y quality.
