# Phase 1 — Technical Architecture and Design System Foundation

**Project:** AI Study Buddy — Greenfield V1.0  
**Baseline:** 28 November 2026  
**Authority:** [`../../product/MASTER_BLUEPRINT.md`](../../product/MASTER_BLUEPRINT.md) (Part II, Part V, Part VI, Part IX §42, Appendices A–B)  
**Roadmap Parent:** [`../MASTER_ROADMAP.md`](../MASTER_ROADMAP.md)  
**Status:** CODE & AUTOMATED CHECKS COMPLETE — AWAITING OWNER VISUAL SPOT-CHECK & GITHUB PUSH (`P1-01`–`P1-05` complete locally on `phase/01-foundation`)

## Phase Objective

Deliver the smallest runnable, strictly typed, accessible, responsive Next.js App Router modular monolith foundation with verified design tokens, three-primary-colour theme engine, animated SVG logo + 3-level loading/skeleton hierarchy, route-group isolation boundaries, accessible custom controls/scrolling, and automated lint/type-check/unit-test/CI verification—without building downstream domain modules prematurely.

## Entry Gate (Prerequisites — All Satisfied `2026-11-28`)

- [x] Phase 0 exit review (`P0-05`) completed (`2026-11-28`).
- [x] Owner sign-off recorded (`ACCEPTED`, `2026-11-28`) on [`ADR-0002`](../../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md), [`ADR-0003`](../../architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md), [`ADR-0004`](../../architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md), [`ADR-0005`](../../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md), and [`ADR-0006`](../../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md).
- [x] Owner disposition recorded (`2026-11-28`) and executed in `P1-01`: untracked default AI Studio starter files removed/replaced cleanly; sandbox runtime files (`metadata.json`, `bun.lock`, `public/assets/aistudio/`) ignored via `.gitignore`.
- [x] Active toolchain versions verified in `P1-01` (`Node 22.23.5`, `Next.js 15.5.29`, `React 19.3.1`, `TypeScript 5.9.3`, `Tailwind CSS 4.1.11`, `ESLint 9.39.1`, `Vitest 5.1.2`, `Zod 4.6.7`, `server-only 0.0.1`).

## Bounded Sequential Tasks

> Note on sequence: `P1-01` pre-scaffolded `(public)` / `(app)` / `(institution)` / `(creator)` / `(admin)` route groups, fail-closed server guard stubs, and open-redirect sanitization; `P1-02` delivered the three-primary-colour design system & theme editor; `P1-03` delivered the animated SVG logo, 3-level loading/skeleton hierarchy, feedback primitives & route `loading.tsx`/`error.tsx`/`global-error.tsx` boundaries; `P1-04` covers the responsive shell & accessible custom overlays/controls; `P1-05` completes Appendix A audit & Phase 1 exit.

### `P1-01` — Modular Monolith Scaffold, Strict TypeScript & Toolchain Verification
- **Status:** **COMPLETE** (`2026-11-28`, local `phase/01-foundation` @ `bb92f63`).
- **Dependencies:** `P0-05` (`COMPLETE`) + accepted `ADR-0002`, `ADR-0003`, `ADR-0004`, `ADR-0006`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium (executed on `Gemini 4 Neon` 0.50 / Medium equivalent in AI Studio Build).
- **Delivered Scope:**
  - Replaced untracked AI Studio starter files with clean `src/` + `tests/` modular monolith layout (`src/app/`, `src/components/`, `src/features/`, `src/lib/`, `src/server/`, `tests/`).
  - Configured strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), ESLint 9 flat config with `ADR-0002`/`ADR-0006` import-boundary rules, Tailwind CSS v4, Vitest (`vitest.config.mts`), and `.github/workflows/ci.yml`.
  - Implemented `server-only` typed env parser (`src/server/config/env.ts`), public env parser (`src/lib/env/public.ts`), open-redirect sanitizer (`src/lib/security/redirect.ts`), fail-closed `AuthSessionPort` & workspace guard (`src/server/auth/`), `ADR-0004` repository port types (`src/server/persistence/types.ts`), isolated `(public)`, `(app)`, `(institution)`, `(creator)`, `(admin)` route groups, and `GET /api/health`.
