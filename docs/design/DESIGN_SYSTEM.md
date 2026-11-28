# Design System — Specification & Token Reference

**Version:** 1.1.0 (`P1-02` Foundation + `P2-01B` Brand Amendment `CHG-001`)  
**Status:** Implemented for **Study Buddy** (by **DD oodle**) — Three-Primary-Colour Tokens, Light/Dark/System Theme Engine, 6 WCAG 2.2 AA Presets, Custom Theme Editor (`/theme`), 7-State Status-Reactive SVG Logo & 3-Level Skeletons, and Accessible Custom Overlays/Shell (`P1-01`–`P2-01B`)  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part II §4–§11, Appendix A) & [`../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md`](../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md)  
**Companion Outlines:** [`RESPONSIVE_RULES.md`](RESPONSIVE_RULES.md), [`MOTION_AND_LOADING.md`](MOTION_AND_LOADING.md), [`ACCESSIBILITY.md`](ACCESSIBILITY.md)

## 1. Visual & Brand Identity Architecture

### 1.1 Three Configurable Primary Brand Channels
The design system exposes **exactly three configurable brand-colour channels**, strictly separated from neutral surfaces/text and semantic status colours:

1. **Primary / Brand (`--color-brand-primary`):** main identity colour for primary actions, active navigation, key focus emphasis, and logo accents.
2. **Secondary / Support (`--color-brand-secondary`):** complementary identity colour for supporting actions, secondary navigation, and selected visualisations.
3. **Accent / Highlight (`--color-brand-accent`):** restrained highlight colour for active indicators, priority callouts, and key contextual emphasis.

Each channel automatically derives three accessible companion tokens in [`../../src/lib/theme/presets.ts`](../../src/lib/theme/presets.ts):
- `--color-brand-{primary|secondary|accent}-fg`: highest-contrast on-brand foreground (`#FFFFFF` or `#020617`, `>= 4.5:1` for all presets).
- `--color-brand-{primary|secondary|accent}-ink`: hue-matched ink derived per surface lightness so inline brand text/links always achieve `>= 4.5:1` in both light and dark modes.
- `--color-brand-{primary|secondary|accent}-subtle`: surface-blended subtle tint for active/selected containers.

Components **must** consume semantic CSS variables rather than hard-coded brand hex values.

### 1.2 Theme Modes & Six WCAG 2.2 AA Curated Presets
- **Modes:** `light`, `dark`, and `system` (default `system`, `Study Classic`). Pre-hydration bootstrap script (`buildThemePreHydrationScript()`) sets `.dark`, `data-theme`, `colorScheme`, and `--color-brand-*` before first paint to prevent FOUC/flash.
- **Curated Presets** (verified via automated unit tests in both light and dark modes):

| Preset ID | Name | Primary | Secondary | Accent | Recommended Mode |
|---|---|---|---|---|---|
| `study-classic` | Study Classic | `#3461C2` | `#0F7B71` | `#AF5409` | `light` |
| `deep-focus` | Deep Focus | `#3E6DD4` | `#3B6F8C` | `#AA560C` | `dark` |
| `ocean` | Ocean | `#1174A8` | `#0F7B71` | `#5D54E6` | `light` |
| `forest` | Forest | `#1E7D44` | `#367A59` | `#A8570A` | `light` |
| `sunrise` | Sunrise | `#C44816` | `#BF2869` | `#AF5409` | `light` |
| `monochrome-accent` | Monochrome Accent | `#5D697A` | `#677385` | `#3461C2` | `light` |

