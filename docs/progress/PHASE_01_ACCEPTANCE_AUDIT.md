# Phase 1 — Appendix A Foundational Acceptance Audit

**Project:** AI Study Buddy — Greenfield V1.0  
**Audit Date:** 28 November 2026 (`P1-05`)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Appendix A & Section 42 Phase 1)  
**Branch / Verification State:** Local `phase/01-foundation` (automated checks executed; interactive browser visual spot-check & owner AI Studio GitHub UI push pending)

> **Truthfulness Policy:** Items verified by code inspection, static analysis, unit tests, or production build carry `PASS (Automated)`. Interactive viewport, zoom, virtual-keyboard, and visual-motion checks that cannot run in a headless container without Playwright remain `PENDING MANUAL PREVIEW SPOT-CHECK` until the Project Owner completes the 3-minute spot-check below.

## 1. Responsive and Layout

| Item | Status | Evidence / Next Action |
|---|---|---|
| Phone portrait is usable without accidental horizontal overflow | `PENDING MANUAL PREVIEW SPOT-CHECK` | Code uses `overflow-x-hidden`, `min-w-0`, `flex-wrap` header, `ScrollArea`, and `Drawer` bottom sheet (`src/app/layout.tsx`, `src/app/(public)/layout.tsx`, `src/components/ui/`); spot-check at `320px–375px` width in AI Studio Preview |
| Phone landscape is usable and controls remain reachable | `PENDING MANUAL PREVIEW SPOT-CHECK` | Modal/Drawer cap height with `dvh` (`90dvh`/`85dvh`) and native scroll bodies; spot-check landscape on `/ui-preview` and `/theme` |
| Tablet portrait/landscape layouts use available space appropriately | `PENDING MANUAL PREVIEW SPOT-CHECK` | Responsive `sm:`/`md:`/`lg:` grids and `AppShell` drawer-to-sidebar transition at `lg` (`src/components/layout/AppShell.tsx`); spot-check tablet widths |
| Desktop/laptop layouts are compact and balanced | `PENDING MANUAL PREVIEW SPOT-CHECK` | Bounded `max-w-5xl` containers and collapsible `w-64`/`w-20` desktop rail (`AppShell.tsx`); spot-check `1024px+` |
| Browser zoom and larger text do not clip essential controls | `PENDING MANUAL PREVIEW SPOT-CHECK` | Fluid `min-h-11` (`2.75rem`) buttons/inputs without fixed pixel height clipping; spot-check at `200%` browser zoom |
| Safe areas and on-screen keyboard do not obscure critical actions | `PENDING MANUAL PREVIEW SPOT-CHECK` | `.sb-safe-top`, `.sb-safe-bottom`, `dvh` overlay caps, and `scroll-padding-top` implemented (`src/app/globals.css`); spot-check on mobile/touch device |

## 2. Design System

| Item | Status | Evidence / Next Action |
|---|---|---|
| Exactly three configurable primary brand colours are exposed as brand channels | `PASS (Automated)` | `--color-brand-primary`, `--color-brand-secondary`, `--color-brand-accent` in `src/app/globals.css`; `BrandChannels` (`primary`, `secondary`, `accent`) validated in `tests/unit/theme.test.ts` |
| Neutrals and semantic status colours are tokenised separately | `PASS (Automated)` | Separate `--color-{bg,surface,surface-raised,overlay,text,text-muted,border,divider}` and `--color-{success,warning,danger,info}*` tokens verified in `tests/unit/phase1-foundation-audit.test.ts` |
| Light, dark and system themes work | `PASS (Automated)` | `ThemeProvider` (`src/components/theme/ThemeProvider.tsx`), `buildThemePreHydrationScript()` (`src/lib/theme/`), and `:root.dark` / `[data-theme="dark"]` in `globals.css`; spot-check live mode toggle on `/theme` |
| Curated presets are available | `PASS (Automated)` | 6 WCAG 2.2 AA-validated presets (`Study Classic`, `Deep Focus`, `Ocean`, `Forest`, `Sunrise`, `Monochrome Accent`) tested across light/dark modes in `tests/unit/theme.test.ts` |
| Custom colour pickers support valid input and useful preview | `PASS (Automated)` | Visual pickers, normalized HEX inputs, RGB/HSL readouts, draft-before-apply, JSON export/import, and `ThemePreviewCanvas` on `/theme` (`src/components/theme/ThemeEditorWorkbench.tsx`); interactive visual check pending |
| Contrast is checked and warnings/suggestions are provided | `PASS (Automated)` | `auditThemeContrast()` + lightness suggestion solver tested in `tests/unit/theme.test.ts` and surfaced in `ThemeEditorWorkbench.tsx` |
| Components use semantic tokens rather than scattered hard-coded colours | `PASS (Automated)` | Zero inline `#hex` color literals across all `.ts`/`.tsx` files in `src/app` and `src/components` enforced by `tests/unit/phase1-foundation-audit.test.ts` |

