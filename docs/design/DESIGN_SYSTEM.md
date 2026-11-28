# Design System — Initial Specification Outline

**Version:** 0.2.0  
**Status:** Draft outline (Phase 0) — Tokens and component primitives implemented in Phase 1 (`P1-03`–`P1-07`)  
**Baseline:** 28 November 2026  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part II §4–§11, Appendix A)  
**Companion Outlines:** [`RESPONSIVE_RULES.md`](RESPONSIVE_RULES.md), [`MOTION_AND_LOADING.md`](MOTION_AND_LOADING.md), [`ACCESSIBILITY.md`](ACCESSIBILITY.md)

## 1. Visual & Brand Identity Architecture

### 1.1 Three Configurable Primary Brand Channels
The design system exposes **exactly three configurable brand-colour channels**, strictly separated from neutral surfaces/text and semantic status colours:

1. **Primary / Brand (`--color-brand-primary`):** main identity colour for primary actions, active navigation, key focus emphasis, and logo accents.
2. **Secondary / Support (`--color-brand-secondary`):** complementary identity colour for supporting actions, secondary navigation, and selected visualisations.
3. **Accent / Highlight (`--color-brand-accent`):** restrained highlight colour for active indicators, badges, and key contextual emphasis.

Components **must** consume semantic design tokens rather than scattered hard-coded hex values.

### 1.2 Theme Modes, Curated Presets & Custom Editor
- **Modes:** Light, Dark, and System preference (persisted per ADR-0005 without unstyled flash or naive colour inversion).
- **Curated Presets (initial directions):**
  - `Study Classic` — calm, focused, balanced.
  - `Deep Focus` — dark, low-glare, restrained accent.
  - `Ocean` — cool and analytical.
  - `Forest` — calm and grounded.
  - `Sunrise` — warm, energetic highlight.
  - `Monochrome Accent` — restrained neutrals with a strong primary brand channel.
- **Custom Theme Editor Requirements:**
  - Exposes all three primary brand pickers (visual colour picker + validated HEX input; optional RGB/HSL readouts).
  - Live preview across buttons, text, cards, navigation, focus rings, statuses, and sample charts in both light and dark modes.
  - Real-time **WCAG 2.2 AA** contrast validation, explicit contrast warnings, and automatic accessible foreground colour suggestions.
  - Draft preview before applying, one-click restore to preset/default, and validated theme export/import.

### 1.3 Semantic Token Categories (To Finalise in `P1-03`)
- **Brand:** `--color-brand-primary`, `--color-brand-secondary`, `--color-brand-accent` (plus accessible foreground pairs).
- **Surfaces & Text:** `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-overlay`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-divider`.
- **Semantic Status:** `--color-success`, `--color-warning`, `--color-danger`, `--color-info` (always paired with non-colour cues such as icons/labels).
- **Interaction States:** `--color-focus`, `--color-selection`, `--color-disabled`.
- **Typography, Spacing, Radius, Elevation & Z-Index:** compact, legible sans-serif scale (heading/body/label/caption), fluid density spacing, subtle elevation, and documented overlay z-index tiers.

## 2. Responsive Matrix & Fluid Layout Standards

Full rules in [`RESPONSIVE_RULES.md`](RESPONSIVE_RULES.md). Every layout is mobile-first, content-driven, and validated across:

| Target Class | Orientation / Scenario | Key Requirements |
|---|---|---|
| **Small Phones** | Narrow portrait (~320–360 CSS px) | Zero accidental horizontal overflow; compact spacing; overflow menus/bottom sheets preserve all key actions |
| **Standard & Large Phones** | Portrait & Landscape | Landscape must remain usable (do not assume tall narrow viewports); safe-area insets for notches/home bars |
| **Small & Large Tablets** | Portrait & Landscape | Adaptive multi-column / side-drawer transitions based on available container width |
| **Compact Laptop & Wide Desktop** | Standard & wide viewports | High useful information density without cramped text or excessive nested cards/borders |
| **Zoom & Text Scaling** | Browser zoom (up to 200%) & larger text | Pinch/browser zoom never disabled; controls never clipped; primary touch targets ~44–48 CSS px |

## 3. Animated SVG Logo & 3-Level Loading / State Hierarchy

Full rules in [`MOTION_AND_LOADING.md`](MOTION_AND_LOADING.md).

- **Branded SVG Logo:** Reusable vector mark with (a) static fallback, (b) lightweight CSS-animated loading variant using semantic theme tokens across light/dark modes, and (c) `prefers-reduced-motion` static/non-motion mode. Never animate continuously in routine study views where it distracts learners.
- **Three-Level Loading System:**
  1. **Whole-Application Bootstrap:** Branded full-viewport loading composition with animated SVG logo and calm progress treatment.
  2. **Route / Workspace Loading:** Compact branded transition or workspace skeleton while authorised route chunks and data resolve.
  3. **Component / Data Loading:** Content-shaped skeletons (cards, lists, calendars, forms, tables, question blocks) minimising layout shift.
- **Mandatory State Coverage:** Every route/panel defines initial loading, background refresh, empty, error with retry, permission-denied, and offline/poor-network states, paired with accessible status announcements and duplicate-submission protection.

## 4. Route-Level Isolation vs Server-Side Security

- Public routes and protected workspace route groups are strictly separated and code-split so public visitors do not download institutional, creator, parent, admin, or developer workspace bundles.
- Direct URL loads and page refreshes on protected routes return a safe loading, redirect, or permission-denied state without leaking protected data; post-sign-in return paths undergo open-redirect validation.
- **Critical Security Boundary:** Code splitting and hidden navigation are **UX and performance optimizations only — never security controls**. Every API route, Server Component data loader, Server Action, storage URL, and real-time subscription enforces authentication, authorization, workspace/tenant scope, and entitlements on the server.

## 5. Accessible Custom Controls & Native Scrolling Policy

Full rules in [`ACCESSIBILITY.md`](ACCESSIBILITY.md).

- **Custom-Styled Semantic Primitives:** Form controls (inputs, selects, date/time pickers, switches, checkboxes, radios, ranges), overlays (drawers on desktop reflowing to bottom sheets on phones, modals, popovers, dropdowns, command menus, collapsible sections, toasts) are visually cohesive and built on semantic HTML / accessible primitives—never unstyled browser defaults and never div-soup that strips keyboard/ARIA semantics.
- **Overlay Quality:** Explicit close/cancel paths, Escape key dismissal, modal focus trapping and focus restoration to invoking trigger, background scroll lock without breaking browser history, and confirmation/undo safeguards on destructive actions.
- **Scrolling & Sticky Policy:** Use native browser scrolling styled with CSS (never fragile JS scroll hijacking). Support touch, wheel, trackpad, and keyboard scrolling; avoid unnecessary nested scroll regions; ensure sticky headers/bars apply appropriate scroll offsets and safe-area padding so focused fields and anchor targets are never obscured.

## 6. Phase 1 Acceptance Gate

All design-system deliverables in `P1-03`–`P1-07` must pass the applicable sections of **Master Blueprint Appendix A** (Responsive & Layout, Design System, Loading & Motion, Protected Route Isolation, Custom Controls & Scroll) with documented evidence in `docs/progress/TEST_EVIDENCE.md`.
