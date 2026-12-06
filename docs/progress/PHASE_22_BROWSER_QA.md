# Phase 22 — Real-Browser Workspace UX & AppShell QA (`P22-01`–`P22-02`)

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

---

## `P22-02` Core Daily Learner Loop Redesign QA (2026-12-06)

### 1. Summary

Real-browser visual and functional QA (`Maya Sen`, Demo Mode) passed across all 7 redesigned daily learner routes (`/app`, `/app/planner`, `/app/progress`, `/app/syllabus`, `/app/resources`, `/app/prompt-studio`, `/app/imports`) in both Desktop (`1440x900`) and Mobile Portrait (`390x844`), across Light and Dark themes, with `0` console errors, `0` failed HTTP requests (`>= 400`), and `0px` horizontal overflow (`scrollWidth <= innerWidth` on all 7 routes at both viewports).

### 2. Route-by-Route Interactive & Layout Checks

| Route | Key Checks Verified in Real Browser | Status |
|---|---|---|
| `/app` (Today Hub) | `WorkspacePageHeader`, 4-column KPI strip (`ProgressRing` + 3 `MetricStatTile`s), asymmetric `lg:grid-cols-12` bento layout, Core Workspace Grid with `WorkspaceIcons`, Personal Notes & Bookmarks rail, and desktop side-drawer / mobile bottom-sheet `ActionDrawerForm` + `Escape` dismissal. | PASS |
| `/app/planner` | `ProgressRing` (Schedule Coverage) separated from Measured Mastery callout & `MetricStatTile`s; Source Plan Update banner (`Accept & merge` / `Keep my schedule`); `Schedule & Agenda`, `Error Notebook & Proposals`, and `External Calendar Sync` tabs; `+ Add Task` and `New Study Plan` `ActionDrawerForm`s. | PASS |
| `/app/progress` | Dual-Ring Diagnostic Hero comparing Self-Reported Schedule Coverage % vs Measured Assessment Mastery % with `Coverage–Mastery Gap` badge; `MasteryBar` visual bars with `70%` weak-topic threshold marker; interactive `Weak Topics Only` filter + `Reset filters`; `Sync Released Evaluation` & `Link Plan Activity` drawers. | PASS |
| `/app/syllabus` | Master–Detail split (`lg:grid-cols-12`), selectable syllabus cards with Principle 15 verification badges, indented Curriculum Hierarchy Tree (`Subject -> Unit -> Topic -> Subtopic -> Objectives`), and `New Syllabus` / `Create Version` drawers. | PASS |
| `/app/resources` | Streamlined single-row search/kind/visibility filter bar + `Reset filters`, responsive resource card grid with kind/visibility/access pills, and `Add Resource` / `Map to Topic` drawers. | PASS |
| `/app/prompt-studio` | `0 Study Buddy AI credits` badge, `Workflow Guides` drawer (`Print guide` & `Download .md`), 2-pane Studio Workbench generating live prompt preview, `Copy prompt`, `Download .txt`, and `/app/imports` staging link. | PASS |
| `/app/imports` | `3-Step Staging Bar` (`1. Supply JSON` -> `2. Validate Schema` -> `3. Approve Draft`), schema/kind controls, paste/`.json` file drop zone, and non-auto-publish/non-auto-schedule staging report. | PASS |

### 3. Post-QA Polish Fixes Applied

1. **Duplicate `+` Affordance Removal (`LearnerDashboardView`, `LearningPlannerView`, `SyllabusManagerView`, `ResourceLibraryView`):** Removed literal `+ ` text prefixes from primary/secondary buttons that already render `<Plus />` SVG icons.
2. **Import Centre Label Wrapping (`ImportCentreView`):** Shortened `Expected artifact kind (optional)` to `Artifact kind (optional)` so paired field labels align cleanly on one line alongside `Idempotency key (optional)`.
3. **Singular/Plural Grammar (`LearnerDashboardView`):** Fixed KPI tile captions to render singular `note` / `bookmark` when count is `1` and plural otherwise.
4. **Native Select Chevron Inspection (`FormControls.tsx`):** Verified `<Select>` already applies `appearance-none` so only one custom chevron renders.

---

## `P22-03` Assessments, Marketplace, Commerce & Creator Studio Redesign QA (2026-12-06)

### 1. Summary

