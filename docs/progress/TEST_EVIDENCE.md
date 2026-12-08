# Test and Verification Evidence

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Last Updated:** 8 December 2026  
**Application Code State:** **Phases 0–26 COMPLETE (`2026-12-08`, [`PHASE_26_ACCEPTANCE_AUDIT.md`](PHASE_26_ACCEPTANCE_AUDIT.md))** (`ESLint`, strict TypeScript check, `48` Vitest test files / `464/464` tests, `npm run build` `52/52` static pages, `npm run test:e2e` `8/8` Playwright tests passing in `4.6m`, `HEX=0`, `SERVER=0`, `STATUS=0`, `0` broken Markdown links, and `0` secret hits all PASS on `main`; live production infrastructure remains fail-closed `NO_GO` pending external GCP/Firebase provisioning per [`../setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](../setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md) and [`PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](PLATFORM_RELEASE_READINESS_SIGN_OFF.md)).

## `P26-05B` Post-Phase-26 Playwright E2E Regressions & Full `main` Verification Log (2026-12-08)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` | PASS | `0` errors, `0` warnings across `AppShell.tsx`, `MarketplaceDiscoveryView.tsx`, `WorkspaceChrome.tsx`, and entire workspace |
| Strict TypeScript check | `npm run typecheck` | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Full Vitest suite | `npm test` | PASS | `48` test files, `464/464` tests passed (`36.81s`) |
| Standalone production Next.js build | `npm run build` | PASS | Compiled in `25.5s` (`52/52` static pages + dynamic app/API routes) |
| Playwright Multi-Role E2E Suite | `npm run test:e2e` (Chromium, `BypassSandbox: true`) | PASS | `8 passed (4.6m)`: `01` (`36.9s`), `02` (`37.8s`), `03` (`49.7s`), `04` (`1.0m`), `05` Desktop `1440x900` (`31.2s`), Tablet `768x1024` (`17.7s`), Phone Portrait `390x844` (`17.3s`), Phone Landscape `844x390` (`14.8s`). Root causes resolved: `AppShell.tsx` `GET /api/demo/status` (fixing `405` on `GET /api/demo/persona`), Account Menu sign-out CSRF headers, responsive `StudyBuddyLogo` on `< sm` (`390x844` overlap), `MarketplaceDiscoveryView.tsx` `CompactFilterBar` (`Filters` popover), and `WorkspaceChrome.tsx` canonical `--color-*` semantic tokens |
| Static design, link & secret hygiene | Node scan across `src/app`, `src/components`, root `*.md` & `docs/**/*.md`, and changed files | PASS | `HEX=0`, `SERVER=0`, `STATUS=0`, `MD_FILES=108` (`BROKEN=0`), `SECRETS=0` |

## `P26-05` Repo-Wide Jargon-Leak Guard, Playwright E2E Simplicity Alignment & Phase 26 Exit Sign-Off Log (2026-12-08)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `NODE_OPTIONS="--max-old-space-size=1024" npm run lint` | PASS | `0` errors, `0` warnings across `tests/unit/phase26-simplicity-audit.test.ts`, `tests/e2e/**`, and residual copy fixes |
| Strict TypeScript check | `NODE_OPTIONS="--max-old-space-size=1024" npm run typecheck` | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Full Vitest suite | `NODE_OPTIONS="--max-old-space-size=1024" npm test` | PASS | `48` test files, `464/464` tests passed (including `5/5` in `tests/unit/phase26-simplicity-audit.test.ts`) |
| Static design & boundary hygiene | `grep` across `src/app`, `src/components`, `src/app/(public)` | PASS | `HEX=0 SERVER=0 STATUS=0` |
| Relative Markdown link integrity & secret scan | Node relative link verifier across root `*.md` & `docs/**/*.md` + secret regex scan on changed files | PASS | `0` broken links; `0` secret matches |
| Production Next.js build & Playwright E2E | `npm run build` & `npm run test:e2e` | NOT RUN | Intentionally deferred to post-push local CLI & GitHub Actions CI per 4 GB / 0-swap AI Studio sandbox memory safety rules |

## `P26-04` Institutions, Assignments, Live Classes, Account, Role Portals, Developers, Integrations & Platform Ops Declutter Log (2026-12-08)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `NODE_OPTIONS="--max-old-space-size=1024" npm run lint` | PASS | `0` errors, `0` warnings across all 11 updated `P26-04` view/page files and test files |
| Strict TypeScript check | `NODE_OPTIONS="--max-old-space-size=1024" npm run typecheck` | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Full Vitest suite | `NODE_OPTIONS="--max-old-space-size=1024" npm test` | PASS | `47` test files, `459/459` tests passed (including `3/3` in `tests/unit/operations-and-account-simplicity.test.ts` and `2/2` in `tests/unit/assessments-marketplace-simplicity.test.ts`) |
| Static design & boundary hygiene | `grep` across `src/app`, `src/components`, `src/app/(public)` | PASS | `HEX=0 SERVER=0 STATUS=0` |
| Relative Markdown link integrity & secret scan | Node relative link verifier across root `*.md` & `docs/**/*.md` + secret regex scan on changed files | PASS | `0` broken links; `0` secret matches |
| Production Next.js build & Playwright E2E | `npm run build` & `npm run test:e2e` | NOT RUN | Explicitly deferred to `P26-05` / local CLI & CI per 4 GB / 0-swap AI Studio sandbox memory safety rules |

## `P26-03` Assessments, Question Bank, Marketplace, Commerce & Creator Studio Declutter Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Targeted & full Vitest suite | `NODE_OPTIONS="--max-old-space-size=1024" npm test` | PASS | `46` test files, `456/456` tests passed (including `2/2` in `tests/unit/assessments-marketplace-simplicity.test.ts` covering all 8 views in populated/empty states, zero leaked jargon, and static hygiene; re-verified at `47` suites / `459/459` in `P26-04`) |
| Static design & boundary hygiene | `grep` across `src/app`, `src/components`, `src/app/(public)` | PASS | `HEX=0 SERVER=0 STATUS=0` |

## `P26-02` Daily Learner Workspaces Declutter & Plain-Language Sweep Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Targeted daily learner unit suites | `NODE_OPTIONS="--max-old-space-size=1024" npx vitest run tests/unit/daily-learner-simplicity.test.ts tests/unit/daily-learner-redesign.test.ts tests/unit/learner-workspace.test.ts tests/unit/learning-planner.test.ts tests/unit/calendar-and-adaptive-planning.test.ts tests/unit/planner-assessment-integration.test.ts tests/unit/syllabus-and-resources.test.ts tests/unit/prompt-studio-and-import.test.ts` | PASS | `8` suites (`103/103` tests) passed, including `2/2` in `tests/unit/daily-learner-simplicity.test.ts` |
| ESLint & ADR import boundaries | `NODE_OPTIONS="--max-old-space-size=1024" npm run lint` | PASS | `0` errors, `0` warnings across all 11 daily learner views and tests |
| Strict TypeScript check | `NODE_OPTIONS="--max-old-space-size=1024" npm run typecheck` | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Full Vitest suite | `NODE_OPTIONS="--max-old-space-size=1024" npm test` | PASS | `45` test files, `454/454` tests passed |
| Standalone production build | `NODE_OPTIONS="--max-old-space-size=1024" npm run build` | PASS | Compiled standalone Next.js build cleanly (`52/52` static pages + dynamic app/API routes) |
| Static design & boundary hygiene | `grep` across `src/app`, `src/components` | PASS | `HEX=0 SERVER=0 STATUS=0` |

## `P26-01` Plain-Language Clarity, Compact Chrome Primitives & Role-First `AppShell` Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Targeted Phase 26 & UX unit suites | `NODE_OPTIONS="--max-old-space-size=1024" npx vitest run tests/unit/compact-chrome-and-language.test.ts tests/unit/workspace-shell-ia.test.ts tests/unit/phase22-ux-audit.test.ts tests/unit/public-landing-overhaul.test.ts tests/unit/public-commercial-pages.test.ts tests/unit/onboarding-and-tours.test.ts tests/unit/help-center-and-guides.test.ts tests/unit/ai-companion-ui.test.ts` | PASS | `8` suites passed, including `4/4` in `tests/unit/compact-chrome-and-language.test.ts` |
| ESLint & ADR import boundaries | `NODE_OPTIONS="--max-old-space-size=1024" npm run lint` | PASS | `0` errors, `0` warnings across all `P26-01` modified/created files |
| Strict TypeScript check | `NODE_OPTIONS="--max-old-space-size=1024" npm run typecheck` | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Full Vitest suite | `NODE_OPTIONS="--max-old-space-size=1024" npm test` | PASS | `44` test files, `452/452` tests passed |
| Standalone production build | `NODE_OPTIONS="--max-old-space-size=1024" npm run build` | PASS | Compiled standalone Next.js build cleanly (`52/52` static pages + dynamic app/API routes) |
| Static design & boundary hygiene | `grep` across `src/app`, `src/components`, `src/app/(public)` | PASS | `HEX=0 SERVER=0 STATUS=0` |

## `P25-02B` Post-`P25-01B` Playwright E2E Regression & Mobile Topbar Fixes Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & Strict TypeScript | `npm run lint` (`eslint .`) & `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors, `0` warnings across `SignOutButton.tsx`, `03-cross-role-assessment-lockout-guardian.spec.ts`, and `05-responsive-theme-and-a11y-sweep.spec.ts` |
| Full Vitest suite | `npm test` (`vitest run`) | PASS | `43` test files, `448/448` tests passed (`21.01s`) |
| Standalone production build | `npm run build` (`node scripts/build.mjs`) | PASS | Compiled in `10.7s` (`52/52` static pages + dynamic app/API routes) |
| Playwright Multi-Role E2E Suite | `npm run test:e2e` (`playwright test` on Chromium, `BypassSandbox: true`) | PASS | `8 passed (2.9m)`: `01` (`20.8s`), `02` (`25.1s`), `03` (`32.0s`), `04` (`36.9s`), `05` Desktop `1440x900` (`16.4s`), Tablet `768x1024` (`12.1s`), Phone Portrait `390x844` (`11.3s`), Phone Landscape `844x390` (`11.4s`) |
| Mobile Header Visual QA (`390x844`) | Browser subagent (`858c43e0-42a7-423f-95cd-bbb627b86c73`) on `/app` (Light & Dark) | PASS | Verified `23.20px` gap between `Study Buddy home` logo (`x=64, w=32`) and Search trigger (`x=119.20, w=44`), compact `44x44` `Sign out` button (`x=319.20`), `Control+K` / `Escape`, `0px` horizontal overflow, and `0` console errors |
| Static design, link & secret hygiene | Node CSS/import scan + Markdown link verifier + staged diff secret scan | PASS | `HEX=0 SERVER=0 STATUS=0`, `0` broken relative links, `SECRET_HITS=0` |

## `P25-02` Production Deployment Packaging, CI Hardening, Launch Runbook & Final Sign-Off Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `NODE_OPTIONS="--max-old-space-size=1024" npm run lint` | PASS | `0` errors, `0` warnings across `next.config.ts`, `src/app/api/health/route.ts`, `tests/unit/production-launch-packaging.test.ts`, and entire codebase |
| Strict TypeScript check | `NODE_OPTIONS="--max-old-space-size=1024" npm run typecheck` | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & launch-packaging suite | `NODE_OPTIONS="--max-old-space-size=1024" npm test` | PASS | `43` test files, `448/448` tests passed (`67.21s`), including `6/6` in `tests/unit/production-launch-packaging.test.ts` verifying `Dockerfile`, `.dockerignore`, `vercel.json`, `.github/workflows/ci.yml`, `next.config.ts` security headers & preview framing guard, `/api/health` `runtimeMode`, and fail-closed production env guards |
| Environment contract doctor | `NODE_OPTIONS="--max-old-space-size=1024" npm run env:doctor` | PASS | Cleanly reported active `unconfigured` sandbox state with zero secrets printed |
| Standalone production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` | PASS | Compiled standalone bundle cleanly (`52/52` static pages + all dynamic `/app/*`, `/api/workspace/*`, and `/api/v1/*` routes) |
| Static design & boundary hygiene | `grep` across `src/app`, `src/components`, `src/app/(public)` | PASS | `HEX=0 SERVER=0 STATUS=0` |
| Relative Markdown link integrity | Node relative link verifier across root `*.md` & `docs/**/*.md` (`decodeURIComponent`) | PASS | `SCANNED=105 BROKEN=0` |
| Secret scan | Node regex scan across all 21 created/modified `P25-02` files | PASS | `FILES=21 SECRETS=0` |
| Optional Playwright E2E smoke check | `npm run test:e2e` | NOT RUN | No headless Chromium in AI Studio sandbox; `8/8` E2E verified locally in `P25-01` and automated in `.github/workflows/ci.yml` `e2e` job |

## `P25-01B` In-Page `/auth/sign-in` Demo Switcher, Top-Bar Removal, CHIPS Iframe Cookie & Hydration Fix Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & Strict TypeScript | `npm run lint` & `npm run typecheck` | PASS | `0` errors, `0` warnings across `DemoSignInSwitcher.tsx`, `src/app/api/demo/persona/route.ts`, `src/app/layout.tsx`, `src/lib/env/public.ts`, `src/server/config/env.ts`, and 6 UTC-pinned learner views |
| Unit & SSR regression suite | `npm test` (`vitest run`) | PASS | `42` test files, `442/442` tests passed (including CHIPS `SameSite=None; Secure; Partitioned` iframe cookie assertions, `/auth/sign-in` Demo Switcher visibility checks, and zero top `DemoModeBar`) |
| Live dev server & HTTPS cookie probe | Local `curl` against `http://127.0.0.1:3000` (`/` `/api/health` `/auth/sign-in` `/app` + `POST /api/demo/persona` with `X-Forwarded-Proto: https`) | PASS | HTTP `200` on all pages, CHIPS cookie emitted cleanly under HTTPS, and zero hydration mismatch across learner workspace UTC date formatters |

## `P25-01` Automated Multi-Role Playwright E2E Simulation & Defect Sweep Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `playwright.config.ts`, `tests/e2e/**`, `PlatformOpsWorkspaceView.tsx`, `src/server/demo/seeds/identity.ts`, and existing source |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & SSR regression suite | `npm test` (`vitest run`) | PASS | `42` test files, `438/438` tests passed (`39.69s`; `tests/e2e/**` cleanly excluded via `vitest.config.mts`) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled cleanly in `44s` (`52/52` static pages + dynamic API/workspace routes) |
| Repo-wide static CSS & import hygiene | PowerShell `Select-String` across `src/app`, `src/components` | PASS | `HEX=0 SERVER=0 STATUS=0` |
| Playwright Multi-Role E2E Suite (after final edit) | `npm run test:e2e` (`playwright test` on Chromium `1.65.2`) | PASS | `8 passed (5.5m)`: `01-public-commercial-funnel.spec.ts` (`55.9s`), `02-learner-loop-onboarding-help-companion.spec.ts` (`41.1s`), `03-cross-role-assessment-lockout-guardian.spec.ts` (`52.0s`), `04-marketplace-live-dev-and-ops.spec.ts` (`49.5s`), `05-responsive-theme-and-a11y-sweep.spec.ts` (`1440x900` `35.4s`, `768x1024` `25.2s`, `390x844` `24.2s`, `844x390` `23.9s`) across all 8 Demo personas, Light & Dark themes, `0px` horizontal overflow, and `0` console/page/HTTP `>= 500` errors ([`PHASE_25_E2E_SIMULATION_REPORT.md`](PHASE_25_E2E_SIMULATION_REPORT.md)) |
| Mobile Visual Spot-Check | Browser subagent (`9b6c3100-575b-4fa4-813f-90ad37675baa`) at `390x844` on `/app/platform-ops` | PASS | Caught squeezed Privacy/Residency card headers next to `<StatusBadge>`, prompting responsive `flex-col sm:flex-row` header fix verified by subsequent full build, Vitest, and Playwright E2E runs |
| Markdown link check & staged diff secret scan | Node relative link verifier across root & `docs/**/*.md` + `git diff --cached` secret scan | PASS | Run post-doc authoring; `0` broken links and `0` added secret matches |

## `P24-02` Persistent Study Buddy AI Companion UI, Live Exam Lockout Shield & Phase 24 Exit Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/components/companion/*`, `WorkspaceIcons.tsx`, `workspace-nav.ts`, `CommandPalette.tsx`, `AppShell.tsx`, and `tests/unit/ai-companion-ui.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Companion UI SSR, hygiene & full regression suite | `npm test` (`vitest run`) | PASS | `42` test files, `438/438` tests passed (`tests/unit/ai-companion-ui.test.ts` `7/7` covering External Copilot `0 Credits`, Consent Gate, Active Tutor chat/citations/`Approval Required` proposal/UTC formatting, Fail-Closed Unconfigured fallback, Exam Lockout Shield, `AppShell` trigger & `CommandPalette` rank #1 SSR checks, and zero `#hex`/`--color-status-`/`@/server/`/emoji hygiene; all 41 prior suites green) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly with `0` errors (`52/52` static pages + dynamic companion API routes) |
| Repo-wide static CSS & import hygiene | PowerShell `Select-String` across `src/app`, `src/components` | PASS | `HEX=0 STATUS=0 SERVER=0` |
| Real-browser 4-Viewport Light/Dark, Lockout & Privacy QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) across `Maya Sen` & `Sunita Verma` at `1440x900` (Light & Dark), `768x1024`, `390x844`, and `844x390` | PASS | Verified Copilot `0 Credits` generation/copy/Import handoff, Integrated Tutor grounded chat/citations/`Suggested Plan Action`/quota decrement (`39 -> 38`), live Graded Exam Lockout Shield engage & unlock on `/app/exams`, `Sunita Verma` Guardian privacy isolation (`0` Arjun records), post-fix `Ctrl+K` `"companion"` & `"copilot"` rank #1 `Enter` launches + `Escape` close, mobile bottom sheet + scrollable Phone Landscape drawer, `0px` horizontal overflow, and `0` console/hydration/HTTP `>= 400` errors ([`PHASE_24_BROWSER_QA.md`](PHASE_24_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Node relative link verifier across root & `docs/**/*.md` + `git diff --cached` secret scan | PASS | `0` broken links; `0` added secret matches |

