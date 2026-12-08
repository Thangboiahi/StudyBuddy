# Phase 26 — Plain-Language Clarity, Decluttering & Sleek Progressive Disclosure

**Phase ID:** Phase 26  
**Status:** COMPLETE (`P26-01`–`P26-05` COMPLETE, `2026-12-08`, [`../../progress/PHASE_26_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_26_ACCEPTANCE_AUDIT.md))  
**Baseline:** Phases 0–25 Complete & Certified (`v1.0.0`)  
**Design Authority:** `docs/product/MASTER_BLUEPRINT.md` (Part II Sections 4.3, 9.1, 9.2, 11.3) & `docs/design/PLAIN_LANGUAGE_AND_SIMPLICITY.md`

---

## 1. Objective

Make Study Buddy (by DD oodle) feel sleek, calm, and immediately understandable to everyday learners, parents, teachers, creators, and school directors—without removing a single route, feature, workflow, or server-side security/privacy invariant.

## 2. Core Guardrails

1. **Zero Feature Loss:** Every workspace route, capability, filter, action, and export remains 100% intact and reachable.
2. **Progressive Disclosure over Clutter:** Keep primary views focused on 1 primary header CTA, compact single-line filter bars (`CompactFilterBar`), short info chips (`InfoChipPopover`), and overflow menus (`CardActionMenu`), while moving secondary creation/editing into slide-over drawers (`ActionDrawerForm`).
3. **Plain Everyday Language:** Replace internal engineering and architectural terminology (`ADR-00xx`, `Principle 15`, `fail-closed`, `PersonalPlanInstance`, `PublishedTestSnapshot`, `immutable snapshot`, `zero-PII`, `server-authoritative`) with warm, concrete user benefits across all everyday surfaces, while preserving technical precision in the 4 Compulsory Technical Zones (`/app/developers`, `/app/platform-ops`, `/app/integrations` technical tabs, and JSON schema/code blocks).

---

## 3. Task Breakdown

### `P26-01` — Foundation Primitives, Slim Role-First `AppShell`, Public Site, Sign-In & Global Overlays (**COMPLETE**)
- Author `docs/design/PLAIN_LANGUAGE_AND_SIMPLICITY.md` defining the Jargon-to-Everyday Dictionary, the 4 Compulsory Technical Zones, and the 5-point Declutter & Progressive-Disclosure Budget.
- Extend `src/components/workspace/WorkspaceChrome.tsx` with `InfoChipPopover`, `CompactFilterBar`, `CardActionMenu`, and `WorkspacePageHeader` support for `secondaryActions` and `infoPopover`.
- Add role-first primary navigation (`getRolePrimaryNavHrefs(roles)`, `<= 6` primary links per role) and collapsed-by-default **More tools** disclosure in `src/components/layout/workspace-nav.ts` and `src/components/layout/AppShell.tsx`.
- Consolidate topbar controls and replace HTTP status boundary headings in `src/components/layout/WorkspaceAccessBoundary.tsx` with warm everyday guidance (`Sign in to continue`, `You don't have access to this space`).
- Apply plain-language copy and compact progressive disclosure across `StudyBuddyCompanionDrawer.tsx`, `tour-definitions.ts`, `HelpCenterView.tsx`, `help-content.ts`, `DemoSignInSwitcher.tsx`, `personas.ts`, and the public commercial pages (`/`, `/features`, `/for-institutions`, `/for-creators`, `/pricing`, `/tour`).
- Verify with `tests/unit/compact-chrome-and-language.test.ts`.

### `P26-02` — Daily Learner Workspaces Declutter & Plain-Language Sweep (**COMPLETE**)
- Apply `WorkspacePageHeader` (with `infoPopover` & `secondaryActions` `More ▾`), `CompactFilterBar`, `CardActionMenu`, `ActionDrawerForm`, and plain-language copy across all 11 daily learner workspaces (`/app` `LearnerDashboardView`, `/app/planner` `LearningPlannerView` + `plannerClientTypes.ts`, `/app/progress` `LearningProgressView`, `/app/syllabus` `SyllabusManagerView`, `/app/resources` `ResourceLibraryView`, `/app/prompt-studio` `PromptStudioView`, `/app/imports` `ImportCentreView`, `/app/notes` `LearnerNotesView`, `/app/bookmarks` `LearnerBookmarksView`, `/app/goals` `LearnerGoalsView`, and `/app/history` `LearnerHistoryView`).
- Replace top policy/provenance callout banners and rendered internal jargon (`ADR-0009`, `Principle 15`, `PersonalPlanInstance`, `workspaceScope: personal`, `fail-closed`) with scannable `InfoChipPopover` summaries.
- Verify with `tests/unit/daily-learner-simplicity.test.ts` (`45` suites / `454/454` unit tests).

### `P26-03` — Assessment, Question Bank, Marketplace, Commerce & Creator Studio Declutter (**COMPLETE**)
- Apply `WorkspacePageHeader` (1 primary CTA, `infoPopover`, `secondaryActions` `More ▾`), `CompactFilterBar`, `CardActionMenu`, `<= 2` pills per card, and plain-language clarity across all 8 views: `/app/exams` (`ExamWorkspaceView`), `/app/results` (`ResultsAnalyticsView`), `/app/question-bank` (`QuestionBankView` + `questionBankClientTypes.ts`), `/app/tests` (`TestBuilderView` + `testBuilderClientTypes.ts`), `/app/discover` (`MarketplaceDiscoveryView`), `/app/checkout` (`CommerceCheckoutView`), `/app/creator` (`CreatorWorkspaceView`), and `/app/creator/payouts` (`CreatorPayoutsView`).
- Remove leaked internal jargon (`ADR-00xx`, `Principle 15`, `ImmutableQuestionSnapshot`, `PublishedTestSnapshot`, `Zero-PII`, `fail-closed`, `Non-Transitivity`) while preserving 100% of candidate-safe preview stripping, human-override authority, entitlement isolation, and INR payout formatting.
- Verify with `tests/unit/assessments-marketplace-simplicity.test.ts` (`46` suites / `456/456` unit tests).

### `P26-04` — Institutions, Assignments, Live Classes, Account, Role Portals, Developers, Integrations & Platform Ops Declutter (**COMPLETE**)
- Apply `WorkspacePageHeader` (with `infoPopover` & `secondaryActions` `More ▾`), `CompactFilterBar`, `CardActionMenu`, `<= 2` pills per card, and everyday language across `/app/institutions` (`InstitutionWorkspaceView`), `/app/assignments` (`AssignmentsWorkspaceView`), `/app/live` (`LiveLearningWorkspaceView`), `/app/account` (`AccountPreferencesPanel` + `account/page.tsx`), and role portal overviews (`/institution`, `/creator`, `/admin`), while verifying `/app/help` remains clean.
- Apply visual decluttering (`More ▾`, `CompactFilterBar`, `CardActionMenu`, `infoPopover`, `<= 2` card pills) across the 3 Compulsory Technical Zones (`/app/developers` `DeveloperPortalView`, `/app/integrations` `IntegrationsPortalView`, and `/app/platform-ops` `PlatformOpsWorkspaceView`) while retaining compulsory technical terms (OAuth 2.0, HMAC-SHA256 webhooks, OpenAPI 3.1.0, SSO, SLOs, DR drills, feature flags, kill switches, and `ADR-0013` operator boundaries).
- Verify with `tests/unit/operations-and-account-simplicity.test.ts` (`47` suites / `459/459` unit tests).

### `P26-05` — Repo-Wide Jargon-Leak Guard, Playwright E2E Simplicity Alignment & Phase 26 Exit Sign-Off (**COMPLETE**)
- Add `tests/unit/phase26-simplicity-audit.test.ts` enforcing zero internal engineering jargon across all non-technical user-facing files (preserving only the 4 documented Compulsory Technical Zones), `<= 6` primary sidebar routes per role across all 8 roles with 100% `/app/*` reachability via `More tools`, accessible progressive-disclosure primitives, and zero `#hex` / `@/server/` / `--color-status-` violations (`48` suites / `464/464` unit tests).
- Clean up final residual UI jargon strings in `ThemeEditorWorkbench.tsx`, `promptStudioClientTypes.ts`, and `CreatorWorkspaceView.tsx`.
- Align `tests/e2e/helpers/demo-session.ts` and `tests/e2e/01`–`05*.spec.ts` with Phase 26 plain-language labels, slim `More tools` sidebar disclosure, `More actions` overflow menus, `CompactFilterBar` `Filters`, and `Free Prompt Helper` / `AI Tutor` Companion tabs without weakening any RBAC, Graded Exam Lockout (`423`), Guardian privacy isolation, or 4-viewport `0px` overflow assertions.
- Author [`../../progress/PHASE_26_ACCEPTANCE_AUDIT.md`](../../progress/PHASE_26_ACCEPTANCE_AUDIT.md) and close Phase 26 (`npm run build` and `npm run test:e2e` verified locally / in GitHub Actions CI immediately after push).
