# Current Phase

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 8 December 2026  
**Active Phase:** Phase 26 — Plain-Language Clarity, Decluttering & Sleek Progressive Disclosure (**COMPLETE — `P26-01`–`P26-05` COMPLETE, [`../progress/PHASE_26_ACCEPTANCE_AUDIT.md`](../progress/PHASE_26_ACCEPTANCE_AUDIT.md)**)
**Roadmap Parent:** [`MASTER_ROADMAP.md`](MASTER_ROADMAP.md)  
**Detailed Phase Plan:** [`PHASES/PHASE_26_PLAIN_LANGUAGE_AND_DECLUTTER.md`](PHASES/PHASE_26_PLAIN_LANGUAGE_AND_DECLUTTER.md)  
**Design Standard:** [`../design/PLAIN_LANGUAGE_AND_SIMPLICITY.md`](../design/PLAIN_LANGUAGE_AND_SIMPLICITY.md)  
**Previous Phase:** Phase 25 — Multi-Role End-to-End Browser Simulation, Visual UX Audit & Production Launch ([`PHASES/PHASE_25_E2E_SIMULATION_AND_LAUNCH.md`](PHASES/PHASE_25_E2E_SIMULATION_AND_LAUNCH.md)) — **COMPLETE (`2026-12-07`, `P25-01`, `P25-01B`, `P25-02`, [`../progress/PHASE_25_ACCEPTANCE_AUDIT.md`](../progress/PHASE_25_ACCEPTANCE_AUDIT.md))**  
**Status:** **Phases 0–26 COMPLETE (`2026-12-08`)** (`48` Vitest suites / `464/464` tests, ESLint + TypeScript clean, Playwright E2E specs aligned; `npm run build` + `npm run test:e2e` run locally and in CI immediately after push). Live Production Infrastructure remains **FAIL-CLOSED `NO_GO`** pending owner GitHub push and live GCP/Firebase provisioning (`G-01`–`G-06`).

## Active Phase Objective

Make Study Buddy feel sleek, calm, and effortless for everyday learners, parents, teachers, creators, and school directors using progressive-disclosure primitives (`InfoChipPopover`, `CompactFilterBar`, `CardActionMenu`), role-first navigation (`getRolePrimaryNavHrefs`), and plain everyday language—without removing a single feature, route, or security/privacy invariant.

## Phase 26 Task Tracker (`COMPLETE`)

| Task ID | Objective | Status |
|---|---|---|
| `P26-01` | Foundation Primitives (`WorkspaceChrome.tsx`), Plain-Language Standard (`PLAIN_LANGUAGE_AND_SIMPLICITY.md`), Role-First `AppShell` (`<= 6` primary routes + collapsed `More tools`), Plain-Language `WorkspaceAccessBoundary`, Global Overlays (`StudyBuddyCompanionDrawer`, `tour-definitions`, `help-content`), `/auth/sign-in`, Public Site (`/`, `/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour`), and `tests/unit/compact-chrome-and-language.test.ts` | **COMPLETE** (`2026-12-07`, `44` suites / `452/452` Vitest tests, `52/52` static pages build) |
| `P26-02` | Daily Learner Workspaces Declutter & Plain-Language Sweep across all 11 learner views (`/app`, `/app/planner`, `/app/progress`, `/app/syllabus`, `/app/resources`, `/app/prompt-studio`, `/app/imports`, `/app/notes`, `/app/bookmarks`, `/app/goals`, `/app/history`) + `tests/unit/daily-learner-simplicity.test.ts` | **COMPLETE** (`2026-12-07`, `45` suites / `454/454` Vitest tests, `52/52` static pages build) |
| `P26-03` | Assessment, Question Bank, Marketplace, Commerce & Creator Studio Declutter across all 8 views (`/app/exams`, `/app/results`, `/app/question-bank`, `/app/tests`, `/app/discover`, `/app/checkout`, `/app/creator`, `/app/creator/payouts`) + `tests/unit/assessments-marketplace-simplicity.test.ts` | **COMPLETE** (`2026-12-07`, `46` suites / `456/456` Vitest tests) |
| `P26-04` | Institutions, Assignments, Live Classes, Account, Role Portals (`/institution`, `/creator`, `/admin`), and Compulsory Technical Zones (`/app/developers`, `/app/integrations`, `/app/platform-ops`) Declutter & Plain-Language Sweep + `tests/unit/operations-and-account-simplicity.test.ts` | **COMPLETE** (`2026-12-08`, `47` suites / `459/459` Vitest tests, ESLint + TypeScript clean) |
| `P26-05` | Repo-Wide Jargon-Leak Guard (`tests/unit/phase26-simplicity-audit.test.ts`), residual UI jargon cleanup, Playwright E2E Simplicity Alignment (`tests/e2e/01`–`05` + `helpers/demo-session.ts`), and Phase 26 Exit Sign-Off ([`../progress/PHASE_26_ACCEPTANCE_AUDIT.md`](../progress/PHASE_26_ACCEPTANCE_AUDIT.md)) | **COMPLETE** (`2026-12-08`, `48` suites / `464/464` Vitest tests, ESLint + TypeScript clean) |

