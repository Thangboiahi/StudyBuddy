# Study Buddy — Plain-Language & Visual Simplicity Standard

**Document ID:** ASB-DESIGN-PLAIN-LANGUAGE  
**Version:** 1.0.0  
**Phase:** Phase 26 — Plain-Language Clarity, Decluttering & Sleek Progressive Disclosure  
**Authority:** Master Blueprint Part II (Sections 4.3, 9.1, 9.2, 11.3)

---

## 1. Purpose & Core Philosophy

Study Buddy (by DD oodle) is built for everyday learners, school and exam students, teachers, parents, creators, and institution teams. While the platform enforces strict engineering guarantees on the server (account-first ownership, tenant privacy, immutable exam grading snapshots, and zero-credit external prompt workflows), **those internal architectural terms must never leak into everyday user-facing screens**.

Every screen must feel:
- **Calm and scannable** at a glance, with generous breathing room and clear visual hierarchy.
- **Written in warm, everyday human language** that a 14-year-old student, a busy teacher, or a parent understands immediately.
- **Progressively disclosed**, keeping secondary controls, deep filters, and policy details one click away in popovers, drawers, or `More` menus rather than permanently stacked across the viewport.

---

## 2. Jargon-to-Everyday Dictionary

Never use internal engineering or specification vocabulary on everyday learner, teacher, parent, creator, or public pages. Use the right-hand column instead:

| Never Show in Everyday UI | Always Say Instead |
|---|---|
| `ADR-00xx`, `Principle 15`, `Blueprint Invariant` | *(Omit completely from UI; explain the benefit in plain words)* |
| `fail-closed`, `fail-closed privacy boundary`, `server-authoritative` | **Private by default** / **Protected automatically** |
| `PersonalPlanInstance`, `Derived Personal Instance`, `source-instance decoupling` | **Your personal study plan** / **Your schedule stays yours even when a shared template updates** |
| `workspaceScope`, `role-scoped workspaces`, `multi-role account boundary` | **Your space** / **One account for self-study, school, and teaching** |
| `ImmutableQuestionSnapshot`, `immutable test snapshots`, `version-pinned rubric` | **Fair, locked-in exam questions** / **Questions and grading rules stay fixed once an exam starts** |
| `entitlement isolation`, `tenant boundary`, `cross-tenant leakage` | **School data and personal study stay separate** |
| `Zero-PII`, `redacted payload`, `sanitized telemetry` | **Your private details are never shared** |
| `HTTP 401 · Protected Workspace Boundary` | **Sign in to continue** |
| `HTTP 403 · Insufficient Role Grant` | **You don't have access to this space** |
| `Metered AI Credits`, `Zero-Credit External AI Prompt Studio` | **AI Tutor credits** / **Free Prompt Helper (0 credits)** |
| `Graded Examination Lockout Active (423)` | **Study Buddy is paused during your exam** |
| `Non-destructive plan proposal (requires explicit commit)` | **Preview — won't change your plan until you approve** |

---

## 3. Compulsory Technical Zones (Allowed Exceptions)

Only four bounded surfaces in the entire application may display technical or protocol terminology where required by the user's job:

1. **Developer Portal (`/app/developers`)** — OpenAPI 3.1 endpoints, OAuth 2.0 scopes, webhook HMAC signatures, rate-limit headers, and API keys.
2. **Platform Operations (`/app/platform-ops`)** — SLO burn-rate monitors, residency regions, kill-switches, incident timelines, and release-readiness gates.
3. **Institution SSO & Roster Provisioning (`/app/integrations` technical tabs)** — SAML/OIDC metadata, SCIM/CSV column mappings, and webhook delivery logs.
4. **JSON Schema & Prompt Blocks (`/app/imports` & `/app/prompt-studio` code panels)** — Schema field names and copyable JSON templates inside monospace code previews.

Even inside these four zones, page introductions, empty states, and confirmation dialogs should use clear, direct prose.

---

## 4. Declutter & Progressive-Disclosure Budget

To prevent boxed-in layouts, crowded headers, and multi-row filter walls, every workspace and public view follows five layout rules:

### 4.1 Page Header Action Budget (`WorkspacePageHeader`)
- **Maximum 1 primary action button** visible in the header alongside an optional secondary action.
- Additional actions must be tucked into the header's **`More` (`secondaryActions`) dropdown menu**.
- Replace multi-line permanent policy/architecture callout banners at the top of workspaces with a compact **`InfoChipPopover` (`infoPopover`)** next to the page title (for example, *"How privacy works"* or *"Your plan stays yours"*).

### 4.2 Compact Filter Bar (`CompactFilterBar`)
- Never stack multiple rows of dropdowns, pill toggles, and status chips above a workspace list.
- Use a single horizontal **`CompactFilterBar`** containing:
  - A primary search input (`min-h-11`).
  - A compact **`Filters`** trigger button displaying an active count badge (e.g., `Filters (2)`) that opens a clean popover on desktop or bottom sheet on mobile.
  - A 1-click **`Reset`** button whenever filters are active.

### 4.3 Card Density & Secondary Actions (`CardActionMenu`)
- **Maximum 2 badges** visible on any summary card (e.g., status + primary subject/category).
- Maximum 3 data points per summary card; deeper metadata opens in a side `Drawer` or modal on click.
- Secondary card actions (duplicate, archive, export, inspect provenance) must live inside a compact **`CardActionMenu` (`•••`)** trigger.

### 4.4 Role-First Slim Sidebar (`AppShell` & `workspace-nav`)
- The primary sidebar shows **only 5–6 top-level links** tailored to the user's active role (`getRolePrimaryNavHrefs(roles)`), using short everyday labels (*Today*, *Study Plan*, *Tests*, *Progress*, *Syllabus & Books*, *Discover*).
- All remaining authorized workspaces remain 1 click away inside a collapsed-by-default **`More tools`** section and via `Cmd/Ctrl + K` (`CommandPalette`).

### 4.5 Sleek Topbar & Single Account Menu
- The topbar displays only high-frequency global controls: Quick Search (`Cmd/Ctrl + K`), the **Study Buddy** companion trigger, the **`?`** help/tour menu, theme toggle, and a single **Account Avatar Menu (`DropdownMenu`)**.
- Account Settings, Theme Studio, Switch Demo Role (when Demo Mode is enabled), and Sign Out live cleanly inside the Account Avatar Menu rather than as separate buttons across the topbar.
