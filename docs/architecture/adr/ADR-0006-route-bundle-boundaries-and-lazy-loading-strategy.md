# ADR-0006 — Route Bundle Boundaries and Lazy-Loading Strategy

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 0 / `P0-03` (blocks Phase 1 `P1-02`, `P1-05`, `P1-06`)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§7.3, §11, §29, Appendix A, Appendix B #15); `docs/design/DESIGN_SYSTEM.md`

## Context

Study Buddy serves public visitors and authenticated users holding concurrent roles (Learner, Parent/Guardian, Creator, Teacher, Institution Admin, Developer, Platform Admin) across many future feature modules (Learning Planner, Prompt Studio, Question Bank, Assessment Runner, Assignment Engine, Marketplace, Developer Portal, Live Learning). Loading every workspace's JavaScript upfront would severely degrade mobile/low-bandwidth performance and blur public vs protected route isolation. We must establish Next.js App Router route-group boundaries and dynamic lazy-loading rules before `P1-02`.

## Decision Drivers

- **Route-level isolation (Blueprint §11.1):** Keep public routes and protected workspaces in separate route groups so unauthenticated visitors and single-role learners do not download unrelated institutional, creator, parent, developer, or admin bundles.
- **Critical security clarification (Blueprint §11.2):** Code splitting and hidden navigation are **performance and UX optimizations only — never security boundaries**. Every protected route layout, Server Action, and API must enforce server-side checks (`ADR-0003`).
- **Coherent 3-level loading UX (Blueprint §7.3, §8):** Lazy-loaded workspaces and heavy panels must pair with branded Level 1 bootstrap, Level 2 route transitions, and Level 3 content-shaped skeletons to minimise layout shift and avoid indefinite spinners.
- **Smooth concurrent-role switching (Blueprint §2.1–§2.2):** Switching between Personal Learner, Creator, and Institution contexts on one Universal Account must feel fast without requiring separate logins or hard multi-app redirects.

## Options Considered

### Option A — App Router Workspace Route Groups + On-Demand Feature Dynamic Imports Paired with Server-Guarded Layouts (Recommended)
Organise `app/` into explicit, isolated Next.js route groups:
- `(public)/` — Landing, public info, sign-in/sign-up, public shared previews (zero imports from protected workspace modules).
- `(learner)/` — Default universal personal workspace (`/app`, planner, personal library, Prompt Studio, personal practice).
- `(institution)/` — Tenant-scoped staff/admin/assignment routes (`/institution/[tenantId]/...`).
- `(creator)/` — Creator authoring & marketplace management (`/creator/...`).
- `(parent)/` — Scoped parent/guardian supervision routes (`/guardian/...`).
- `(developer)/` — API keys, OAuth apps, webhooks, developer portal (`/developer/...`).
- `(admin)/` — Platform moderation, audit, operations (`/admin/...`).

Within each route group:
- The group's Server Component `layout.tsx` runs `requireAuth()` and workspace-specific server authorization (`ADR-0003`) *before* rendering children or fetching workspace data.
- Heavy interactive leaf surfaces (custom 3-channel theme editor, rich question/math editors, exam delivery runner, data charts, JSON/ZIP import previewer, future live-class embeds) are loaded on demand via `next/dynamic` with matching content-shaped skeletons (`Level 3`) and error/retry boundaries.
- Shared UI primitives (compact shell, semantic tokens, branded SVG logo, accessible overlays) live in a lean shared UI layer (`ui/`), kept free of domain-heavy dependencies.

- **Advantages:**
  - Automatic route-level code splitting via Next.js App Router ensures public pages never bundle protected workspace JS and learners never download institution/admin bundles unless authorised and navigating there.
  - Seamless single-origin context switching between concurrent roles on one Universal Account.
  - Each route group owns its dedicated `loading.tsx`, `error.tsx`, and permission-denied fallback without blocking unrelated panels.
  - Zero multi-repo or micro-frontend operational overhead.
- **Disadvantages:**
  - Requires automated bundle/import-boundary discipline (ESLint module-boundary rules) so shared layout components do not accidentally import heavy role-specific dependencies.
  - Dynamic imports require explicit skeleton fallbacks and error boundaries to avoid jarring pops on slow networks.
- **Operational/cost/security implications:** Optimal mobile/low-bandwidth performance and zero extra deployment cost; server-guarded layouts enforce defence-in-depth on every direct URL and page refresh.

