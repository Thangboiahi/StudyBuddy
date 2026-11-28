# Motion and Loading — Specification & Component Reference

**Version:** 1.0.0 (`P1-03` Foundation)  
**Status:** Implemented (`StudyBuddyLogo`, 3-level loading/skeleton hierarchy, `StateSurface`, `RouteErrorBoundary`, `NetworkStatusBanner`, route `loading.tsx`/`error.tsx`/`global-error.tsx`, and `/loading-preview` QA page)  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part II §6–§9, Appendix A)  
**Companion Specs:** [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md), [`RESPONSIVE_RULES.md`](RESPONSIVE_RULES.md), [`ACCESSIBILITY.md`](ACCESSIBILITY.md)

## 1. Branded SVG Logo (`src/components/brand/StudyBuddyLogo.tsx`)

- **Token-Driven SVG:** `viewBox="0 0 48 48"` three-segment mark using exclusively semantic brand CSS tokens (`--color-brand-primary`, `--color-brand-secondary`, `--color-brand-accent`) with zero hard-coded `#hex` literals, crisp down to 20px.
- **Static vs Animated Modes:**
  - `animated={false}` (default): static geometric mark used in routine navigation, static layouts, and study views.
  - `animated={true}`: activates `.sb-logo-animated` GPU-only opacity/scale pulse (`@keyframes sb-logo-pulse`) strictly during loading compositions.
- **Accessibility & Wordmark:** Supports `decorative={true}` (`aria-hidden="true" focusable="false"`), `role="img"` + `aria-label` when standalone, and `showWordmark={true}` (marks SVG decorative so screen readers do not announce duplicate text).
- **Reduced Motion:** Under `@media (prefers-reduced-motion: reduce)` (`src/app/globals.css`), `.sb-logo-animated *` disables animations and transitions cleanly.

## 2. Three-Level Loading & Skeleton Hierarchy (`src/components/loading/`)

All motion uses GPU-composited `transform` and `opacity` keyframes only (`sb-logo-pulse`, `sb-progress-slide`, `sb-skeleton-shimmer`) — never animating layout dimensions.

1. **Level 1 — Whole-App Bootstrap (`AppBootstrapLoader`):**
   - Full-viewport centered composition (`min-h-dvh`) with safe-area bottom padding, animated decorative `<StudyBuddyLogo size={56} animated decorative />`, `role="status"` / `aria-live="polite"` announcement, and indeterminate `.sb-progress-bar` indicator.
   - Configurable `timeoutMs` (default `10000`) transitions to a calm recovery notice with a `min-h-11` Retry button (`onRetry` or page reload) so users never face an unexplained indefinite spinner.
2. **Level 2 — Route / Workspace Loading (`RouteLoadingShell` + `loading.tsx`):**
   - Geometry-matched loading shells for `"public"`, `"workspace"`, `"list"`, and `"detail"` layouts paired with a compact `<StudyBuddyLogo size={24} animated decorative />` and `role="status"` label.
   - Wired into `src/app/loading.tsx`, `(public)/loading.tsx`, `(app)/loading.tsx`, `(institution)/loading.tsx`, `(creator)/loading.tsx`, and `(admin)/loading.tsx` without importing protected domain modules (`ADR-0006`).
3. **Level 3 — Content-Shaped Component Skeletons (`Skeletons.tsx`):**
   - Mobile-first fluid `aria-hidden="true"` placeholders using `.sb-skeleton` shimmer (`::after` hidden under `prefers-reduced-motion: reduce`): `Skeleton`, `SkeletonText`, `SkeletonCard`, `SkeletonList`, `SkeletonTable` (stacked `<sm` cards + `sm+` grid), `SkeletonChart`, `SkeletonQuestionBlock`, `SkeletonCalendar` (`<sm` agenda rows + `sm+` 7-column grid), and `SkeletonForm`.

## 3. Unified Feedback Primitives & Route Error Boundaries (`src/components/feedback/`)

- **`StateSurface`:** Unified feedback surface for `"empty"`, `"error"`, `"denied"`, `"offline"`, and `"timeout"` states with crisp 24×24 `lucide-react` stroke SVG icons (`aria-hidden="true"`), non-colour badges, appropriate ARIA roles (`role="status"` for `empty`/`timeout`, `role="alert"` for `error`/`denied`/`offline`), optional safe `digest` (`Reference ID`), and `min-h-11` recovery actions.
- **`RouteErrorBoundary` & Route Boundaries:** Wired into `src/app/error.tsx`, `(app)/error.tsx`, `(institution)/error.tsx`, `(creator)/error.tsx`, and `(admin)/error.tsx`, plus root `src/app/global-error.tsx` (using semantic CSS variables with `Canvas`/`CanvasText`/`Highlight` system-color fallbacks). Raw `error.stack` and internal `error.message` strings are never exposed in UI markup.
- **`NetworkStatusBanner`:** Mounted in `src/app/layout.tsx`, subscribing via `useSyncExternalStore` to `online`/`offline` events (SSR snapshot `true` to prevent offline flash) and displaying a dismissible sticky offline warning banner with `min-h-11` touch target.
- **Public QA Route:** [`/loading-preview`](../../src/app/%28public%29/loading-preview/page.tsx) showcases logo sizes/variants, `AppBootstrapLoader` (normal & timeout toggle), `RouteLoadingShell`, all Level 3 skeletons, and all 5 `StateSurface` states.
