# Project Status

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Last Updated:** 28 November 2026  
**Overall Status:** Phase 0 — COMPLETE (`2026-11-28`, `P0-01`–`P0-05`); Phase 1 — COMPLETE (`2026-11-28`, `P1-01`–`P1-05`, Owner Exit Approved); Phase 2 — ACTIVE (`P2-01`, `P2-01B`, and `P2-02` complete locally on `phase/02-identity-and-security`; `ADR-0007`–`ADR-0010` `ACCEPTED`; `P2-03` next)  
**Active Phase:** Phase 2 — Core Identity, Roles, Permissions and Account Foundation ([`../plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md`](../plans/PHASES/PHASE_02_IDENTITY_AND_SECURITY.md))

## 1. Live Repository & Workspace Inspection Findings (Reconciled 2026-11-28)

### Target GitHub Repository (`https://github.com/Thangboiahi/StudyBuddy.git`)
- **Default branch:** `main` (PR-gated / no-force-push policy approved by project owner on `2026-11-28`; required CI status checks backed by `.github/workflows/ci.yml` ready to enable once synced to GitHub).
- **Verified remote HEAD (via AI Studio GitHub UI sync):** `b7240f0` (progression synced by project owner: `a384813` → `a8f54d0` → `1d106dd` → `b7240f0`, delivering `P0-01` and `P0-02` governance artifacts to GitHub `main`).
- **Sync Workflow Reality:** The AI Studio Build container shell lacks GitHub credentials/tokens, so shell `git push` / `git fetch` cannot authenticate against private `Thangboiahi/StudyBuddy`. Instead, the project owner syncs workspace changes via AI Studio's **Push Changes** UI panel, while local container `.git` retains `phase/00-governance-bootstrap` (`40eb3eb`), `phase/01-foundation` (`0ed1adc`), and active branch `phase/02-identity-and-security`.
- **Tracked vs Ignored Workspace Files:**
  - `study_buddy_handover_pack.zip`: **Removed** via `git rm` in `P0-05` (`40eb3eb`).
  - Default AI Studio starter files (`app/`, `hooks/`, `lib/`, `.eslintrc.json`, starter `package.json`): **Discarded / replaced** in `P1-01` per explicit owner approval (`2026-11-28`).
  - AI Studio local runtime artifacts (`metadata.json`, `bun.lock`, `public/assets/aistudio/`, generated `next-env.d.ts`): **Ignored** in `.gitignore`.
- **Study Buddy Application Code:** **Phase 1 `P1-01`–`P1-05` + Phase 2 `P2-01`–`P2-02` implemented** (`src/app/`, `src/components/`, `src/features/`, `src/lib/`, `src/server/`, `tests/`, `.github/workflows/ci.yml`), including server-verified Firebase Auth `__session` cookies, CSRF/origin validation, `/api/auth/session` + `/api/auth/logout`, `/auth/sign-in`, and `CookieSessionProvider`.

## 2. Phase 0 Progress Checklist (COMPLETE — 2026-11-28)