## Phase 25 Task Tracker (`COMPLETE`)

| Task ID | Objective | Status |
|---|---|---|
| `P25-01` | Automated Multi-Role End-to-End Playwright Simulation Suite & Visual/UX Defect Sweep | **COMPLETE** (`2026-12-07`, `8/8` E2E tests in `5.5m`, `438/438` Vitest tests, `52/52` static pages build) |
| `P25-01B` | Move Demo Persona Switching into `/auth/sign-in`, Remove Global Top `DemoModeBar`, Fix Cross-Site Iframe CHIPS Cookie & UTC Hydration | **COMPLETE** (`2026-12-07`, `42` suites / `442/442` Vitest tests, live HTTPS CHIPS cookie & `/app` hydration verified) |
| `P25-02` | Production Deployment Packaging (Cloud Run / Vercel), CI Hardening, Launch Runbook & Final Commercial Release Sign-Off | **COMPLETE** (`2026-12-07`, `43` suites / `448/448` Vitest tests, [`../progress/PHASE_25_ACCEPTANCE_AUDIT.md`](../progress/PHASE_25_ACCEPTANCE_AUDIT.md)) |

## Phase 24 Task Tracker (`COMPLETE`)

| Task ID | Objective | Status |
|---|---|---|
| `P24-01` | `server-only` AI Companion engine (`src/server/companion/*`), dual-mode Zero-Credit External-AI Copilot + consent/quota-gated Integrated Tutor (`DemoCompanionProvider` & lazy fail-closed `GeminiRestCompanionProvider`), server-authoritative `423` active graded exam lockout, Demo store/seed wiring, `/api/workspace/companion/{context,copilot,chat}` routes, redacted audit events, `tests/unit/ai-companion.test.ts`, and `ADR-0014` | **COMPLETE (`2026-12-07`)** |
| `P24-02` | Persistent `StudyBuddyCompanionDrawer` & `CompanionProvider` wired into `AppShell` + `CommandPalette` (`Cmd/Ctrl+K`) + `WorkspaceIcons`, dual-mode switcher, live Graded Exam Lockout Shield, non-destructive Planner/Import handoffs, `tests/unit/ai-companion-ui.test.ts` (`7/7`), 4-viewport Light/Dark & Exam Lockout Browser QA ([`../progress/PHASE_24_BROWSER_QA.md`](../progress/PHASE_24_BROWSER_QA.md)), and [`../progress/PHASE_24_ACCEPTANCE_AUDIT.md`](../progress/PHASE_24_ACCEPTANCE_AUDIT.md) | **COMPLETE (`2026-12-07`)** |

## Phase 23 Task Tracker (`COMPLETE`)

| Task ID | Objective | Status |
|---|---|---|
| `P23-01` | Role-Based 60-Second Onboarding Wizard (`OnboardingWizardModal`), dismissible Today Hub welcome strip, 4-tour `SpotlightTour` engine (`today_hub`, `study_planner`, `assessment_mastery`, `prompt_studio`), `OnboardingGuideMenu` + `Cmd/Ctrl+K` `CommandPalette` quick actions, passive `data-tour` hooks across 5 core workspaces, `tests/unit/onboarding-and-tours.test.ts` (`7` tests; `39` suites, `421/421` passing), and 4-viewport Light/Dark Browser QA ([`../progress/PHASE_23_BROWSER_QA.md`](../progress/PHASE_23_BROWSER_QA.md)) | **COMPLETE (`2026-12-06`)** |
| `P23-02` | Contextual `?` Guide Drawer (`ContextualGuideDrawer`), client-safe `help-content.ts` (23+ route guides, 8 Blueprint 19.7 Markdown-exportable guides, 4 schema-v1.0.0 sample templates, shortcuts), searchable `/app/help` Hub (`HelpCenterView` + `/app/help?article=<slug>` deep-linked reader), `AppShell` Guide menu & `Cmd/Ctrl+K` `Open Contextual Page Guide` wiring, `CommandPalette` focus-restore & deferred `<Link>` navigation fixes, `tests/unit/help-center-and-guides.test.ts` (`5` tests; `40` suites, `426/426` passing), real-browser Desktop/Mobile Light/Dark QA ([`../progress/PHASE_23_BROWSER_QA.md`](../progress/PHASE_23_BROWSER_QA.md)), and [`../progress/PHASE_23_ACCEPTANCE_AUDIT.md`](../progress/PHASE_23_ACCEPTANCE_AUDIT.md) | **COMPLETE (`2026-12-07`)** |

## Phase 22 Task Tracker (`COMPLETE`)

