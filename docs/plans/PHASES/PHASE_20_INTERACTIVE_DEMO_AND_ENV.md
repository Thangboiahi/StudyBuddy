# Phase 20 — Interactive Multi-Role Sandbox & Realistic Seed Data

- **Phase ID:** Phase 20
- **Status:** COMPLETE (`P20-01` & `P20-02` Complete — `2026-12-06`; audited in [`../../progress/PHASE_20_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_20_ACCEPTANCE_AUDIT.md))
- **Blueprint Alignment:** `docs/product/MASTER_BLUEPRINT.md` (Universal Account, Concurrent Roles, Tenant & Guardian Privacy, `ADR-0009` Entitlements, `ADR-0013` Platform Operations)
- **Prerequisite Phase:** Phase 19 — Advanced Platform, Analytics, Scale & Release Readiness (`COMPLETE LOCALLY` — audited in [`../../progress/PHASE_19_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_19_ACCEPTANCE_AUDIT.md))

---

## 1. Phase 20 Objective

Provide a strictly environment-gated, fail-closed **Interactive Multi-Role Demo & Local Emulator Environment** so product owners, reviewers, and engineers can explore every Study Buddy workspace (`/app`, `/institution`, `/creator`, `/admin`, and Phases 2–19 routes) with realistic, interconnected seed data and seamless local Firebase Auth/Firestore emulation—without weakening any `ADR-0002`–`ADR-0013` security boundary.

---

## 2. Task Breakdown

### `P20-01` — Gated Interactive Demo Mode, 8-Persona Switcher & Full Seeded Dataset (`COMPLETE LOCALLY` — 2026-12-06)

- **Scope Completed:**
  - `src/server/demo/config.ts` (`server-only`) — Dynamic `isDemoModeEnabled()` returning `true` only when `STUDY_BUDDY_DEMO_MODE === "true"` and enforcing a production fail-closed guard (`NODE_ENV === "production"` requires `ALLOW_DEMO_MODE_IN_PREVIEW === "true"` AND inactive live Firebase Admin credentials). Exported `DEMO_PERSONA_COOKIE_NAME = "__sb_demo_persona"`.
  - `src/server/demo/personas.ts` (`server-only`) — Defined 8 interconnected personas (`Maya Sen`, `Arjun Verma`, `Dr. Kavita Rao`, `Rohan Mehta`, `Sunita Verma`, `Devika Nair`, `Nikhil Joshi`, `Aarav Kapoor`).
  - `src/server/demo/store.ts`, `src/server/demo/seed-context.ts`, `src/server/demo/seeds/{identity,content,assessment,ecosystem}.ts`, and `src/server/demo/seed-demo-data.ts` — Shared `globalThis` singleton across all 23 `Memory*Repository` instances with idempotent `ensureDemoDataSeeded()` and `resetDemoData()` covering Phases 2–19 modules (accounts, concurrent roles, *Apex Academy* cohorts/distributions/assignments, guardian links, `ADR-0009` unlocked + locked entitlements, syllabuses/resources, Prompt Studio/JSON imports, study plans/schedules, Error Notebook + pending adaptive proposals, multi-type question banks, immutable test snapshots, attempts, human-overridden & pending-review evaluations, marketplace/commerce ledger/payouts, developer apps/webhooks, DD-oodle integrations, live sessions/recordings, and platform ops SLOs/flags/active kill switch/residency/incident/DR drill/release readiness).
  - Wired all 23 `getActive*Repository()` getters, `isPlatformOperator` (`platform-ops-service.ts`), and `CookieSessionProvider.getVerifiedSession()` (`session-guard.ts`) to resolve Demo Mode sessions only when active and no real Firebase session is present, executing all real RBAC, tenant, guardian privacy, and `ADR-0009` entitlement checks.
  - Restored missing `src/app/(app)/app/integrations/page.tsx` Server Component wrapper around `IntegrationsPortalView` so `/app/integrations` renders in Demo Mode and all 30 test suites pass.
  - Created fail-closed `404 no-store` API routes (`/api/demo/status`, `/api/demo/persona`, `/api/demo/reset`) with CSRF + `.strict()` Zod validation, plus accessible client components (`DemoModeBar.tsx`, `DemoLaunchButton.tsx`) mounted in `src/app/layout.tsx`, `src/app/(public)/page.tsx`, and `src/app/(public)/auth/sign-in/page.tsx` (zero `#hex`, zero `@/server/` client imports).
  - Added `tests/unit/demo-mode-security.test.ts` (`5` tests; `30` test files, `371/371` passing) and recorded real-browser QA across `1440x900` and `390x844` in [`../../progress/PHASE_20_BROWSER_BASELINE.md`](../../progress/PHASE_20_BROWSER_BASELINE.md).

### `P20-02` — Local Firebase Emulator Suite & Turnkey Live Auth/Firestore Setup (`COMPLETE` — 2026-12-06)

- **Scope Completed:**
  - Added root [`firebase.json`](../../../firebase.json) (Auth port `9099`, Firestore port `8080`, Emulator UI `4000`, `singleProjectMode: true`, wired to `firestore.rules` and `firestore.indexes.json`), [`.firebaserc.example`](../../../.firebaserc.example), and updated [`.gitignore`](../../../.gitignore).
  - Added lazy fail-closed `getFirebaseEmulatorConfig()`, `isDemoModeEnabled()`, and `getRuntimePersistenceMode()` (`demo | firebase_emulator | firebase_live | unconfigured`) in [`src/server/config/env.ts`](../../../src/server/config/env.ts) (re-exported in [`src/server/demo/config.ts`](../../../src/server/demo/config.ts)) and shared [`src/server/persistence/firebase-admin.ts`](../../../src/server/persistence/firebase-admin.ts) wired across `FirebaseAdminSessionAdapter` and all 23 `Firestore*Repository` classes.
  - Added non-production-only client emulator support (`NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL`, idempotent `connectAuthEmulator` in `src/lib/firebase/client.ts`) and optional `runtimeMode` reporting in `getPlatformHealthProbe()`.
  - Added [`scripts/env-doctor.mjs`](../../../scripts/env-doctor.mjs) (`npm run env:doctor`), fail-closed [`scripts/seed-emulator.mjs`](../../../scripts/seed-emulator.mjs) (`npm run emulators:seed`), `"emulators:start"` script, updated [`.env.example`](../../../.env.example), authored [`FIREBASE_SETUP_AND_EMULATORS.md`](../../setup/FIREBASE_SETUP_AND_EMULATORS.md), added [`tests/unit/firebase-emulator-and-modes.test.ts`](../../../tests/unit/firebase-emulator-and-modes.test.ts) (`5` tests; `31` files, `376/376` passing), and recorded [`PHASE_20_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_20_ACCEPTANCE_AUDIT.md).
