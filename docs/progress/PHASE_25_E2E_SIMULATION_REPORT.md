# Phase 25 — End-to-End Playwright Multi-Role Simulation Report (`P25-01`)

**Task ID:** `P25-01`  
**Phase:** Phase 25 — Multi-Role End-to-End Browser Simulation, Visual UX Audit & Production Launch ([`PHASE_25_E2E_SIMULATION_AND_LAUNCH.md`](../plans/PHASES/PHASE_25_E2E_SIMULATION_AND_LAUNCH.md))  
**Date:** `2026-12-07`  
**Status:** **COMPLETE** (`8 passed (5.5m)` after final code edit; `42/42` Vitest files / `438/438` tests passing; `52/52` static pages + dynamic routes production build passing)

## 1. Execution Summary & Harness Architecture

- **Playwright Config:** [`playwright.config.ts`](../../playwright.config.ts) targeting `tests/e2e` sequentially (`workers: 1`, `fullyParallel: false`) against a deterministic Demo Mode Next.js server (`STUDY_BUDDY_DEMO_MODE=true`, `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=true`, `ALLOW_DEMO_MODE_IN_PREVIEW=true`) probed via `/api/demo/status`.
- **Shared Session & Assertion Harness:** [`tests/e2e/helpers/demo-session.ts`](../../tests/e2e/helpers/demo-session.ts) provides `resetDemoState`, `switchDemoPersona` (with `waitUntil: 'load'` hydration readiness), `attachConsoleAndNetworkGuard` (zero console errors, uncaught pageerrors, or unexpected HTTP `>= 500` responses), `assertZeroHorizontalOverflow`, and `setThemeMode` (theme toggle click with `study-classic` storage fallback).
- **Vitest / ESLint / TypeScript Isolation:** [`vitest.config.mts`](../../vitest.config.mts) excludes `tests/e2e/**`, [`eslint.config.mjs`](../../eslint.config.mjs) ignores `playwright-report/**`, `test-results/**`, and `blob-report/**`, and [`.gitignore`](../../.gitignore) ignores `blob-report/`.

## 2. Automated Playwright Suite Matrix (`8/8 Passed`, `5.5m`)

