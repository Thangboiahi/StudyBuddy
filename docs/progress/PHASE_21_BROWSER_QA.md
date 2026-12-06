# Phase 21 — Real-Browser Commercial Public Experience QA (`P21-01`)

**Date:** 2026-12-06  
**Environment:** Local Next.js 15.5.29 Dev Server (`http://localhost:3000`) with `STUDY_BUDDY_DEMO_MODE="true"` and `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE="true"`  
**Viewports Tested:** Desktop (`1440x900`) and Mobile (`390x844`) across Light and Dark themes

## 1. Summary

Real-browser visual and functional QA passed across `http://localhost:3000/` and the role-launcher transition to `http://localhost:3000/app/assignments` with `0` console errors, `0` hydration warnings, `0` failed network requests (`>= 400`), and `0px` horizontal overflow across desktop (`1440x900`) and mobile (`390x844`) in both Light and Dark modes.

## 2. Desktop (`1440x900`) Light & Dark Checks

| Check Area | Observed Behaviour | Status |
|---|---|---|
| Commercial Header (`PublicHeader`) | Displays `Study Buddy by DD oodle`, `Features`, `For Roles`, `How It Works`, `Trust & Privacy`, theme toggle, `Sign in`, and `Try Live Demo`. Confirmed zero developer QA links (`/loading-preview`, `/ui-preview`, `/theme`) in `<header>`. | PASS |
| Sticky Stacking (`DemoModeBar` + `PublicHeader`) | On scroll, `DemoModeBar` (`y: 0`, `155.6px`) and `PublicHeader` (`y: 156`, `64.8px`) stack cleanly with zero overlap and without obscuring section headings. | PASS |
| Hero & Interactive Preview Tabs | Editorial headline, primary CTA, and 3-tab `HeroWorkspacePreview` (`Today's Study Plan`, `Error Notebook & Mastery`, `Zero-Credit Prompt Studio`) switched cleanly with semantic token styling and inline SVG progress ring. | PASS |
| 6-Role Explorer (`#roles`) | All 6 role tabs (`Independent Learners`, `School & Coaching Students`, `Teachers & Evaluators`, `Institution Admins`, `Edu-Creators`, `Parents & Developers`) updated headline, highlights, workspace mini-card, and 1-click Demo Persona buttons (`Maya Sen`, `Arjun Verma`, `Dr. Kavita Rao`, `Rohan Mehta`, `Devika Nair`, `Sunita Verma` + `Nikhil Joshi`). | PASS |
| Bento, Loop, Ownership & Footer | Varied-width 6-card Bento grid, 3-step loop, 2x2 ownership grid, Final CTA, and 4-column footer (`Platform`, `Built For`, `Design & QA` preserving `/theme`, `/ui-preview`, `/loading-preview`) rendered with balanced hierarchy in Light and Dark modes. | PASS |
| Role Launcher Transition | Clicking `"Launch Demo as Dr. Kavita Rao"` transitioned to `/app/assignments` (`Dr. Kavita Rao · Physics Faculty · Apex Academy`) displaying `Electrostatics & Gauss Law Diagnostic Assessment` and `Wave Optics Interference Fringe Derivation Sheet` under `Author, Distribute & Evaluate (2)`. | PASS |

## 3. Mobile (`390x844`) Light & Dark Checks

- **Overflow Check:** Full-document `html`/`body` width stayed `375.2px` inside the `390px` viewport (`0px` horizontal overflow on Light and Dark modes).
- **Header & Mobile Drawer:** `DemoModeBar` collapsed cleanly into `Personas` + `Reset Data`; `PublicHeader` remained uncrowded (`64.8px` height). Opening `Open navigation menu` rendered the accessible right-hand `Drawer` with `Features`, `For Roles`, `How It Works`, `Trust & Privacy`, `Sign in`, and `Try Live Demo`, and closed cleanly via `Escape`.

## 4. Console & Network Hygiene

- **Console errors / hydration warnings:** `0` across all navigations, tab switches, theme toggles, drawer interactions, and demo launch transitions.
- **Failed HTTP requests (`>= 400`):** `0`.
- **Browser QA verification scope:** Verified locally across Desktop (`1440x900`) and Mobile (`390x844`) Light/Dark viewports and the Dr. Kavita Rao `/app/assignments` flow.