## `P24-01` Study Buddy AI Companion Server Engine, Exam Lockout, Dual-Mode Providers & API Routes Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/server/companion/*`, `src/app/api/workspace/companion/*`, `src/server/audit/types.ts`, `src/server/demo/{store,seeds/content}.ts`, and `tests/unit/ai-companion.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| AI Companion & full regression suite | `npm test` (`vitest run`) | PASS | `41` test files, `431/431` tests passed (`tests/unit/ai-companion.test.ts` `5/5` covering `423 EXAM_LOCKOUT_ACTIVE` during graded `"examination"` vs. unlocked `"practice"` and immediate submission lift, `0`-credit consent-free External-AI Copilot separation, `403 AI_CONSENT_REQUIRED` / `429 AI_QUOTA_EXCEEDED` / lazy `GEMINI_API_KEY` `503`/`502` fail-closed Gemini REST adapter with `x-goog-api-key` & secret omission, personal ownership / zero silent `PersonalPlanInstance.items` overwrite / Guardian privacy & cross-user isolation, and `401`/`403`/`400`/`503` + `Cache-Control: no-store`; all 40 existing suites green) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages + dynamic `/api/workspace/companion/{chat,context,copilot}`) with `0` errors |
| Repo-wide static CSS & import hygiene | PowerShell `Select-String` across `src/app`, `src/components` | PASS | `HEX=0 STATUS=0 SERVER=0` |
| Markdown link check & staged diff secret scan | Node relative link verifier across root & `docs/**/*.md` + `git diff --cached` secret scan | PASS | Verifying prior to commit (`0` broken links; `0` secrets) |