Real-browser visual and functional QA passed across all 8 redesigned routes (`/app/exams`, `/app/results`, `/app/question-bank`, `/app/tests`, `/app/discover`, `/app/checkout`, `/app/creator`, `/app/creator/payouts`) across 3 Demo Mode personas (**Maya Sen**, **Dr. Kavita Rao**, **Devika Nair**) in Desktop (`1440x900`) and Mobile Portrait (`390x844`), across Light and Dark themes, with `0` console errors (after post-QA hydration fixes), `0` failed HTTP requests (`>= 400`), and `0px` horizontal overflow (`bodyWidth 1424.8 <= 1440`, `375.2 <= 390` on all 8 routes).

### 2. Route-by-Route Interactive & Layout Checks

| Route & Persona | Key Checks Verified in Real Browser | Status |
|---|---|---|
| `/app/exams` (`Maya Sen`) | `WorkspacePageHeader`, 3 `MetricStatTile`s (`Available Tests`, `In-Progress Attempts`, `Submitted Attempts`), filter bar, Integrity Rules accordion, sticky active-attempt countdown bar, and mobile `Question Palette` toggle (`aria-expanded` `false -> true`) with `0` horizontal overflow. | PASS |
| `/app/results` (`Maya Sen`) | `WorkspacePageHeader`, all 3 tabs (`My Scorecards & Analytics`, `Examiner Review & Release`, `Official Rankings`), `ProgressRing`, and `MasteryBar` bars; mobile tablist scrolls cleanly within container. | PASS |
| `/app/discover` (`Maya Sen`) | Commercial storefront grid, category/visibility filters, `Open Share Link` (`ActionDrawerForm`) and `Inspect & Reviews` drawers opened cleanly and dismissed via `Escape` on desktop (`1440x900`) and mobile bottom sheet (`390x844`). | PASS |
| `/app/checkout` (`Maya Sen`) | Prominent `ADR-0010` Payment Gateway banner, 4 KPI tiles separating entitlements vs metered AI credits, all 3 tabs, and `New Checkout Order` drawer opened & dismissed via `Escape`; post-QA UTC date fix eliminated initial hydration mismatch (`0` console errors). | PASS |
| `/app/question-bank` (`Dr. Kavita Rao`) | 3 KPI tiles, bank pills, filter bar, `New Question`, `New Bank`, and `Import JSON Draft (0 Credits)` `ActionDrawerForm` drawers opened and dismissed cleanly via `Escape` on desktop and mobile (`390x844`). | PASS |
| `/app/tests` (`Dr. Kavita Rao`) | Split workspace (`Your Tests` directory + `Sections & Rules`, `Immutable Snapshot History`, `Candidate-Safe Preview` tabs) and `New Test Draft` drawer opened & dismissed cleanly; post-QA UTC date fix eliminated initial hydration mismatch (`0` console errors). | PASS |
| `/app/creator` (`Devika Nair`) | Zero-PII KPI strip (`Published Listings: 3`, `Active Enrollments: 161`, `Average Rating: 4.90`, `Pending Invites: 0`), creator profile card, listing grid, `Owner Analytics (Zero PII)` tab, and `Publish Listing` + `Send Invite` drawers on desktop & mobile. | PASS |
| `/app/creator/payouts` (`Devika Nair`) | 4 payout KPI tiles matching settled `INR` currency (`Settled Payouts: ₹381.73` matching `1 historical disbursement(s)`), desktop `<table>` (`2` tables) vs mobile responsive cards (`0` visible tables on `390x844`), `Bundles & Coupons` / `Financial Reconciliation` tabs, and `Create Bundle` + `Settle Payout` drawers; post-QA UTC date fix eliminated initial hydration mismatch (`0` console errors). | PASS |

### 3. Post-QA Fixes Applied & Re-Verified

1. **Deterministic UTC Date Formatting (`commerceClientTypes.ts`, `TestBuilderView.tsx`, `CommerceCheckoutView.tsx`, `CreatorPayoutsView.tsx`):** Added deterministic UTC formatters (`formatUtcTimestamp`, `formatUtcDate`, ISO UTC slice) replacing client-locale `toLocaleString()` / `toLocaleDateString()` in initial SSR renders. Re-verified `/app/checkout`, `/app/tests`, and `/app/creator/payouts` in headless Chromium (`0` console errors across all routes).
2. **Payout Summary Currency Alignment (`src/app/(app)/app/creator/payouts/page.tsx`, `CreatorPayoutsView.tsx`):** Derived `defaultCurrency` from the creator's first payout record (`payouts[0]?.currencyCode ?? 'USD'`) when loading balance summary and reconciliation, and initialized `payoutCurrency` from `initialBalanceSummary?.currencyCode ?? initialPayouts[0]?.currencyCode ?? 'USD'`. Re-verified `/app/creator/payouts` shows `Settled Payouts: ₹381.73` matching `payout_devika_nov`.
