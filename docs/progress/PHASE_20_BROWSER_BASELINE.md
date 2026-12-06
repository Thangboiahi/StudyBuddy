# Phase 20 — Real-Browser Multi-Role Sandbox Baseline (`P20-01`)

**Date:** 2026-12-06  
**Environment:** Local Next.js 15.5.29 Dev Server (`http://localhost:3000`) with `STUDY_BUDDY_DEMO_MODE=true` and `NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE=true`  
**Viewports Tested:** Desktop (`1440x900`) and Mobile (`390x844`)

## 1. Summary

Real-browser end-to-end QA passed across all tested routes and personas with zero console errors, zero HTTP `>= 400` responses, and zero horizontal overflow or control clipping on desktop (`1440x900`) and mobile (`390x844`).

## 2. Desktop (`1440x900`) Multi-Role Walkthrough

| Step | Persona / Route | Observed UI & Seeded Data | Status |
|---|---|---|---|
| 1 | Public Landing (`/`) | Title `Study Buddy — by DD oodle`, `"Launch Interactive Demo"` CTA visible, top `Interactive Demo Sandbox Switcher` bar displaying all 8 personas | PASS |
| 2 | Maya Sen (`/app`) | Heading `"Welcome, Maya Sen"` (`independent_learner`), Today's Learning Focus (1/3 completed, 110 min planned), 2 Active Personal Goals (`72%`, `55%`), 2 Upcoming Deadlines, and Recent Personal Activity | PASS |
| 3 | Dr. Kavita Rao (`/app/assignments`) | Heading `"Academic Assignments & Selective Notices"` (`demo_kavita_rao`), Apex Academy (`Teacher, Evaluator`), 2 seeded distributed assignments (`Electrostatics & Gauss Law Diagnostic Assessment`, `Wave Optics Interference Fringe Derivation Sheet`), 1 submitted student response (`demo_arjun_verma`) | PASS |
| 4 | Devika Nair (`/creator`) | Heading `"Creator Studio Workspace"` (`demo_devika_nair`), Policy Decision `GRANTED_SCOPED_ROLE`, Active Creator Grants `global`, Creator Isolation & Provenance Boundary notice | PASS |
| 5 | Rohan Mehta (`/institution`) | Heading `"Apex Academy"`, Active Tenant ID `inst_apex_academy`, scoped `institution_admin` role badge | PASS |
| 6 | Aarav Kapoor (`/app/platform-ops`) | Heading `"Platform Operations, Privacy & Release Readiness"`, Regional Residency (`asia-south1`), Lifecycle Job (`dlj_apex_archive_preview`), Health Probe `READY`, Release Readiness `CONDITIONAL GO`, Zero-PII Analytics, 3 SLOs, 3 Feature Flags (`ai_assisted_bulk_import_auto_publish` with `KILL SWITCH ACTIVE`), 1 resolved SEV-3 incident (`inc_webhook_latency_spike`), and 1 passed DR drill (`45s / 300s` RPO, `420s / 1800s` RTO) | PASS |

## 3. Mobile (`390x844`) Responsive & Overflow Check (`/app`)

- Top `DemoModeBar` collapsed the 8 personas behind `"Personas"` (`aria-expanded="false"`).
- Tapping `"Personas"` expanded `"Mobile persona switcher"` (`aria-expanded="true"`), rendering all 8 persona buttons stacked cleanly (`width: 351.2px`, `right: 363.2px <= 375.2px` viewport width, zero clipping).
- Top controls (`Personas`, `Reset Demo Data`, `Exit Demo`) remained within `323.05px <= 375.2px` with zero horizontal scroll (`body.x === 0` after horizontal wheel test).

## 4. Console & Network Hygiene

- **Console errors:** `0` across all navigations and persona switches.
- **HTTP errors (`>= 400`):** `0` (only normal Next.js client-router prefetch cancellations on rapid route transitions).
