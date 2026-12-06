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

---

## `P22-04` Institutions, Assignments, Live, Developer Platform, Integrations, Ops & Account Redesign QA (2026-12-06)

### 1. Summary

Real-browser visual and functional QA passed across all 7 redesigned routes (`/app/institutions`, `/app/assignments`, `/app/live`, `/app/developers`, `/app/integrations`, `/app/platform-ops`, `/app/account`) across 5 Demo Mode personas (**Rohan Mehta**, **Dr. Kavita Rao**, **Nikhil Joshi**, **Aarav Kapoor**, **Maya Sen**) in Desktop (`1440x900`), intermediate widths (`1024x900`, `920x900`), and Mobile Portrait (`390x844`), across Light and Dark themes, with `0` console/React hydration errors, `0` failed HTTP responses (`>= 400`), and `0px` horizontal overflow (`html` bounding-box width stayed within viewport width across all routes).

### 2. Route-by-Route Interactive & Layout Checks

| Route & Persona | Key Checks Verified in Real Browser | Status |
|---|---|---|
| `/app/institutions` (`Rohan Mehta`) | `WorkspacePageHeader` ("Institutions, Roles & Cohorts"), 4 `MetricStatTile`s (`Institutions`, `Active Roles`, `Cohorts`, `Notices`), Personal vs. Institutional Boundary callout, `New Institution` `ActionDrawerForm` (`448x900` desktop, `390.4x560.4` mobile bottom sheet) + `Escape` dismissal, single native `<Select>` arrow (`parentSvgCount: 0`), and post-fix readable `<h1>` width across `1440x900`, `1024x900`, `920x900`, and `390x844`. | PASS |
| `/app/assignments` (`Dr. Kavita Rao`) | 4 `MetricStatTile`s (`Active Assignments`, `Submitted`, `Evaluated`, `Pending Review`), `Personal Schedule Protected` badge, deterministic UTC due timestamps (`2026-12-08 13:14 UTC`, `2026-12-12 13:14 UTC`), filter `<Select>` controls, and responsive `390x844` layout (`0px` overflow). | PASS |
| `/app/live` (`Dr. Kavita Rao`) | 4 `MetricStatTile`s (`Live Now`, `Upcoming`, `Recorded`, `Attendance Records`), `ADR-0012` provider boundary banner, `Schedule Live Session` drawer opened & dismissed via `Escape` on desktop and mobile (`390x844`), and clean filter bar (`0px` overflow). | PASS |
| `/app/developers` (`Nikhil Joshi`) | `WorkspacePageHeader` ("Developer Platform & Public REST API v1"), `Register App` drawer (`448x900` desktop, `390.4x717.4` mobile) + `Escape` dismissal, `Usage, Rate Limits & Sandbox Explorer` tab Monthly API Quota `MasteryBar` (`3% · 1,420 / 50,000 requests`), and clean header wrapping. | PASS |
| `/app/integrations` (`Nikhil Joshi`) | 4 KPI `MetricStatTile`s (`Ecosystem Partners`, `SSO Links`, `Active Pilot Consents`, `Scoped Reports`), `Register Partner` and `Link Partner SSO` drawers opened & dismissed cleanly via `Escape` across Light/Dark `1440x900` and `390x844` (`0px` overflow). | PASS |
| `/app/platform-ops` (`Aarav Kapoor`) | `WorkspacePageHeader` with `Runtime: demo` & `ADR-0013` badges, Readiness Hero `ProgressRing` (`75%`, `Release Gates`, `3/4 pass`) + unclipped `CONDITIONAL GO — Staged Rollout Only` badge on desktop (`1440x900`) and mobile (`390x844`), `Feature Flag / Kill Switch` drawer + `Escape` dismissal, `Operator Governance` `MasteryBar` SLO targets, and 6 single-arrow `<Select>` controls (`parentSvgCount: 0`). | PASS |
| `/app/account` (`Maya Sen`) | `WorkspacePageHeader` ("Account & Security"), 3 `MetricStatTile`s (`Account Scope`, `Active Roles`, `Institution Links`), Theme Sync swatches (`--color-brand-primary/secondary/accent`), Active Roles summary, Session Security (`Sign out current session`, `Revoke all devices`), Guardian Supervision (`DISABLED (Pending Legal Gate — ADR-0008)`), and single-arrow `Preferred locale` & `Time zone` `<Select>` fields on `390x844`. | PASS |

### 3. Post-QA Fixes Applied & Re-Verified

1. **Duplicate `<Select>` Chevron Fix (`src/components/ui/FormControls.tsx`):** Removed the redundant Lucide `<ChevronDown />` overlay and `appearance-none` overrides that caused WebView/Chromium `<select>` controls to render a duplicate native triangle next to the custom SVG chevron; verified `<select>` elements render `1` clean native arrow (`parentSvgCount: 0`) across `/app/institutions`, `/app/platform-ops`, and `/app/account`.
2. **Verdict Badge Wrapping (`src/components/workspace/PlatformOpsWorkspaceView.tsx`):** Replaced `whitespace-nowrap` with `max-w-full whitespace-normal text-left leading-snug` on `StatusBadge` and widened the Readiness Hero card to `lg:col-span-6`, eliminating clipping of `"CONDITIONAL GO — Staged Rollout Only"` on `1440x900` and `390x844`.
3. **Header Action Wrapping (`src/components/workspace/WorkspaceChrome.tsx`):** Switched `WorkspacePageHeader` horizontal breakpoint from `sm:flex-row` to `xl:flex-row`, added `flex-1` on the heading block, and allowed action buttons to wrap (`xl:max-w-[54%] xl:justify-end`) without `shrink-0`, fixing `<h1>` squishing at `920px–1024px` widths.