| Test # | Spec File | Coverage & Verified Flows | Final Run Duration | Result |
|---|---|---|---|---|
| 1 | [`01-public-commercial-funnel.spec.ts`](../../tests/e2e/01-public-commercial-funnel.spec.ts) | Commercial routes (`/`, `/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour`), zero internal QA header links, Hero live preview tabs, 6-Role Explorer tabs, FAQ accordion, zero fabricated currency prices on `/pricing`, 5-step interactive tour, Light/Dark theme toggle, and 1-click Demo Launch into `/app` as `Maya Sen` | `55.9s` | **PASS** |
| 2 | [`02-learner-loop-onboarding-help-companion.spec.ts`](../../tests/e2e/02-learner-loop-onboarding-help-companion.spec.ts) | `Maya Sen` 60-Second Onboarding Wizard, Spotlight Tour, `/app/planner` `ActionDrawerForm`, `/app/progress` Coverage vs Mastery separation, `/app/syllabus`, `/app/resources`, `/app/prompt-studio` (`0 Credits`), `/app/imports`, Contextual Guide Drawer -> `/app/help?article=json-import-validation-and-staging`, Search `"JSON"`, Sample Templates, `Ctrl+K` Study Buddy Companion (`External Copilot 0 Credits` + `Integrated Tutor` metered `39 -> 38`, citations, `"Approval Required"` plan action card) | `41.1s` | **PASS** |
| 3 | [`03-cross-role-assessment-lockout-guardian.spec.ts`](../../tests/e2e/03-cross-role-assessment-lockout-guardian.spec.ts) | Teacher `Dr. Kavita Rao` (`/app/assignments`, `/app/question-bank`, `/app/tests`, `/app/results`), Student `Arjun Verma` RBAC boundaries (`/app/platform-ops` locked, `/admin` exact `Access denied for Platform Admin Workspace`), live Graded Exam Lockout on `/app/exams` (`10s` lobby countdown -> active attempt -> Companion `Graded examination lockout active` -> submission -> unlocked), Guardian `Sunita Verma` `/app` + Companion privacy boundary | `52.0s` | **PASS** |
| 4 | [`04-marketplace-live-dev-and-ops.spec.ts`](../../tests/e2e/04-marketplace-live-dev-and-ops.spec.ts) | Creator `Devika Nair` (`/creator`, `/app/creator`, `/app/creator/payouts` `INR`/`₹`), Buyer `Maya Sen` (`/app/discover` Paid/Free cards, `/app/checkout` `Payment Gateway Readiness Review`), Institution Admin `Rohan Mehta` (`/institution`, `/app/institutions`), Live Learning (`/app/live` `Dr. Kavita Rao` & `Maya Sen`), Developer `Nikhil Joshi` (`/app/developers`, `/app/integrations`), Platform Operator `Aarav Kapoor` (`/app/platform-ops` Readiness + `ai_assisted_bulk_import_auto_publish`) | `49.5s` | **PASS** |
| 5 | [`05-responsive-theme-and-a11y-sweep.spec.ts`](../../tests/e2e/05-responsive-theme-and-a11y-sweep.spec.ts) | **Desktop (`1440x900`)** — Light & Dark across `/`, `/pricing`, `/app`, `/app/planner`, `/app/exams`, `/app/discover`, `/app/help`, `/app/platform-ops`: `0px` horizontal overflow, skip-to-content focus (`#main-content`), `Cmd/Ctrl+K` & `Escape`, `DemoModeBar` non-overlap | `35.4s` | **PASS** |
| 6 | [`05-responsive-theme-and-a11y-sweep.spec.ts`](../../tests/e2e/05-responsive-theme-and-a11y-sweep.spec.ts) | **Tablet (`768x1024`)** — Same 8-route x 2-theme matrix (`0px` overflow, keyboard skip link, `Cmd/Ctrl+K`, sticky bar stacking) | `25.2s` | **PASS** |
| 7 | [`05-responsive-theme-and-a11y-sweep.spec.ts`](../../tests/e2e/05-responsive-theme-and-a11y-sweep.spec.ts) | **Phone Portrait (`390x844`)** — Same 8-route x 2-theme matrix + Mobile Bottom Quick-Bar stacking (`0px` overflow, skip link, `Cmd/Ctrl+K`) | `24.2s` | **PASS** |
| 8 | [`05-responsive-theme-and-a11y-sweep.spec.ts`](../../tests/e2e/05-responsive-theme-and-a11y-sweep.spec.ts) | **Phone Landscape (`844x390`)** — Same 8-route x 2-theme matrix (`0px` overflow, compact viewport header/drawer alignment, skip link, `Cmd/Ctrl+K`) | `23.9s` | **PASS** |

## 3. Personas Covered (`8/8`)

1. `Maya Sen` (Independent Learner & Marketplace Buyer)
2. `Arjun Verma` (Student — Institutional & Personal Learner + Exam Delivery)
3. `Dr. Kavita Rao` (Teacher / Instructor + Live Learning Host)
4. `Sunita Verma` (Guardian — Privacy-Isolated Oversight)
5. `Rohan Mehta` (Institution Admin)
6. `Devika Nair` (Creator & Publisher)
7. `Nikhil Joshi` (Third-Party Developer & DD-oodle Integration Admin)
8. `Aarav Kapoor` (Platform Operator)

## 4. Real Defects Uncovered & Fixed During Live Simulation

