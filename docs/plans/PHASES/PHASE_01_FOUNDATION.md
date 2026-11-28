# Phase 1 — Technical Architecture and Design System Foundation

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (Part II, Part V, Part VI, Part IX §42, Appendices A–B)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** PLANNED — Blocked on Phase 0 completion (`P0-05`) and owner approval of `ADR-0002`–`ADR-0006`

## Phase Objective

Deliver the smallest runnable, strictly typed, accessible, responsive Next.js App Router modular monolith foundation with verified design tokens, three-primary-colour theme engine, animated SVG logo + 3-level loading/skeleton hierarchy, route-group isolation boundaries, accessible custom controls/scrolling, and automated lint/type-check/unit-test/CI verification—without building downstream domain modules prematurely.

## Entry Gate (Prerequisites)

- Phase 0 exit review (`P0-05`) completed and merged.
- Owner sign-off recorded on `ADR-0002` (deployment topology), `ADR-0003` (auth session verification), `ADR-0004` (Firestore & repository abstraction), `ADR-0005` (theme persistence), and `ADR-0006` (route bundle boundaries).
- Current official documentation verified for target Next.js, TypeScript, Tailwind CSS, and testing toolchain versions.

## Bounded Sequential Tasks

### `P1-01` — Modular Monolith Scaffold, Strict TypeScript & Toolchain Verification
- **Dependencies:** `P0-05` + accepted `ADR-0002`, `ADR-0004`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (with `Gemini 4 Neon` review for boundary structure).
- **In Scope:**
  - Verify and align Next.js App Router, TypeScript (`strict: true`), Tailwind CSS, ESLint, formatting, and unit-test runner setup.
  - Establish modular monolith folder boundaries (`src/modules/*` or `modules/*` domain/service/repository folders, `src/shared/*`, server-only guard utilities) without implementing domain business logic.
  - Create typed environment validation helper reading from `.env.example` contract (never exposing server secrets to client bundles).
- **Out of Scope:** Firebase Auth flows, database writes, product domain features, or UI theme components.
- **Acceptance Criteria:**
  1. `typecheck`, `lint`, `build`, and smoke unit test pass cleanly.
  2. Server-only boundary check prevents accidental client imports of server secrets/modules.
  3. Zero hardcoded secrets or unverified version claims.
- **Verification:** `npm run lint`, `npx tsc --noEmit`, `npm run build`, unit test command.

### `P1-02` — Route Groups, Public/Protected Boundaries & Safe Guard Stubs
- **Dependencies:** `P1-01` + accepted `ADR-0003`, `ADR-0006`.
- **Recommended Model / Thinking:** `Gemini 4 Neon` — High (security/route boundary correctness).
- **In Scope:**
  - Create distinct App Router route groups for public routes `(public)` and protected workspace routes `(app)` (plus future isolated workspace placeholders lazy-loaded on demand).
  - Implement server-side guard interface and fail-closed authorization wrapper (stubbed cleanly for Phase 2 Firebase Auth wiring) with open-redirect validation for post-sign-in return URLs.
  - Implement route-level `loading.tsx`, `error.tsx`, `not-found.tsx`, and permission-denied views without leaking protected data on direct URL access or refresh.
- **Out of Scope:** Full Firebase Auth login UI, role assignment UI, or institution data queries (Phase 2).
- **Acceptance Criteria:**
  1. Direct request/refresh to protected route returns fail-closed redirect/denied state without exposing protected markup or data.
  2. Public shell bundle does not eagerly import protected workspace chunks.
  3. Open-redirect unit tests pass for malicious/external `next` query parameters.
- **Verification:** Unit tests for redirect sanitization and server guard; Next.js build bundle inspection; `tsc --noEmit`; `lint`.

### `P1-03` — Three-Primary-Colour Design Tokens, Light/Dark/System Modes & Curated Presets
- **Dependencies:** `P1-01` + accepted `ADR-0005`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium/High.
- **In Scope:**
  - Finalise `docs/design/DESIGN_SYSTEM.md` token table and implement CSS custom properties for the three brand channels (`--color-brand-primary`, `--color-brand-secondary`, `--color-brand-accent`), neutral surface/text/border scale, semantic status tokens, and focus/selection/disabled tokens across light and dark modes.
  - Implement Light / Dark / System theme engine with no-flash hydration script and 6 curated presets (`Study Classic`, `Deep Focus`, `Ocean`, `Forest`, `Sunrise`, `Monochrome Accent`).
  - Implement WCAG 2.2 AA contrast calculation utility and accessible foreground suggestion helper.
- **Out of Scope:** Account-synced backend persistence (wired in Phase 2/3 once auth exists; local persistence + schema-validated import/export implemented here).
- **Acceptance Criteria:**
  1. All 6 curated presets pass automated WCAG 2.2 AA contrast unit tests in both light and dark modes.
  2. Switching light/dark/system or presets updates semantic tokens across all surfaces without layout shift or unstyled flash.
  3. Zero hard-coded brand hex values in component styles.
- **Verification:** Automated WCAG contrast unit tests across all presets; `tsc --noEmit`; `lint`; `build`.

### `P1-04` — Custom 3-Channel Theme Editor Foundation
- **Dependencies:** `P1-03`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium.
- **In Scope:**
  - Build custom theme editor surface exposing all 3 primary colour pickers (visual picker + validated HEX input + optional RGB/HSL readouts).
  - Live preview panel showing buttons, text, cards, navigation, focus rings, statuses, and sample data indicators in light and dark modes.
  - Real-time WCAG contrast warnings, accessible foreground auto-suggestions, draft-before-apply workflow, preset reset, and validated JSON export/import.