### Option B — Single Authenticated App Shell Importing All Workspace Modules Eagerly
Render one `/app` client shell that switches tabs/workspaces in client state using static imports.

- **Advantages:**
  - Trivial initial routing setup.
- **Disadvantages:**
  - Ships institution, creator, developer, and admin JS bundles to every learner on slow mobile connections.
  - Weakens clean URL addressability, direct-link SSR guards, and route-level `loading.tsx` isolation.
  - Directly violates Master Blueprint §11.1.
- **Operational/cost/security implications:** Degraded mobile TTI/LCP and bloated client payloads as Phases 4–18 mature.

### Option C — Separate Next.js Applications (Multi-Zone / Micro-Frontends) per Workspace
Deploy distinct Next.js apps for Public, Learner, Institution, Creator, and Admin workspaces behind a reverse proxy.

- **Advantages:**
  - Hard build-time isolation between workspaces.
- **Disadvantages:**
  - Multiplies deployment pipelines, version skew across shared design-system tokens, and cold-start latency; full-page reloads degrade concurrent-role switching.
  - Violates Blueprint §25 modular-monolith discipline.
- **Operational/cost/security implications:** Excessive cost and maintenance overhead for Greenfield V1.0.

## Recommended Decision

Adopt **Option A — App Router Workspace Route Groups + On-Demand Feature Dynamic Imports Paired with Server-Guarded Layouts**:

1. **Phase 1 initial groups (`P1-02`):** Implement `(public)` and `(learner)` (as the initial `(app)` protected group) with fail-closed server layout guards, route-level `loading.tsx`/`error.tsx`/`not-found.tsx`, and clean boundary stubs; create `(institution)`, `(creator)`, `(parent)`, `(developer)`, and `(admin)` route groups only as their roadmap phases open (never shipping dead/stub UI routes ahead of phase).
2. **Import-boundary enforcement:** Configure ESLint boundary rules so `(public)` and shared UI primitives cannot import from protected domain/workspace folders, and workspace folders cannot cross-import private internals of other workspaces.
3. **Mandatory lazy-load targets:** Any interactive component exceeding lightweight shell complexity (theme customizer editor in `P1-04`, charts, rich-text/math editors, assessment runner, ZIP/JSON diff previewer) must load via `next/dynamic` with a matching geometry skeleton and accessible loading status.
4. **Role-aware navigation:** Navigation items render strictly from server-resolved authorised workspace contexts; unavailable workspaces never appear as active links.

## Security, Privacy, and Data-Boundary Implications

- **Explicit non-security disclaimer:** Route splitting, hidden navigation, and lazy-loaded chunks MUST NEVER be relied on to protect secrets, private schemas, or privileged actions. Anyone can inspect client chunks; every protected Server Component, Server Action, API route, and file URL enforces `ADR-0003` server-side authorization independently.
- Direct navigation or refresh to an unauthorised workspace URL resolves server-side to a safe redirect or permission-denied surface without emitting protected workspace data in HTML or RSC streams.

## Consequences

- **Positive:** Lean initial JS payload for mobile/low-bandwidth learners, fast concurrent-role switching, predictable 3-level loading UX, and clean phase-by-phase extensibility.
- **Negative / trade-offs:** Requires maintaining ESLint import-boundary rules and authoring matching skeletons for dynamic components; worth the modest discipline to meet Blueprint §11 & §29.
- **Follow-up work:** Implement `(public)` and protected `(app)` route groups, server layout guards, and bundle verification checks in `P1-02`; implement 3-level loading/skeleton primitives in `P1-06`.

## Owner Sign-Off Checklist

- [x] Approve **Option A** (App Router workspace route groups + on-demand `next/dynamic` feature loading + server-guarded layouts).
- [x] Approve creating only `(public)` and protected `(app)` groups in Phase 1 and adding role-specific groups strictly as their roadmap phases open.
- [x] Approve enforcing ESLint module-boundary rules preventing public/shared code from importing protected workspace modules.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P0-05`)
- **Implementation milestone:** `P1-02` (route groups & guards), `P1-04` (lazy theme editor), `P1-06` (3-level loading & skeletons)
- **Verification/evidence:** Next.js build route-chunk inspection, ESLint boundary check, and direct-URL guard tests in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P0-03` | Coding Agent (`P0-03`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P0-05` | Project Owner / Coding Agent (`P0-05`) |