| # | Root Cause & File | Symptom Observed | Fix Applied & Verification |
|---|---|---|---|
| 1 | Unwrapped 64-char SHA-256 checksum string in [`PlatformOpsWorkspaceView.tsx`](../../src/components/workspace/PlatformOpsWorkspaceView.tsx) (`Data Lifecycle Jobs`) | On Phone Portrait `390x844`, `documentElement.scrollWidth` reached `476px > 390px` | Added `break-all` wrapping on the checksum span; verified `0px` horizontal overflow across all 4 viewports |
| 2 | Exhausted demo exam entitlement in [`src/server/demo/seeds/identity.ts`](../../src/server/demo/seeds/identity.ts) (`demo_ent_arjun_apex_midterm` had `usageLimit: 1, usageCount: 1` vs `test_apex_physics_midterm` `maxAttempts: 3`) | Student `Arjun Verma` saw `0 of 0 published snapshots available` on `/app/exams` | Updated `demo_ent_arjun_apex_midterm` to `usageLimit: 3` while preserving locked items (`test_devika_locked_premium`, `res_devika_locked_pack`) strictly ungranted; verified live `10s` countdown -> active attempt -> `423` Companion Lockout -> submit -> unlock |
| 3 | Side-by-side non-wrapping header flex rows on 4 Privacy & Data Residency cards in [`PlatformOpsWorkspaceView.tsx`](../../src/components/workspace/PlatformOpsWorkspaceView.tsx) caught during Phone Portrait (`390x844`) browser subagent visual spot-check (`9b6c3100-575b-4fa4-813f-90ad37675baa`) | Card headings (`Request Personal Data Export`, `Request Personal Data Erasure`, `Request Institution Records Archive`, `Regional Data Residency & Retention Policy`) squeezed into an `~88.78px` column beside `<StatusBadge>` | Converted all 4 headers to `flex flex-col items-start gap-2.5 sm:flex-row sm:items-start sm:justify-between` with `min-w-0 sm:flex-1` title containers; re-ran full build, Vitest (`438/438`), and Playwright (`8/8`) |

## 5. Post-`P25-01B` E2E Regression & Mobile Topbar Fixes (`P25-02B`)

Re-running the E2E suite on `main` after `P25-01B` removed `DemoModeBar` and added the topbar `SignOutButton` uncovered two regressions + one real mobile header overlap defect, all resolved and re-verified (`8/8` passing in `2.9m`, `448/448` Vitest passing, `52/52` static build passing):

- **Spec 03 Post-Submit Lockout Refresh Race ([`03-cross-role-assessment-lockout-guardian.spec.ts`](../../tests/e2e/03-cross-role-assessment-lockout-guardian.spec.ts)):** Re-opening the Companion drawer triggers [`CompanionProvider.tsx`](../../src/components/companion/CompanionProvider.tsx) to auto-fetch `GET /api/workspace/companion/context`. Spec 03 saw the pre-refresh disabled `Refresh Lockout Status` button briefly before the auto-fetch resolved and unmounted it, causing `click()` to retry until the `180s` test timeout. Replaced the racy button click with deterministic `page.waitForResponse` synchronization on `GET /api/workspace/companion/context` followed by asserting the Companion tablist is visible and the lockout status alert has `0` matches.
- **Spec 05 (`390x844`) Hydration Race + Topbar `Sign out` Mobile Overlap ([`SignOutButton.tsx`](../../src/components/auth/SignOutButton.tsx), [`05-responsive-theme-and-a11y-sweep.spec.ts`](../../tests/e2e/05-responsive-theme-and-a11y-sweep.spec.ts)):**
  - *Real UI defect:* Rendering visible `Sign out` text (`~96px` wide) inside `headerActions` across all 26 workspaces pushed the `390x844` topbar past viewport capacity so the Search trigger visually overlapped `StudyBuddyLogo`. Updated [`SignOutButton.tsx`](../../src/components/auth/SignOutButton.tsx) (`compactOnMobile` defaulting `true` for the compact `'Sign out'` header button) with `sr-only sm:not-sr-only`, `aria-label={label}`, and `min-w-11 px-2.5 sm:px-3`, keeping `"Sign out"` accessible while freeing mobile width (`23.20px` verified gap between logo and Search trigger via live browser subagent `858c43e0-42a7-423f-95cd-bbb627b86c73`).
  - *E2E hydration wait:* Removing the client `DemoModeBar` readiness check in `switchDemoPersona` allowed `page.keyboard.press('Control+k')` in Spec 05 to fire before `AppShell` keydown listener hydration completed. Added `#main-content` visibility wait, `< 640px` logo/Search non-overlap bounding-box check, and a hydration-safe `.toPass({ timeout: 15_000 })` `Control+k` assertion.
- **Final `P25-02B` Playwright Re-Verification (`8 passed`, `2.9m`):** `01` (`20.8s`), `02` (`25.1s`), `03` (`32.0s`), `04` (`36.9s`), `05` Desktop `1440x900` (`16.4s`), Tablet `768x1024` (`12.1s`), Phone Portrait `390x844` (`11.3s`), Phone Landscape `844x390` (`11.4s`).