- **Out of Scope:** Server-side profile sync (Phase 2/3).
- **Acceptance Criteria:**
  1. Invalid HEX inputs are safely rejected with inline feedback.
  2. Low-contrast combinations display explicit warnings and one-click accessible foreground suggestions.
  3. Draft changes can be previewed, discarded, applied, or reset cleanly.
- **Verification:** Unit tests for HEX validation & contrast warnings; keyboard/screen-reader accessibility check; responsive viewport QA.

### `P1-05` — Responsive App Shell, Navigation & Layout Primitives
- **Dependencies:** `P1-02`, `P1-03`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium/High.
- **In Scope:**
  - Finalise `docs/design/RESPONSIVE_RULES.md` with fluid layout tokens, safe-area utilities, and container-aware primitives.
  - Build compact global public/protected shell primitives: collapsible sidebar (reflows to drawer on small screens), mobile bottom action/navigation surface where appropriate, compact grouped toolbars with overflow menus, and responsive data-card/table wrappers.
  - Enforce ~44–48 CSS px primary touch targets and safe-area insets.
- **Out of Scope:** Role-specific learner/institution/creator dashboard widgets (Phase 3+).
- **Acceptance Criteria:**
  1. Tested across narrow phone portrait (~320–360px), phone landscape, tablet portrait/landscape, compact laptop, wide desktop, and 200% browser zoom with zero accidental horizontal overflow or clipped primary actions.
  2. Pinch zoom and browser zoom remain enabled.
- **Verification:** Responsive viewport checks across Appendix A matrix; `tsc --noEmit`; `lint`; `build`.

### `P1-06` — Branded Animated SVG Logo & 3-Level Loading / State Hierarchy
- **Dependencies:** `P1-03`, `P1-05`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium.
- **In Scope:**
  - Finalise `docs/design/MOTION_AND_LOADING.md`.
  - Build reusable Study Buddy SVG brand mark with static fallback, CSS-animated loading variant (token-driven light/dark support), and `prefers-reduced-motion` static/non-motion mode.
  - Implement 3-level loading primitives: (1) whole-app bootstrap loader, (2) compact route/workspace transition loader, (3) content-shaped component skeletons (cards, lists, forms, panels).
  - Implement standard reusable state surfaces: empty, error with retry, permission-denied, and offline/poor-network banners.
- **Out of Scope:** Domain-specific data fetching.
- **Acceptance Criteria:**
  1. Logo remains legible at small sizes and respects `prefers-reduced-motion`.
  2. Accessible status text / live regions accompany loading and async error states.
  3. Skeletons match target layout geometry to minimise layout shift.
- **Verification:** Component tests for reduced-motion & ARIA status attributes; `tsc --noEmit`; `lint`; `build`.

### `P1-07` — Accessible Custom Controls, Overlays & Scroll / Sticky Surfaces
- **Dependencies:** `P1-03`, `P1-05`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium/High.
- **In Scope:**
  - Finalise `docs/design/ACCESSIBILITY.md`.
  - Build semantic, custom-styled UI primitives: inputs, selects, switches, checkboxes, radio groups, tabs, collapsible/expandable sections, drawers/bottom sheets (responsive presentation), modal dialogs (with focus trap, Escape dismiss, focus restoration, background scroll lock), popovers, dropdowns, and toasts.
  - Document z-index scale and implement CSS-styled native scroll containers and sticky headers with scroll-padding offsets so sticky bars never obscure focused inputs or anchor targets.
- **Out of Scope:** Complex rich-text/math editors or assessment runner controls (Phase 8–10).
- **Acceptance Criteria:**
  1. Full keyboard operability (`Tab`, `Shift+Tab`, `Escape`, arrow keys, `Enter`/`Space`) and visible focus indicators across all primitives.
  2. Native touch/wheel/trackpad/keyboard scrolling preserved without JS scroll hijacking.
  3. Zero automated axe/a11y violations on primitive showcase/test harness.
- **Verification:** Automated accessibility tests + manual keyboard/focus-restoration verification; `tsc --noEmit`; `lint`; `build`.

### `P1-08` — CI Pipeline, Preview Readiness & Phase 1 Acceptance Gate
- **Dependencies:** `P1-01` through `P1-07`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (with `Gemini 4 Neon` or independent review for Appendix A audit).
- **In Scope:**
  - Configure GitHub Actions CI workflow running lint, strict TypeScript check, unit/component tests, and production build on PRs and milestone branches.
  - Execute full Appendix A Foundational Acceptance Checklist across all required viewports, themes, loading/error states, and accessibility checks.
  - Record complete test evidence in `docs/progress/TEST_EVIDENCE.md`, update `STATUS.md`, `MILESTONE_LOG.md`, `CHANGELOG.md`, and transition `CURRENT_PHASE.md` to Phase 2.
- **Out of Scope:** Starting Phase 2 identity/auth implementation.
- **Acceptance Criteria:**
  1. CI passes green on milestone branch.
  2. Every applicable Appendix A item verified with recorded evidence.
  3. Milestone commit pushed and verified on GitHub.
- **Verification:** CI workflow run, full lint/typecheck/test/build suite, Appendix A QA matrix log.
