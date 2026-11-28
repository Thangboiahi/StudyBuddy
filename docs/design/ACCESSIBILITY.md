# Accessibility Standards

**Project:** AI Study Buddy — Greenfield V1.0  
**Status:** Phase 1 Finalised (`P1-04`, 2026-11-28)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part II, Appendix A) & [`COMPONENT_PATTERNS.md`](COMPONENT_PATTERNS.md)

## 1. Semantic HTML & Focus Visibility

- Build on native `<button>`, `<a href>`, `<input>`, `<textarea>`, `<select>`, `<fieldset>`/`<legend>`, `<nav>`, `<header>`, `<aside>`, and `<main>` landmarks rather than clickable `<div>`/`<span>` wrappers.
- Global `:focus-visible` uses a `2px` solid `--color-focus` outline with `2px` offset (`src/app/globals.css`). Never suppress focus outlines without replacing them with an equivalent high-contrast focus ring.
- Provide `.sb-skip-link` in [`PublicLayout`](../../src/app/%28public%29/layout.tsx) and [`AppShell`](../../src/components/layout/AppShell.tsx) linking directly to `#main-content`.

## 2. Keyboard & Screen-Reader Contracts

| Component | Required Roles & Attributes | Keyboard Behavior |
|---|---|---|
| `Input`, `Textarea`, `Select`, `Checkbox` | Explicit `<label htmlFor>`, `aria-describedby` for hint + error, `aria-invalid="true"`, `role="alert"` inline error | Native keyboard editing, selection, and form submission |
| `Switch` | `role="switch"`, `aria-checked`, `aria-labelledby`, visible `On`/`Off` text | `Enter` / `Space` toggles state |
| `Tabs` | `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`, `role="tabpanel"` | Roving `tabIndex`; `ArrowLeft`/`ArrowRight`/`Home`/`End` move focus & selection |
| `Collapsible` | `aria-expanded`, `aria-controls`, `<div role="region">` | `Enter` / `Space` expands or collapses region |
| `Modal` & `Drawer` | `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby` | Traps `Tab`/`Shift+Tab`, locks body scroll, closes on `Escape`, restores focus to invoking element |
| `Popover` | `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls` | Closes on outside pointer click or `Escape` (restoring trigger focus) |
| `DropdownMenu` | `aria-haspopup="menu"`, `role="menu"`, `role="menuitem"` | `ArrowUp`/`ArrowDown`/`Home`/`End` roving focus; `Escape` closes and restores trigger focus |
| `Toast` | `role="alert"` + `aria-live="assertive"` for errors; `role="status"` + `aria-live="polite"` otherwise | Non-focus-stealing announcements; errors persist until dismissed |
| `ScrollArea` | `role="region"`, `aria-label`, `tabIndex={0}` | Keyboard arrow/page scrolling works natively without JS interception |

## 3. Contrast, Non-Colour Status & Reduced Motion

- All brand presets and user themes are validated against WCAG 2.2 AA (`>= 4.5:1` normal text, `>= 3:1` UI/large text) in [`src/lib/theme/`](../../src/lib/theme/index.ts).
- Errors, warnings, success, and info states always pair `lucide-react` stroke icons (`aria-hidden="true"`) and text labels with semantic tokens—never hue alone.
- `@media (prefers-reduced-motion: reduce)` in [`src/app/globals.css`](../../src/app/globals.css) disables keyframe animations, shimmer overlays, and overlay transitions while keeping state visibility intact.