## 3. Loading and Motion

| Item | Status | Evidence / Next Action |
|---|---|---|
| Static logo fallback exists | `PASS (Automated)` | `StudyBuddyLogo` defaults to `animated = false` (`src/components/brand/StudyBuddyLogo.tsx`); verified in `tests/unit/loading-and-feedback.test.ts` |
| Animated logo SVG loading variant exists | `PASS (Automated)` | `StudyBuddyLogo` `animated={true}` renders `sb-logo-animated` GPU keyframes (`sb-logo-pulse`) using brand tokens; verified in `tests/unit/loading-and-feedback.test.ts` |
| Whole-app bootstrap loading is branded | `PASS (Automated)` | `AppBootstrapLoader` (`src/components/loading/AppBootstrapLoader.tsx`) verified in `tests/unit/loading-and-feedback.test.ts` |
| Route/workspace loading is designed | `PASS (Automated)` | `RouteLoadingShell` (`public`, `workspace`, `list`, `detail`) + `loading.tsx` across `(public)`, `(app)`, `(institution)`, `(creator)`, `(admin)` verified in `tests/unit/phase1-foundation-audit.test.ts` |
| Component skeletons match content shape | `PASS (Automated)` | 8 fluid content-shaped skeletons (`SkeletonText`, `SkeletonCard`, `SkeletonList`, `SkeletonTable`, `SkeletonChart`, `SkeletonQuestionBlock`, `SkeletonCalendar`, `SkeletonForm`) verified in `tests/unit/loading-and-feedback.test.ts` |
| Empty, error, retry, denied and offline states exist | `PASS (Automated)` | `StateSurface` (`empty`, `error`, `denied`, `offline`, `timeout`), `RouteErrorBoundary`, `global-error.tsx`, and `NetworkStatusBanner` verified in `tests/unit/loading-and-feedback.test.ts` |
| Reduced-motion preference is respected | `PENDING MANUAL PREVIEW SPOT-CHECK` | `@media (prefers-reduced-motion: reduce)` rules present in `src/app/globals.css` (automated CSS check PASS); interactive visual check with OS/DevTools reduced-motion toggle pending |
| Loading does not indefinitely block access without feedback | `PASS (Automated)` | `AppBootstrapLoader` exposes elapsed timeout hint and Retry callback; `RouteErrorBoundary` exposes Reset/Reload actions (`tests/unit/loading-and-feedback.test.ts`) |

## 4. Protected Route Isolation

| Item | Status | Evidence / Next Action |
|---|---|---|
| Public and protected routes are clearly separated | `PASS (Automated)` | `(public)` route group contains zero imports from `@/server/` or protected route groups; enforced by ESLint `no-restricted-imports` and `tests/unit/phase1-foundation-audit.test.ts` |
| Protected feature chunks are loaded on demand where appropriate | `PASS (Automated)` | `NODE_ENV=production npm run build` verifies `(app)`, `(institution)`, `(creator)`, `(admin)` compile as separate isolated dynamic routes (`152 B` route stub, `103 kB` shared) |
| Authentication and permissions are checked on the server | `PASS (Automated)` | All 4 protected layouts invoke `requireWorkspaceAccess(...)` from `@/server/auth/session-guard` (`tests/unit/session-guard.test.ts` & `phase1-foundation-audit.test.ts`); live Firebase token verification wired in `P2-02` |
| Direct URL access and refresh are protected | `PASS (Automated)` | Every protected layout exports `dynamic = 'force-dynamic'` and fails closed via `WorkspaceAccessBoundary` before rendering children |
| APIs and file access enforce the same permissions | `PASS (Automated)` | `src/server/` repository ports require verified `ActorContext` (`src/server/persistence/types.ts`, `DATA_MODEL.md`); `GET /api/health` is non-sensitive (`tests/unit/health-route.test.ts`); storage signed URLs deferred to Phase 4 (`ADR-0011`) |
| No secret or privileged logic relies on code hiding | `PASS (Automated)` | `src/server/config/env.ts` protected with `import 'server-only'`; ESLint blocks `@/server/*` in client/public code; zero secrets in repo |

## 5. Custom Controls and Scroll