| Task ID | Objective | Status |
|---|---|---|
| `P22-01` | Role-adaptive `AppShell` IA (`src/components/layout/{workspace-nav,WorkspaceIcons,CommandPalette,AppShell}.ts*`), 5 grouped collapsible sections with `getDefaultExpandedGroups()`, `localStorage`-persisted `68px` compact icon rail, global `Cmd/Ctrl+K` `CommandPalette`, safe-area Mobile Bottom Quick-Bar (`Today`, `Planner`, `Exams`, `Progress`, `More`) + `ToastViewport` `bottom-20 lg:bottom-4`, `(app)/(institution)/(creator)/(admin)` `userDisplayName` wiring, `DataViz` (`ProgressRing`, `MasteryBar`, `MetricStatTile`) & `WorkspaceChrome` (`WorkspacePageHeader`, `ActionDrawerForm`), `tests/unit/workspace-shell-ia.test.ts` (`5` tests; `34` files, `392/392` passing), and real-browser Light/Dark Desktop/Portrait/Landscape QA ([`../progress/PHASE_22_BROWSER_QA.md`](../progress/PHASE_22_BROWSER_QA.md)) | **COMPLETE (`2026-12-06`)** |
| `P22-02` | Core Daily Learner Loop Redesign (`/app` Today Hub `LearnerDashboardView` + `/app` SSR notes/bookmarks hydration, `/app/planner` `LearningPlannerView`, `/app/progress` `LearningProgressView`, `/app/syllabus` `SyllabusManagerView`, `/app/resources` `ResourceLibraryView`, `/app/prompt-studio` `PromptStudioView`, `/app/imports` `ImportCentreView`, `tests/unit/daily-learner-redesign.test.ts` `3` tests; `35` files, `395/395` passing, real-browser Light/Dark Desktop & Mobile QA + post-QA polish) | **COMPLETE (`2026-12-06`)** |
| `P22-03` | Assessments, Marketplace, Commerce & Creator Studio Redesign (`/app/exams` `ExamWorkspaceView`, `/app/results` `ResultsAnalyticsView`, `/app/question-bank` `QuestionBankView`, `/app/tests` `TestBuilderView`, `/app/discover` `MarketplaceDiscoveryView`, `/app/checkout` `CommerceCheckoutView`, `/app/creator` `CreatorWorkspaceView`, `/app/creator/payouts` `CreatorPayoutsView` + `commerceClientTypes` UTC formatters & payout currency alignment; `tests/unit/assessments-marketplace-redesign.test.ts` `6` tests; `36` suites, `401/401` passing; real-browser Light/Dark Desktop & Mobile QA across 3 personas) | **COMPLETE (`2026-12-06`)** |
| `P22-04` | Institutions, Assignments, Live, Developer Platform, Integrations, Ops & Account Redesign (`/app/institutions` `InstitutionWorkspaceView`, `/app/assignments` `AssignmentsWorkspaceView`, `/app/live` `LiveLearningWorkspaceView`, `/app/developers` `DeveloperPortalView`, `/app/integrations` `IntegrationsPortalView`, `/app/platform-ops` `PlatformOpsWorkspaceView` + `runtimeMode`, `/app/account` `AccountPreferencesPanel` + `FormControls.tsx` `Select` single-arrow & `WorkspaceChrome.tsx` `WorkspacePageHeader` wrapping fixes; `tests/unit/operations-and-account-redesign.test.ts` `9` tests; `37` suites, `410/410` passing; real-browser Light/Dark QA across 5 personas) | **COMPLETE (`2026-12-06`)** |
| `P22-05` | Multi-Breakpoint Visual & Accessibility Sweep + Phase 22 Acceptance Audit (`CommandPalette` Phone Landscape `844x390` vertical-fit fix, 4-viewport Light/Dark & 7-persona sweep, keyboard/focus & reduced-motion audit, `tests/unit/phase22-ux-audit.test.ts` `4` tests; `38` suites, `414/414` passing, and [`../progress/PHASE_22_ACCEPTANCE_AUDIT.md`](../progress/PHASE_22_ACCEPTANCE_AUDIT.md)) | **COMPLETE (`2026-12-06`)** |

## Phase 21 Task Tracker (`COMPLETE`)

| Task ID | Objective | Status |
|---|---|---|
| `P21-01` | Commercial public header (`PublicHeader`) & multi-column footer (`PublicFooter`), client-safe `isPublicDemoModeEnabled()` + `PUBLIC_DEMO_PERSONAS`, `DemoModeBar` `--sb-demo-bar-height` sticky offset coordination, extended `DemoLaunchButton`, flagship homepage sections (`HeroSection`, `HeroWorkspacePreview`, `RoleShowcaseSection`, `CapabilitiesBentoSection`, `WorkflowLoopSection`, `OwnershipTrustSection`, `FinalCtaSection`), `tests/unit/public-landing-overhaul.test.ts` (`6` tests; `32` files, `382/382` passing), and real-browser Light/Dark `1440x900`/`390x844` QA | **COMPLETE (`2026-12-06`)** |
| `P21-02` | Compact `48.8px` single-row `DemoModeBar` with 8-persona popover (`fixed inset-x-3` on mobile), upgraded `PublicHeader` (`/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour`, `aria-current="page"`) & `PublicFooter`, 5 dedicated commercial pages (`/features` `FeaturesExplorer`, `/for-institutions`, `/for-creators`, `/pricing` Launch Packaging Preview + `PricingFaqAccordion`, `/tour` 5-step `InteractiveProductTour`), `tests/unit/public-commercial-pages.test.ts` (`5` tests; `33` files, `387/387` passing), `52/52` static build, real-browser QA across all 6 routes ([`../progress/PHASE_21_BROWSER_QA.md`](../progress/PHASE_21_BROWSER_QA.md)), and [`../progress/PHASE_21_ACCEPTANCE_AUDIT.md`](../progress/PHASE_21_ACCEPTANCE_AUDIT.md) | **COMPLETE (`2026-12-06`)** |

