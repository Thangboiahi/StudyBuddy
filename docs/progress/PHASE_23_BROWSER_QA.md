# Phase 23 Real-Browser Visual, Interaction & Multi-Viewport QA Log

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Milestone:** `P23-01` (Role-Based 60-Second Onboarding Wizard & Interactive Spotlight Product Tour Engine)  
**Target Server:** `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`, `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE="true"`)  
**Date:** 6 December 2026  
**Overall Result:** **PASS (All fixes verified across 4 viewports, Light & Dark modes, keyboard shortcuts, and multi-persona isolation)**

## 1. Console, Hydration & Network Integrity

- **Console errors:** `0`
- **React hydration warnings:** `0` (verified strict client hydration via `useSyncExternalStore`)
- **Unexpected HTTP `>= 400` responses:** `0` across `/app`, `/app/planner`, `/app/progress`, `/app/prompt-studio`, and `/app/assignments`

## 2. Functional & Multi-Role Checks

| Scenario | Route(s) & Persona | Outcome | Notes |
|---|---|---|---|
| Dismissible Welcome & Quick Setup Strip | `/app` (`Maya Sen`) | **PASS** | Rendered cleanly below `WorkspacePageHeader` with `Start 60-Second Setup`, `Take Workspace Tour`, and `Dismiss`; hidden permanently once wizard completed and restored cleanly via `Guide -> Reset Tour Progress`. |
| Role-Based 3-Step `OnboardingWizardModal` | `/app` (`Maya Sen` & `Dr. Kavita Rao`) | **PASS** | `Maya Sen` auto-selected `Competitive Exam Prep` (`Recommended` badge); stepped through Step 1 -> Step 2 (3 starter paths) -> Step 3 (`Start Interactive Guided Tour` / `Enter Workspace`); `Dr. Kavita Rao` auto-selected `Teaching & Cohort Delivery` (`Recommended` badge) without inheriting Maya's completion state (bidirectional isolation). |
| Interactive `today_hub` Spotlight Tour | `/app` (`Maya Sen`) | **PASS** | Spotlight ring highlighted `workspace-nav`; stepped `Next -> Back -> Next` through all 5 steps (`Step 1 of 5` .. `Step 5 of 5`); closed cleanly via `Escape`. |
| Topbar `Guide` Menu Tours | `/app/planner`, `/app/progress`, `/app/prompt-studio` | **PASS** | Launched `Study Planner Tour · Step 1 of 4`, `Assessments & Mastery Tour · Step 1 of 4`, and `Prompt Studio Tour · Step 1 of 4` cleanly with accurate spotlight rings and zero clipping. |
| `CommandPalette` (`Ctrl+K`) Onboarding Launch | `/app/planner` & `/app` | **PASS (after fix)** | Initial QA caught `Enter` closing `CommandPalette` before opening `OnboardingWizardModal`, plus a hardcoded `"4-step"` count in Step 3 copy. Fixed `activateEntry` dispatch + `initialFocusRef={bodyFocusRef}` in `CommandPalette.tsx` / `OnboardingWizardModal.tsx` and dynamic `{activeTourStepCount}-step` readout; re-verified `Ctrl+K -> "wizard" -> Enter` opens the wizard on both routes (`5-step` on `/app`, `4-step` on `/app/planner`). |

## 3. Four-Viewport Light & Dark Bounding-Box Verification (`0px` Horizontal Overflow)

| Viewport & Theme | Surface Verified | Observed Geometry & Containment | Overflow |
|---|---|---|---|
| Desktop Light (`1440x900`) | `OnboardingWizardModal` & `SpotlightTour` (Steps 1–5) | Wizard `top=45, left=384, right=1056, bottom=855`; Tour Step 1 `top=311, left=276, right=660, bottom=685`; Steps 2–5 clamped inside `[12..1428, 12..888]` | `0px` |
| Tablet Dark (`768x1024`) | Welcome Strip, `OnboardingWizardModal` & `SpotlightTour` | Welcome Strip `top=360, bottom=495.6`; Wizard `top=51.2, left=48, right=720, bottom=972.8`; Tour Step 1 `top=573, left=190, right=574, bottom=947` | `0px` |
| Phone Portrait Dark (`390x844`) | Welcome Strip, `OnboardingWizardModal` & Centered `SpotlightTour` | Welcome Strip `top=453.6, bottom=697.2`; Wizard `top=42.2, left=16, right=374.4, bottom=801.8`; Centered Tour `top=229, left=12, right=378, bottom=615.5` | `0px` |
| Phone Landscape Dark (`844x390`) | Welcome Strip, Scrollable `OnboardingWizardModal` & Centered `SpotlightTour` | Welcome Strip `top=188, bottom=323.6`; Wizard `top=8, left=86, right=758, bottom=382.4` (clean internal `.sb-scroll-surface`); Centered Tour `top=12, left=230, right=614, bottom=378` (`>= 12px` inset) | `0px` |