## `P23-02` Contextual `?` Guide Drawer, Searchable `/app/help` Hub, Sample Templates & Phase 23 Exit Log (2026-12-07)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/components/help/*`, `src/app/(app)/app/help/page.tsx`, `workspace-nav.ts`, `CommandPalette.tsx`, `OnboardingGuideMenu.tsx`, `AppShell.tsx`, `tests/unit/help-center-and-guides.test.ts`, and `tests/unit/phase22-ux-audit.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & schema parity tests | `npm test` (`vitest run`) | PASS | `40` test files, `426/426` tests passed (`tests/unit/help-center-and-guides.test.ts` `5/5` covering 23+ route guides & unknown-route fallback, >= 8 Blueprint 19.7 articles, Markdown export, `validateImportPayload` schema-v1.0.0 validation on JSON templates, SSR Guide Reader `?article=` & drawer checks, `CommandPalette` `"page guide"` ranking, and zero `#hex`/`--color-status-`/`@/server/`/emoji hygiene; `phase22-ux-audit.test.ts` `23` views; `learner-workspace.test.ts` `/app/help` nav parity) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages + dynamic `/app/help` `8.21 kB`) with `0` errors |
| Repo-wide static CSS & import hygiene | PowerShell `Select-String` across `src/app`, `src/components` | PASS | `HEX=0 STATUS=0 SERVER=0` |
| Real-browser Desktop & Mobile Light/Dark QA + Re-Verification | Browser subagent (`Maya Sen`) against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) at `1440x900` Light/Dark and `390x844` Mobile Portrait Dark | PASS | Verified Guide menu -> `ContextualGuideDrawer` -> `/app/help?article=living-study-planner-and-error-notebook` deferred `<Link>` navigation & auto-opened Guide Reader (`Download .md`, `Print Guide`), `"JSON"` search & `"Reset filters"`, `"Sample Templates (4)"` Copy Template confirmation & workspace links, `"Keyboard Shortcuts"`, `Ctrl+K -> "page guide" -> Enter` (`1` drawer open, `0` Command Palette open, `Escape` closes), mobile bottom sheets (`390.4x717.4` `rounded-t-2xl`), scrollable `<pre>`, `0px` horizontal overflow, and `0` console/hydration/HTTP `>= 400` errors ([`PHASE_23_BROWSER_QA.md`](PHASE_23_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Node relative link verifier across root & `docs/**/*.md` + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P23-01` Role-Based 60-Second Onboarding Wizard & Interactive Spotlight Product Tour Engine Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/components/onboarding/*`, `AppShell.tsx`, `CommandPalette.tsx`, `workspace-nav.ts`, `WorkspaceIcons.tsx`, 5 workspace views, and `tests/unit/onboarding-and-tours.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & hygiene tests | `npm test` (`vitest run`) | PASS | `39` test files, `421/421` tests passed (`tests/unit/onboarding-and-tours.test.ts` `7/7` verifying role recommendations across all 5 goals & 15 starter route paths, 4 spotlight tours, per-user isolation & viewport clamping geometry, `OnboardingWizardModal` & `SpotlightTour` SSR ARIA/non-colour readouts, `CommandPalette` actions, zero `#hex`/`--color-status-`/`@/server/`/emoji icons; all 38 prior suites green) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages) with `0` errors |
| Repo-wide static CSS & import hygiene | PowerShell `Select-String` across `src/app`, `src/components` | PASS | `HEX=0 STATUS=0 SERVER=0` |
| Real-browser 4-Viewport Light/Dark & Interaction QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) across `Maya Sen` & `Dr. Kavita Rao` at `1440x900`, `768x1024`, `390x844`, and `844x390` | PASS | Verified Today Hub welcome strip, 3-step `OnboardingWizardModal`, `today_hub` 5-step tour (`Next`/`Back`/`Escape`), `study_planner`, `assessment_mastery`, and `prompt_studio` tours via Guide menu, post-fix `Ctrl+K -> "wizard" -> Enter` launch, bidirectional persona state isolation, Dark Mode, scrollable Landscape modal & centered `< 640px`/`<= 520px` tour cards with `0px` horizontal overflow and `0` console/hydration/HTTP errors ([`PHASE_23_BROWSER_QA.md`](PHASE_23_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier across root & `docs/**/*.md` + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P22-05` Multi-Breakpoint Visual & Accessibility Sweep + Phase 22 Exit Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `CommandPalette.tsx` landscape fix and `tests/unit/phase22-ux-audit.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & cross-workspace UX audit | `npm test` (`vitest run`) | PASS | `38` test files, `414/414` tests passed (`tests/unit/phase22-ux-audit.test.ts` `4/4` verifying `/app/*` route parity across `workspace-nav.ts`, `#hex`/`--color-status-`/`@/server/`/`/login` hygiene, `WorkspacePageHeader` parity across all 22 primary views, and `AppShell`/`CommandPalette` ARIA landmarks; all 37 prior suites green) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages) with `0` errors |
| Repo-wide static CSS, import & route hygiene | PowerShell `Select-String` across `src/app`, `src/components`, `src/` | PASS | `HEX:0 STATUS:0 SERVER:0 LOGIN:0` |
| Real-browser 4-Viewport Light/Dark & A11y Sweep | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) across 7 personas (`Maya Sen`, `Dr. Kavita Rao`, `Devika Nair`, `Rohan Mehta`, `Nikhil Joshi`, `Aarav Kapoor`, `Sunita Verma`) at `1440x900`, `768x1024`, `390x844`, and `844x390` | PASS | Re-verified `P22-02` micro-polish (`/app`, `/app/planner`, `/app/imports`), 4-viewport Light/Dark layouts (`0px` page overflow), `Sunita Verma` Guardian privacy boundary, `.sb-skip-link` -> `#main-content`, `ActionDrawerForm` `Escape` focus restore, and post-fix `CommandPalette` Phone Landscape (`844x390`) fit (`bottom=326.125 <= 390`) with `0` console/hydration errors and `0` HTTP `>= 400`; reduced-motion runtime media emulation unsupported in WebView sandbox (verified `data-animated="false"`, `motion-reduce:` classes, and `globals.css` rules) ([`PHASE_22_BROWSER_QA.md`](PHASE_22_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier across root & `docs/**/*.md` + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P22-04` Institutions, Assignments, Live, Developer Platform, Integrations, Ops & Account Redesign Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across all 7 redesigned views, `FormControls.tsx`, `WorkspaceChrome.tsx`, `platform-ops/page.tsx`, `account/page.tsx`, and `tests/unit/operations-and-account-redesign.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & isolation tests | `npm test` (`vitest run`) | PASS | `37` test files, `410/410` tests passed (`tests/unit/operations-and-account-redesign.test.ts` `9/9` covering `<Select>` single arrow, populated & empty SSR across all 7 views, `ADR-0013` boundary, deterministic UTC formatting, and static hygiene; all 36 existing suites green) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages) with `0` errors |
| Repo-wide static CSS, import & route hygiene | PowerShell `Select-String` across `src/app`, `src/components`, `src/` | PASS | `HEX:0 STATUS:0 CONTRAST:0 RADIUS_XL:0 SERVER:0 LOGIN:0` |
| Real-browser Light/Dark & Multi-Width QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) across `Rohan Mehta`, `Dr. Kavita Rao`, `Nikhil Joshi`, `Aarav Kapoor`, `Maya Sen` at `1440x900`, `1024x900`, `920x900`, and `390x844` | PASS | Verified all 7 routes (`/app/institutions`, `/app/assignments`, `/app/live`, `/app/developers`, `/app/integrations`, `/app/platform-ops`, `/app/account`), `ActionDrawerForm` drawers & `Escape` dismissal, `ProgressRing` readiness hero, SLO & API quota `MasteryBar`s, post-QA single `<Select>` arrow (`parentSvgCount: 0`), unclipped `CONDITIONAL GO` badge, non-squished `WorkspacePageHeader` at `920px`/`1024px`, `0` console/hydration errors, `0` HTTP `>= 400`, and `0px` horizontal overflow ([`PHASE_22_BROWSER_QA.md`](PHASE_22_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P22-03` Assessments, Marketplace, Commerce & Creator Studio Redesign Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across all 8 redesigned workspace components, `commerceClientTypes.ts`, `src/app/(app)/app/creator/payouts/page.tsx`, and `tests/unit/assessments-marketplace-redesign.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & isolation tests | `npm test` (`vitest run`) | PASS | `36` test files, `401/401` tests passed (`tests/unit/assessments-marketplace-redesign.test.ts` `6/6` covering populated & empty SSR rendering across all 8 views + zero `#hex`, zero `--color-status-*`, zero `@/server/`, zero legacy tokens; all 35 existing suites green) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages) with `0` errors |
| Repo-wide static CSS & import hygiene | PowerShell `Select-String` across `src/app`, `src/components` | PASS | `HEX:0 STATUS:0 SERVER:0` |
| Real-browser Light/Dark & Desktop/Mobile QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) across `Maya Sen`, `Dr. Kavita Rao`, `Devika Nair` at `1440x900` and `390x844` | PASS | Verified all 8 routes (`/app/exams`, `/app/results`, `/app/question-bank`, `/app/tests`, `/app/discover`, `/app/checkout`, `/app/creator`, `/app/creator/payouts`), `ActionDrawerForm` drawers & `Escape` dismissal, sticky exam status bar + mobile Question Palette toggle, `ProgressRing` & `MasteryBar`, storefront grid, `ADR-0010` banner, responsive `< sm` cards vs `sm+` tables, and post-QA re-verification of deterministic UTC dates (`0` console errors) and `INR` payout KPIs (`₹381.73`) ([`PHASE_22_BROWSER_QA.md`](PHASE_22_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P22-02` Core Daily Learner Loop Redesign Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/app/(app)/app/page.tsx`, `LearnerDashboardView.tsx`, `LearningPlannerView.tsx`, `LearningProgressView.tsx`, `SyllabusManagerView.tsx`, `ResourceLibraryView.tsx`, `PromptStudioView.tsx`, `ImportCentreView.tsx`, and `tests/unit/daily-learner-redesign.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & isolation tests | `npm test` (`vitest run`) | PASS | `35` test files, `395/395` tests passed (`tests/unit/daily-learner-redesign.test.ts` `3/3` covering nav href route parity across `/app/*`, populated & empty SSR across all 7 redesigned views with `P22-01` primitives, and zero `#hex` / zero `@/server/` / zero invalid `--color-status-` checks) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages) with `0` errors (`BUILD_EXIT=0`) |
| Zero inline `#hex` & client `@/server/` scans | `Select-String` across `src/app`, `src/components` | PASS | `HEX_MATCHES=0`, `SERVER_IMPORT_MATCHES=0` |
| Real-browser Light/Dark & Desktop/Mobile QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`, `Maya Sen`) at `1440x900` and `390x844` | PASS | Verified all 7 routes (`/app`, `/app/planner`, `/app/progress`, `/app/syllabus`, `/app/resources`, `/app/prompt-studio`, `/app/imports`), Desktop drawer & Mobile bottom-sheet `ActionDrawerForm` + `Escape` dismissal, `ProgressRing` coverage vs mastery split, `MasteryBar` 70% marker + weak-topic filter, `PromptStudio` generate/copy/Workflow Guides drawer (`Print guide` & `Download .md`), `ImportCentre` 3-step staging, `0` console/HTTP `>= 400` errors, `0px` horizontal overflow; post-QA polish fixes verified by re-running `lint`, `typecheck`, `vitest`, and `next build` ([`PHASE_22_BROWSER_QA.md`](PHASE_22_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P22-01` Role-Adaptive `AppShell`, Command Palette (`Cmd/Ctrl+K`), Mobile Quick-Bar & Shared Primitives Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/components/layout/{workspace-nav,WorkspaceIcons,CommandPalette,AppShell}.ts*`, `src/components/ui/{DataViz,Toast,index}.ts*`, `src/components/workspace/WorkspaceChrome.tsx`, `src/components/theme/ThemeProvider.tsx`, protected layouts, and `tests/unit/workspace-shell-ia.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & isolation tests | `npm test` (`vitest run`) | PASS | `34` test files, `392/392` tests passed (`tests/unit/workspace-shell-ia.test.ts` `5/5` covering `buildLearnerWorkspaceNav` enrichment, `getDefaultExpandedGroups()`, `filterCommandEntries()` keyword search, `CommandPalette` combobox/dialog markup, `AppShell` grouped nav + mobile quick-bar, `ProgressRing`/`MasteryBar`/`MetricStatTile`/`WorkspacePageHeader`/`ActionDrawerForm`, and zero `#hex` / zero `@/server/`) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages) with `0` errors |
| Zero inline `#hex` & client `@/server/` scans | `Select-String` across `src/app`, `src/components` | PASS | `0` matches |
| Real-browser Light/Dark & Desktop/Portrait/Landscape QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) at `1440x900`, `390x844`, and `844x390` | PASS | Verified `DemoModeBar` (`48.8px`) + Topbar (`56.8px`) stacking, grouped sidebar & persisted `68px` compact rail across `/app/planner`, role-adaptive default expansions for Maya Sen (`/app`), Dr. Kavita Rao (`/app/assignments`), Devika Nair (`/creator`, `/app/creator`), and Aarav Kapoor (`/app/platform-ops`), `Control+k` `CommandPalette` (`"prompt"` -> `Enter` -> `/app/prompt-studio`, `Escape` focus restore), fixed Mobile Bottom Quick-Bar (`Today`/`Planner`/`Exams`/`Progress`/`More`), grouped mobile `Drawer`, mobile polish fixes (`ToastViewport` `bottom-20 lg:bottom-4`, `< sm` icon mark, `md` single label, `Maya Sen` topbar pill), `0` console/HTTP `>= 400` errors, and `0px` horizontal overflow ([`PHASE_22_BROWSER_QA.md`](PHASE_22_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P21-02` Dedicated Commercial Public Pages, Compact `DemoModeBar` & Phase 21 Exit Audit Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `DemoModeBar.tsx`, `PublicHeader.tsx`, `PublicFooter.tsx`, `FeaturesExplorer.tsx`, `PricingFaqAccordion.tsx`, `InteractiveProductTour.tsx`, all 5 new `(public)` pages, and `tests/unit/public-commercial-pages.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & isolation tests | `npm test` (`vitest run`) | PASS | `33` test files, `387/387` tests passed (`tests/unit/public-commercial-pages.test.ts` `5/5` covering `/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour` SSR in Demo Mode enabled & disabled states, `PublicHeader` active `aria-current="page"` without QA links, `/pricing` zero fabricated prices + zero-credit separation, and zero `#hex` / zero `@/server/`) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`52/52` static pages including `/`, `/features`, `/for-creators`, `/for-institutions`, `/pricing`, `/tour`) with `0` errors |
| Zero inline `#hex` & client `@/server/` scans | `Select-String` across `src/app`, `src/components` | PASS | `0` matches |
| Real-browser Light/Dark & Desktop/Mobile QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE="true"`) at `1440x900` and `390x844` | PASS | Verified `DemoModeBar` `48.8px` single-row height on desktop & mobile, unclipped `Switch Role (8)` / `Roles (8)` popover after `< sm` viewport-inset fix (`x = 12px, width = 351.2px`), all 6 routes (`/`, `/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour`) in Light & Dark modes, `/pricing` FAQ toggle, `/tour` 5-step stepper, mobile `Drawer`, `/for-creators` -> `/creator` (`Devika Nair`), `0` console/HTTP `>= 400` errors, and `0px` horizontal overflow ([`PHASE_21_BROWSER_QA.md`](PHASE_21_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P21-01` Commercial Public Header/Footer Refactor & Flagship Homepage Redesign Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/components/public/*`, `src/components/demo/*`, `src/lib/demo/personas.ts`, `src/lib/env/public.ts`, `src/app/(public)/{layout,page}.tsx`, and `tests/unit/public-landing-overhaul.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, SSR & isolation tests | `npm test` (`vitest run`) | PASS | `32` test files, `382/382` tests passed (`tests/unit/public-landing-overhaul.test.ts` `6/6` covering commercial `PublicHeader` without QA routes, `PublicFooter` discreet QA links, `/` SSR in Demo Mode enabled & disabled states, and zero `#hex` / zero `@/server/` across public & demo files) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone production build cleanly (`/` `8.03 kB` / `163 kB` First Load JS; `47/47` static pages) with `0` errors |
| Zero inline `#hex` & client `@/server/` scans | `Select-String` across `src/app`, `src/components` | PASS | `0` matches |
| Real-browser Light/Dark & Desktop/Mobile QA | Browser subagent against `http://localhost:3000/` (`STUDY_BUDDY_DEMO_MODE="true"`) at `1440x900` and `390x844` | PASS | Verified clean commercial header, non-overlapping `DemoModeBar` + `PublicHeader` stacking, Hero preview tabs, 6-Role explorer tabs, Light/Dark contrast, accessible Mobile Drawer, `0px` horizontal overflow, `0` console/HTTP errors, and `"Launch Demo as Dr. Kavita Rao"` -> `/app/assignments` ([`PHASE_21_BROWSER_QA.md`](PHASE_21_BROWSER_QA.md)) |
| Markdown link check & staged diff secret scan | Relative link verifier + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P20-02` Local Firebase Emulator Suite, Runtime Mode Switching & Phase 20 Exit Audit Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Env Doctor diagnostics | `npm run env:doctor` (`node scripts/env-doctor.mjs`) | PASS | Exited `0`, detected `Active Runtime Mode: demo` from `.env.local` without printing raw secrets |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/server/persistence/firebase-admin.ts`, `FirebaseAdminSessionAdapter`, all 23 `Firestore*Repository` files, `src/lib/env/public.ts`, `src/lib/firebase/client.ts`, and `src/server/platform-ops/*` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, API & fail-closed emulator tests | `npm test` (`vitest run`) | PASS | `31` test files, `376/376` tests passed (`tests/unit/firebase-emulator-and-modes.test.ts` `5/5` covering `getRuntimePersistenceMode()` precedence & production fail-closed guard, non-prod client emulator config, single-call `connectAuthEmulator` guard, Auth/Firestore repo emulator support + fail-closed `AUTH_NOT_CONFIGURED`/`PERSISTENCE_NOT_CONFIGURED`, `getPlatformHealthProbe().runtimeMode`, `firebase.json`/`.firebaserc.example`, `env:doctor`, and fail-closed `seed-emulator.mjs`) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Standalone production build compiled `47/47` static pages with `0` errors |
| Zero inline `#hex` & client `@/server/` scans | `Select-String` across `src/app`, `src/components` | PASS | `0` matches |
| Markdown link check & staged diff secret scan | Relative link verifier + `git diff --cached` secret scan | PASS | `0` broken links; `0` secret matches on staged diff |

## `P20-01` Gated Interactive Multi-Role Demo Mode, 8-Persona Switcher & Full Seeded Dataset Log (2026-12-06)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/server/demo/*`, `/api/demo/*`, `src/components/demo/*`, `src/app/(app)/app/integrations/page.tsx`, and all 23 wired services |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, API & security tests | `npm test` (`vitest run`) | PASS | `30` test files, `371/371` tests passed (`tests/unit/demo-mode-security.test.ts` `5/5` tests covering fail-closed gate & `404 no-store`, production guard, real RBAC/tenant/guardian-privacy/`ADR-0009`/operator checks, seed idempotency/reset, and CSRF + Zod validation; all 366 prior tests green including restored `tests/unit/ddoodle-integrations.test.ts`) |
| Production Next.js build | `$env:NODE_ENV='production'; $env:NEXT_TELEMETRY_DISABLED='1'; $env:NODE_OPTIONS='--max-old-space-size=1024'; npx next build --no-lint` | PASS | Compiled standalone build cleanly in `32.1s`, passed Next typecheck, generated `47/47` static pages, and traced `/api/demo/{persona,reset,status}` and `/app/integrations` |
| Zero inline `#hex` color check | `Select-String` across `src/app`, `src/components` excluding `globals.css` | PASS | `0` matches |
| Zero client `@/server/` import check | `Select-String` across `src/components` | PASS | `0` matches |
| Real-browser multi-role QA | Browser subagent against `http://localhost:3000` (`STUDY_BUDDY_DEMO_MODE=true`) at `1440x900` and `390x844` | PASS | Verified `/` -> `"Launch Interactive Demo"` -> `/app` (Maya Sen), switcher across Dr. Kavita Rao (`/app/assignments`), Devika Nair (`/creator`), Rohan Mehta (`/institution`), and Aarav Kapoor (`/app/platform-ops`), mobile collapsible switcher at `390x844`, `0` console/HTTP errors, and `0` horizontal overflow ([`PHASE_20_BROWSER_BASELINE.md`](PHASE_20_BROWSER_BASELINE.md)) |

## `P19-03` Phase 19 Resilience Tests, Acceptance Audit & Final Platform Release Readiness Sign-Off Log (2026-12-03)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/platform-ops/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/platform-ops/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across hardened `src/components/workspace/PlatformOpsWorkspaceView.tsx`, fixed `src/server/platform-ops/memory-platform-ops-repository.ts`, expanded `tests/unit/platform-ops.test.ts`, and full repository (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, API & SSR resilience tests | `npm test` (`vitest run`) | PASS | `29` test files, `366/366` tests passed (`tests/unit/platform-ops.test.ts` `13/13` tests including 4 new `P19-03` security matrix & SSR resilience suites covering exhaustive `403` across all 9 operator actions for learners and `institution_admin`s, non-operator `overview` zero-leakage & zero-secret scan, cross-tenant/cross-user `403`, `learner_personal_erasure` `201 -> 200 alreadyProcessed -> 409 conflict`, institutional archive `preserveUniversalPersonalAccount: true` with byte-for-byte `PersonalPlanInstance.items` immutability, deterministic SHA-256 flag bucketing + allowlist + kill-switch override, SLO `healthy`/`warning`/`breached` HTTP classifications, 4-stage immutable incident timeline + `409` invalid jumps/reopens, `404` unknown job completion, failed DR drill blocking `dr_drill_passed`, unbalanced commerce ledger blocking `commerce_ledger_balanced` with `NO_GO`, and multi-tab `PlatformOpsWorkspaceView` SSR resilience across all 3 tabs; `tests/unit/learner-workspace.test.ts` `21/21`; all 29 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `15.5s`, passed Next internal typecheck (`Checking validity of types ...`), generated `47/47` static pages, and collected build traces (`/app/platform-ops` `16.8 kB` / `144 kB` First Load JS; `/api/workspace/platform-ops/{governance,lifecycle,overview}` `301 B` / `103 kB`) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all `87` Markdown files including `PHASE_19_ACCEPTANCE_AUDIT.md` and `PLATFORM_RELEASE_READINESS_SIGN_OFF.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/platform-ops.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all Phases 0–19 (`P0-01`–`P19-03`) code, tests, audits, and final release readiness sign-off docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P19-02` Platform Ops, Privacy Lifecycle & Release Readiness API Routes & `/app/platform-ops` UI Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/platform-ops/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/platform-ops/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/app/api/workspace/platform-ops/{_helpers.ts,overview/route.ts,governance/route.ts,lifecycle/route.ts}`, `src/app/(app)/app/platform-ops/page.tsx`, `src/components/workspace/{platformOpsClientTypes.ts,PlatformOpsWorkspaceView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, API & SSR integration tests | `npm test` (`vitest run`) | PASS | `29` test files, `362/362` tests passed (`tests/unit/platform-ops.test.ts` `9/9` tests including 4 new `P19-02` API + SSR integration suites covering `401` unauthenticated, `403` CSRF & non-operator/cross-tenant guards, `400` Zod `.strict()` validation, `404`, `409` idempotency conflicts, `503` `PERSISTENCE_NOT_CONFIGURED`, `Cache-Control: no-store`, strict `ADR-0013` privilege separation returning empty operator arrays & `null` readiness evaluation to non-operators with zero secret/PII leakage, learner self-service export/erasure idempotency replay `201 -> 200` + `preserveUniversalPersonalAccount: true` leaving `PersonalPlanInstance.items` byte-for-byte untouched, full operator governance lifecycle `NO_GO -> CONDITIONAL_GO -> GO`, and multi-tab `PlatformOpsWorkspaceView` SSR + zero `#hex` + zero `@/server/` client isolation; `tests/unit/learner-workspace.test.ts` `21/21` updated for `/app/platform-ops` nav wiring; all 29 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `14.3s`, passed Next internal typecheck (`Checking validity of types ...`), generated `47/47` static pages, and collected build traces (`/app/platform-ops` `15.6 kB` / `143 kB` First Load JS; `/api/workspace/platform-ops/{governance,lifecycle,overview}` `301 B` / `103 kB`) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all `85` Markdown files after `P19-02` documentation updates: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, `tests/unit/platform-ops.test.ts`, and `tests/unit/learner-workspace.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P19-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P19-01` Advanced Platform, Analytics, Scale & Release Readiness Core Contracts Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/server/platform-ops/*`, `src/server/audit/types.ts`, `tests/unit/platform-ops.test.ts`, and full repository (`server-only` & `ADR-0002` boundaries verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `29` test files, `357/357` tests passed (`tests/unit/platform-ops.test.ts` `5/5` tests covering fail-closed `isPlatformOperator` boundary, deterministic SHA-256 feature-flag bucketing & fail-closed kill-switch override, regional data residency policies with tenant `institution_admin` isolation, self-service learner export/erasure idempotency & conflict detection, institutional archival unconditionally forcing `preserveUniversalPersonalAccount: true` and leaving `PersonalPlanInstance.items` byte-for-byte untouched, SLO error-budget/burn-rate calculation, immutable append-only incident timelines, DR drill RPO/RTO verification, non-leaking health probe, zero-PII aggregate analytics, 8-gate fail-closed `GO | CONDITIONAL_GO | NO_GO` release readiness, 8 redacted `"platform.*"` audit events, and lazy-env fail-closed `FirestorePlatformOpsRepository` throwing `PERSISTENCE_NOT_CONFIGURED`; all 352 prior tests green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `11.6s`, passed Next internal typecheck (`Checking validity of types ...`), generated `47/47` static pages, and collected build traces within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all `85` Markdown files including `ADR-0013-platform-operations-governance-residency-and-release-readiness.md` and `PHASE_19_ADVANCED_PLATFORM_AND_SCALE.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, `.env.example`, and `tests/unit/platform-ops.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P19-01` code, tests, ADR-0013, Phase 19 plan, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P18-03` Phase 18 Resilience Tests, Recovery Hardening & Acceptance Audit Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/live/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/live/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across hardened `src/components/workspace/LiveLearningWorkspaceView.tsx`, expanded `tests/unit/live-learning.test.ts`, and full repository (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, API & SSR resilience tests | `npm test` (`vitest run`) | PASS | `28` test files, `352/352` tests passed (`tests/unit/live-learning.test.ts` `13/13` tests including 4 new `P18-03` resilience & security matrix suites covering directory URL stripping for hosts & learners, non-leaking `404`, `ADR-0012` fail-closed `503 LIVE_PROVIDER_NOT_CONFIGURED`, full HTTPS/SSRF rejection across `externalJoinUrl`, attachment `externalUrl`, and `recordingUrl`, selective institutional targeting + student/cross-tenant creation denial `403` + byte-for-byte `PersonalPlanInstance.items` non-mutation, `ADR-0009` entitlement non-transitivity across live sessions & unrelated paid `'test'` + immediate dynamic revocation `DENIED_REVOKED`, terminal `ended`/`cancelled` join lockout, invalid lifecycle `409`, `CAPACITY_REACHED`, student/cross-tenant attendance `403`, negative `durationSeconds` `400`, zero private PII in host summaries, recording revocation hiding URLs immediately, `.strict()` unknown-field `400`, fail-closed `503 PERSISTENCE_NOT_CONFIGURED` & `Cache-Control: no-store` across all 3 routes, and multi-tab SSR resilience; `tests/unit/learner-workspace.test.ts` `20/20`; all 28 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `13.4s`, passed Next internal typecheck (`Checking validity of types ...`), generated `47/47` static pages, and collected build traces (`/app/live` `14.3 kB` / `141 kB` First Load JS; `/api/workspace/live/{sessions,attendance,recordings}` `294 B` / `103 kB`) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all `83` Markdown files including `PHASE_18_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/live-learning.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P18-03` code, tests, acceptance audit, and Phase 19 roadmap docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P18-02` Live Learning API Routes & `/app/live` Workspace UI Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/live/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/live/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/app/api/workspace/live/{_helpers.ts,sessions/route.ts,attendance/route.ts,recordings/route.ts}`, `src/app/(app)/app/live/page.tsx`, `src/components/workspace/{liveLearningClientTypes.ts,LiveLearningWorkspaceView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, API & SSR integration tests | `npm test` (`vitest run`) | PASS | `28` test files, `348/348` tests passed (`tests/unit/live-learning.test.ts` `9/9` tests including 4 new `P18-02` API + SSR integration suites covering `401` unauthenticated, `403` CSRF, `400` Zod `.strict()` & SSRF URL rejection, non-leaking `404` on cross-tenant/private sessions, `409` invalid lifecycle & `CAPACITY_REACHED`, `503` `PERSISTENCE_NOT_CONFIGURED` & `LIVE_PROVIDER_NOT_CONFIGURED`, `Cache-Control: no-store`, directory URL stripping, selective institutional targeting + zero `PersonalPlanInstance.items` mutation + host zero-PII summary + recording revocation, `ADR-0009` entitlement gating & immediate revocation over HTTP, and `LiveLearningWorkspaceView` SSR + zero `@/server/` + AppShell nav; `tests/unit/learner-workspace.test.ts` `20/20` updated for `/app/live` nav wiring; all 28 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `15.6s`, passed Next internal typecheck (`Checking validity of types ...`), generated `47/47` static pages, and collected build traces (`/app/live` `13.8 kB` / `141 kB` First Load JS; `/api/workspace/live/{sessions,attendance,recordings}` `294 B` / `103 kB`) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all `82` Markdown files after `P18-02` documentation updates: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, `tests/unit/live-learning.test.ts`, and `tests/unit/learner-workspace.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P18-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P18-01` Live Learning Rollout Core Contracts Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/server/live-learning/*`, `src/server/entitlements/{types.ts,firestore-entitlement-repository.ts}`, `src/server/audit/types.ts`, `tests/unit/live-learning.test.ts`, and full repository (`server-only` & `ADR-0002` boundaries verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `28` test files, `343/343` tests passed (`tests/unit/live-learning.test.ts` `5/5` tests covering fail-closed `UnconfiguredLiveProviderAdapter` returning `LIVE_PROVIDER_NOT_CONFIGURED` vs. deterministic `TestLiveProviderAdapter`, strict `https://` + SSRF/loopback/metadata/credential URL rejection, selective institutional cohort/learner targeting & cross-tenant isolation preserving `PersonalPlanInstance.items` untouched, `ADR-0009` entitlement gating/non-transitivity/immediate revocation isolating `joinUrl` and recordings, lifecycle/capacity/`(sessionId, learnerUserId)` unique attendance & host-only zero-PII summaries, recording revocation hiding URLs immediately, syllabus/resource/assessment/planner/study-plan attachments, 7 redacted `"live.*"` audit events, and fail-closed `FirestoreLiveLearningRepository` returning `PERSISTENCE_NOT_CONFIGURED`; all 338 prior tests green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `14.0s`, passed Next internal typecheck (`Checking validity of types ...`), generated `44/44` static pages, and collected build traces within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all `82` Markdown files including `ADR-0012-live-learning-provider-boundary-and-access-gating.md` and `PHASE_18_LIVE_LEARNING.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/live-learning.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P18-01` code, tests, ADR-0012, Phase 18 plan, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P17-03` Phase 17 Resilience Tests, Recovery Hardening & Acceptance Audit Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/integrations/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/integrations/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across hardened `src/components/workspace/IntegrationsPortalView.tsx`, expanded `tests/unit/ddoodle-integrations.test.ts`, and full repository (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit, API & SSR resilience tests | `npm test` (`vitest run`) | PASS | `27` test files, `338/338` tests passed (`tests/unit/ddoodle-integrations.test.ts` `14/14` tests including 5 new `P17-03` resilience & security matrix suites covering pilot-consent/tenant/membership-before-status isolation, SSO expiry/replay/identity takeover prevention, disabled-module gating, byte-for-byte `PersonalPlanInstance.items` non-mutation, HMAC-SHA256 webhook verification, zero pre-release leakage across answer keys/rubrics/explanations/withheld marks, revocable consent intersection, `pending`/`delivered`/`retrying`/`dead_letter` monitoring hygiene, cascading token revocation on `revoke_link` & `revoke_connection`, fail-closed `503`/`400` `.strict()`/`403` CSRF matrices across all 4 routes, and multi-tab SSR resilience; `tests/unit/learner-workspace.test.ts` `19/19`; all 27 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `12.3s`, passed Next internal typecheck (`Checking validity of types ...`), generated `44/44` static pages, and collected build traces (`/app/integrations` `13.9 kB` / `143 kB` First Load JS; `/api/workspace/integrations/{connections,dispatch,reports,sso}` `287 B` / `103 kB`) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all `80` Markdown files including `PHASE_17_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/ddoodle-integrations.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P17-03` code, tests, acceptance audit, and Phase 18 roadmap docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P17-02` DD-oodle Integration API Routes & `/app/integrations` Portal UI Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/integrations/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/integrations/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/app/api/workspace/integrations/{_helpers.ts,connections/route.ts,sso/route.ts,dispatch/route.ts,reports/route.ts}`, `src/app/(app)/app/integrations/page.tsx`, `src/components/workspace/{integrationClientTypes.ts,IntegrationsPortalView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `27` test files, `333/333` tests passed (`tests/unit/ddoodle-integrations.test.ts` `9/9` tests covering all 4 `/api/workspace/integrations/{connections,sso,dispatch,reports}` routes: `401` unauthenticated, `403` CSRF, pilot/learner consent, non-admin, cross-tenant, disabled-module & revoked connection checks, `400` Zod `.strict()` validation, non-leaking `404` on unknown IDs across all routes, `409` duplicate connection, consumed SSO state replay & `IDENTITY_CONFLICT`, `503` unconfigured persistence, `Cache-Control: no-store`, end-to-end SSO handshake returning `stateOnce`/`nonceOnce` without hashes, `revoke_link` route preserving personal plans, selective cohort dispatch leaving `PersonalPlanInstance` untouched, candidate-safe learner result zero pre-release leakage, consent-scoped teacher reports, monitoring counters with zero signing secrets, cascading connection revocation, and `IntegrationsPortalView` SSR across populated, empty, error, and unconfigured states; `tests/unit/learner-workspace.test.ts` `19/19` updated for `/app/integrations` nav wiring; all 27 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `14.6s`, passed Next internal typecheck (`Checking validity of types ...`), generated `44/44` static pages, and collected build traces (`/app/integrations` `12.8 kB` / `142 kB` First Load JS; `/api/workspace/integrations/{connections,dispatch,reports,sso}` `287 B` / `103 kB`) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all Markdown files after `P17-02` documentation updates: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, `tests/unit/ddoodle-integrations.test.ts`, and `tests/unit/learner-workspace.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P17-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P17-01` DD-oodle & Coaching Ecosystem Integrations Core Contracts Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/server/integrations/*`, `src/server/developer-platform/developer-platform-service.ts`, `src/server/audit/types.ts`, `tests/unit/ddoodle-integrations.test.ts`, and full repository (`server-only` & `ADR-0002` boundaries verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `27` test files, `329/329` tests passed (`tests/unit/ddoodle-integrations.test.ts` `6/6` tests covering connection registration with `institution_admin` + `pilotConsentGranted` + same-tenant `DeveloperAppRecord`, single-use SHA-256 hashed SSO handshake `<= 600s` + universal account linking without duplicate users + replay/takeover rejection, selective non-broadcast assignment & assessment dispatch preserving `PersonalPlanInstance` untouched + signed webhook HMAC-SHA256 verification, candidate-safe learner attempt/result flow with zero pre-release answer-key/score leakage, consent-intersected teacher reporting scopes respecting revocations, cascading token/link/connection revocation preserving universal personal records via `revokeTokensForAppAndSubject`, fail-closed `FirestoreIntegrationRepository` returning `PERSISTENCE_NOT_CONFIGURED`, and 5 redacted `"integration.*"` audit events; all 323 prior tests green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `12.0s`, passed Next internal typecheck (`Checking validity of types ...`), generated `40/40` static pages, and collected build traces within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all Markdown files including `PHASE_17_DDOODLE_INTEGRATIONS.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/ddoodle-integrations.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P17-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P16-03` Phase 16 Resilience Tests, Recovery Hardening & Acceptance Audit Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/developers/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/developers/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/components/workspace/DeveloperPortalView.tsx`, `tests/unit/developer-platform.test.ts`, and full repository (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SDK/SSR integration tests | `npm test` (`vitest run`) | PASS | `26` test files, `323/323` tests passed (`tests/unit/developer-platform.test.ts` `17/17` tests adding OAuth 2.0 PKCE error paths `VALIDATION_ERROR`/`INVALID_PKCE`/`401 CODE_ALREADY_USED`, restricted non-admin 13-scope matrix `400 INVALID_SCOPE` & `403 INSUFFICIENT_SCOPE` across `/api/v1/*`, Bearer revocation `401 TOKEN_REVOKED`, expiry `401 TOKEN_EXPIRED`, cross-user `client_credentials` `403` isolation, monthly quota `429 QUOTA_EXCEEDED` with `X-RateLimit-*`/`Retry-After`, `Idempotency-Key` replay & `409 IDEMPOTENCY_CONFLICT` on `/api/v1/{tests,webhooks}`, strict `.strict()`/`403`/`503` portal routes, live webhook HMAC-SHA256 parity with `verifyStudyBuddyWebhookSignature` & `dead_letter` audit trail, OpenAPI `3.1.0` disk-vs-live parity, and multi-tab SSR resilience across Apps/Webhooks/Usage tabs with zero client `#hex`/`@/server/` leaks; all 26 suites green) |
| Python SDK verification | `python3 -m py_compile sdk/python/study_buddy_sdk.py` + `verify_webhook_signature` & `StudyBuddyClient` assertion script (`Python 3.11.2`) | PASS | Compiled `sdk/python/study_buddy_sdk.py` cleanly (`python_sdk_ok`) and verified `verify_webhook_signature` accepts valid HMAC-SHA256 headers and rejects tampered payloads and expired timestamps (`tolerance=300s`) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `27.7s`, passed Next internal typecheck (`Checking validity of types ...`), generated `40/40` static pages, and collected build traces (`/app/developers` `12.5 kB` / `142 kB` First Load JS, `/api/v1/*`, and `/api/workspace/developers/apps`) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all Markdown files including `PHASE_16_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `sdk/`, `docs/`, `CHANGELOG.md`, and `tests/unit/developer-platform.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P16-03` hardening, tests, acceptance audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P16-02` Versioned `/api/v1/*` Public REST APIs, OpenAPI 3.1 Contract, SDKs & `/app/developers` Portal UI Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/developers/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/developers/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/v1/*`, `src/app/api/workspace/developers/*`, `src/server/developer-platform/openapi-v1.ts`, `sdk/typescript/study-buddy-sdk.ts`, `src/components/workspace/{developerClientTypes.ts,DeveloperPortalView.tsx}`, `src/app/(app)/app/developers/page.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SDK/SSR integration tests | `npm test` (`vitest run`) | PASS | `26` test files, `319/319` tests passed (`tests/unit/developer-platform.test.ts` `13/13` tests covering `GET /api/v1/openapi` 3.1.0 parity with `docs/api/openapi-v1.json`, `POST /api/v1/oauth/token` `client_credentials` & `authorization_code` + PKCE `S256` & single-use replay `400`, `/api/v1/*` Bearer auth `401`, granular scope `403`, per-app rate limits `429` with `X-RateLimit-*` + `Retry-After`, end-to-end `/api/v1/{syllabuses,study-plans,tests,test-attempts,results,analytics,webhooks}` with `Idempotency-Key` replay/conflict `409` and zero pre-release answer-key/result leakage, `/api/workspace/developers/apps` session auth `401`, CSRF `403`, fail-closed `503`, and secret-hash omission, TypeScript SDK `StudyBuddyClient` & `verifyStudyBuddyWebhookSignature`, and `DeveloperPortalView` SSR across populated, empty, and unconfigured states; `tests/unit/learner-workspace.test.ts` `18/18` updated for `/app/developers` nav wiring) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly, passed Next internal typecheck (`Checking validity of types ...`), generated static & dynamic pages (`/app/developers`, `/api/v1/*`, `/api/workspace/developers/apps`), and collected build traces within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, `sdk/**/*.md`, and all `docs/**/*.md` | PASS | Verified all Markdown files including `sdk/typescript/README.md` and `sdk/python/README.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `sdk/`, `docs/`, `CHANGELOG.md`, and `tests/unit/developer-platform.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P16-02` code, API routes, OpenAPI contract, SDKs, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P16-01` Developer Platform & Public REST API Core Contracts Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/server/developer-platform/*`, `src/server/audit/types.ts`, `tests/unit/developer-platform.test.ts`, and full repository (`server-only` & `ADR-0002` boundaries verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `26` test files, `311/311` tests passed (`tests/unit/developer-platform.test.ts` `6/6` tests covering developer app registration, tenant-scoped `institution_admin` verification, rejection of unknown/wildcard/admin scopes `INVALID_SCOPE`, hashed credential issuance with one-time plaintext return, credential rotation/revocation & immediate failure of revoked/suspended principals, OAuth 2.0 Authorization Code + PKCE `S256` flow with redirectUri exact match & single-use code replay rejection & TTL expiry & scope checks, per-app fixed-window rate limiting, canonical-hash request idempotency replay & payload-conflict detection, 5-unit service-specific usage metering & quota caps, HTTPS/SSRF-guarded HMAC-SHA256 signed webhooks with 300s replay window & exponential backoff -> `dead_letter` transitions, fail-closed `FirestoreDeveloperRepository` returning `PERSISTENCE_NOT_CONFIGURED`, and redacted `"developer.*"` audit events; all 305 prior tests green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly, passed Next internal typecheck (`Checking validity of types ...`), generated `30/30` static pages, and collected build traces within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `76` Markdown files (`6` root, `69` `docs/` including `ADR-0011` and `PHASE_16_DEVELOPER_PLATFORM.md`, `1` `.github/`): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/developer-platform.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P16-01` code, tests, ADR-0011, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P15-03` Phase 15 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Route path sanity check | `test -f "src/app/(app)/app/institutions/page.tsx" && test -f "src/app/(app)/app/assignments/page.tsx" && test ! -d "src/app/%28app%29"` | PASS | Verified exact Next.js App Router group path `src/app/(app)/app/{institutions,assignments}/page.tsx` and absence of literal `%28app%29` directory |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | `0` errors, `0` warnings across `src/components/workspace/InstitutionWorkspaceView.tsx`, `src/components/workspace/AssignmentsWorkspaceView.tsx`, `tests/unit/institutions-and-assignments.test.ts`, and full repository (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `25` test files, `305/305` tests passed (`tests/unit/institutions-and-assignments.test.ts` `12/12` tests adding CSRF `403`, Zod `.strict()` `400`, and unconfigured `503` across all 3 `/api/workspace/institutions/*` routes, concurrent cross-institution roles (`teacher` in Inst A, `student` in Inst B), `teacher`/`evaluator`/foreign-admin `403` on `manage_membership`, foreign-admin cross-tenant `403` isolation, last-active-admin self-downgrade `409`, selective notice & assignment distribution without mutating `PersonalPlanInstance.items` byte-for-byte, evaluator score bounds `> maxPoints` & `< 0` `400`, `AssignmentSubmissionHistoryEntry[]` transitions `['created', 'submitted']` -> `['created', 'submitted', 'evaluated']`, active vs revoked consent isolation & zero personal-plan title leakage in teacher reports, post-leave `403` on `/assignments`, non-leaking `404` on unknown report `assignmentId`, and multi-tab SSR resilience across populated, non-admin, consent-active/revoked + confirmation-gated Leave, teacher-report, filtered-empty, and zero-institutions/zero-assignments recovery states; all 25 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint` and `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly, passed Next internal typecheck (`Checking validity of types ...`), generated `30/30` static pages, and collected build traces (`/app/institutions`, `/app/assignments`, and `/api/workspace/institutions/{workspaces,assignments,consents}` with zero client bundle leaks) within the 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `73` Markdown files (`6` root, `66` `docs/` including `PHASE_15_ACCEPTANCE_AUDIT.md`, `1` `.github/`): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/institutions-and-assignments.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P15-03` UI hardening, resilience tests, acceptance audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P15-02` Institution & Assignment API Routes + `/app/institutions` & `/app/assignments` UI Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/institutions/{_helpers.ts,workspaces/route.ts,assignments/route.ts,consents/route.ts}`, `src/app/(app)/app/{institutions,assignments}/page.tsx`, `src/components/workspace/{institutionClientTypes.ts,InstitutionWorkspaceView.tsx,AssignmentWorkspaceView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `25` test files, `304/304` tests passed (`tests/unit/institutions-and-assignments.test.ts` `11/11` tests adding `/api/workspace/institutions/{workspaces,assignments,consents}` `401` unauthenticated, `403` CSRF/origin & `membership !== admin`, `400` Zod `.strict()` validation, `409` duplicate slug / last-active-admin guard, `503` unconfigured persistence, `Cache-Control: no-store`, concurrent cross-institution roles, cohort + selective non-broadcast distribution without mutating `PersonalPlanInstance`, multi-modal assignment submission & teacher evaluation bounds, explicit revocable personal-share consent reflected immediately in teacher reports & non-destructive leave, and SSR + zero `@/server/` & zero `#hex` checks; `tests/unit/learner-workspace.test.ts` `17/17` updated for `/app/institutions` & `/app/assignments` nav wiring; all 25 suites green) |
| Production Next.js build | `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (sequential after `npm run lint`, `lint_applet`, `npm run typecheck`) | PASS (Memory-Capped) | Compiled standalone build cleanly in `26.2s`, passed Next internal typecheck (`Checking validity of types ...`), generated `30/30` static pages, and collected build traces (`/app/institutions` `11.1 kB` / `138 kB` First Load JS, `/app/assignments` `8.15 kB` / `138 kB` First Load JS, `/api/workspace/institutions/{workspaces,assignments,consents}` `254 B` / `103 kB`); uncapped `NODE_ENV=production npm run build` / `compile_applet` deferred in 4096 MB / 0-swap container (`KNOWN_ISSUES.md` #3) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `72` Markdown files (`6` root, `65` `docs/`, `1` `.github/`): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, `tests/unit/institutions-and-assignments.test.ts`, and `tests/unit/learner-workspace.test.ts` | PASS | Verified `0` real secrets/credentials (note: existing `tests/unit/entitlements-and-audit.test.ts` fixture intentionally asserts redaction of a synthetic key string) |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P15-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P15-01` Institutions & Academic Assignment Engine MVP Core Contracts Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/institutions/*`, `src/server/audit/types.ts`, `tests/unit/institutions-and-assignments.test.ts`, and full repository (`server-only` & `ADR-0002` boundaries verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `25` test files, `300/300` tests passed (`tests/unit/institutions-and-assignments.test.ts` `8/8` tests covering concurrent cross-institution roles on universal accounts, `membership !== admin` & slug uniqueness & last-active-admin protection, strict cross-tenant isolation, selective non-broadcast distribution never mutating learner `PersonalPlanInstance`, multi-modal assignment submission & dueAt/late policy & evaluator bounds checks, explicit revocable learner share consents reflected immediately in teacher reports & non-destructive institution leave, fail-closed lazy `FirestoreInstitutionRepository` returning `PERSISTENCE_NOT_CONFIGURED`, and redacted `"institution.*"` audit events; all 292 prior tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified all Markdown files including `PHASE_15_INSTITUTIONS_AND_ASSIGNMENTS.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/institutions-and-assignments.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P15-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P14-03` Phase 14 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/commerce/commerce-service.ts`, `src/components/workspace/CommerceCheckoutView.tsx`, `src/components/workspace/CreatorPayoutsView.tsx`, `tests/unit/commerce-and-subscriptions.test.ts`, and full repository (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `24` test files, `292/292` tests passed (`tests/unit/commerce-and-subscriptions.test.ts` `23/23` tests adding Zod `.strict()` client-price tamper rejection `400 VALIDATION_ERROR`, expired/currency-mismatched/inapplicable/exhausted coupon edge cases `400 INVALID_COUPON`, payment gateway decline `402 PAYMENT_FAILED` without partial order/ledger writes, cross-user bundle publish & unauthorized institutional scope `403 FORBIDDEN`, bundle checkout idempotency & `ADR-0009` non-transitivity, partial refund + idempotent replay (single gateway call) + over-refund rejection + chargeback reversal with `DENIED_REVOKED`, payout idempotency replay & zero buyer PII, scoped subscription `ADR-0009` isolation + foreign `404` + decoupled API-request limit `409 USAGE_LIMIT_EXCEEDED` + immediate cancellation revocation, and SSR resilience across empty, unconfigured gateway, inline error recovery, null reconciliation, and discrepancy alert states; all 24 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/checkout`, `/app/creator/payouts`, and `/api/workspace/commerce/{orders,subscriptions,payouts}` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified all Markdown files including `PHASE_14_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/commerce-and-subscriptions.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P14-03` code, UI hardening, resilience tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P14-02` Checkout, Subscription & Creator Payout API Routes + `/app/checkout` & `/app/creator/payouts` UI Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/commerce/{_helpers.ts,orders/route.ts,subscriptions/route.ts,payouts/route.ts}`, `src/app/(app)/app/{checkout,creator/payouts}/page.tsx`, `src/components/workspace/{commerceClientTypes.ts,CommerceCheckoutView.tsx,CreatorPayoutsView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `24` test files, `288/288` tests passed (`tests/unit/commerce-and-subscriptions.test.ts` `19/19` tests adding `/api/workspace/commerce/{orders,subscriptions,payouts}` `401` unauthenticated, `403` CSRF/origin, `400` Zod `.strict()` rejection of client price/status overrides, `404` non-leaking buyer/seller refund & order isolation, `409` `USAGE_LIMIT_EXCEEDED` / `INSUFFICIENT_PAYOUT_BALANCE`, `503` unconfigured gateway & persistence, `Cache-Control: no-store`, end-to-end checkout + coupon + replay idempotency + refund entitlement revocation, subscription activation + separate AI/API usage metering + period-end & immediate cancellation, creator payout + bundle + reconciliation lifecycle, and SSR + zero `@/server/` & zero `#hex` checks; `tests/unit/learner-workspace.test.ts` `16/16` updated for `/app/checkout` & `/app/creator/payouts` nav wiring; all 24 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/checkout` (`11.6 kB` / `139 kB` First Load JS), `/app/creator/payouts` (`9.9 kB` / `137 kB` First Load JS), and `/api/workspace/commerce/{orders,subscriptions,payouts}` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified all Markdown files (`6` root, `63` `docs/`, `1` `.github/`): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/commerce-and-subscriptions.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P14-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P14-01` Commerce, Subscriptions & Creator Monetisation Core Contracts Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/commerce/*`, `src/server/audit/types.ts`, `tests/unit/commerce-and-subscriptions.test.ts`, and full repository (`server-only` & `ADR-0002` boundaries verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `24` test files, `282/282` tests passed (`tests/unit/commerce-and-subscriptions.test.ts` `14/14` tests covering server-authoritative pricing & coupon validation, idempotent checkout & bundles & `ADR-0009` non-transitivity, full/partial refunds & chargebacks with entitlement revocation, scoped subscriptions with decoupled usage ledgers, creator revenue share & payouts & zero-discrepancy reconciliation, fail-closed unconfigured gateway and persistence; all 268 prior tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified all Markdown files (`6` root, `63` `docs/`, `1` `.github/`): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/commerce-and-subscriptions.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P14-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P13-03` Phase 13 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-02)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/MarketplaceDiscoveryView.tsx`, `src/components/workspace/CreatorWorkspaceView.tsx`, `tests/unit/marketplace-discovery.test.ts`, and full repository (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `23` test files, `268/268` tests passed (`tests/unit/marketplace-discovery.test.ts` `12/12` tests adding visibility isolation across draft, archived, private, invite-only, and unlisted listings with zero `unlistedShareToken` leakage; `ADR-0009` non-transitivity, dynamic revocation, and fail-closed non-free self-enrolment `403 PAYMENT_OR_INVITE_REQUIRED`; eligible-user-only reviews with ratings recalculation, idempotency, and multi-user average; and client-boundary + SSR resilience for both `MarketplaceDiscoveryView` and `CreatorWorkspaceView`; all 23 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/discover` (`16.5 kB`, `143 kB` First Load JS), `/app/creator` (`18.2 kB`, `145 kB` First Load JS), and `/api/workspace/marketplace/{discover,creator,access,reviews}` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `68` Markdown files (`6` root, `61` `docs/`, `1` `.github/`) including `PHASE_13_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/marketplace-discovery.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P13-03` code, UI hardening, resilience tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P13-02` Marketplace Discovery, Creator Workspace, Access Grant & Review API Routes + `/app/discover` & `/app/creator` UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/marketplace/{_helpers.ts,discover/route.ts,creator/route.ts,access/route.ts,reviews/route.ts}`, `src/app/(app)/app/{discover,creator}/page.tsx`, `src/components/workspace/{marketplaceClientTypes.ts,MarketplaceDiscoveryView.tsx,CreatorWorkspaceView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `23` test files, `264/264` tests passed (`tests/unit/marketplace-discovery.test.ts` `8/8` tests adding `/api/workspace/marketplace/{discover,creator,access,reviews}` `401` unauthenticated, `403` CSRF / unauthorized tenant scope / `PAYMENT_OR_INVITE_REQUIRED` / non-owner invite / `SELF_REVIEW_NOT_ALLOWED` / `REVIEW_NOT_ELIGIBLE`, `400` Zod validation, `404` non-leaking hidden/private/invalid-token/foreign lookups, `409 HANDLE_TAKEN`, `503` unconfigured persistence, `Cache-Control: no-store`, end-to-end discovery + unlisted share-token preview without leaking `unlistedShareToken` + free enrolment + creator invite + `ADR-0009` non-transitivity + eligible reviews + owner-only zero-PII analytics, and SSR populated/empty smoke checks + zero `@/server/` & zero `#hex` source checks; `tests/unit/learner-workspace.test.ts` `15/15` updated for `/app/discover` & `/app/creator` nav wiring; all 23 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly in `13.8s`; `24/24` static pages; `/app/discover` (`7.22 kB` / `138 kB` First Load JS), `/app/creator` (`8.63 kB` / `140 kB` First Load JS), and `/api/workspace/marketplace/{access,creator,discover,reviews}` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `67` Markdown files (`6` root, `60` `docs/`, `1` `.github/`): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/marketplace-discovery.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P13-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P13-01` Community Sharing, Content Discovery & Marketplace Foundation Core Contracts Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/marketplace/*`, `src/server/entitlements/{types,firestore-entitlement-repository}.ts`, `src/server/audit/types.ts`, `tests/unit/marketplace-discovery.test.ts`, and full repo (`server-only` & `ADR-0002` boundaries verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `23` test files, `261/261` tests passed (`tests/unit/marketplace-discovery.test.ts` `5/5` tests covering Principle 15 anti-auto-verification & handle uniqueness, ownership/licensing `redistributionAllowed: false`, 4-visibility isolation & `unlistedShareToken` non-leakage, `ADR-0009` free/invite/complimentary grant flows & non-transitivity with paid self-enrol rejection, eligible-user-only reviews across `entitlement_grant`/`completed_attempt`/`adopted_plan`, owner-only zero-PII creator analytics, redacted audit logs, and fail-closed `FirestoreMarketplaceRepository`; all 256 prior tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly in `13.9s`; `20/20` static pages and all routes compiled with zero errors |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `67` Markdown files (`6` root, `60` `docs/`, `1` `.github/`) including `PHASE_13_COMMUNITY_AND_MARKETPLACE.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/marketplace-discovery.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Sandbox container does not contain `.git` directory; all `P13-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P12-03` Phase 12 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/LearningProgressView.tsx`, `tests/unit/planner-assessment-integration.test.ts`, and full repo (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `22` test files, `256/256` tests passed (`planner-assessment-integration.test.ts` `12` tests adding `ADR-0009` matching-`resourceId` `"study_plan"` non-transitivity & dynamic revocation via API, zero pre-release leakage across `/sync` (`409 EVALUATION_NOT_RELEASED`) & `/summary` + non-leaking `404` & `503` fail-closed mutation persistence, idempotent multi-evaluation sync separating practice vs examination accuracy without mutating `PersonalPlanInstance.items`, and `LearningProgressView` client-bundle isolation + SSR resilience across populated overview badges, entitlement-revoked links with preserved draft error alerts, filtered-empty `"Reset filters"`, zero-data empty states, and load-error recovery; all 22 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/progress` (`12.4 kB`, `139 kB` First Load JS) and `/api/workspace/learning-loop/{links,summary,sync}` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `66` Markdown files (`6` root, `59` `docs/`, `1` `.github/`) including `PHASE_12_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/planner-assessment-integration.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P12-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P12-02` Planner–Assessment Integration API Routes & `/app/progress` Dashboard UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/learning-loop/{_helpers.ts,summary/route.ts,links/route.ts,sync/route.ts}`, `src/app/(app)/app/progress/page.tsx`, `src/components/workspace/{learningLoopClientTypes.ts,LearningProgressView.tsx}`, `src/components/layout/AppShell.tsx`, `src/components/workspace/LearnerDashboardView.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `22` test files, `252/252` tests passed (`planner-assessment-integration.test.ts` `8` tests adding `/api/workspace/learning-loop/{summary,links,sync}` `401` unauthenticated, `403` CSRF & `ADR-0009` paid-test non-transitivity, `400` invalid JSON & Zod validation, `404` non-leaking cross-user/unknown lookups, `409 EVALUATION_NOT_RELEASED`, `503` unconfigured Firestore, `200`/`201` + `Cache-Control: no-store`, full API link -> sync -> idempotent replay -> summary -> dynamic entitlement revocation lifecycle without mutating `PersonalPlanInstance.items`, `buildLearnerWorkspaceNav` `/app/progress` wiring, and `LearningProgressView` SSR populated/empty/unconfigured + zero `#hex` + zero `@/server/` client-file verification; `learner-workspace.test.ts` `15` tests updated; all 22 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/progress` (`12.1 kB`, `139 kB` First Load JS) and `/api/workspace/learning-loop/{links,summary,sync}` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs, `.github/`, and all `docs/**/*.md` | PASS | Verified `65` Markdown files (`6` root, `58` `docs/`, `1` `.github/`): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and updated tests | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P12-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P12-01` Planner–Assessment Loop, Topic Mastery & Error Notebook Integration Core Contracts Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/learning-loop/*`, `src/server/audit/types.ts`, and `tests/unit/planner-assessment-integration.test.ts` (all server modules enforce `import 'server-only'`) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `22` test files, `249/249` tests passed (`planner-assessment-integration.test.ts` `5` tests covering `ADR-0009` entitlement non-transitivity + dynamic revocation reflection in `buildLearnerLearningLoopSummary`, zero pre-release leakage on `unreleased` evaluation sync & summary omission, strict separation of self-reported schedule coverage vs measured assessment mastery + idempotent Error Notebook capture + approval-gated `"pending"` proposal staging without mutating `PersonalPlanInstance.items`, practice vs examination accuracy tracking + `assignment_ref` links + optional `instanceId` sync, cross-user `NOT_FOUND` isolation, and fail-closed `FirestoreLearningLoopRepository`; all 21 prior suites `244` tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `66` Markdown files including `PHASE_12_PLANNER_ASSESSMENT_INTEGRATION.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/planner-assessment-integration.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P12-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P11-03` Phase 11 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/ResultsAnalyticsView.tsx`, `tests/unit/evaluation-and-rankings.test.ts`, and full repo (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `21` test files, `244/244` tests passed (`evaluation-and-rankings.test.ts` `12` tests adding multi-evaluator AI-vs-human non-overwrite with late low-confidence AI flag + 3-revision `recalculationHistory` audit transitions, official ranking invariants — first-eligible-attempt dominance, deterministic tie-breakers, `minimumParticipantThreshold`, `anonymous`/`disabled`/`private` visibility — + `ADR-0009` `"study_plan"` -> `"test"` non-transitivity, pre-release zero-leakage across `GET` list/detail + `503` fail-closed rankings persistence, and `ResultsAnalyticsView` client-bundle isolation + SSR recovery states across released/unreleased/examiner/rankings/filtered-empty/error-retry; all 21 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/results`, `/api/workspace/results/evaluations`, and `/api/workspace/results/rankings` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `65` Markdown files including `PHASE_11_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/evaluation-and-rankings.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P11-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P11-02` Evaluation, Result Scorecard, Review & Rankings API Routes & `/app/results` Workspace UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/results/{_helpers.ts,evaluations/route.ts,rankings/route.ts}`, `src/app/(app)/app/results/page.tsx`, `src/components/workspace/{evaluationClientTypes.ts,ResultsAnalyticsView.tsx}`, `src/components/layout/AppShell.tsx`, `src/components/workspace/LearnerDashboardView.tsx`, and updated tests (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `21` test files, `240/240` tests passed (`evaluation-and-rankings.test.ts` `8` tests adding `/api/workspace/results/{evaluations,rankings}` `401` unauthenticated, `403` CSRF / non-owner examiner / `RANKING_ACCESS_DENIED`, `400` invalid JSON & Zod validation, `409` `ATTEMPT_NOT_SUBMITTED` & `REVIEW_REQUIRED`, `404` non-leaking cross-user/unknown lookups, `503` unconfigured persistence, `200`/`201` + `Cache-Control: no-store`, full API evaluate -> sanitized zero pre-release leakage -> human review -> late AI review preserving human marks -> auditable recalculation -> release -> scorecard & official anonymous ranking board lifecycle, `buildLearnerWorkspaceNav` `/app/results` wiring, and `ResultsAnalyticsView` SSR released/unreleased/empty/unconfigured + zero `#hex` verification; `learner-workspace.test.ts` `15` tests updated; all 21 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/results`, `/api/workspace/results/evaluations`, and `/api/workspace/results/rankings` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `64` Markdown files: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and updated tests | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P11-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P11-01` (`P11-01-FINISH`) Evaluation, Results, Rankings & Analytics Core Contracts Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/evaluation/*`, `src/server/audit/types.ts`, and `tests/unit/evaluation-and-rankings.test.ts` (all server modules enforce `import 'server-only'`) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `21` test files, `237/237` tests passed (`evaluation-and-rankings.test.ts` `5` tests covering deterministic objective scoring across all 8 objective types including `assertion_reason` + negative marking ONLY on attempted incorrect answers + sectional analytics, AI rubric evaluation with examiner/owner authorization + confidence/uncertainty/review flags + human review/moderation that AI NEVER silently overwrites, release-policy gating & zero pre-release leakage in `CandidateResultView`, first-eligible-attempt official rankings excluding repeat/practice attempts + tie-breakers + minimum threshold + anonymous masking, and auditable recalculation preserving human overrides & `recalculationHistory` + cross-user/authorization denial + fail-closed `FirestoreEvaluationRepository`; all 20 prior suites `232` tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `64` Markdown files including `PHASE_11_EVALUATION_AND_RANKINGS.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, `CHANGELOG.md`, and `tests/unit/evaluation-and-rankings.test.ts` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P11-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P10-03` Phase 10 Resilience Tests, Interruption/Recovery Polish & Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/ExamWorkspaceView.tsx`, `tests/unit/exam-delivery.test.ts`, and full repo (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `20` test files, `232/232` tests passed (`exam-delivery.test.ts` `14` tests adding server-clock progression across `officialDeadlineAt -> inGraceWindow -> graceDeadlineAt` with `auto_submitted_expired` transition + section locking + `ATTEMPT_EXPIRED` late-save rejection + prior answer preservation, API idempotent submission replay & `maxAttempts` ranking governance, sectional `lockOnExit` / timer expiry `409 SECTION_LOCKED`, zero pre-release leakage across objective, numerical, descriptive & explanation-slot media in `examination` mode vs immediate feedback in `practice`/`revision` modes, `ADR-0009` `"study_plan"` -> `"test"` non-transitivity, and `ExamWorkspaceView` SSR error recovery preserving unsaved drafts + auto-expired summary + filtered-empty `"Reset filters"` recovery; all 20 suites green) |
| Production Next.js build | `compile_applet` (`NODE_ENV=production npm run build`) | PASS | Compiled standalone build cleanly; `/app/exams` and `/api/workspace/exams/attempts` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `63` Markdown files including `PHASE_10_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P10-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P10-02` Examination Delivery, Practice & Revision API Routes & `/app/exams` Workspace UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/exams/{_helpers.ts,attempts/route.ts}`, `src/app/(app)/app/exams/page.tsx`, `src/components/workspace/{examDeliveryClientTypes.ts,ExamWorkspaceView.tsx}`, and `tests/unit/exam-delivery.test.ts` (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `20` test files, `228/228` tests passed (`exam-delivery.test.ts` `10` tests adding `/api/workspace/exams/attempts` `401` unauthenticated, `403` CSRF & unentitled paid test attempt, `400` Zod validation, `409` `LOBBY_COUNTDOWN_ACTIVE` & `SECTION_LOCKED` & `PRACTICE_FEEDBACK_NOT_ALLOWED`, `404` non-leaking cross-user/unknown `attemptId`, `503` unconfigured persistence, `200`/`201` + `Cache-Control: no-store`, full API waiting-lobby -> start -> save_answer -> switch_section -> idempotent submit flow with zero answer-key leakage in `examination` mode vs immediate `practice_feedback` in `practice` mode, `buildLearnerWorkspaceNav` `/app/exams` wiring, and `ExamWorkspaceView` SSR waiting lobby / active runner / empty / error / unconfigured + zero `#hex` / zero `@/server/` client file scan; all 20 suites green) |
| Production Next.js build | `compile_applet` (`NODE_ENV=production npm run build`) | PASS | Compiled standalone build cleanly; `/app/exams` and `/api/workspace/exams/attempts` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rn '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `62` Markdown files: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P10-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P10-01` Examination Delivery, Waiting Lobby, Server-Authoritative Timer & Attempt Lifecycle Core Contracts Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/exam-delivery/*`, `src/server/audit/types.ts`, and `tests/unit/exam-delivery.test.ts` (all server modules enforce `import 'server-only'`) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `20` test files, `223/223` tests passed (`exam-delivery.test.ts` `5` tests covering full waiting-lobby-to-idempotent-submit lifecycle + redacted audit events, server-authoritative overall deadlines + grace windows + auto-expiry without extending deadlines on disconnect/reconnect, sectional timers + `lockOnExit` + `allowRevisit` enforcement, `isFirstEligibleRankingAttempt` + `maxAttempts` limits while keeping `practice`/`revision` modes open, and `examination` vs `practice`/`revision` answer-visibility rules + `ADR-0009` entitlement non-transitivity + cross-user `NOT_FOUND` isolation + fail-closed `FirestoreAttemptRepository`; all 19 prior suites `218` tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Zero client `@/server/` import check | `! grep -rnE '@/server/' src/components` | PASS | `0` matches across `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `62` Markdown files including `PHASE_10_EXAM_DELIVERY.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P10-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P9-03` Phase 9 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/TestBuilderView.tsx`, `tests/unit/test-builder.test.ts`, and full repo (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `19` test files, `218/218` tests passed (`test-builder.test.ts` `14` tests adding multi-version `v1 -> v2 -> v3` byte-for-byte snapshot immutability across source Question Bank revisions and draft updates, zero pre-release leakage across objective MCQ, numerical range, descriptive rubric & explanation-slot media, full `ADR-0009` entitlement & non-transitivity matrix `public_discoverable` + `free` vs `paid` with `"study_plan"` non-transitivity, fail-closed `503` across endpoints, and `TestBuilderView` SSR zero-tests/zero-banks/error-recovery assertions preserving unsaved draft edits; all 19 suites green) |
| Production Next.js build | `compile_applet` (`NODE_ENV=production npm run build`) | PASS | Compiled standalone build cleanly; `/app/tests`, `/api/workspace/assessments/tests`, and `/api/workspace/assessments/preview` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `61` Markdown files including `PHASE_09_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P9-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P9-02` Test Builder API Routes & `/app/tests` Configuration, Preview & Publish UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/assessments/{_helpers.ts,tests/route.ts,preview/route.ts}`, `src/app/(app)/app/tests/page.tsx`, `src/components/workspace/{testBuilderClientTypes.ts,TestBuilderView.tsx}`, and `tests/unit/test-builder.test.ts` (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `19` test files, `214/214` tests passed (`test-builder.test.ts` `10` tests adding `/api/workspace/assessments/{tests,preview}` `401` unauthenticated, `403` CSRF & unauthorized institutional scope & unentitled paid preview, `400` invalid sectional timer & missing `snapshotId`, `404` non-leaking cross-user/unknown `testId`/`snapshotId`, `503` unconfigured persistence, `200`/`201` + `Cache-Control: no-store`, `v1` vs `v2` snapshot immutability, zero answer-key/rubric leakage on preview, `buildLearnerWorkspaceNav` `/app/tests` wiring, and `TestBuilderView` SSR populated/filtered-empty/unconfigured + zero `#hex` / zero `@/server/` client file scan; all 19 suites green) |
| Production Next.js build | `compile_applet` (`npm run build`) | PASS | Compiled standalone build cleanly; `/app/tests`, `/api/workspace/assessments/tests`, and `/api/workspace/assessments/preview` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `60` Markdown files: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P9-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P9-01` Test Builder & Immutable Published Snapshots Core Contracts Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/assessments/*`, `src/server/audit/types.ts`, and `tests/unit/test-builder.test.ts` (all server modules enforce `import 'server-only'`) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `19` test files, `209/209` tests passed (`test-builder.test.ts` `5` tests covering draft validation across `personal`/`institution`/`public` scopes + timing/section invariants, `publishTestVersion` `v1` byte-for-byte snapshot immutability across subsequent `reviseQuestionEntry` and `updateTestDraft` edits + `v2` creation & redacted audit emission, `buildCandidateSafePreview` zero answer-key/rubric/explanation leakage, `ADR-0009` `public_discoverable` + `free` vs `paid` entitlement separation & non-transitivity, and cross-user isolation + fail-closed `FirestoreAssessmentRepository`; all 18 prior suites `204` tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `60` Markdown files including `PHASE_09_TEST_BUILDER.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P9-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P8-03` Phase 8 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/QuestionBankView.tsx`, `tests/unit/question-bank.test.ts`, and full repo (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `18` test files, `204/204` tests passed (`question-bank.test.ts` `16` tests adding multi-revision `v1 -> v2 -> v3` byte-for-byte snapshot immutability across objective/descriptive/case-study/media types, draft-import malformed/invalid-type error recovery + Principle 15 downgrade with `autoPublished: false` & `creditsConsumed: 0`, cross-user `404` & unconfigured `503` across all endpoints, and `QuestionBankView` SSR filtered-empty/empty-bank/error-recovery assertions; all 18 suites green) |
| Production Next.js build | `rm -rf .next && NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app/question-bank`, `/api/workspace/question-bank/banks`, and `/api/workspace/question-bank/questions` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Node link verifier across root docs and all `docs/**/*.md` | PASS | Verified `59` Markdown files including `PHASE_08_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P8-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P8-02` Question Bank API Routes & `/app/question-bank` Authoring UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/question-bank/{_helpers.ts,banks/route.ts,questions/route.ts}`, `src/app/(app)/app/question-bank/page.tsx`, `src/components/workspace/{questionBankClientTypes.ts,QuestionBankView.tsx}`, and `tests/unit/question-bank.test.ts` (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `18` test files, `200/200` tests passed (`question-bank.test.ts` `12` tests adding `/api/workspace/question-bank/{banks,questions}` `401` unauthenticated, `403` CSRF & unauthorized institutional scope, `400` validation, `404` non-leaking cross-user isolation, `503` unconfigured persistence, `200`/`201` + `Cache-Control: no-store`, Principle 15 anti-auto-verification, `revise` snapshot capture, 0-credit `import_draft` without auto-publish, `buildLearnerWorkspaceNav` `/app/question-bank` wiring, and `QuestionBankView` SSR populated/empty/unconfigured + zero `#hex` / zero `@/server/` client file scan; all 18 suites green) |
| Production Next.js build | `rm -rf .next && NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app/question-bank`, `/api/workspace/question-bank/banks`, and `/api/workspace/question-bank/questions` compiled with zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `58` Markdown files (`941` relative links): `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P8-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P8-01` Question Bank & Extensible Question Engine Core Contracts Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/question-bank/*`, `src/server/audit/types.ts`, and `tests/unit/question-bank.test.ts` (all server modules enforce `import 'server-only'`) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `18` test files, `195/195` tests passed (`question-bank.test.ts` `7` tests covering 15-type `QUESTION_TYPE_REGISTRY`, 4 bank scopes `personal`/`institution`/`community`/`verified` + `tenantId` boundaries, objective/descriptive/case-study/media question validation & filtering, `reviseQuestionEntry` version increment vs deep-frozen `buildImmutableQuestionSnapshot` immutability, `importQuestionDraftFromPromptStudio` `imported_unverified` staging without auto-publish/auto-verify, cross-user/tenant + `ADR-0009` entitlement isolation, and fail-closed `FirestoreQuestionBankRepository`; all 17 prior suites `188` tests green) |
| Production Next.js build | `rm -rf .next && NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `58` Markdown files (`928` relative links) including `PHASE_08_QUESTION_BANK.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P8-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P7-03` Phase 7 Resilience Tests, Recovery Polish & Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/LearningPlannerView.tsx`, `tests/unit/calendar-and-adaptive-planning.test.ts`, and full repo (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `17` test files, `188/188` tests passed (`calendar-and-adaptive-planning.test.ts` `11` tests adding upstream calendar `time_or_title_mismatch` & `external_deleted` conflict reconciliation + conflict clearing without duplicates, skipped-item exclusion, Error Notebook resolution toggle cycles, cross-user `404` on `propose_revision`, proposal replay idempotency vs conflicting decision `400` denial, and `LearningPlannerView` SSR conflict/empty checks; all 17 suites green) |
| Production Next.js build | `rm -rf .next && NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly in `16.8s`; `10/10` static pages generated; `/app/planner` (`13.8 kB`, `143 kB` First Load JS), `/api/workspace/planner/{calendar-sync,error-notebook,proposals}` (`208 B`, `103 kB`) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `57` Markdown files (`896` relative links) including `PHASE_07_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P7-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P7-02` Calendar Sync, Error Notebook & Adaptive Planning API Routes & UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/planner/{_helpers.ts,calendar-sync/route.ts,error-notebook/route.ts,proposals/route.ts}`, `src/app/(app)/app/planner/page.tsx`, `src/components/workspace/{plannerClientTypes.ts,LearningPlannerView.tsx}`, and `tests/unit/calendar-and-adaptive-planning.test.ts` (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `17` test files, `185/185` tests passed (`calendar-and-adaptive-planning.test.ts` `8` tests adding `/api/workspace/planner/{calendar-sync,error-notebook,proposals}` `401`/`403` CSRF/`400`/`404` non-leaking cross-user isolation/`503` unconfigured provider & persistence/`200`/`201` + `no-store`, accept/reject schedule preservation, `LearningPlannerView` SSR assertions across External Calendar Sync, 7 Error Notebook categories & Accept/Reject buttons, plus zero `#hex` / zero `@/server/` client file scan; all 17 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified relative links across all Markdown files: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P7-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P7-01` Calendar Provider Adapter, Error Notebook & Adaptive Planning Contracts Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/calendar-sync/*`, `src/server/adaptive-planning/*`, `src/server/audit/types.ts`, and `tests/unit/calendar-and-adaptive-planning.test.ts` (all server modules enforce `import 'server-only'`) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `17` test files, `182/182` tests passed (`calendar-and-adaptive-planning.test.ts` `5` tests covering fail-closed `GoogleCalendarAdapter` `PROVIDER_NOT_CONFIGURED`, duplicate prevention & `time_or_title_mismatch` / `external_deleted` conflict detection preserving Study Buddy internal schedules as source of truth, all 7 blueprint Error Notebook categories + `ownerUserId` isolation, explicit-approval-gated `"pending"` -> `"accept"` / `"reject"` adaptive planning proposals, redacted audit events, and fail-closed `FirestoreCalendarSyncRepository` / `FirestoreAdaptivePlanningRepository`; all 16 prior suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `55` Markdown files (`842` relative links) including `PHASE_07_CALENDAR_AND_ADAPTIVE_PLANNING.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P7-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P6-03` Learning Planner Resilience, Recurrence/Reminder Tests & Phase 6 Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/workspace/{plannerClientTypes.ts,LearningPlannerView.tsx}`, `tests/unit/learning-planner.test.ts`, and full repo (`ADR-0002` zero `@/server/` client imports verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/SSR integration tests | `npm test` (`vitest run`) | PASS | `16` test files, `177/177` tests passed (`learning-planner.test.ts` `10` tests adding all 5 `RecurrencePattern` & 6 `ScheduleItemStatus` coverage/reminder verification, `formatRecurrenceLabel`, `/api/workspace/planner/schedule` `400` validation + cross-user `404` + `no-store`, `/api/workspace/planner/instances` `"accept_merge"` & `"reject"` edit preservation, and `LearningPlannerView` SSR `loadError` alert banner + quick status selector + recurrence label assertions; all 16 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly in `11.6s`; `10/10` static pages generated; `/app/planner` (`10.3 kB`, `139 kB` First Load JS), `/api/workspace/planner/{plans,instances,schedule}` (`200 B`, `103 kB`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified relative links across all docs including `PHASE_06_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P6-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P6-02` Learning Planner API Routes, `/app/planner` UI & Internal Reminders Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/planner/*`, `src/app/(app)/app/planner/page.tsx`, `src/components/workspace/{plannerClientTypes.ts,LearningPlannerView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and `tests/unit/{learning-planner,learner-workspace}.test.ts` (`ADR-0002` client isolation verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/UI integration tests | `npm test` (`vitest run`) | PASS | `16` test files, `174/174` tests passed (`learning-planner.test.ts` `7` tests adding `/api/workspace/planner/{plans,instances,schedule}` `401`/`403` CSRF/`400`/`404` non-leaking cross-user isolation/`503` unconfigured/`200`/`201` + `no-store`, `buildLearnerWorkspaceNav` `/app/planner` wiring, `buildPlannerReminders` + `computeClientCoveragePercent`, SSR `LearningPlannerView` populated/empty/unconfigured checks, zero `#hex` & zero `@/server/` client checks; `learner-workspace.test.ts` `15` tests; all 16 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly in `12.1s`; `10/10` static pages generated; `/app/planner` (`10.1 kB`, `139 kB` First Load JS), `/api/workspace/planner/{plans,instances,schedule}` (`200 B`, `103 kB`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified relative links across all Markdown files: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P6-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P6-01` Study Buddy Learning Planner MVP Core Contracts & Repositories Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/learning-planner/*`, `src/server/audit/types.ts`, and `tests/unit/learning-planner.test.ts` (strict `import 'server-only'` boundaries preserved) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `16` test files, `172/172` tests passed (`learning-planner.test.ts` `5` tests covering source-vs-personal adoption isolation, `publishNewSourceVersion` non-destructive `pendingSourceUpdate` + `accept_merge` / `reject`, `computeProgressCoveragePercent` across all 6 `ScheduleItemStatus` values distinct from `masteryPercent`, cross-user `ownerUserId` + `ADR-0009` visibility/entitlement boundaries, invalid date/ID rejection, and fail-closed unconfigured `FirestorePlannerRepository`; all 15 prior suites `167` tests green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly in `11.4s`; `10/10` static pages generated; zero client bundle leaks |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified relative links across all Markdown files including `PHASE_06_LEARNING_PLANNER.md`: `0` broken links |
| Workspace secret scan & hygiene check | Secret regex scan across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` | PASS | Verified `0` real secrets/credentials |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P6-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P5-03` Import-to-Workspace Draft Materialisation, Error Recovery & Phase 5 Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/prompt-studio/*`, `src/server/audit/types.ts`, `src/app/api/workspace/imports/route.ts`, `src/components/workspace/{promptStudioClientTypes.ts,ImportCentreView.tsx}`, and `tests/unit/prompt-studio-and-import.test.ts` (`ADR-0002` client isolation preserved) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/UI integration tests | `npm test` (`vitest run`) | PASS | `15` test files, `167/167` tests passed (`prompt-studio-and-import.test.ts` `17` tests adding `P5-03` materialisation for `syllabus`, forced-private `resource_manifest`, and `study_plan` goal drafts with zero auto-scheduled focus/deadline items, idempotent replay, redacted `import.draft.materialized` audit emission, `400`/`404`/`503` + `no-store` guards, recovery after validation errors, and `ImportCentreView` materialisation SSR checks; all 15 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app/imports` (`5.92 kB`, `138 kB` First Load JS), `/app/prompt-studio` (`5.12 kB`, `138 kB`), `/api/workspace/imports` (`192 B`, `103 kB`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified relative links across all docs including `PHASE_05_ACCEPTANCE_AUDIT.md`: `0` broken links |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P5-03` code, tests, audit, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P5-02` Prompt Studio & Import Centre API Routes, Interactive UI & Guidance Library Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/{prompt-studio,imports}/route.ts`, `src/app/(app)/app/{prompt-studio,imports}/page.tsx`, `src/components/workspace/{promptStudioClientTypes.ts,PromptStudioView.tsx,ImportCentreView.tsx,LearnerDashboardView.tsx}`, `src/components/layout/AppShell.tsx`, and `tests/unit/{prompt-studio-and-import,learner-workspace}.test.ts` (`ADR-0002` zero `@/server/` client imports verified) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API/UI integration tests | `npm test` (`vitest run`) | PASS | `15` test files, `165/165` tests passed (`prompt-studio-and-import.test.ts` `15` tests covering `/api/workspace/prompt-studio` `GET`/`POST` `401`/`403` CSRF/`400`/`200` with `creditsConsumed: 0`, `/api/workspace/imports` `GET`/`POST` `stage`/`approve` with `401`/`403` CSRF + tenant denial/`400`/`404` cross-user isolation/`503` unconfigured/`201`, `buildLearnerWorkspaceNav` entries, SSR `PromptStudioView` & `ImportCentreView` error/unconfigured states + zero `#hex` / zero `@/server/` assertions; `learner-workspace.test.ts` `15` tests; all 15 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app/prompt-studio` (`5.12 kB`, `138 kB` First Load JS), `/app/imports` (`5.28 kB`, `138 kB`), `/api/workspace/prompt-studio` (`192 B`, `103 kB`), `/api/workspace/imports` (`192 B`, `103 kB`) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified relative links after all `P5-02` doc updates: `0` broken links |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P5-02` code, API routes, UI, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P5-01` Prompt Studio & JSON Import Centre Core Contracts, Versioned Schemas & Validation Pipeline Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/prompt-studio/*` and `tests/unit/prompt-studio-and-import.test.ts` (all server modules enforce `import 'server-only'`) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & integration tests | `npm test` (`vitest run`) | PASS | `15` test files, `161/161` tests passed (`prompt-studio-and-import.test.ts` `11` tests covering zero-credit `buildExternalAiPrompt` across all 7 task kinds, JSON Schema `2020-12` `v1.0.0` validation for all 4 artifact kinds, `validateImportPayload` multi-stage syntax/version/fields/duplicates/business rules + `unsupportedFields` warnings, `stageImportDraft` idempotency & `approveDraftImport` owner/scope gates, and fail-closed unconfigured `FirestoreImportRepository`; all prior 14 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; zero client bundle leaks |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `50` Markdown files (`644` relative links): `0` broken links (prior to final `TEST_EVIDENCE.md` edit; re-verified after all doc edits) |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md` |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P5-01` code, schemas, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P4-03` Topic-Resource Mapping, Search/Filter Resilience & Phase 4 Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `SyllabusManagerView.tsx`, `ResourceLibraryView.tsx`, and `tests/unit/syllabus-and-resources.test.ts` (`ADR-0002` client boundary cleanly satisfied with zero `@/server/*` imports) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | `14` test files, `150/150` tests passed (`syllabus-and-resources.test.ts` 27 tests adding multi-topic/multi-syllabus canonical mapping without duplication + idempotency, deep syllabus/resource filter helpers, and error/unconfigured `StateSurface` resilience + zero `#hex` checks; all prior 13 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app/syllabus` (`8.03 kB`, `137 kB` First Load JS), `/app/resources` (`8.05 kB`, `137 kB`), `/api/workspace/{syllabus,resources}` (`187 B`, `103 kB`) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `50` Markdown files (`600+` relative links): `0` broken links |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md`; no AI Studio sandbox artifacts in workspace |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P4-03` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P4-02` Syllabus & Resource Library API Routes and Management UI Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/app/api/workspace/{syllabus,resources}/route.ts`, `src/app/(app)/app/{syllabus,resources}/page.tsx`, `src/components/workspace/{SyllabusManagerView,ResourceLibraryView,LearnerDashboardView}.tsx`, `src/components/layout/AppShell.tsx`, and `tests/unit/syllabus-and-resources.test.ts` (`ADR-0002` client boundary cleanly satisfied with local structural types in client views) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | `14` test files, `147/147` tests passed (`syllabus-and-resources.test.ts` 24 tests covering `/api/workspace/syllabus` and `/api/workspace/resources` `401`/`403` CSRF/`400` Zod/`404`/`503`/`200`/`201` + `no-store`, Principle 15 AI/imported anti-auto-verification, reusable topic mapping, `buildLearnerWorkspaceNav` entries, `SyllabusManagerView`/`ResourceLibraryView` SSR & empty/error states + zero `#hex` checks; all prior 13 suites green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app/syllabus` (`8.85 kB`, `135 kB` First Load JS), `/app/resources` (`8.62 kB`, `135 kB`), `/api/workspace/syllabus` (`187 B`, `103 kB`), `/api/workspace/resources` (`187 B`, `103 kB`), `/app` (`7.89 kB`, `137 kB`), `/app/notes` (`6.7 kB`, `136 kB`), `/app/goals` (`5.7 kB`, `135 kB`), `/app/bookmarks` (`5.45 kB`, `134 kB`), `/app/history` (`4.12 kB`, `133 kB`), `/app/account` (`6.68 kB`, `162 kB`), `/institution` (`1.53 kB`, `128 kB`), `/creator` (`1.53 kB`, `128 kB`), `/admin` (`1.53 kB`, `128 kB`), `/auth/sign-in` (`42.6 kB`, `189 kB`) dynamic (`ƒ`); `/` (`1.96 kB`), `/loading-preview` (`4.14 kB`), `/theme` (`7.1 kB`), `/ui-preview` (`5.25 kB`) static (`○`) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `49` Markdown files (`600` relative links): `0` broken links |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md`; no AI Studio sandbox artifacts in workspace |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P4-02` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P4-01` Syllabus Hierarchy, Provenance & Resource Library Core Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/syllabus-resources/*` and `tests/unit/syllabus-and-resources.test.ts` (strict `"server-only"` and clean imports) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | `14` test files, `141/141` tests passed (`syllabus-and-resources.test.ts` 18 tests covering `normalizeVerificationStatus` Principle 15 AI/imported anti-auto-verification rules, 6-level taxonomy hierarchy, immutable version cloning, reusable topic mapping without entity duplication, `checkResourceAccessWithEntitlement` `ADR-0009` non-transitivity, and fail-closed `FirestoreSyllabusResourceRepository` `PERSISTENCE_NOT_CONFIGURED`) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `47` Markdown files (`577` relative links): `0` broken links |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md`; no AI Studio sandbox artifacts in workspace |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P4-01` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P3-03` Personal Study Notes, Sub-View Wiring & Phase 3 Acceptance Audit Log (2026-12-01)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/learner-workspace/*`, `src/app/api/workspace/learner/notes/route.ts`, `src/components/layout/AppShell.tsx`, `src/components/workspace/{LearnerDashboardView,LearnerNotesView}.tsx`, `src/app/(app)/app/notes/page.tsx`, and `tests/unit/learner-workspace.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | `13` test files, `123/123` tests passed (`learner-workspace.test.ts` 15 tests adding P3-03 personal study notes CRUD, cross-user isolation, `FirestoreLearnerWorkspaceRepository` fail-closed `PERSISTENCE_NOT_CONFIGURED` on notes methods, `/api/workspace/learner/notes` `GET`/`POST`/`DELETE` `401`/`403` CSRF/`400` Zod/`404`/`503`/`200`/`201` + `no-store`, and `buildLearnerWorkspaceNav` + `LearnerNotesView` topic filtering/search + zero `#hex` checks) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app/notes` (`6.7 kB`, `135 kB` First Load JS), `/api/workspace/learner/notes` (`180 B`, `103 kB`), `/app` (`7.83 kB`, `137 kB`), `/app/goals` (`5.7 kB`, `134 kB`), `/app/bookmarks` (`5.45 kB`, `134 kB`), `/app/history` (`4.12 kB`, `133 kB`), `/app/account` (`6.68 kB`, `162 kB`), `/institution` (`1.53 kB`, `128 kB`), `/creator` (`1.53 kB`, `128 kB`), `/admin` (`1.53 kB`, `128 kB`), `/auth/sign-in` (`42.6 kB`, `189 kB`) dynamic (`ƒ`); `/` (`1.96 kB`), `/loading-preview` (`4.14 kB`), `/theme` (`7.1 kB`), `/ui-preview` (`5.25 kB`) static (`○`) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `46` Markdown files (`545` relative links): `0` broken links |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md`; no AI Studio sandbox artifacts in workspace |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container does not contain `.git` directory (`fatal: not a git repository`); all `P3-03` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P3-02` Personal Goals Management, Bookmarks & Practice History Sub-Views Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/learner-workspace/*`, `src/app/api/workspace/learner/{goals,bookmarks,history}/route.ts`, `src/components/layout/AppShell.tsx`, `src/app/(app)/layout.tsx`, `src/components/workspace/{LearnerDashboardView,LearnerGoalsView,LearnerBookmarksView,LearnerHistoryView}.tsx`, `src/app/(app)/app/{goals,bookmarks,history}/page.tsx`, and `tests/unit/learner-workspace.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | `13` test files, `119/119` tests passed (`learner-workspace.test.ts` 11 tests adding P3-02 cross-user goal update/delete & bookmark isolation, `FirestoreLearnerWorkspaceRepository` fail-closed `PERSISTENCE_NOT_CONFIGURED` on all 7 new methods, `/api/workspace/learner/goals` `GET`/`PATCH`/`DELETE` + `/api/workspace/learner/bookmarks` `GET`/`POST`/`DELETE` + `/api/workspace/learner/history` `GET` `401`/`403` CSRF/`400` Zod/`404`/`503`/`200`/`201` + `no-store`, and `buildLearnerWorkspaceNav` + `LearnerGoalsView`/`LearnerBookmarksView`/`LearnerHistoryView` populated/empty/error `StateSurface` + zero `#hex` checks; Phase 2 `buildRoleAwareWorkspaceNav` tests remain green) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app` (`7.83 kB`, `137 kB` First Load JS), `/app/goals` (`5.7 kB`, `134 kB`), `/app/bookmarks` (`5.45 kB`, `134 kB`), `/app/history` (`4.12 kB`, `133 kB`), `/api/workspace/learner/{goals,bookmarks,history,dashboard,focus}` (`177 B`, `103 kB`), `/app/account` (`6.68 kB`, `162 kB`), `/institution` (`1.53 kB`, `128 kB`), `/creator` (`1.53 kB`, `128 kB`), `/admin` (`1.53 kB`, `128 kB`), `/auth/sign-in` (`42.6 kB`, `189 kB`) dynamic (`ƒ`); `/` (`1.96 kB`), `/loading-preview` (`4.14 kB`), `/theme` (`7.1 kB`), `/ui-preview` (`5.25 kB`) static (`○`) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `45` Markdown files (`530` relative links): `0` broken links |
| Workspace secret scan & hygiene check | `! grep -rnE 'AIza[0-9A-Za-z_-]{20,}\|sk-[0-9A-Za-z]{20,}\|ghp_[0-9A-Za-z]{20,}\|-----BEGIN [A-Z ]*PRIVATE KEY-----[A-Za-z0-9+/=\n]+' src tests docs CHANGELOG.md` | PASS | Verified `0` real secrets/credentials across `src/`, `tests/`, `docs/`, and `CHANGELOG.md`; no AI Studio sandbox artifacts in workspace |
| Local Git commit & remote push | `git add -A` / `git commit` | BLOCKED (Environment) | Recycled AI Studio sandbox container no longer contains `.git` directory (`fatal: not a git repository`); all `P3-02` code, tests, and docs are verified in workspace and ready to commit/push via AI Studio GitHub UI (`KNOWN_ISSUES.md` #1) |

## `P3-01` Universal Learner Dashboard, Personal Workspace Repository & API Routes Log (`660724d`, 2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/learner-workspace/*`, `src/app/api/workspace/learner/*`, `src/components/workspace/LearnerDashboardView.tsx`, `src/app/(app)/app/page.tsx`, and `tests/unit/learner-workspace.test.ts` (strict `@/server/*` client isolation enforced) |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | `13` test files, `115/115` tests passed (`learner-workspace.test.ts` 7 tests covering strict `workspaceScope: "personal"` & `ownerUserId` cross-user isolation, independence from institutional memberships / departed memberships, deterministic focus toggle & activity logging, fail-closed unconfigured `FirestoreLearnerWorkspaceRepository`, `GET /api/workspace/learner/dashboard` + `POST /api/workspace/learner/focus` + `POST /api/workspace/learner/goals` `401`/`403` CSRF/`400` Zod/`404`/`503`/`200`/`201` + `no-store`, and `LearnerDashboardView` populated/empty/error `StateSurface` + zero `#hex` checks; plus all prior 12 suites) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app` (`9.38 kB`, `136 kB` First Load JS), `/api/workspace/learner/{dashboard,focus,goals}` (`173 B`, `103 kB`), `/app/account` (`6.68 kB`, `162 kB`), `/institution` (`1.53 kB`, `128 kB`), `/creator` (`1.53 kB`, `128 kB`), `/admin` (`1.53 kB`, `128 kB`), `/auth/sign-in` (`42.6 kB`, `189 kB`), `/api/*` (`173 B`, `103 kB`) dynamic (`ƒ`); `/` (`1.96 kB`), `/loading-preview` (`4.14 kB`), `/theme` (`7.1 kB`), `/ui-preview` (`5.25 kB`) static (`○`) |
| Zero inline `#hex` color check | `! grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `45` Markdown files (`500` relative links): `0` broken links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified `0` real secrets/credentials and `0` AI Studio sandbox artifacts staged |
| Shell remote push | Not run in shell (owner uses AI Studio GitHub UI **Push Changes**) | NOT RUN | Local commit retained cleanly on `phase/03-learner-workspace` (`KNOWN_ISSUES.md` #1) |

## `P2-06` Feature-Flagged Guardian Supervision, Role-Aware Navigation & Phase 2 Exit Audit Log (`01da51c`, 2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/guardian/*`, `src/server/config/env.ts`, `src/server/audit/types.ts`, `src/components/layout/AppShell.tsx`, `(app)/(institution)/(creator)/(admin)` layouts & pages, and `tests/unit/guardian-and-phase2-audit.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & Phase 2 exit audit tests | `npm test` (`vitest run`) | PASS | `12` test files, `108/108` tests passed (`guardian-and-phase2-audit.test.ts` 10 tests covering `ENABLE_GUARDIAN_SUPERVISION` default-off legal gate, `ADR-0008` `GuardianLink` permission boundaries, `assertGuardianExcludedFromPrivateData`, `revokeGuardianLinkWithAudit`, fail-closed unconfigured `FirestoreGuardianRepository`, `buildRoleAwareWorkspaceNav` & `WorkspaceSessionNavProvider`, default-deny `firestore.rules`, `/app/account` `DISABLED (Pending Legal Gate — ADR-0008)` notice, and `ACCEPTED` `ADR-0007`–`ADR-0010`; plus all prior 11 suites) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/app` (`1.27 kB`, `128 kB` First Load JS), `/app/account` (`6.41 kB`, `162 kB`), `/institution` (`1.27 kB`, `128 kB`), `/creator` (`1.27 kB`, `128 kB`), `/admin` (`1.27 kB`, `128 kB`), `/auth/sign-in` (`42.6 kB`, `189 kB`), `/api/*` (`165 B`, `103 kB`) dynamic (`ƒ`); `/` (`1.96 kB`), `/loading-preview` (`4.14 kB`), `/theme` (`7.1 kB`), `/ui-preview` (`4.97 kB`) static (`○`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `44` Markdown files (`477` relative links): `0` broken links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified `0` real secrets/credentials and `0` AI Studio sandbox artifacts staged |
| Shell remote push | Not run in shell (owner uses AI Studio GitHub UI **Push Changes**) | NOT RUN | Local commit retained cleanly on `phase/02-identity-and-security` (`KNOWN_ISSUES.md` #1) |

## `P2-05` Central EntitlementService (`ADR-0009`) & Redacted Immutable AuditEventLogger (`ADR-0010`) Log (`01f2923`, 2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/entitlements/*`, `src/server/audit/*`, `/api/auth/*`, `/api/account/*`, and `tests/unit/entitlements-and-audit.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API audit integration tests | `npm test` (`vitest run`) | PASS | `11` test files, `98/98` tests passed (`entitlements-and-audit.test.ts` 8 tests covering `public_free` read, unauthenticated denial, owner access, strict `(principalUserId, resourceType, resourceId)` non-transitivity across resources, tenant mismatch, suspended/revoked/expired grants, usage-limit exhaustion, idempotent `grantEntitlementIdempotent` & `revokeEntitlementById`, fail-closed unconfigured `FirestoreEntitlementRepository` / `FirestoreAuditRepository`, `redactAuditMetadata()` PII/token/password/email scrubbing + `[Circular]` + 200-char cap, append-only absence of `update`/`delete` on audit repositories, and live route handler audit emission for `POST`/`DELETE` `/api/auth/session`, `POST` `/api/auth/logout`, `PATCH` `/api/account/profile`, `PUT` `/api/account/preferences/theme`; plus all prior 10 suites) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `10/10` static pages generated; `/api/*` (`165 B`, `103 kB`) and protected workspaces (`/app`, `/app/account`, `/institution`, `/creator`, `/admin`, `/auth/sign-in`) dynamic (`ƒ`); `/`, `/loading-preview`, `/theme`, `/ui-preview` static (`○`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `44` Markdown files (`449` relative links): `0` broken links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified `0` secrets, `0` credentials, and `0` AI Studio sandbox artifacts staged |
| Shell remote push | Not run in shell (owner uses AI Studio GitHub UI **Push Changes**) | NOT RUN | Local commit retained cleanly on `phase/02-identity-and-security` (`KNOWN_ISSUES.md` #1) |

## `P2-04` Scoped Role Assignments, Institution Memberships, Workspace Guards & Tenant Isolation Log (`0109b06`, 2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/access/*`, `src/server/auth/*`, `src/app/api/access/snapshot/route.ts`, `WorkspaceAccessBoundary`, `(app)/(institution)/(creator)/(admin)` layouts & pages, and tests |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & authorization tests | `npm test` (`vitest run`) | PASS | `10` test files, `90/90` tests passed (`access-and-roles.test.ts` 9 tests covering baseline `independent_learner`, `membership != admin`, zero implicit upward/cross-tenant inheritance, concurrent multi-institution + `creator` roles, departed-membership tenant revocation preserving personal account, expired/suspended filtering, `assertPersonalRecordAccess`, unconfigured `FirestoreAccessRepository` fail-closed, `CookieSessionProvider` hydration, and `GET /api/access/snapshot` `401`/`200` `no-store`; `session-guard.test.ts` 6 tests; plus all prior 8 suites) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/api/access/snapshot` (`165 B`, `103 kB`), `/institution` (`963 B`, `127 kB`), `/creator` (`967 B`, `127 kB`), `/admin` (`967 B`, `127 kB`), `/app` (`963 B`, `127 kB`), `/app/account` (`6.17 kB`, `161 kB`), `/auth/sign-in`, `/api/*` dynamic (`ƒ`); `/`, `/loading-preview`, `/theme`, `/ui-preview` static (`○`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files including `/institution`, `/creator`, `/admin`, and `WorkspaceAccessBoundary` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `432` relative links across all Markdown files: `0` broken links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified `0` secrets, `0` credentials, and `0` AI Studio sandbox artifacts staged |
| Shell remote push | Not run in shell (owner uses AI Studio GitHub UI **Push Changes**) | NOT RUN | Local commit retained cleanly on `phase/02-identity-and-security` (`KNOWN_ISSUES.md` #1) |

## `P2-03` Universal Account Profile, Personal Theme Sync & Default-Deny Firestore Rules Log (`f8c8ee6`, 2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/server/account/*`, `src/app/api/account/*`, `src/app/(app)/app/account/*`, `src/components/account/*`, and tests |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | `9` test files, `81/81` tests passed (`account-and-firestore-rules.test.ts` 7 tests covering `firestore.rules` default-deny + `firestore.indexes.json`, `MemoryAccountRepository` & `account-service` isolation/edit preservation, unconfigured `FirestoreAccountRepository` fail-closed `PERSISTENCE_NOT_CONFIGURED`, and `GET`/`PATCH` `/api/account/profile` + `GET`/`PUT` `/api/account/preferences/theme` `401`/`403`/`400`/`503`/`200` + `no-store`; plus all prior 8 suites) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/app/account` (`6.17 kB`, `161 kB` First Load JS), `/api/account/profile`, `/api/account/preferences/theme`, `/app` (`960 B`, `127 kB`), `/auth/sign-in`, `/admin`, `/creator`, `/institution`, `/api/*` dynamic (`ƒ`); `/`, `/loading-preview`, `/theme`, `/ui-preview` static (`○`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files including `AccountPreferencesPanel` and `/app/account` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified `406` relative links across all Markdown files: `0` broken links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified `0` secrets, `0` credentials, and `0` AI Studio sandbox artifacts staged |
| Shell remote push | Not run in shell (owner uses AI Studio GitHub UI **Push Changes**) | NOT RUN | Local commit retained cleanly on `phase/02-identity-and-security` (`KNOWN_ISSUES.md` #1) |

## `P2-01B` Rebrand to Study Buddy (by DD oodle) & 7-State Reactive SVG Logo Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Brand copy grep check | `grep -rn "AI Study Buddy" src/` | PASS | `0` matches across `src/` (`Study Buddy` + `by DD oodle` across metadata, headers/footers, `/api/health` `study-buddy`, loaders, and `/auth/sign-in`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files including `StudyBuddyLogo` (all 7 states) and `LogoStatusPreview` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified all 43 Markdown files (`377` relative links): `0` broken links |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | `0` errors, `0` warnings across `src/components/brand/*`, `src/app/*`, `src/components/loading/*`, `NetworkStatusBanner`, and tests |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | `0` errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | 8 test files, 74/74 tests passed (`loading-and-feedback.test.ts` 22 including all 7 `LogoStatus` states + `by DD oodle` + zero hex, `health-route.test.ts` 1, `ui-primitives.test.ts` 10, `theme.test.ts` 16, `phase1-foundation-audit.test.ts` 7, `auth-api.test.ts` 7, `session-guard.test.ts` 6, `env.test.ts` 5) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/loading-preview` (`4.14 kB`, `120 kB` First Load JS), `/`, `/theme`, `/ui-preview` static (`○`); `/admin`, `/app`, `/auth/sign-in`, `/creator`, `/institution`, `/api/*` dynamic (`ƒ`) |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified `0` secrets, `0` credentials, and `0` AI Studio sandbox artifacts staged |
| Shell remote push | Not run in shell (owner uses AI Studio GitHub UI **Push Changes**) | NOT RUN | Local commit retained cleanly on `phase/02-identity-and-security` (`KNOWN_ISSUES.md` #1) |

## `P2-02` ADR Acceptance & Firebase Auth Server Session Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| `ADR-0007`–`ADR-0010` `ACCEPTED` & checklist check | Python verifier across `docs/architecture/adr/ADR-000{2..9}-*.md` and `ADR-0010-*.md` | PASS | Confirmed `ADR-0002`–`ADR-0010` carry `ACCEPTED`, `2026-11-28`, and 0 unchecked `- [ ]` owner checkboxes |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified all Markdown files (`0` broken relative links) |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | 0 errors, 0 warnings across `src/server/auth/*`, `src/server/security/*`, `/api/auth/*`, `/auth/sign-in`, `src/components/auth/*`, and full repo |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & API integration tests | `npm test` (`vitest run`) | PASS | 8 test files, 67/67 tests passed (`auth-api.test.ts` 7, `session-guard.test.ts` 6, `env.test.ts` 5, `phase1-foundation-audit.test.ts` 7, `ui-primitives.test.ts` 10, `loading-and-feedback.test.ts` 15, `theme.test.ts` 16, `health-route.test.ts` 1) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/auth/sign-in` (`41.1 kB`, `188 kB` First Load JS), `/app` (`956 B`, `126 kB`), `/institution`, `/creator`, `/admin`, `/api/auth/session`, `/api/auth/logout`, `/api/health` dynamic (`ƒ`); `/`, `/loading-preview`, `/theme`, `/ui-preview` static (`○`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan (`AIza\|sk-\|ghp_\|PRIVATE KEY`) | PASS | Verified 0 real secrets, 0 credentials, and 0 AI Studio sandbox artifacts staged |
| Shell remote push | Not run in shell (owner uses AI Studio GitHub UI **Push Changes**) | NOT RUN | Local commit retained cleanly on `phase/02-identity-and-security` per workflow (`KNOWN_ISSUES.md` #1) |

## `P2-01` Phase 2 ADRs (`ADR-0007`–`ADR-0010`, `PROPOSED`) Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Branch & clean ancestry check | `git status --short && git branch -vv && git log -n 3 --oneline` | PASS | Confirmed `phase/02-identity-and-security` branched cleanly from `phase/01-foundation` @ `0ed1adc` |
| `ADR-0007`–`ADR-0010` structure & `PROPOSED` status check | Python verifier across `docs/architecture/adr/ADR-000{7..9}-*.md` and `ADR-0010-*.md` | PASS | Confirmed all 4 ADRs exist, carry `PROPOSED — Awaiting Project Owner Approval`, have 0 `ACCEPTED` status markers, include all 7 required headings + >=3 options, and contain unchecked `- [ ]` owner checklists |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified 43 Markdown files (`326` relative links): 0 broken links |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) | PASS | 0 errors, 0 warnings across repository |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & Appendix A foundation audit tests | `npm test` (`vitest run`) | PASS | 7 test files, 58/58 tests passed (`ADR-0007`–`ADR-0010` kept `PROPOSED` as required; Phase 1 `ADR-0002`–`ADR-0006` `ACCEPTED` checks remain green) |
| Production Next.js build | `NODE_ENV=production npm run build` | NOT RUN | No `.ts`/`.tsx`/CSS files modified in `P2-01` (documentation/ADR milestone only; `P1-05` production build verified at `0ed1adc`) |
| Staged diff, sandbox ignore & secret scan | `git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified 0 secrets, 0 credentials, and 0 AI Studio sandbox artifacts staged |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/02-identity-and-security` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly on `phase/02-identity-and-security` for owner to click **Push Changes** in AI Studio GitHub sync UI |

## `P1-05` Core Data Model, Appendix A Acceptance Audit & Phase 2 Plan Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | 0 errors, 0 warnings across `ThemeEditorWorkbench.tsx`, `phase1-foundation-audit.test.ts`, and full repository |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & Appendix A foundation audit tests | `npm test` (`vitest run`) | PASS | 7 test files, 58/58 tests passed (`phase1-foundation-audit.test.ts` 7 tests verifying zoom preservation, `(public)` isolation, fail-closed guards across all 4 protected layouts, route-group `loading.tsx`/`error.tsx`/`global-error.tsx` coverage, semantic CSS tokens, zero inline `#hex` literals, and `DATA_MODEL.md`/`IDENTITY_AND_AUTHORIZATION.md`/`REQUIREMENTS_REGISTER.md`/`ADR-0002`–`ADR-0006` `ACCEPTED` status; plus `ui-primitives.test.ts` 10, `loading-and-feedback.test.ts` 15, `theme.test.ts` 16, `env.test.ts` 4, `session-guard.test.ts` 5, `health-route.test.ts` 1) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/` (`1.87 kB`), `/loading-preview` (`2.22 kB`), `/theme` (`6.99 kB`), `/ui-preview` (`12.8 kB`) static; `/app`, `/institution`, `/creator`, `/admin`, `/api/health` dynamic (`ƒ`, `152 B`, `103 kB`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | `0` matches across all `.ts`/`.tsx` files in `src/app` and `src/components` after deriving `ThemeEditorWorkbench.tsx` example HEX strings from `getPresetById(...)` |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified 39 Markdown files (`DATA_MODEL.md`, `PHASE_01_ACCEPTANCE_AUDIT.md`, `PHASE_02_IDENTITY_AND_SECURITY.md`, `INDEX.md`, etc.): 0 broken relative links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified 0 secrets and 0 AI Studio sandbox artifacts staged |
| Interactive browser visual spot-check | Manual preview review across phone/tablet/desktop/zoom & reduced motion | PENDING MANUAL PREVIEW SPOT-CHECK | Deferred to owner's 3-minute AI Studio Preview walkthrough documented in [`PHASE_01_ACCEPTANCE_AUDIT.md`](PHASE_01_ACCEPTANCE_AUDIT.md) (no Playwright installed in container) |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/01-foundation` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly on `phase/01-foundation` for owner to click **Push Changes** in AI Studio GitHub sync UI |

## `P1-04` Responsive App Shell, Accessible Custom Overlays/Controls & Scroll Surfaces Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & React 19 / ADR boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | 0 errors, 0 warnings across `src/components/ui/*`, `AppShell`, `/ui-preview`, `RootLayout`, `PublicLayout`, and `tests/unit/ui-primitives.test.ts` |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit & component markup tests | `npm test` (`vitest run`) | PASS | 6 test files, 51/51 tests passed (`ui-primitives.test.ts` 10 tests covering `getNextRovingIndex`, `getFocusTrapTarget`, `Button`, `Input`/`Textarea`/`Select`, `Checkbox`/`RadioGroup`/`Switch`, `Tabs`, `Collapsible`, `Modal`, `Drawer` bottom sheet, `ScrollArea`, `StickyBar`, and `AppShell`; plus `loading-and-feedback.test.ts` 15, `theme.test.ts` 16, `env.test.ts` 4, `session-guard.test.ts` 5, `health-route.test.ts` 1) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/` (`1.87 kB`), `/ui-preview` (`12.8 kB`, `128 kB` First Load JS), `/loading-preview` (`2.22 kB`), `/theme` (`7.01 kB`) static; `/app`, `/institution`, `/creator`, `/admin`, `/api/health` dynamic (`ƒ`, `152 B`, `103 kB`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | Verified zero inline `#hex` color values across all `P1-04` UI controls, overlays, `AppShell`, and `/ui-preview` (only pre-existing HEX input placeholder/hint text in `ThemeEditorWorkbench.tsx`) |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified 36 Markdown files (`COMPONENT_PATTERNS.md`, `RESPONSIVE_RULES.md`, `ACCESSIBILITY.md`, `INDEX.md`, etc.): 0 broken relative links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified 0 secrets and 0 AI Studio sandbox artifacts staged |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/01-foundation` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly on `phase/01-foundation` for owner to click **Push Changes** in AI Studio GitHub sync UI |

## `P1-03` Branded SVG Logo, 3-Level Loading Hierarchy & Feedback Boundaries Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | 0 errors, 0 warnings; enforces `ADR-0002`/`ADR-0006` boundaries across all new `loading.tsx`, `error.tsx`, `global-error.tsx`, and `/loading-preview` files |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` (including `vitest.config.mts` Vite 8 Oxc JSX config) |
| Unit & component markup tests | `npm test` (`vitest run`) | PASS | 5 test files, 41/41 tests passed (`loading-and-feedback.test.ts` 15 tests covering `StudyBuddyLogo` static/animated/ARIA/zero-hex, `AppBootstrapLoader`, 4 `RouteLoadingShell` variants, all 8 Level 3 skeletons, 5 `StateSurface` variants, `RouteErrorBoundary` stack omission, and `NetworkStatusBanner` online/offline helpers; plus `theme.test.ts` 16, `env.test.ts` 4, `session-guard.test.ts` 5, `health-route.test.ts` 1) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/` (`1.95 kB`), `/loading-preview` (`2.19 kB`), `/theme` (`7.05 kB`) static; `/app`, `/institution`, `/creator`, `/admin`, `/api/health` dynamic (`ƒ`, `152 B`, `103 kB`) |
| Zero inline `#hex` color check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components --exclude='globals.css'` | PASS | Verified zero inline `#hex` color values across JSX components, `StudyBuddyLogo`, `loading.tsx`, `error.tsx`, and `global-error.tsx` (only pre-existing HEX input placeholder/hint text in `ThemeEditorWorkbench.tsx`) |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified 35 Markdown files: 0 broken relative links |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified 0 secrets and 0 AI Studio sandbox artifacts staged |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/01-foundation` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly on `phase/01-foundation` for owner to click **Push Changes** in AI Studio GitHub sync UI |

## `P1-02` Three-Primary-Colour Design System, WCAG Presets & Theme Editor Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| ESLint & React 19 / ADR boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | 0 errors, 0 warnings after refactoring `ThemeProvider` (`useSyncExternalStore`) and `ThemeEditorWorkbench` (derived draft state); preserves `ADR-0002`/`ADR-0006` import boundaries |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Theme & foundation unit tests | `npm test` (`vitest run`) | PASS | 4 test files, 26/26 tests passed (`theme.test.ts` 16 tests covering HEX/RGB/HSL math, all 6 presets WCAG 2.2 AA in light & dark modes, suggestion solver, `ADR-0005` JSON schema export/import & injection rejection, and safe pre-hydration script; plus `env.test.ts`, `session-guard.test.ts`, `health-route.test.ts`) |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/` static (`1.61 kB`, `146 kB` First Load JS), `/theme` static (`6.71 kB`, `152 kB` First Load JS), `/app`, `/institution`, `/creator`, `/admin`, `/api/health` isolated dynamic (`ƒ`, `138 B`, `103 kB`) |
| Zero hard-coded brand hex check | `grep -rnE '#[0-9a-fA-F]{3,8}' src/app src/components` | PASS | Verified zero inline hex color values in JSX component styles (`src/app/globals.css` defines CSS variables; `ThemeEditorWorkbench.tsx` contains only placeholder/validation hint text) |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified 0 broken relative Markdown links across all root & `docs/` files |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified 0 secrets, 0 internal AI Studio artifacts (`metadata.json`, `bun.lock`, `public/assets/aistudio/` ignored via `.gitignore`) |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/01-foundation` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly on `phase/01-foundation` for owner to click **Push Changes** in AI Studio GitHub sync UI |

## `P1-01` Modular Monolith Scaffold, Guards, Tests & CI Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Runtime toolchain check | `node -v && npm -v` | PASS | `v22.23.5` / `10.9.9`; verified installed package versions (`next 15.5.29`, `react 19.3.1`, `typescript 5.9.3`, `tailwindcss 4.1.11`, `eslint 9.39.1`, `vitest 5.1.2`, `zod 4.6.7`, `server-only 0.0.1`) |
| ESLint & ADR import boundaries | `npm run lint` (`eslint .`) & `lint_applet` | PASS | 0 errors, 0 warnings; enforces `ADR-0002`/`ADR-0006` `no-restricted-imports` rules blocking `@/server/*` and protected workspace imports in public/shared code |
| Strict TypeScript check | `npm run typecheck` (`tsc --noEmit`) | PASS | 0 errors under `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true` |
| Unit tests | `npm test` (`vitest run`) | PASS | 3 test files, 10/10 tests passed (`env.test.ts`, `session-guard.test.ts`, `health-route.test.ts`), 0 warnings |
| Production Next.js build | `NODE_ENV=production npm run build` & `compile_applet` | PASS | Compiled standalone build cleanly; `/` static (`176 B`, `106 kB` First Load JS), `/app`, `/institution`, `/creator`, `/admin`, `/api/health` dynamic server-rendered (`ƒ`). Note: bare `npm run build` in AI Studio shell fails if container env exports `NODE_ENV=development` (see `KNOWN_ISSUES.md`) |
| CI YAML syntax check | `node -e 'require("js-yaml").load(fs.readFileSync(".github/workflows/ci.yml","utf8"))'` | PASS | Valid GitHub Actions workflow (`CI`, job `verify` running install, lint, typecheck, test, build) |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified 0 broken relative Markdown links across all root & `docs/` files |
| Staged diff, sandbox ignore & secret scan | `git status --short && git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified 0 secrets, 0 internal AI Studio artifacts (`metadata.json`, `bun.lock`, `public/assets/aistudio/` ignored via `.gitignore`) |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/01-foundation` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly on `phase/01-foundation` for owner to click **Push Changes** in AI Studio GitHub sync UI |

## `P0-05` Owner Sign-Off, ADR Acceptance, Zip Cleanup & Phase 0 Closeout Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Handover zip removal check | `test ! -e study_buddy_handover_pack.zip && test -z "$(git ls-files study_buddy_handover_pack.zip)"` | PASS | Confirmed `study_buddy_handover_pack.zip` removed via `git rm`, absent from working tree, and absent from tracked index |
| `ADR-0002`–`ADR-0006` acceptance check | Python verifier across `docs/architecture/adr/ADR-000{2..6}-*.md` | PASS | Verified all 5 ADRs contain `ACCEPTED`, `2026-11-28`, `Project Owner`, 0 unchecked owner checkboxes (`- [ ]`), and 0 literal `PROPOSED` markers |
| Phase transition consistency check | Python verifier across `README.md`, `docs/INDEX.md`, `docs/architecture/TECHNICAL_ARCHITECTURE.md`, `docs/plans/MASTER_ROADMAP.md`, `docs/plans/CURRENT_PHASE.md`, `docs/plans/PHASES/PHASE_00_GOVERNANCE.md`, `docs/plans/PHASES/PHASE_01_FOUNDATION.md`, `docs/progress/STATUS.md` | PASS | Verified Phase 0 marked `COMPLETE`, Phase 1 marked `ACTIVE` (`P1-01` next), `ADR-0002`–`ADR-0006` marked `ACCEPTED`, and 13 Appendix B ADRs preserved as `STAGED` |
| Relative Markdown link check | Python link verifier across root docs (`README.md`, `GEMINI.md`, `AGENTS.md`, `PROJECT_HANDOVER.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`) and all `docs/**/*.md` | PASS | Verified 0 broken relative Markdown links across all root & `docs/` files |
| Staged diff, starter-file & secret scan | `git diff --cached --stat` + secret regex scan on staged diff + `git status --short` | PASS | Verified zero secrets, zero application code, and zero untracked AI Studio starter files / `metadata.json` staged or deleted |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/00-governance-bootstrap` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly for owner to click **Push Changes** in AI Studio GitHub sync UI |
| Application build / lint / type-check | `npm run lint`, `tsc --noEmit`, `npm run build` | NOT RUN | Out of scope for Phase 0 (`P0-05` performs governance closeout only; deferred to `P1-01`) |

## `P0-04` Identity Permission Matrix & Requirements Register Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Git status / branch / history | `git status --short && git branch -vv && git log -n 5 --oneline` | PASS | Confirmed `phase/00-governance-bootstrap` @ `b20f67e`, `main` @ `a384813`, untracked AI Studio starter files preserved untouched |
| New canonical docs structure check | Python section/table verifier across `docs/architecture/IDENTITY_AND_AUTHORIZATION.md`, `docs/product/REQUIREMENTS_REGISTER.md`, and `docs/plans/CURRENT_PHASE.md` | PASS | Verified all 9 roles, 7 scope levels, guardian legal gate, 8-domain permission matrix, all 12 `REQ-*` prefix families (zero false `COMPLETE` labels), and consolidated Phase 0 Exit & Owner Sign-Off Checklist |
| Relative Markdown link check | Python link verifier across root docs and all `docs/**/*.md` | PASS | Verified during `P0-04` pre-commit check (0 broken relative links across all root & `docs/` files) |
| Staged diff & secret/junk scan | `git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified zero secrets, zero application code, and zero untracked AI Studio starter files / `metadata.json` staged |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/00-governance-bootstrap` | FAIL (Expected Shell Auth Blocker) | AI Studio shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly for owner to click **Push Changes** in AI Studio GitHub sync UI |
| Application build / lint / type-check | `npm run lint`, `tsc --noEmit`, `npm run build` | NOT RUN | Out of scope for Phase 0 (`P0-04` authors governance/architecture specifications only) |

## `P0-03` Remote Reconciliation & Phase 1-Blocking ADRs Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Git status / branch / history / tracked check | `git status --short && git branch -vv && git log -n 5 --oneline && git ls-files study_buddy_handover_pack.zip package.json app/ metadata.json` | PASS | Confirmed local `phase/00-governance-bootstrap` @ `3b32e54` (child of `0341453` ← `a384813`); `study_buddy_handover_pack.zip` tracked; AI Studio starter files untracked locally |
| ADR existence, `PROPOSED` status & required sections check | Python verifier across `docs/architecture/adr/ADR-000{2..6}-*.md` | PASS | Verified all 5 ADRs exist, carry `PROPOSED — Awaiting Project Owner Approval`, and include Context, Decision Drivers, >=3 Options, Recommended Decision, Security/Privacy/Data-Boundary Implications, Consequences, and Owner Sign-Off Checklist |
| Relative Markdown link check | Python link verifier across root docs (`README.md`, `GEMINI.md`, `AGENTS.md`, `PROJECT_HANDOVER.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`) and all `docs/**/*.md` | PASS | Verified during `P0-03` pre-commit check (0 broken relative links across all root & `docs/` files including all 5 new ADRs) |
| Staged diff & secret/junk scan | `git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified zero secrets, zero credentials, zero application code, and zero untracked AI Studio starter files / `metadata.json` staged |
| Shell remote push check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/00-governance-bootstrap` | FAIL (Expected Shell Auth Blocker) | AI Studio container shell lacks GitHub credentials (`terminal prompts disabled`); local commit retained cleanly for owner to click **Push Changes** in AI Studio GitHub sync UI |
| Application build / lint / type-check | `npm run lint`, `tsc --noEmit`, `npm run build` | NOT RUN | Out of scope for Phase 0 (`P0-03` authors architecture documentation & governance records only) |

## `P0-02` Remote Sync Verification & Issue Templates Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Git status / branch / remote | `git status --short && git branch -vv && git remote -v` | PASS | Confirmed `phase/00-governance-bootstrap` at `0341453`, `main` at `a384813`, `origin` pointing to `https://github.com/Thangboiahi/StudyBuddy.git`, untracked starter files preserved untouched |
| Remote API & credential check | `curl -sI https://api.github.com/repos/Thangboiahi/StudyBuddy` & `git ls-remote origin` | FAIL (Auth Required / Private Repo) | GitHub API returned `HTTP/2 404` without auth (consistent with private repo visibility); shell `git ls-remote origin` failed with `fatal: could not read Username for 'https://github.com': No such device or address` |
| YAML syntax validation | Python YAML validator across `.github/ISSUE_TEMPLATE/{bug_report,task_milestone,architecture_decision,config}.yml` | PASS | Verified during `P0-02` pre-commit check (all 4 YAML files parse cleanly with required GitHub Issue Form keys) |
| Relative Markdown link check | Python link verifier across `README.md`, `GEMINI.md`, `AGENTS.md`, `docs/INDEX.md`, and all `docs/**/*.md` | PASS | Verified zero broken relative links including new `.github/ISSUE_TEMPLATE/*.yml` entries in `docs/INDEX.md` |
| Staged diff & secret/junk scan | `git diff --cached --stat` + secret regex scan on staged diff | PASS | Verified zero secrets, zero application code, and zero untracked AI Studio starter files / `metadata.json` staged |
| Remote push & remote ref check | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/00-governance-bootstrap` & `GIT_TERMINAL_PROMPT=0 git ls-remote origin refs/heads/phase/00-governance-bootstrap` | FAIL (Auth Blocker) | Shell environment has no GitHub credentials/tokens (`terminal prompts disabled`); local commit retained safely on `phase/00-governance-bootstrap` |
| Application build / lint / type-check | `npm run lint`, `tsc --noEmit`, `npm run build` | NOT RUN | Out of scope for Phase 0 (`P0-02` modifies governance templates and docs only) |

## `P0-01` Governance Bootstrap Verification Log (2026-11-28)

| Check | Exact Command / Method | Result | Notes |
|---|---|---|---|
| Remote repo inspection | `git ls-remote https://github.com/Thangboiahi/StudyBuddy.git` | PASS | Confirmed `refs/heads/main` at `a38481391486d19e1d521414807d8582acb6c822` |
| Archive inspection | `unzip -l study_buddy_handover_pack.zip` | PASS | Verified 36 entries (21 files + 15 dirs, 87,530 bytes compressed) |
| Git status / branch / remote | `git status --short && git branch -vv && git remote -v` | PASS | Branch `phase/00-governance-bootstrap` branched cleanly from `origin/main` (`a384813`); `origin` set to `https://github.com/Thangboiahi/StudyBuddy.git` |
| Required Phase 0 file existence & Markdown relative links | Python link & file-existence verifier across `README.md`, `GEMINI.md`, `AGENTS.md`, `docs/INDEX.md`, and all `docs/**/*.md` | PASS | Verified during `P0-01` pre-commit check (zero missing files, zero broken relative links) |
| Staged diff & secret/junk scan | `git diff --cached --stat` + secret pattern scan across staged files | PASS | Verified zero secrets, zero credentials, zero application code, and zero unintended binary/junk files staged |
| Application build / lint / type-check | `npm run lint`, `tsc --noEmit`, `npm run build` | NOT RUN | Out of scope for Phase 0 (`P0-01` creates governance documentation only; no application code modified) |
| Remote push verification | `GIT_TERMINAL_PROMPT=0 git push -u origin phase/00-governance-bootstrap` | FAIL (Expected Auth Blocker) | Sandbox lacks GitHub push credentials; local commit preserved cleanly on `phase/00-governance-bootstrap` |

> **Evidence Rule:** Never mark a check `PASS` unless it was actually executed in this turn and passed.