## Phase 20 Task Tracker (`COMPLETE`)

| Task ID | Objective | Status |
|---|---|---|
| `P20-01` | Gated Interactive Demo Mode (`src/server/demo/*` fail-closed `isDemoModeEnabled()` + production guard, 8-persona switcher, deterministic 23-repository seed dataset, `isPlatformOperator` & `CookieSessionProvider` demo resolution, `/api/demo/{status,persona,reset}`, `DemoModeBar` + `DemoLaunchButton`, restored `/app/integrations` page, `tests/unit/demo-mode-security.test.ts` `5` tests, `30` test files `371/371` passing, and real-browser QA across `1440x900` & `390x844`) | **COMPLETE (`2026-12-06`)** |
| `P20-02` | Local Firebase Emulator Suite (`firebase.json`, `.firebaserc.example`, `.gitignore`), runtime mode detection (`demo \| firebase_emulator \| firebase_live \| unconfigured`) with production fail-closed guard, shared `src/server/persistence/firebase-admin.ts` helper wired across `FirebaseAdminSessionAdapter` & all 23 `Firestore*Repository` classes, idempotent client `connectAuthEmulator`, `getPlatformHealthProbe().runtimeMode`, `scripts/env-doctor.mjs`, fail-closed `scripts/seed-emulator.mjs`, `.env.example`, `docs/setup/FIREBASE_SETUP_AND_EMULATORS.md`, `tests/unit/firebase-emulator-and-modes.test.ts` (`5` tests; `31` test files `376/376` passing), and [`../progress/PHASE_20_ACCEPTANCE_AUDIT.md`](../progress/PHASE_20_ACCEPTANCE_AUDIT.md) | **COMPLETE (`2026-12-06`)** |

## Phase 19 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P19-01` | Advanced Platform, Analytics, Scale & Release Readiness Core Contracts (`src/server/platform-ops/*`: `platformSloDefinitions`, `platformFeatureFlags`, `dataResidencyPolicies`, `dataLifecycleJobs`, `platformIncidents`, `drDrillRecords`, `releaseReadinessEvaluations`, fail-closed `isPlatformOperator` via `PLATFORM_OPERATOR_USER_IDS`, deterministic SHA-256 feature-flag bucketing & kill switches, regional residency & self-service privacy lifecycle forcing `preserveUniversalPersonalAccount: true` on institutional archives, SLO error-budget/burn-rate calculation, append-only incident timelines, DR drill RPO/RTO validation, non-leaking health probe, zero-PII aggregate analytics, 8-gate fail-closed `evaluateReleaseReadiness`, 8 redacted `"platform.*"` audit events, lazy-env fail-closed `FirestorePlatformOpsRepository`, `ADR-0013`, and `tests/unit/platform-ops.test.ts`) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P19-02` | Platform Ops, Privacy Lifecycle & Release Readiness API Routes (`/api/workspace/platform-ops/{overview,governance,lifecycle}` sharing `_helpers.ts`) & `/app/platform-ops` Workspace UI (`PlatformOpsWorkspaceView`, `platformOpsClientTypes`, `AppShell` + `/app` wiring) + API/SSR integration tests (`tests/unit/platform-ops.test.ts` `9` tests, `tests/unit/learner-workspace.test.ts` `21` tests) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P19-03` | Phase 19 Resilience Tests (`tests/unit/platform-ops.test.ts` `13` tests; `29` test files, `366/366` passing), `PlatformOpsWorkspaceView` resilience hardening, same-ms tie-break fix in `MemoryPlatformOpsRepository`, Phase 19 Acceptance Audit ([`../progress/PHASE_19_ACCEPTANCE_AUDIT.md`](../progress/PHASE_19_ACCEPTANCE_AUDIT.md)) & Final Platform Release Readiness Sign-Off ([`../progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](../progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md)) | **COMPLETE LOCALLY (`2026-12-03`)** |