### 1.3 Custom Theme Editor & ADR-0005 JSON Export/Import (`/theme`)
- Implemented in [`../../src/components/theme/ThemeEditorWorkbench.tsx`](../../src/components/theme/ThemeEditorWorkbench.tsx) and [`../../src/components/theme/ThemePreviewCanvas.tsx`](../../src/components/theme/ThemePreviewCanvas.tsx).
- Exposes all three primary brand pickers (native colour input + validated 6-digit `#RRGGBB` HEX input + live RGB/HSL readouts).
- Live Light/Dark preview stage covering navigation, primary/secondary/accent/focused/disabled buttons, card typography/links, non-hue-only status indicators (icon + text), and a token-driven SVG bar chart.
- Real-time **WCAG 2.2 AA** contrast audit against active light/dark surfaces with explicit contrast warnings and one-click accessible lightness suggestions (`suggestAccessibleChannelColor()`).
- Draft-before-apply workflow (`Apply Theme`, `Discard Draft`, `Reset Default`) and strict Zod-validated `ADR-0005` `schemaVersion: 1` JSON export (`studybuddy-theme.json`) and import (stored locally under `asb.theme.v1`; backend account sync wires in Phase 2/3).

### 1.4 Finalised Semantic CSS Token Categories (`src/app/globals.css`)
- **Brand:** `--color-brand-{primary|secondary|accent}`, `-fg`, `-ink`, `-subtle`.
- **Surfaces & Text:** `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-overlay`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-divider`.
- **Semantic Status:** `--color-{success|warning|danger|info}` plus `-fg`, `-subtle`, `-ink` pairs (always paired with non-colour icons/labels).
- **Interaction States:** `--color-focus`, `--color-selection`, `--color-disabled`, `--color-disabled-text`.
- **Typography, Radius, Elevation, Touch & Z-Index:** `--font-sans`, `--font-mono`, `--radius-{sm|md|lg}`, `--shadow-{sm|md|overlay}`, `--touch-target-min` (`2.75rem` / `44px`), `--z-{base|sticky|dropdown|overlay|toast}`, and global `@media (prefers-reduced-motion: reduce)` handling.

## 2. Responsive Matrix & Fluid Layout Standards

Full rules in [`RESPONSIVE_RULES.md`](RESPONSIVE_RULES.md). Every layout is mobile-first, content-driven, and validated across narrow phones (~320–360px), standard/large phones (portrait & landscape), tablets (portrait & landscape), compact laptops, wide desktops, and up to 200% browser zoom with zero accidental horizontal overflow and >=44px touch targets.

## 3. Status-Reactive Brand SVG Logo & 3-Level Loading / State Hierarchy (`P1-03` + `P2-01B`)

Full rules in [`MOTION_AND_LOADING.md`](MOTION_AND_LOADING.md). Per `CHG-001` (`2026-11-28`), the webapp brand is **Study Buddy** under parent brand **DD oodle** (`by DD oodle`), using a token-driven 7-state status-reactive SVG mark (`idle`, `loading`, `syncing`, `success`, `warning`, `error`, `offline`) with `prefers-reduced-motion` static preservation, a 3-level loading hierarchy (app bootstrap, route/workspace loading, content-shaped skeletons), and unified empty/error/denied/offline state surfaces.

## 4. Route-Level Isolation vs Server-Side Security

- Public routes `(public)` (`/` and `/theme`) and protected workspace route groups (`(app)`, `(institution)`, `(creator)`, `(admin)`) remain strictly code-split and boundary-enforced per `ADR-0002` and `ADR-0006`.
- Code splitting and hidden navigation are **UX and performance optimizations only — never security controls**. Every server boundary verifies authentication, role, and tenant scope on the server.

## 5. Accessible Custom Controls & Native Scrolling Policy (`P1-04`)

Full rules in [`ACCESSIBILITY.md`](ACCESSIBILITY.md). Custom-styled accessible overlays, form controls, keyboard focus trapping/restoration, and CSS-styled native scroll containers are scheduled for `P1-04`.

## 6. Phase 1 Acceptance Gate

All design-system deliverables in `P1-01`–`P1-05` are verified against **Master Blueprint Appendix A** with recorded evidence in [`../progress/TEST_EVIDENCE.md`](../progress/TEST_EVIDENCE.md).