- [x] `P0-01` — Live repository & archive inspected; canonical handover artifacts placed verbatim; governance, glossary, roadmap, Phase 0/1 plans, architecture/design outlines created (**COMPLETE on remote `main @ b7240f0`**).
- [x] `P0-02` — Validated `.github/ISSUE_TEMPLATE/` YAML forms added and indexed in `docs/INDEX.md`; `main` branch protection checklist and owner checkpoints documented (**COMPLETE on remote `main @ b7240f0`**).
- [x] `P0-03` — Remote `main @ b7240f0` state reconciled; 5 Phase 1-blocking ADRs (`ADR-0002`–`ADR-0006`) drafted and cross-linked (**COMPLETE locally `b20f67e`; pending AI Studio GitHub UI Push Changes**).
- [x] `P0-04` — [`IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md), [`REQUIREMENTS_REGISTER.md`](../product/REQUIREMENTS_REGISTER.md), and consolidated Phase 0 Exit & Owner Sign-Off Checklist authored (**COMPLETE locally `5bfc816`; pending AI Studio GitHub UI Push Changes**).
- [x] `P0-05` — Explicit project-owner approvals (`2026-11-28`) recorded; `ADR-0002`–`ADR-0006` transitioned to `ACCEPTED`; `study_buddy_handover_pack.zip` removed via `git rm`; Phase 0 formally closed (**COMPLETE locally `40eb3eb`; pending AI Studio GitHub UI Push Changes**).

## 3. Phase 1 Foundation Status (COMPLETE — Owner Exit Approved 2026-11-28)

- [x] `P1-01` — Modular monolith scaffold (`src/` + `tests/`), starter cleanup, strict TypeScript, route-group isolation (`(public)`, `(app)`, `(institution)`, `(creator)`, `(admin)`), fail-closed server session guard, `GET /api/health`, typed env parsers, and `.github/workflows/ci.yml` (**COMPLETE `bb92f63`**).
- [x] `P1-02` — Three-primary-colour semantic tokens (`src/app/globals.css`), WCAG 2.2 AA contrast engine & 6 curated presets (`src/lib/theme/`), flash-free pre-hydration bootstrap, `ADR-0005` Zod-validated JSON export/import, `ThemeProvider`, `ThemeQuickSwitcher`, and accessible Custom Theme Editor + Live Preview (`/theme`) (**COMPLETE `e9abcc7`**).
- [x] `P1-03` — Branded SVG logo (`StudyBuddyLogo` static/animated with reduced-motion fallback), 3-level loading/skeleton hierarchy (`AppBootstrapLoader`, `RouteLoadingShell`, 8 content-shaped skeletons), unified `StateSurface` + `RouteErrorBoundary` + `NetworkStatusBanner`, route `loading.tsx`/`error.tsx`/`global-error.tsx`, and `/loading-preview` QA page (**COMPLETE `f2d12f7`**).
- [x] `P1-04` — Responsive app shell (`AppShell`), compact 320px-safe navigation, accessible custom UI controls/overlays (`Button`, `FormControls`, `Tabs`, `Collapsible`, `Modal`, `Drawer`/bottom sheet, `Popover`, `DropdownMenu`, `Toast`), CSS-styled native scroll/sticky surfaces (`ScrollArea`, `StickyBar`), and `/ui-preview` QA page (**COMPLETE `fb369c0`**).
- [x] `P1-05` — Core data model (`DATA_MODEL.md`), automated Appendix A audit tests (`tests/unit/phase1-foundation-audit.test.ts`), acceptance audit (`PHASE_01_ACCEPTANCE_AUDIT.md`), and Phase 2 plan (`PHASE_02_IDENTITY_AND_SECURITY.md`) (**COMPLETE `0ed1adc` — Owner Exit Approved `2026-11-28`**).

## 4. Phase 2 Progress (`phase/02-identity-and-security` — ACTIVE)

- [x] `P2-01` — Authored Phase 2 ADRs (`ADR-0007`–`ADR-0010`) and recorded Project Owner acceptance (`ACCEPTED`, `2026-11-28`) across all ADR records and architecture docs (**COMPLETE `8e3093a` + `3ce8fed`**).
- [x] `P2-01B` — Recorded `CHG-001` branding amendment (**Study Buddy** by **DD oodle**), removed `"AI Study Buddy"` from user-facing UI/metadata, upgraded `StudyBuddyLogo` to 7-state status-reactive SVG (`idle`, `loading`, `syncing`, `success`, `warning`, `error`, `offline`) with `prefers-reduced-motion` static ring preservation, wired into `AppBootstrapLoader`, `RouteLoadingShell`, `NetworkStatusBanner`, and `/loading-preview` (`LogoStatusPreview`) (**COMPLETE LOCALLY on `phase/02-identity-and-security`; pending AI Studio GitHub UI Push Changes**).
- [x] `P2-02` — Installed `firebase` & `firebase-admin`, implemented server-side Firebase Admin `__session` HttpOnly cookie verification (`src/server/auth/`), CSRF/origin validation (`src/server/security/csrf.ts`), `/api/auth/session` + `/api/auth/logout`, `/auth/sign-in` (`SignInForm` + `SignOutButton`), fail-closed `CookieSessionProvider` + `WorkspaceAccessBoundary`, and updated `/app` learner summary (**COMPLETE `3ce8fed` on `phase/02-identity-and-security`; pending AI Studio GitHub UI Push Changes**).
- [ ] `P2-03` — Universal `UserAccount` & personal preferences repositories (`users/{userId}`), default-deny `firestore.rules`, and baseline `firestore.indexes.json` (**NEXT**).
- **Cloud / Firebase Provisioning:** `firebase` and `firebase-admin` SDKs installed and wired fail-closed; live Firebase project credentials optional until configured via `set_up_firebase` / environment variables.