- **Verification:** Recorded in [`../../progress/TEST_EVIDENCE.md`](../../progress/TEST_EVIDENCE.md).

### `P1-02` — Three-Primary-Colour Design System, WCAG Presets & Custom Theme Editor
- **Status:** **COMPLETE** (`2026-11-28`, local `phase/01-foundation` @ `e9abcc7`).
- **Dependencies:** `P1-01` (`COMPLETE`) + accepted `ADR-0005`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium.
- **Delivered Scope:**
  - Finalised `docs/design/DESIGN_SYSTEM.md` semantic token categories and implemented `src/app/globals.css` tokens (`--color-brand-{primary|secondary|accent}` + derived `-fg`/`-ink`/`-subtle`, surfaces/text/border/divider, status tokens, focus/selection/disabled tokens, typography/radius/elevation/z-index, and reduced-motion CSS).
  - Implemented pure-TypeScript theme engine (`src/lib/theme/{types,color,presets,storage,index}.ts`) with WCAG 2.2 AA contrast math, automatic on-brand foreground & surface-ink derivation, lightness suggestion helper, 6 curated AA-validated presets (`Study Classic`, `Deep Focus`, `Ocean`, `Forest`, `Sunrise`, `Monochrome Accent`), `ADR-0005` `schemaVersion: 1` Zod-validated JSON export/import, and deterministic pre-hydration bootstrap script (`buildThemePreHydrationScript()`).
  - Implemented `ThemeProvider` (`useSyncExternalStore` + `localStorage['asb.theme.v1']` + `prefers-color-scheme`), `ThemeQuickSwitcher` on `/`, `ThemeEditorWorkbench` + `ThemePreviewCanvas` on public `/theme` (with draft-before-apply, reset, JSON import/export, live Light/Dark preview, non-hue-only status cards, and token-driven SVG mini-chart).
  - Refactored `RootLayout`, `PublicLayout`, `PublicLandingPage`, `WorkspaceAccessBoundary`, and `NotFoundPage` to semantic CSS tokens with zero hard-coded brand hex values in components while keeping protected route groups untouched and isolated per `ADR-0006`.
- **Verification:** Automated WCAG 2.2 AA unit tests across all 6 presets in both light/dark modes (`tests/unit/theme.test.ts`), `npm run lint`, `npm run typecheck`, `npm test`, and `NODE_ENV=production npm run build` recorded in [`../../progress/TEST_EVIDENCE.md`](../../progress/TEST_EVIDENCE.md).

### `P1-03` — Branded Animated SVG Logo, 3-Level Loading Hierarchy & Route Error/Loading Boundaries
- **Status:** **COMPLETE** (`2026-11-28`, local `phase/01-foundation` @ `f2d12f7`).
- **Dependencies:** `P1-01`, `P1-02` (`COMPLETE`).
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Medium.
- **Delivered Scope:**
  - Finalised `docs/design/MOTION_AND_LOADING.md` and added GPU-only `sb-logo-pulse`, `sb-progress-slide`, and `sb-skeleton-shimmer` keyframes/utilities plus `@media (prefers-reduced-motion: reduce)` fallbacks in `src/app/globals.css`.
  - Built `StudyBuddyLogo` (`src/components/brand/StudyBuddyLogo.tsx`) using solely `--color-brand-{primary,secondary,accent}` with static/animated/decorative/wordmark/ARIA modes.
  - Built 3-level loading system: Level 1 `AppBootstrapLoader` (with timeout hint + retry), Level 2 `RouteLoadingShell` (`public`, `workspace`, `list`, `detail`), and Level 3 fluid content-shaped skeletons (`Skeleton`, `SkeletonText`, `SkeletonCard`, `SkeletonList`, `SkeletonTable`, `SkeletonChart`, `SkeletonQuestionBlock`, `SkeletonCalendar`, `SkeletonForm`).
  - Built `StateSurface` (`empty`, `error`, `denied`, `offline`, `timeout`), `RouteErrorBoundary`, and `NetworkStatusBanner` (mounted in `RootLayout`), wired route-level `loading.tsx`/`error.tsx` across all route groups + `src/app/global-error.tsx`, and added `/loading-preview` public QA route.
