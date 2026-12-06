# Phase 21 — Real-Browser Commercial Public Experience QA (`P21-01` & `P21-02`)

**Date:** 2026-12-06  
**Environment:** Local Next.js 15.5.29 Dev Server (`http://localhost:3000`) with `STUDY_BUDDY_DEMO_MODE="true"` and `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE="true"`  
**Viewports Tested:** Desktop (`1440x900`) and Mobile (`390x844`) across Light and Dark themes

## 1. Summary

Real-browser visual and functional QA passed across all 6 commercial public routes (`/`, `/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour`) and live demo workspace transitions (`/app/assignments`, `/creator`) with `0` console errors, `0` hydration warnings, `0` failed HTTP requests (`>= 400`), and `0px` horizontal overflow across desktop (`1440x900`) and mobile (`390x844`) in both Light and Dark modes.

## 2. Compact `DemoModeBar` Verification (`P21-02`)

| Viewport | Measured Height | Switcher Popover Behaviour | Status |
|---|---|---|---|
| Desktop (`1440x900`) | `48.8px` (`<= 56px`) | Stacked flush above `PublicHeader` (`y = 49px`, zero overlap); `"Switch Role (8)"` opens unclipped floating dialog (`x = 812.1px`, `width = 368px`, `height = 474.3px`) listing all 8 personas and closes cleanly on `Escape`. | PASS |
| Mobile (`390x844`) | `48.8px` (`<= 56px`, single row) | Caught and fixed initial `86.4px` left-edge clipping by anchoring `< sm` dialog to `fixed inset-x-3`; re-verified cleanly at `x = 12px`, `width = 351.2px`, `right = 363.2px` inside `390px` viewport with zero left/right clipping. | PASS |

## 3. Commercial Public Routes (`P21-01` & `P21-02`)

| Route / Flow | Desktop (`1440x900`) & Mobile (`390x844`) Light/Dark Checks | Status |
|---|---|---|
| `/` (Flagship Homepage) | `Study Buddy by DD oodle` header, zero QA routes in `<header>`, interactive 3-tab `HeroWorkspacePreview`, 6-role explorer (`#roles`) with 1-click launchers, asymmetric Bento grid, 3-step loop, 2x2 trust grid, 4-column footer preserving `Design & Developer Tools` (`/theme`, `/ui-preview`, `/loading-preview`), `"Launch Demo as Dr. Kavita Rao"` -> `/app/assignments`. | PASS |
| `/features` | Active `Features` link (`aria-current="page"`), pillar filter pills (`Zero-Credit AI` -> `2` cards, `All Pillars` -> `5` cards), 4 deep-dive cards, zero overflow. | PASS |
| `/for-institutions` | Active `Institutions` link, Institution-Owned vs Learner-Owned comparison, Teacher & Admin cards, dual Demo CTAs (`Dr. Kavita Rao`, `Rohan Mehta`), zero overflow. | PASS |
| `/for-creators` -> `/creator` | Active `Creators` link, 4-step Creator Studio lifecycle, clicking `"Try as Edu-Creator (Devika Nair)"` transitions cleanly to `/creator` (`GRANTED_SCOPED_ROLE`, `demo_devika_nair`), updating `DemoModeBar` to `Devika Nair · Verified Creator`. | PASS |
| `/pricing` | Active `Pricing` link, `"Launch Packaging Preview"` banner, `0` fabricated dollar/rupee amounts, 4 packaging tiers, Credits vs Entitlements separation matrix, interactive FAQ accordion (`aria-expanded` toggle verified), zero overflow in Light/Dark & mobile `390x844`. | PASS |
| `/tour` | Active `Tour` link, 5-step stepper (`Step 1 of 5` through `Step 5 of 5`), Dark Mode contrast verified, mobile `Drawer` opens with all 5 commercial links + active highlight and closes cleanly, zero overflow. | PASS |

## 4. Console & Network Hygiene

- **Console errors / hydration warnings:** `0` across all 6 commercial public routes, `/app/assignments`, and `/creator`.
- **Failed HTTP requests (`>= 400`):** `0`.