## Phase 18 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P18-01` | Live Learning Rollout Core Contracts (`src/server/live-learning/*`: `liveSessions`, `liveSessionAttendance`, `liveSessionRecordings`, `liveSessionAttachments`, provider-neutral fail-closed `LiveProviderAdapter`, strict HTTPS/SSRF URL validation, selective institutional targeting never mutating `PersonalPlanInstance.items`, `ADR-0009` `'live_session'` entitlement gating & join-URL/recording isolation, session lifecycle & `maxParticipants` capacity guards, attendance & host-only zero-PII summaries, recording revocation, 7 redacted `"live.*"` audit events, lazy-env fail-closed `FirestoreLiveLearningRepository`, `ADR-0012`, and `tests/unit/live-learning.test.ts`) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P18-02` | Live Learning API Routes (`/api/workspace/live/{sessions,attendance,recordings}` sharing `_helpers.ts`) & `/app/live` Workspace UI (`LiveLearningWorkspaceView`, `liveLearningClientTypes`, `AppShell` + `/app` wiring) + API/SSR integration tests (`tests/unit/live-learning.test.ts` `9` tests, `tests/unit/learner-workspace.test.ts` `20` tests) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P18-03` | Phase 18 Resilience Tests & Phase 18 Acceptance Audit ([`../progress/PHASE_18_ACCEPTANCE_AUDIT.md`](../progress/PHASE_18_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-02`)** |

## Phase 17 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P17-01` | DD-oodle & Coaching Ecosystem Integrations Core Contracts (`src/server/integrations/*`: `institutionIntegrationConnections`, `partnerSsoStates`, `partnerAccountLinks`, `integrationDistributionDispatches`, `integrationMonitoringEvents`, `institution_admin` & pilot consent guards, single-use hashed SSO handshake & universal account binding without duplicate users, takeover/replay prevention, selective non-broadcast assignment/assessment dispatch preserving `PersonalPlanInstance` schedules, candidate-safe attempt/result flow with zero pre-release leakage, consent-intersected teacher reporting scopes, signed webhook notifications & monitoring summary, cascading token/link/connection revocation preserving personal records, 5 redacted `"integration.*"` audit events, `revokeTokensForAppAndSubject`, fail-closed `FirestoreIntegrationRepository`, and `tests/unit/ddoodle-integrations.test.ts`) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P17-02` | DD-oodle Integration API Routes (`/api/workspace/integrations/{connections,sso,dispatch,reports}`) & `/app/integrations` Portal UI (`IntegrationsPortalView`, `integrationClientTypes`, `AppShell` + `/app` wiring) + API/SSR integration tests (`tests/unit/ddoodle-integrations.test.ts` `9` tests, `tests/unit/learner-workspace.test.ts` `19` tests) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P17-03` | Phase 17 Resilience Tests & Phase 17 Acceptance Audit ([`../progress/PHASE_17_ACCEPTANCE_AUDIT.md`](../progress/PHASE_17_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-02`)** |

## Phase 16 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P16-01` | Developer Platform & Public REST API Core Contracts (`src/server/developer-platform/*`: `developerApps`, `developerCredentials`, `oauthAuthorizations`, `developerAccessTokens`, `developerWebhooks`, `webhookDeliveries`, `apiIdempotencyKeys`, `developerUsageMeters`, SHA-256 secret/token hashing with one-time plaintext return, restricted 13-scope non-admin allowlist, OAuth 2.0 PKCE `S256` & single-use authorization codes, per-app rate limiting, canonical-hash request idempotency, HMAC-SHA256 signed webhooks with retry/dead-letter lifecycle, 5-unit monthly usage metering, 9 redacted `"developer.*"` audit event types, `ADR-0011`, and `tests/unit/developer-platform.test.ts`) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P16-02` | Versioned `/api/v1/*` Public REST APIs (`/api/v1/{openapi,oauth/token,syllabuses,study-plans,tests,test-attempts,results,analytics,webhooks}`), Authenticated Portal API (`/api/workspace/developers/apps`), Canonical OpenAPI 3.1.0 Contract (`docs/api/openapi-v1.json`), Dependency-Free TypeScript & Python SDKs (`sdk/typescript/*`, `sdk/python/*`), `/app/developers` Portal UI (`DeveloperPortalView`, `developerClientTypes`, `AppShell` + `/app` wiring), and API/SDK/UI unit/integration tests | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P16-03` | Phase 16 Resilience Tests & Phase 16 Acceptance Audit ([`../progress/PHASE_16_ACCEPTANCE_AUDIT.md`](../progress/PHASE_16_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-02`)** |

