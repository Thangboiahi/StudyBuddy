# Motion and Loading — Specification & Component Reference

**Version:** 1.1.0 (`P1-03` Foundation + `P2-01B` Status-Reactive Brand Logo `CHG-001`)  
**Status:** Implemented (`StudyBuddyLogo` 7-state status-reactive SVG for **Study Buddy** by **DD oodle**, 3-level loading/skeleton hierarchy, `StateSurface`, `RouteErrorBoundary`, `NetworkStatusBanner`, route `loading.tsx`/`error.tsx`/`global-error.tsx`, `LogoStatusPreview`, and `/loading-preview` QA page)  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (`CHG-001`, Part II §6–§9, Appendix A)  
**Companion Specs:** [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md), [`RESPONSIVE_RULES.md`](RESPONSIVE_RULES.md), [`ACCESSIBILITY.md`](ACCESSIBILITY.md)

## 1. Status-Reactive Branded SVG Logo (`src/components/brand/StudyBuddyLogo.tsx`)

- **Token-Driven SVG (`CHG-001` — Study Buddy by DD oodle):** `viewBox="0 0 48 48"` outer status ring (`.sb-logo-ring`) plus three-segment inner mark (`.sb-logo-mark`: `.sb-logo-seg-1`, `.sb-logo-seg-2`, `.sb-logo-seg-3`) using exclusively semantic brand and status CSS tokens (`--color-brand-primary`, `--color-brand-secondary`, `--color-brand-accent`, `--color-{info,success,warning,danger}`, `--color-text-muted`) with zero hard-coded `#hex` literals.
- **Seven Reactive Logo States (`LogoStatus`):**

| `status` | Motion / Ring Behaviour (`src/app/globals.css`) | Semantic Usage |
|---|---|---|
| `idle` (default) | Static mark, `.sb-logo-ring` hidden (`opacity: 0`), zero animation | Routine navigation, headers, and ordinary study content |
| `loading` (`animated={true}` alias) | Staggered segment pulse (`sb-logo-pulse`) + rotating primary orbit ring (`sb-logo-orbit`) | Initial bootstrap (`AppBootstrapLoader`), route shells (`RouteLoadingShell`) |
| `syncing` | Gentle vertical segment wave (`sb-logo-sync`) + info-tinted dashed orbital ring | Background save / sync operations |
| `success` | One-shot non-looping pop (`sb-logo-pop`) + solid `--color-success` ring & accent node | Completed save / verification confirmation |
| `warning` | Pulsing `--color-warning` spark (`sb-logo-warn-glow`) + dashed warning ring | Slow bootstrap timeout (`AppBootstrapLoader` when `isTimedOut`) or caution cues |
| `error` | One-shot non-looping nudge (`sb-logo-shake`) + solid `--color-danger` ring & accent node | Action/validation error indicator |
| `offline` | Static dimmed mark (`opacity: 0.65`) + dashed muted ring (zero looping motion) | Offline banner (`NetworkStatusBanner`) |

- **Accessibility & Wordmark:** Supports `decorative={true}` (`aria-hidden="true" focusable="false"`), `role="img"` + status-aware `aria-label` when standalone, `showWordmark={true}` (`Study Buddy`, marking SVG decorative to avoid duplicate speech), and `showParentBrand={true}` (`by DD oodle` companion caption).
- **Reduced Motion:** Under `@media (prefers-reduced-motion: reduce)` (`src/app/globals.css`), `.sb-logo` and `.sb-logo *` disable all animations and transitions while preserving the static semantic status ring color and dash pattern so status remains perceptible without motion.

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