- **Verification:** 15 unit tests (`tests/unit/loading-and-feedback.test.ts`), `npm run lint`, `npm run typecheck`, `npm test`, and `NODE_ENV=production npm run build` recorded in [`../../progress/TEST_EVIDENCE.md`](../../progress/TEST_EVIDENCE.md).

### `P1-04` — Responsive App Shell, Accessible Custom Controls & Native Scroll / Sticky Surfaces
- **Status:** **COMPLETE** (`2026-11-28`, local `phase/01-foundation` @ `fb369c0`).
- **Dependencies:** `P1-02`, `P1-03` (`COMPLETE`).
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Default / Medium.
- **Delivered Scope:**
  - Finalised [`../../design/RESPONSIVE_RULES.md`](../../design/RESPONSIVE_RULES.md), [`../../design/ACCESSIBILITY.md`](../../design/ACCESSIBILITY.md), and authored [`../../design/COMPONENT_PATTERNS.md`](../../design/COMPONENT_PATTERNS.md).
  - Updated `src/app/globals.css` with `--header-height: 3.5rem`, aligned `--z-drawer`/`--z-modal`/`--z-toast` tiers, `scroll-padding-top`, `.sb-safe-top`/`.sb-safe-bottom`, `.sb-skip-link`, `.sb-scroll-surface`, and reduced-motion-safe overlay transitions.
  - Built accessible UI primitives under `src/components/ui/` (`a11y.ts`, `Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `Tabs`, `Collapsible`, `Modal`, `Drawer` with mobile bottom sheet, `Popover`, `DropdownMenu`, `ToastProvider`/`useToast`/`ToastViewport`, `ScrollArea`, `StickyBar`, and barrel export) plus responsive `AppShell` (`src/components/layout/AppShell.tsx`) with zero new npm dependencies.
  - Wired `ToastProvider` into `RootLayout`, added `/ui-preview` navigation in `PublicLayout`, created the interactive `/ui-preview` QA page (`UiPreviewShowcase`), and added unit tests in `tests/unit/ui-primitives.test.ts`.
- **Verification:** Recorded in [`../../progress/TEST_EVIDENCE.md`](../../progress/TEST_EVIDENCE.md).

### `P1-05` — Core Data Model, Appendix A Acceptance Audit & Phase 1 Exit Preparation
- **Status:** **AUTOMATED WORK COMPLETE — AWAITING OWNER VISUAL SPOT-CHECK & GITHUB PUSH** (`2026-11-28`, local `phase/01-foundation`).
- **Dependencies:** `P1-01` through `P1-04`.
- **Recommended Model / Thinking:** `Gemini 4 Hydrogen` — Default / Medium.
- **Delivered Scope:**
  - Authored [`../../architecture/DATA_MODEL.md`](../../architecture/DATA_MODEL.md) defining entity envelope, personal (`ownerUserId`) vs institutional (`tenantId`) separation, Phase 1–15 collection map, idempotency/immutability rules, and schema versioning aligned with `ADR-0004` and `src/server/persistence/types.ts`.
  - Resolved two literal `#hex` example/placeholder strings in `src/components/theme/ThemeEditorWorkbench.tsx` by deriving them from `getPresetById(...)` so `src/app` and `src/components` contain zero inline `#hex` literals.
  - Added automated Appendix A & ADR boundary audit test suite (`tests/unit/phase1-foundation-audit.test.ts`), recorded truthful automated vs manual spot-check status in [`../../progress/PHASE_01_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_01_ACCEPTANCE_AUDIT.md), and scaffolded [`PHASE_02_IDENTITY_AND_SECURITY.md`](PHASE_02_IDENTITY_AND_SECURITY.md) (`P2-01`–`P2-06`).
- **Remaining Exit Gate:** Owner AI Studio GitHub UI **Push Changes**, CI green verification, and 3-minute interactive preview spot-check before starting `P2-01`.