## Phase 15 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P15-01` | Institutions & Academic Assignment Engine MVP Core Contracts (`src/server/institutions/*`: `institutions`, `institutionMemberships`, `institutionCohorts`, `academicAssignments`, `assignmentSubmissions`, `institutionDistributions`, `learnerInstitutionConsents`, strict tenant isolation, `membership !== admin`, selective non-broadcast distribution preserving personal `PersonalPlanInstance`, multi-modal assignment submission/evaluation, explicit revocable consent, non-destructive leave, redacted `"institution.*"` audit events, fail-closed `FirestoreInstitutionRepository`, and `tests/unit/institutions-and-assignments.test.ts`) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P15-02` | Institution & Assignment API Routes (`/api/workspace/institutions/{workspaces,assignments,consents}`) + `/app/institutions` & `/app/assignments` UI (`InstitutionWorkspaceView`, `AssignmentsWorkspaceView`, `institutionClientTypes`, `AppShell` + `/app` wiring) + API/SSR integration tests | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P15-03` | Phase 15 Resilience Tests & Phase 15 Acceptance Audit ([`../progress/PHASE_15_ACCEPTANCE_AUDIT.md`](../progress/PHASE_15_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-02`)** |

## Phase 14 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P14-01` | Commerce, Subscriptions & Creator Monetisation Core Contracts (`src/server/commerce/*`: purchase orders, line items, immutable ledger records, subscription plans, creator payout ledgers, coupon validation, `ADR-0009` entitlement issuance on successful purchase, redacted audit events, and unit tests) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P14-02` | Checkout, Subscription & Creator Payout API Routes (`/api/workspace/commerce/{orders,subscriptions,payouts}`) & UI Workspaces (`/app/checkout`, `/app/creator/payouts`, ledger trail, and API/SSR integration tests) | **COMPLETE LOCALLY (`2026-12-02`)** |
| `P14-03` | Phase 14 Resilience Tests & Phase 14 Acceptance Audit ([`../progress/PHASE_14_ACCEPTANCE_AUDIT.md`](../progress/PHASE_14_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-02`)** |

## Phase 13 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P13-01` | Community Sharing, Content Discovery & Marketplace Foundation Core Contracts (`src/server/marketplace/*`: `creatorProfiles`, `marketplaceListings`, `marketplaceReviews`, Principle 15 anti-auto-verification, 4-visibility discovery & preview isolation without leaking `unlistedShareToken`, `ADR-0009` entitlement-backed free/invite/complimentary access grant flows & non-transitivity, eligible-user-only reviews, owner-only zero-PII creator analytics, redacted audit events, and `tests/unit/marketplace-discovery.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P13-02` | Marketplace Discovery, Creator Workspace, Access Grant & Review API Routes (`/api/workspace/marketplace/{discover,creator,access,reviews}`) + `/app/discover` & `/app/creator` UI (`MarketplaceDiscoveryView`, `CreatorWorkspaceView`, `marketplaceClientTypes`, `AppShell` + `/app` wiring, and `tests/unit/marketplace-discovery.test.ts` API/SSR integration tests) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P13-03` | Phase 13 Resilience Tests & Phase 13 Acceptance Audit ([`../progress/PHASE_13_ACCEPTANCE_AUDIT.md`](../progress/PHASE_13_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-02`)** |

## Phase 12 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P12-01` | Planner–Assessment Integration Core Contracts (`src/server/learning-loop/*`: `planActivityLinks` with `ADR-0009` entitlement non-transitivity, `topicMasteryRecords` strictly separating self-reported schedule coverage from measured assessment mastery, zero pre-release leakage on unreleased evaluations, idempotent Error Notebook capture & approval-gated `"pending"` `AdaptivePlanningProposal` staging without mutating schedules, unified `LearnerLearningLoopSummary`, redacted audit events, and `tests/unit/planner-assessment-integration.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P12-02` | Planner–Assessment Integration API Routes (`/api/workspace/learning-loop/{summary,links,sync}`) & `/app/progress` Dashboard UI (`LearningProgressView`, `learningLoopClientTypes`, `AppShell` + `/app` wiring, and `tests/unit/planner-assessment-integration.test.ts` API/SSR integration tests) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P12-03` | Phase 12 Resilience Tests & Phase 12 Acceptance Audit ([`../progress/PHASE_12_ACCEPTANCE_AUDIT.md`](../progress/PHASE_12_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 11 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P11-01` | Evaluation Engine, Scorecards, Rankings & Analytics Core Contracts (`src/server/evaluation/*`: deterministic grading, non-destructive AI suggestion vs. human mark separation, release-policy-gated scorecards, first-attempt official ranking computation, recalculation audit history, and `tests/unit/evaluation-and-rankings.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P11-02` | Evaluation, Scorecards, Review & Rankings API Routes (`/api/workspace/results/{evaluations,rankings}`) & `/app/results` Workspace UI (`ResultsAnalyticsView`, `evaluationClientTypes`, `AppShell` + `/app` wiring, and `tests/unit/evaluation-and-rankings.test.ts` API/SSR integration tests) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P11-03` | Phase 11 Resilience Tests & Phase 11 Acceptance Audit ([`../progress/PHASE_11_ACCEPTANCE_AUDIT.md`](../progress/PHASE_11_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 10 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P10-01` | Examination Delivery, Waiting Lobby, Server-Authoritative Timer & Attempt Lifecycle Core Contracts (`src/server/exam-delivery/*` binding `testAttempts/{attemptId}` to immutable `PublishedTestSnapshot`, waiting lobby countdown, server-authoritative overall/sectional timers with grace & auto-expiry without extending deadlines on disconnect/reconnect, section lock/revisit enforcement, first-attempt official ranking eligibility tracking, `examination`/`practice`/`revision` answer-visibility rules, idempotent submission, redacted audit events, and `tests/unit/exam-delivery.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P10-02` | Examination Delivery, Practice & Revision API Routes (`/api/workspace/exams/attempts`) & `/app/exams` Workspace UI (`ExamWorkspaceView`, `examDeliveryClientTypes`, `AppShell` + `/app` wiring, and `tests/unit/exam-delivery.test.ts` API/SSR integration tests) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P10-03` | Phase 10 Resilience Tests & Phase 10 Acceptance Audit ([`../progress/PHASE_10_ACCEPTANCE_AUDIT.md`](../progress/PHASE_10_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 9 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P9-01` | Test Builder & Assessment Configuration Core Contracts & Immutable Published Snapshots (`src/server/assessments/*`: `TestDefinitionRecord` drafts across `personal`/`institution`/`public` scopes, configurable `TestSectionConfig` & timing modes `overall`/`sectional`/`combined`, `MemoryAssessmentRepository`, fail-closed `FirestoreAssessmentRepository` targeting `tests` & `publishedTestSnapshots`, `publishTestVersion` freezing `ImmutableQuestionSnapshot` + mark overrides into write-once `PublishedTestSnapshot`, `buildCandidateSafePreview` stripping answer keys/rubrics/explanations, `checkTestAccessWithEntitlement` separating discoverability from entitlement, redacted audit events, and `tests/unit/test-builder.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P9-02` | Test Builder & Candidate-Safe Preview API Routes (`/api/workspace/assessments/tests`, `/api/workspace/assessments/preview`) & `/app/tests` Configuration, Preview & Publish UI (`TestBuilderView`, `testBuilderClientTypes`, `AppShell` + `/app` wiring, and `tests/unit/test-builder.test.ts` API/SSR integration tests) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P9-03` | Phase 9 Resilience Tests & Phase 9 Acceptance Audit ([`../progress/PHASE_09_ACCEPTANCE_AUDIT.md`](../progress/PHASE_09_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 8 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P8-01` | Question Bank & Extensible Question Engine Core Contracts (`src/server/question-bank/*` 15-type registry, 4-scope Question Banks, `MemoryQuestionBankRepository`, fail-closed `FirestoreQuestionBankRepository` targeting `questionBanks` & `questions`, `buildImmutableQuestionSnapshot` + `reviseQuestionEntry` version immutability, `importQuestionDraftFromPromptStudio` `imported_unverified` staging without auto-publishing tests, cross-user/tenant & `ADR-0009` entitlement isolation, redacted audit events, and `tests/unit/question-bank.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P8-02` | Question Bank API Routes (`/api/workspace/question-bank/{banks,questions}`) & `/app/question-bank` Authoring & Import UI (`QuestionBankView`, `questionBankClientTypes`, `AppShell` + `/app` wiring, and `tests/unit/question-bank.test.ts` API/SSR integration tests) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P8-03` | Phase 8 Resilience Tests & Phase 8 Acceptance Audit ([`../progress/PHASE_08_ACCEPTANCE_AUDIT.md`](../progress/PHASE_08_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 7 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P7-01` | Calendar Provider Adapter & Error Notebook / Adaptive Planning Foundations (`src/server/calendar-sync/*` Google Calendar adapter contract, duplicate/mismatch/deleted conflict detection preserving internal schedule as source of truth, `src/server/adaptive-planning/*` 7-category Error Notebook & approval-gated proposals, redacted audit events, and `tests/unit/calendar-and-adaptive-planning.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P7-02` | Calendar Sync, Error Notebook & Adaptive Planning Proposals API Routes (`/api/workspace/planner/{calendar-sync,error-notebook,proposals}`) & `/app/planner` Interactive UI | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P7-03` | Phase 7 Resilience Tests & Phase 7 Acceptance Audit ([`../progress/PHASE_07_ACCEPTANCE_AUDIT.md`](../progress/PHASE_07_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 6 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P6-01` | Core `server-only` Learning Planner contracts (`StudyPlanSource`, `ScheduleActivityItem`, `PersonalPlanInstance`), in-memory & fail-closed Firestore repositories (`studyPlans`, `personalPlanInstances`), source adoption & non-destructive version review (`accept_merge`/`reject`), `computeProgressCoveragePercent` separate from `masteryPercent`, and unit tests (`tests/unit/learning-planner.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P6-02` | Learning Planner API routes (`/api/workspace/planner/{plans,instances,schedule}`), `/app/planner` calendar/schedule management UI & internal reminders (`LearningPlannerView` + `AppShell`/`/app` wiring), and API/SSR tests (`tests/unit/learning-planner.test.ts`) | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P6-03` | Planner resilience, recurrence/reminder tests (`10` tests in `tests/unit/learning-planner.test.ts`) & Phase 6 acceptance audit ([`../progress/PHASE_06_ACCEPTANCE_AUDIT.md`](../progress/PHASE_06_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 5 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P5-01` | Versioned JSON Schemas (`docs/schemas/*.schema.json` `v1.0.0`), zero-credit Prompt Studio generator (`buildExternalAiPrompt`), multi-stage JSON Import validation + draft-staging pipeline (`src/server/prompt-studio/*`), and unit tests | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P5-02` | Prompt Studio & Import Centre API routes (`/api/workspace/prompt-studio`, `/api/workspace/imports`), interactive UI (`/app/prompt-studio`, `/app/imports`), and printable/downloadable guidance library | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P5-03` | Import-to-workspace draft materialisation (`materializeApprovedImportDraft`), error recovery tests & Phase 5 acceptance audit ([`../progress/PHASE_05_ACCEPTANCE_AUDIT.md`](../progress/PHASE_05_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 4 Task Tracker (COMPLETE LOCALLY)

| Task ID | Objective | Status |
|---|---|---|
| `P4-01` | Syllabus & Resource Library domain models, in-memory & fail-closed Firestore repositories (`src/server/syllabus-resources/*`), verification lifecycle, reusable topic mappings, and central entitlement non-transitivity | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P4-02` | Syllabus & Resource Library API routes (`/api/workspace/syllabus`, `/api/workspace/resources`) and interactive management UI (`/app/syllabus`, `/app/resources`) wired into `AppShell` and `/app` | **COMPLETE LOCALLY (`2026-12-01`)** |
| `P4-03` | Topic-resource mapping, search/filter resilience & Phase 4 acceptance audit ([`../progress/PHASE_04_ACCEPTANCE_AUDIT.md`](../progress/PHASE_04_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`2026-12-01`)** |

## Phase 3 Task Tracker (COMPLETE)

| Task ID | Objective | Status |
|---|---|---|
| `P3-01` | Universal learner dashboard (`/app`), personal learner workspace domain & in-memory/Firestore repositories (`src/server/learner-workspace/*`), `/api/workspace/learner/{dashboard,focus,goals}`, and `LearnerDashboardView` state resilience | **COMPLETE LOCALLY (`660724d` on `phase/03-learner-workspace`)** |
| `P3-02` | Personal goals CRUD/progress (`/app/goals`), personal bookmarks (`/app/bookmarks`), personal practice history (`/app/history`), `/api/workspace/learner/{goals,bookmarks,history}`, and learner `AppShell` sub-view navigation | **COMPLETE LOCALLY (`phase/03-learner-workspace`)** |
| `P3-03` | Personal study notes (`/app/notes`), `/api/workspace/learner/notes`, `buildLearnerWorkspaceNav` wiring, and Phase 3 Acceptance Audit ([`../progress/PHASE_03_ACCEPTANCE_AUDIT.md`](../progress/PHASE_03_ACCEPTANCE_AUDIT.md)) | **COMPLETE LOCALLY (`phase/03-learner-workspace`)** |

## Recorded Owner Approvals (`2026-11-28`)

1. **Brand Amendment `CHG-001` (`2026-11-28`):** Product name amended to **Study Buddy** under parent brand **DD oodle** (`by DD oodle` / `A DD oodle product`), with status-reactive 7-state `StudyBuddyLogo` (`MASTER_BLUEPRINT.md`).
2. **Phase 1 Exit Approved (`2026-11-28`):** Owner spot-check completed (`P1-01`–`P1-05`) and Phase 1 formally closed.
3. **Accepted Phase 2 ADRs (`ADR-0007`–`ADR-0010`, `2026-11-28`):**
   - [`ADR-0007`](../architecture/adr/ADR-0007-tenant-model-and-scoped-role-inheritance.md) — Tenant/organisation model and scoped role inheritance (`ACCEPTED`)
   - [`ADR-0008`](../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md) — Parent/guardian relationship, consent, and age-appropriate data access (`ACCEPTED`)
   - [`ADR-0009`](../architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md) — Central entitlement evaluation contract across UI, APIs, storage, and jobs (`ACCEPTED`)
   - [`ADR-0010`](../architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md) — Audit log retention and sensitive-data redaction (`ACCEPTED`)
4. **Accepted Phase 1 ADRs (`ADR-0002`–`ADR-0006`, `2026-11-28`, `P0-05`):** [`ADR-0002`](../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md)–[`ADR-0006`](../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md) (`ACCEPTED`).

## Pending GitHub Sync & Next Step

- Push Changes in the AI Studio GitHub UI -> verify `.github/workflows/ci.yml` (`verify` + `e2e`) or run local `npm run test:e2e` -> follow [`../setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](../setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md) to provision live GCP/Firebase infrastructure (`G-01`–`G-06`) and promote from fail-closed `NO_GO` to `CONDITIONAL_GO` / `GO`.
- Full staged Appendix B ADR backlog is tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