| Item | Status | Evidence / Next Action |
|---|---|---|
| Controls are visually consistent and accessible | `PASS (Automated)` | `Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `Tabs`, `Collapsible`, `Modal`, `Drawer`, `Popover`, `DropdownMenu`, `Toast` verified in `tests/unit/ui-primitives.test.ts` |
| Keyboard and touch interaction work | `PENDING MANUAL PREVIEW SPOT-CHECK` | `getNextRovingIndex`, `getFocusTrapTarget`, `44px` (`min-h-11`) touch floor, and ARIA bindings pass unit tests (`ui-primitives.test.ts`); live keyboard/touch walkthrough on `/ui-preview` pending |
| Focus state is visible and restored after overlays | `PENDING MANUAL PREVIEW SPOT-CHECK` | `:focus-visible` ring in `globals.css` and `previousFocusRef` restoration in `Modal`/`Drawer`/`Popover`/`DropdownMenu`; interactive focus check pending |
| Scrolling works with touch, wheel, trackpad and keyboard | `PENDING MANUAL PREVIEW SPOT-CHECK` | `.sb-scroll-surface` and `ScrollArea` (`tabIndex={0}`) use native CSS scrolling with zero JS wheel/touch listeners; interactive scroll check pending |
| Sticky elements do not cover content or focused controls | `PENDING MANUAL PREVIEW SPOT-CHECK` | `scroll-padding-top` and `StickyBar` `top-[var(--header-height)]` offset configured in `globals.css`; interactive anchor/sticky check pending |
| Nested scroll regions are limited and intentional | `PASS (Automated)` | Bounded `.sb-scroll-surface` used intentionally only on `AppShell` sidebar, `Modal`/`Drawer` bodies, and explicit `ScrollArea` regions |
| Browser zoom is not disabled | `PASS (Automated)` | `src/app/layout.tsx` verified free of `userScalable: false` / `maximumScale: 1` in `tests/unit/phase1-foundation-audit.test.ts` |

## 6. Repository and Delivery

| Item | Status | Evidence / Next Action |
|---|---|---|
| Master blueprint and module references are current | `PASS (Automated)` | `DATA_MODEL.md`, `IDENTITY_AND_AUTHORIZATION.md`, `REQUIREMENTS_REGISTER.md`, `COMPONENT_PATTERNS.md`, `DESIGN_SYSTEM.md`, `MOTION_AND_LOADING.md`, `RESPONSIVE_RULES.md`, `ACCESSIBILITY.md`, and `PHASE_02_IDENTITY_AND_SECURITY.md` registered in `docs/INDEX.md`; 0 broken relative Markdown links |
| Progress/changelog/test evidence is updated | `PASS (Automated)` | `STATUS.md`, `MILESTONE_LOG.md`, `TEST_EVIDENCE.md`, `KNOWN_ISSUES.md`, `CHANGELOG.md`, and `docs/changelog/2026-11.md` updated for `P1-05` |
| Tests and type checks are accurately reported | `PASS (Automated)` | `npm run lint`, `npm run typecheck`, `npm test`, and `NODE_ENV=production npm run build` all pass and are recorded verbatim in `TEST_EVIDENCE.md` |
| Final diff is scoped and reviewed | `PASS (Automated)` | Staged diff reviewed via `git status --short` and `git diff --cached --stat`; AI Studio runtime files remain ignored |
| No secrets or real sensitive data are committed | `PASS (Automated)` | Secret-pattern regex scan across staged diff returned 0 hits; `.env.example` holds placeholders only |
| Milestone commit exists | `PASS (Automated)` | Local commits `bb92f63` (`P1-01`), `e9abcc7` (`P1-02`), `f2d12f7` (`P1-03`), `fb369c0` (`P1-04`), and `P1-05` recorded on `phase/01-foundation` |
| Milestone branch is pushed, or exact blocker is documented | `PENDING OWNER PUSH VIA AI STUDIO GITHUB UI` | Container shell lacks GitHub credentials; documented in `KNOWN_ISSUES.md` and final handoff report so owner can click **Push Changes** in AI Studio GitHub UI |

## 7. Owner Visual Spot-Check Guide (< 3 Minutes)

Before signing off Phase 1 exit and starting `P2-01`, open the AI Studio Preview URL and perform these 5 checks:

1. **`/` (Landing & Quick Theme Switch):** Toggle Light / Dark / System and switch presets; resize between `320px` phone width and desktop to confirm zero horizontal scrollbars or clipped header links.
2. **`/theme` (Theme Studio):** Edit a primary colour channel, trigger a low-contrast warning and click the one-click AA suggestion button, and inspect the live Light/Dark preview cards.
3. **`/loading-preview` (Logo, Skeletons & Error/Offline States):** Confirm `StudyBuddyLogo` static vs animated renders crisply (and pauses when browser/OS `prefers-reduced-motion` is enabled) and inspect Level 1/2/3 skeletons plus `StateSurface` variants.
4. **`/ui-preview` (Shell, Controls, Overlays & Scroll):** Open the Modal, Side Drawer, Mobile Bottom Sheet (narrow viewport), Popover, DropdownMenu, and Toast triggers; verify `Tab`, `Arrow`, and `Escape` close/focus restoration plus horizontal scrolling inside the comparison table.
5. **`/app` (Protected Route Boundary):** Navigate directly to `/app` and confirm the server guard fails closed with the `Access Denied / Authentication Required` boundary (`401` / unauthenticated stub) rather than leaking workspace content.
