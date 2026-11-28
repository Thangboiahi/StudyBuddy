# Responsive Rules

**Project:** AI Study Buddy — Greenfield V1.0  
**Status:** Phase 1 Finalised (`P1-04`, 2026-11-28)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (Part II, Appendix A) & [`COMPONENT_PATTERNS.md`](COMPONENT_PATTERNS.md)

## 1. Breakpoint & Viewport Support Matrix

Every layout, navigation bar, control, and overlay must function across:

| Viewport Class | Target Width / Condition | Layout & Navigation Rules |
|---|---|---|
| Narrow phone portrait | `320px–374px` | Single-column flow, wrapping header action groups (`flex-wrap`), compact button labels, mobile `Drawer` navigation, bottom sheets (`bottomSheetOnMobile`) for contextual filters/pickers |
| Standard phone portrait & landscape | `375px–639px` | Adaptive card grids, safe-area inset spacing (`.sb-safe-top`, `.sb-safe-bottom`), viewport-clamped popovers/toasts (`max-w-[calc(100vw-2rem)]`) |
| Tablet portrait & landscape | `640px–1023px` | Two-column grids where content warrants it, side `Drawer` transitions, full header wordmark + action labels |
| Compact laptop & desktop | `1024px–1279px` | Persistent collapsible desktop sidebar (`AppShell`) with toggle button (`w-64` expanded / `w-20` collapsed), multi-column grids |
| Wide desktop & `200%` text zoom | `1280px+` & zoomed layouts | Bounded `max-w-5xl`–`max-w-7xl` readable containers, fluid `min-h-11` controls (never fixed pixel heights that clip enlarged text) |

## 2. Overflow, Touch & Safe-Area Invariants

1. **Zero Document Horizontal Overflow:** `body` uses `overflow-x-hidden`, grid/flex children use `min-w-0`, and wide tables or tab strips sit inside `<ScrollArea>` or `.sb-scroll-surface` containers rather than expanding the page width.
2. **44px Touch Target Floor:** All interactive buttons, links, switches, checkboxes, radio cards, close icons, and menu items use `min-h-11` (`2.75rem` / `44px`) minimum height (and `min-w-11` for icon-only buttons).
3. **Safe-Area & Virtual Keyboard Clearance:** Sticky headers apply `.sb-safe-top`, bottom sheets/sticky footers/toast viewports apply `.sb-safe-bottom`, and `Modal`/`Drawer` surfaces cap height with `dvh` units (`max-h-[90dvh]` / `max-h-[85dvh]`) rather than static `vh`.
4. **Sticky Offset Coordination:** Top `StickyBar` elements offset by `top-[var(--header-height)]` (`--z-sticky`) and `html` defines `scroll-padding-top: calc(var(--header-height) + env(safe-area-inset-top, 0px) + 1rem)` so anchor targets are never obscured.
