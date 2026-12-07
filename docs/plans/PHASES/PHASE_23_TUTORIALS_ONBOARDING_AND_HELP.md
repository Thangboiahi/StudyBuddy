# Phase 23 Detailed Plan — Interactive Tutorials, Onboarding Wizards, Product Tours & Help Center

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Phase:** 23 — Interactive Tutorials, Onboarding Wizards, Product Tours & Help Center  
**Parent Roadmap:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Baseline:** 7 December 2026  
**Status:** **COMPLETE (`P23-01`–`P23-02` Complete; Unlocks Phase 24 `P24-01`)**

## 1. Objective

Make Study Buddy immediately approachable for first-time real users across all concurrent roles (independent learner, student, teacher/evaluator, institution admin, creator, guardian, developer, and platform operator) without obscuring workspaces with forced blocking popups or compromising `ADR-0002`–`ADR-0013` security, privacy, and credit boundaries.

## 2. Task Breakdown

| Task ID | Objective & Deliverables | Status |
|---|---|---|
| **`P23-01`** | **Role-Based 60-Second Onboarding Wizard & Interactive Spotlight Product Tour Engine** (`src/components/onboarding/*`: `types.ts`, `onboarding-store.ts`, `tour-definitions.ts`, `positioning.ts`, `onboarding-context.ts`, `OnboardingProvider.tsx`, `OnboardingWizardModal.tsx`, `SpotlightTour.tsx`, `OnboardingGuideMenu.tsx`, `index.ts`; `globals.css` `--sb-spotlight-scrim` & `.sb-spotlight-ring`; `WorkspaceIcons.tsx` `help`/`play` stroke icons; `AppShell`, `CommandPalette` `Cmd/Ctrl+K` quick actions, dismissible Today Hub welcome strip, passive `data-tour` anchors across `/app`, `/app/planner`, `/app/progress`, `/app/exams`, `/app/prompt-studio`; `tests/unit/onboarding-and-tours.test.ts` `7` tests; real-browser 4-viewport Light/Dark QA in [`../../progress/PHASE_23_BROWSER_QA.md`](../../progress/PHASE_23_BROWSER_QA.md)) | **COMPLETE (`2026-12-06`)** |
| **`P23-02`** | **Contextual `?` Guide Drawers, Searchable In-App Tutorials & Help Center (`/app/help`), Sample Templates & Phase 23 Exit Audit** (`src/components/help/*`: `help-content.ts` with 23+ route guides, 8 Blueprint 19.7 Markdown-exportable guides, 4 schema-v1.0.0 sample JSON/prompt templates, and `KEYBOARD_SHORTCUTS`; `ContextualGuideDrawer.tsx`; `HelpCenterView.tsx` at `src/app/(app)/app/help/page.tsx`; `AppShell`, `OnboardingGuideMenu`, `workspace-nav.ts`, and `CommandPalette` wiring; `tests/unit/help-center-and-guides.test.ts` `5` tests; `40` suites `426/426` passing; real-browser Desktop/Mobile Light/Dark QA in [`../../progress/PHASE_23_BROWSER_QA.md`](../../progress/PHASE_23_BROWSER_QA.md); and [`../../progress/PHASE_23_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_23_ACCEPTANCE_AUDIT.md)) | **COMPLETE (`2026-12-07`)** |

## 3. Architectural & Privacy Constraints

1. **Zero Forced Blocking on Returning Users or Persona Switches:** First-run hints appear as a single dismissible banner on `/app` hydrated strictly client-side via `useSyncExternalStore` (zero SSR hydration mismatch). Returning users never get interrupted.
2. **Per-User Local Isolation:** Storage keys use normalized user/persona slugs (`sb_onboarding_v1:<userKey>`) so Demo Mode persona switching and multi-account sessions isolate onboarding/tour progress cleanly.
3. **Zero Server/Security Coupling:** All components under `src/components/onboarding/` stay 100% client-safe (`0` `@/server/` imports), use only `src/app/globals.css` semantic tokens (`0` `#hex` literals, `0` `--color-status-*`), and never use emojis as UI icons.
4. **Viewport & Motion Safety:** `SpotlightTour` centers automatically on narrow mobile (`< 640px`), short Phone Landscape (`<= 520px`), or unmounted targets, clamps desktop/tablet popovers `>= 12px` within the viewport, supports `ArrowLeft`/`ArrowRight`/`Escape`/`Tab` focus trapping, and honors `prefers-reduced-motion`.