---

## 4. `P23-02` Real-Browser Contextual Guide Drawer & `/app/help` Hub QA (`2026-12-07`)

**Scope:** `ContextualGuideDrawer`, `OnboardingGuideMenu`, `CommandPalette` (`"page guide"`), and `/app/help` (`HelpCenterView` Tutorials search/filter, `?article=<slug>` Guide Reader `Download .md`/`Print Guide`, `Sample Templates (4)` Copy/Download/workspace links, `Keyboard Shortcuts`, Light & Dark themes across Desktop `1440x900` and Mobile Portrait `390x844` as `Maya Sen`).

- **Console errors:** `0`
- **React hydration warnings:** `0`
- **Unexpected HTTP `>= 400` responses:** `0`

| Scenario | Route(s) & Viewport | Outcome | Notes |
|---|---|---|---|
| Guide Menu -> `ContextualGuideDrawer` -> Related Guide `<Link>` | `/app/planner` -> `/app/help?article=living-study-planner-and-error-notebook` (`1440x900` Light) | **PASS (after fix)** | Initial run found synchronous `onClose()` inside `<Link onClick>` aborted Next `<Link>` transition before navigation, and Windows WebView desktop right-edge coordinate hit Command Palette once. Deferred `<Link>` close (`window.setTimeout(..., 0)`) and stabilized `CommandPalette` focus-restore; re-verification confirmed topbar `Guide` pointer click opened 5-item menu cleanly, `"Page Guide (This Screen)"` opened `ContextualGuideDrawer` (`448x900`), and clicking `"Living Study Planner, Source Updates & Error Notebook Loop"` navigated directly to `/app/help?article=living-study-planner-and-error-notebook` with Guide Reader auto-opened (`Download .md` & `Print Guide` visible). |
| Guide Search, Category Filter & Reader Controls | `/app/help` (`1440x900` Light & Dark) | **PASS** | `WorkspacePageHeader`, Quick Launch metrics (`8` guides, `4` templates, `4` tours, `0 Credits`), 4 tour replay links, `"JSON"` search (`Showing 3 of 8 Blueprint guides`), `"Reset filters"` (`8 of 8`), and Guide Reader drawer (`672x900`, `x=768`) all verified. |
| Sample Templates & Keyboard Shortcuts Tabs | `/app/help` (`1440x900` Light & Dark) | **PASS** | All 4 template cards (`JSON v1.0.0`, `Question Batch JSON`, `0-Credit Prompt`) rendered with links to `/app/imports`, `/app/question-bank`, and `/app/prompt-studio`; `"Copy Template"` displayed `"Copied"` + status banner (`Copied "Sample Syllabus JSON (Class 12 Physics Core)" to clipboard.`); Shortcuts table & Theme/Account cards rendered cleanly. |
| `Ctrl+K` -> `"page guide"` -> `Enter` -> `Escape` | `/app/help` (`1440x900` Light) | **PASS (after fix)** | Initial QA caught `"Start Guided Page Tour"` outranking `"Open Contextual Page Guide"` and synchronous `paletteTriggerRef.focus()` re-opening Command Palette. Prioritized label substring matches in `filterCommandEntries` and used `skipFocusRestoreRef` + `requestAnimationFrame` in `CommandPalette.tsx`; re-verified `"Open Contextual Page Guide"` selected at index `0`, pressing `Enter` without `ArrowDown` left `1` dialog (`ContextualGuideDrawer`) with `0` Command Palette dialogs open, and `Escape` closed cleanly (`0` dialogs). |
| Mobile Portrait Dark Bottom Sheets & Code Previews | `/app/help` (`390x844` Dark) | **PASS** | Single-column guide cards (`html` width `375.2px`), internal scrolling `<pre>` (`301.6x224px`), bottom-sheet `ContextualGuideDrawer` (`rounded-t-2xl`, `390.4x717.4` at `y=126.6`), and Guide Reader drawer (`Download .md`, `Print Guide`, `Close Guide`) all rendered with `0px` horizontal overflow. |