---

## `P22-05` Multi-Breakpoint Visual, Theme & Accessibility Sweep (2026-12-06)

### 1. Summary

Completed the Phase 22 cross-workspace visual, theme, multi-breakpoint, multi-role, and accessibility sweep against `http://localhost:3000` (Demo Mode enabled, zero console errors, zero React hydration warnings, zero HTTP `>= 400` responses, and `0px` horizontal document overflow across `1440x900`, `768x1024`, `390x844`, and `844x390`).

### 2. Sweep Matrix Results

- **`P22-02` Micro-Polish Re-Verification (`Maya Sen`):**
  - `/app` & `/app/planner`: Action buttons with `<Plus />` SVG icons (`Quick Note / Bookmark`, `Add Goal`, `New Study Plan`, `Add Task`) render cleanly without duplicate `"+ "` text prefixes; Today Hub KPI tile shows accurate singular/plural grammar (`"1 note · 1 bookmark"` on Maya Sen; `"0 notes · 0 bookmarks"` on Sunita Verma).
  - `/app/imports`: `Artifact kind (optional)` and `Idempotency key (optional)` align cleanly on a single baseline (`y=522.46, h=20` at `1440x900`).
- **Four-Viewport & Seven-Persona Coverage:**
  - **Desktop (`1440x900` Light & Dark):** `html`/`body` width `1424.8px` (`0px` overflow) across `Maya Sen` (`/app`, `/app/planner`, `/app/progress`, `/app/imports`, `/app/discover`), `Dr. Kavita Rao` (`/app/exams`, `/app/results`), `Devika Nair` (`/app/creator`), `Nikhil Joshi` (`/app/developers`), `Aarav Kapoor` (`/app/platform-ops`), and `Sunita Verma` (`/app`, `/app/notes`).
  - **Tablet Portrait (`768x1024` Light & Dark):** `752.8px` (`0px` overflow) across `Maya Sen`, `Dr. Kavita Rao` (`/app/assignments`), `Rohan Mehta` (`/app/institutions`), and `Sunita Verma` (`/app`); desktop sidebar collapses cleanly into the slide-over `Workspaces` drawer and `WorkspacePageHeader` wraps cleanly.
  - **Phone Portrait (`390x844` Light & Dark):** `375.2px` (`0px` overflow) across `Maya Sen`, `Devika Nair` (`/app/creator/payouts`), `Rohan Mehta`, `Aarav Kapoor`, and `Sunita Verma`; `DemoModeBar` (`48.8px`) + Topbar (`56.8px`) + `Mobile quick navigation` (`56.8px`) stack cleanly with `ActionDrawerForm` bottom sheet (`390.4x588`). Scrollable tablists on multi-tab screens swipe horizontally inside their own bounded container without causing page overflow.
  - **Phone Landscape (`844x390`):** `828.8px` (`0px` overflow) across `Maya Sen` (`/app`) and `Nikhil Joshi` (`/app/integrations`); `227.6px` (`58.4%`) usable vertical height between sticky header chrome and bottom quick-bar.
- **Guardian Privacy Boundary (`Sunita Verma`):** Confirmed `/app` displays `Arjun — Wave Optics Derivation Sheet Due (Institutional)` and active `ADR-0008` supervision context, while `/app/notes` and Today Hub personal metrics (`0 notes · 0 bookmarks`) expose zero private notes belonging to `Arjun Verma`.
- **Keyboard, Focus & Reduced-Motion Checks:**
  - `.sb-skip-link` (`"Skip to main content"`, `164.2x41px`) becomes visible on `Tab` focus (at Tab #4 when `DemoModeBar` precedes `AppShell`; Tab #1 otherwise) and moves focus into `#main-content` (`tabindex="-1"`) on `Enter`.
  - `Control+k` opens `CommandPalette` (`role="dialog"`, `aria-modal="true"`) with focus inside `role="combobox"`, `ArrowDown`/`ArrowUp` moves `aria-activedescendant`, `Enter` navigates (`/app/planner`), and `Escape` closes & restores focus to `"Open quick navigation and commands"`.
  - Opening `"Quick Note / Bookmark"` (`ActionDrawerForm`) and pressing `Escape` closes the drawer and restores focus cleanly to the trigger button.
  - `prefers-reduced-motion` media emulation was unavailable in headless WebView (`page.emulateMedia` unsupported); verified static `StudyBuddyLogo` (`data-animated="false"` default), `ProgressRing` `motion-reduce:` utilities, and `globals.css` reduced-motion rules.

### 3. Sweep Fix Applied & Re-Verified

- **`CommandPalette` Phone Landscape (`844x390`) Vertical Fit (`src/components/layout/CommandPalette.tsx`):** Initially the `CommandPalette` dialog (`y=80, h=318.125`) extended `8.125px` past the `390px` viewport height. Updated container top/bottom spacing (`[@media(max-height:520px)]:py-2`) and constrained panel height (`max-h-[calc(100dvh-1.5rem)] [@media(max-height:520px)]:max-h-[calc(100dvh-1rem)] flex-col`) with `min-h-0 flex-1` on `[role="listbox"]`. Re-verified at `844x390`: `[role="dialog"]` measures `y=8, height=318.125, bottom=326.125 <= 390` (`63.875px` clearance), `ArrowDown` scrolls through `[role="listbox"]` cleanly to `Results & Rankings`, and `Escape` closes and restores focus (`0` console/HTTP errors).
