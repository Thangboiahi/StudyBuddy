# Phase 22 — Real-Browser Workspace UX & AppShell QA (`P22-01`)

**Date:** 2026-12-06  
**Environment:** Local Next.js 15.5.29 Dev Server (`http://localhost:3000`) with `STUDY_BUDDY_DEMO_MODE="true"` and `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE="true"`  
**Viewports Tested:** Desktop (`1440x900`), Phone Portrait (`390x844`), and Phone Landscape (`844x390`) across Light and Dark themes

## 1. Summary

Real-browser visual and functional QA passed across `/app`, `/app/planner`, `/app/prompt-studio`, `/app/assignments`, `/creator`, `/app/creator`, and `/app/platform-ops` with `0` console errors, `0` failed HTTP requests (`>= 400`), and `0px` horizontal overflow across Desktop (`1440x900`), Phone Portrait (`390x844`), and Phone Landscape (`844x390`).

## 2. Desktop (`1440x900`) AppShell, Role-Adaptive Nav & Command Palette

| Check Area | Observed Behaviour | Status |
|---|---|---|
| Topbar & `DemoModeBar` Stacking | `DemoModeBar` (`48.8px` at `y=0`) stacks cleanly above the Workspace Topbar (`56.8px` at `y=49px`) with active breadcrumb (`My Learning / Learner Overview`), `Search workspaces... ⌘K`, theme toggle, and `Maya Sen` user pill. | PASS |
| Grouped Sidebar & Compact Rail | Expanded `256px` sidebar displays custom inline SVG icons (`0` emoji) and collapsible groups with item counts; collapsing enters `68px` Compact Rail and persists at `68px` across full reload of `/app/planner`. | PASS |
| Role-Adaptive Default Expansion | `Maya Sen` (`/app`) opens `My Learning`; `Dr. Kavita Rao` (`/app/assignments`) opens `My Learning`, `Assessments & Mastery`, and `Institution & Live`; `Devika Nair` (`/creator` & `/app/creator`) opens `Marketplace & Creator`; `Aarav Kapoor` (`/app/platform-ops`) opens `Platform & Account`. | PASS |
| Command Palette (`Ctrl+K`) | `Control+k` opens `role="dialog"` with 28 results; typing `"prompt"` highlights `Prompt Studio (0 Credits)`; `Enter` navigates to `/app/prompt-studio`; `Escape` closes and restores focus to trigger. | PASS |
| Light & Dark Theme Contrast | Verified crisp Light & Dark surface hierarchy, borders, active indicators, and text contrast across `/app`, `/app/prompt-studio`, `/app/assignments`, `/app/creator`, and `/app/platform-ops`. | PASS |

## 3. Phone Portrait (`390x844`) & Phone Landscape (`844x390`) Checks

- **Mobile Bottom Quick-Bar (`390x844`):** Fixed bottom quick-bar (`Today`, `Planner`, `Exams`, `Progress`, `More`, `height=56.8px`) renders cleanly with `pb-20` keeping scrolled main content unobstructed (`0px` horizontal overflow; `body` width `375.2px <= 390px`).
- **Grouped Mobile Drawer:** Tapping `More` opens the left-hand `Workspaces` Drawer showing all 5 grouped sections and closes via `Escape` / close button.
- **Responsive Polish Caught & Verified:**
  - Switched `< sm` Topbar brand to compact SVG mark so `"Study Buddy"` never clips on `390px` portrait.
  - Switched `md` (`844x390` landscape) Topbar breadcrumb to single `Learner Overview` label (`0` truncation, `body` width `828.8px <= 844px`).
  - Updated `ToastViewport` to `bottom-20 lg:bottom-4` so mobile notifications float `~23px` cleanly above the Mobile Bottom Quick-Bar (`y=672.4..764.0px` vs bar `y=787.2..844.0px`).
  - Inherited `userDisplayName` from `WorkspaceSessionNavProvider` when pages pass partial `sessionNav` so Desktop Topbar pill renders `Maya Sen` / active persona name.

## 4. Console & Network Hygiene

- **Console errors / hydration warnings:** `0` across all tested routes and viewports.
- **Failed HTTP requests (`>= 400`):** `0`.
