# Component Patterns — Overlays, Controls & Scroll Surfaces

**Project:** AI Study Buddy — Greenfield V1.0  
**Status:** Phase 1 Deliverable (`P1-04`, 2026-11-28)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part II, Appendix A), [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md), [`RESPONSIVE_RULES.md`](RESPONSIVE_RULES.md), [`ACCESSIBILITY.md`](ACCESSIBILITY.md)  
**Interactive QA Gallery:** [`/ui-preview`](../../src/app/%28public%29/ui-preview/page.tsx)

## 1. Z-Index Scale & Header Offset

Defined in [`src/app/globals.css`](../../src/app/globals.css) and referenced via CSS variables across all primitives:

| Token | Value | Layer Usage |
|---|---|---|
| `--z-base` | `0` | Standard document flow, tabs, inline cards |
| `--z-sticky` | `20` | Sticky app headers and contextual `StickyBar` toolbars |
| `--z-dropdown` | `30` | `Popover` and `DropdownMenu` panels |
| `--z-drawer` | `40` | `Drawer` side panels and mobile bottom sheets |
| `--z-modal` | `50` | `Modal` confirmation & focus-trapped dialogs |
| `--z-toast` | `60` | `ToastViewport`, `.sb-skip-link`, and `NetworkStatusBanner` |

`--header-height` defaults to `3.5rem` (`56px`) so `html { scroll-padding-top: calc(var(--header-height) + env(safe-area-inset-top, 0px) + 1rem); }` and `<StickyBar position="top">` align cleanly beneath sticky headers.

## 2. Overlay & Control Selection Matrix

| Primitive | Source | When to Use | Key Contract |
|---|---|---|---|
| `Button` | [`src/components/ui/Button.tsx`](../../src/components/ui/Button.tsx) | Primary, secondary, ghost, and danger actions | Defaults `type="button"`, `min-h-11`, disables + sets `aria-busy="true"` on `isLoading` |
| `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch` | [`src/components/ui/FormControls.tsx`](../../src/components/ui/FormControls.tsx) | All structured user data entry | Semantic native controls with `useId()`, `aria-describedby`, `aria-invalid`, and visible text/icon errors |
| `Tabs` | [`src/components/ui/Tabs.tsx`](../../src/components/ui/Tabs.tsx) | Switching between 2–5 peer views within a section | WAI-ARIA `tablist`/`tab`/`tabpanel`, horizontal arrow roving, horizontal scroll on narrow screens |
| `Collapsible` | [`src/components/ui/Collapsible.tsx`](../../src/components/ui/Collapsible.tsx) | Progressive disclosure of optional details | `aria-expanded` + `aria-controls` linking trigger button to `<div role="region">` |
| `Modal` | [`src/components/ui/Modal.tsx`](../../src/components/ui/Modal.tsx) | Focused confirmation or short blocking form | Focus trap, body scroll lock, `Escape` dismissal, focus restoration to trigger |
| `Drawer` | [`src/components/ui/Drawer.tsx`](../../src/components/ui/Drawer.tsx) | Navigation menus, filters, inspectors | Left/right side panel or `bottomSheetOnMobile` (`rounded-t-2xl`, `max-h-[85dvh]`, `.sb-safe-bottom`) |
| `Popover` | [`src/components/ui/Popover.tsx`](../../src/components/ui/Popover.tsx) | Contextual non-blocking tips or mini forms | `aria-haspopup="dialog"`, viewport-clamped `max-w-[calc(100vw-2rem)]`, `Escape` + outside click close |
| `DropdownMenu` | [`src/components/ui/DropdownMenu.tsx`](../../src/components/ui/DropdownMenu.tsx) | Compact action/navigation overflow menu | `role="menu"` / `role="menuitem"`, `ArrowUp`/`ArrowDown`/`Home`/`End` roving, destructive token styling |
| `ToastProvider` / `ToastViewport` | [`src/components/ui/Toast.tsx`](../../src/components/ui/Toast.tsx) | Transient or error feedback notifications | Mounted in `RootLayout`; non-colour icon + label; `danger` persists until dismissed |
| `AppShell` | [`src/components/layout/AppShell.tsx`](../../src/components/layout/AppShell.tsx) | Workspace layouts with navigation rail | Skip link, sticky header, collapsible desktop sidebar, mobile `Drawer` navigation |

## 3. Native Scroll & Sticky Policies

- Wrap wide data tables, code blocks, or bounded vertical lists in `<ScrollArea>` (`tabIndex={0}`, `role="region"`, `.sb-scroll-surface`) so native browser wheel, trackpad, touch, and keyboard scrolling work without triggering page-level horizontal overflow.
- Avoid deeply nested vertical scroll areas inside cards; reserve `.sb-scroll-surface` for explicit bounded regions (`Drawer`/`Modal` bodies, desktop sidebar `<aside>`, and `<ScrollArea>`).
- Never attach JavaScript wheel/touch listeners to override native scroll momentum or zoom.
