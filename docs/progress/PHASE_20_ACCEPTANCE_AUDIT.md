# Phase 20 Acceptance Audit — Interactive Multi-Role Sandbox & Local Firebase Emulators

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Phase:** Phase 20 — Interactive Multi-Role Sandbox, Realistic Seed Data & Local Firebase Emulator Suite (`P20-01` & `P20-02`)  
**Date:** 6 December 2026  
**Branch:** `phase/20-interactive-demo-sandbox`  
**Audit Outcome:** **ACCEPTED LOCALLY** (Automated tests, security/fail-closed invariants, real-browser multi-role QA, lint, strict typecheck, standalone build, hygiene & link checks PASS; unlocks **Phase 21: Commercial Landing Page, Brand Storytelling & Public Experience Overhaul**)

---

## 1. Acceptance Checklist

| Requirement | Implementation & Verification Evidence | Status |
|---|---|---|
| Strictly env-gated, fail-closed Demo Mode (`P20-01`) | `isDemoModeEnabled()` in [`src/server/config/env.ts`](../../src/server/config/env.ts) (re-exported from [`src/server/demo/config.ts`](../../src/server/demo/config.ts)) evaluates dynamically at call time; returns `false` unless `STUDY_BUDDY_DEMO_MODE === "true"`; blocks `NODE_ENV === "production"` unless `ALLOW_DEMO_MODE_IN_PREVIEW === "true"` AND live Firebase Admin credentials are inactive. `/api/demo/{status,persona,reset}` return `404 no-store` when disabled. | **PASS** |
| 8-Persona Switcher & Deterministic 23-Repository Seed Dataset (`P20-01`) | [`src/server/demo/personas.ts`](../../src/server/demo/personas.ts) & [`src/server/demo/seeds/`](../../src/server/demo/seed-demo-data.ts) seed interconnected records across all 23 `Memory*Repository` singletons (`Maya Sen`, `Arjun Verma`, `Dr. Kavita Rao`, `Rohan Mehta`, `Sunita Verma`, `Devika Nair`, `Nikhil Joshi`, `Aarav Kapoor`) while executing full server-side RBAC, tenant isolation, guardian privacy, `ADR-0009` entitlement, and operator allowlist checks. | **PASS** |
| Real-browser Multi-Role Sandbox Baseline (`P20-01`) | Browser QA across `1440x900` desktop and `390x844` mobile verified `/`, `"Launch Interactive Demo"`, `/app`, `/app/assignments`, `/creator`, `/institution`, `/app/platform-ops`, and `/app/integrations` with `0` console/HTTP errors and `0` horizontal overflow ([`PHASE_20_BROWSER_BASELINE.md`](PHASE_20_BROWSER_BASELINE.md)). | **PASS** |
| Local Firebase Emulator Suite Config (`P20-02`) | Root [`firebase.json`](../../firebase.json) wires `firestore.rules`, `firestore.indexes.json`, Auth (`9099`), Firestore (`8080`), Emulator UI (`4000`), and `singleProjectMode: true`; [`.firebaserc.example`](../../.firebaserc.example) provides safe placeholder `"demo-study-buddy-local"`; [`.gitignore`](../../.gitignore) excludes `.firebaserc`, `*-debug.log`, and `*.service-account*.json`. | **PASS** |
| Production Fail-Closed Emulator Guard & Runtime Mode Precedence (`P20-02`) | `getFirebaseEmulatorConfig()` and `getRuntimePersistenceMode()` (`demo` -> `firebase_emulator` -> `firebase_live` -> `unconfigured`) in [`src/server/config/env.ts`](../../src/server/config/env.ts) strictly return `{ authEmulatorHost: null, firestoreEmulatorHost: null, enabled: false }` when `NODE_ENV === "production"`. | **PASS** |
| Shared Emulator-Aware Firebase Admin & Client Helpers (`P20-02`) | [`src/server/persistence/firebase-admin.ts`](../../src/server/persistence/firebase-admin.ts) wired into [`FirebaseAdminSessionAdapter`](../../src/server/auth/firebase-admin-adapter.ts) and all 23 `Firestore*Repository` classes preserving exact `AUTH_NOT_CONFIGURED` / `PERSISTENCE_NOT_CONFIGURED` errors when unconfigured or in production; [`src/lib/env/public.ts`](../../src/lib/env/public.ts) and [`src/lib/firebase/client.ts`](../../src/lib/firebase/client.ts) enforce idempotent `connectAuthEmulator` once per `Auth` instance in non-production only. | **PASS** |
| Developer Tooling & Setup Documentation (`P20-02`) | Zero-extra-dependency [`scripts/env-doctor.mjs`](../../scripts/env-doctor.mjs) (exits `0`, redacts all secrets), fail-closed [`scripts/seed-emulator.mjs`](../../scripts/seed-emulator.mjs) (refuses production or missing emulator hosts), npm scripts (`env:doctor`, `emulators:start`, `emulators:seed`), three-mode [`.env.example`](../../.env.example), and [`FIREBASE_SETUP_AND_EMULATORS.md`](../setup/FIREBASE_SETUP_AND_EMULATORS.md). | **PASS** |
| Quality, Security & Hygiene Verification | `npm run env:doctor`, `npm run lint`, `npm run typecheck`, `npm test` (`31` files, `376/376` passing), standalone `next build --no-lint` (`47/47` static pages), zero `#hex` check, zero `@/server/` client import check, Markdown link check, and secret scan. | **PASS** |

---

## 2. Residual Notes & Live Production Boundary

- Interactive Demo Mode and Local Firebase Emulator Mode are developer/preview tools strictly blocked from affecting live Firebase production deployments when `NODE_ENV === "production"`.
- Live production rollout remains fail-closed `NO_GO` until external Phase 22–25 launch gates (`G-01`–`G-06`: live Firebase project, Cloud Run, Secret Manager, payment gateway, live provider, and live DR verification) are provisioned per [`PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](PLATFORM_RELEASE_READINESS_SIGN_OFF.md).
- Phase 20 exit unlocks **Phase 21 — Commercial Landing Page, Brand Storytelling & Public Experience Overhaul (`P21-01`)**.
