# AI Study Buddy — Project Handover

**Document ID:** ASB-HANDOVER  
**Version:** 1.1.0  
**Status:** **Phases 0–25 Engineering, Commercial UX & E2E Readiness COMPLETE (`2026-12-07`)** — Live Production Infrastructure remains fail-closed `NO_GO` pending Owner GCP/Firebase Provisioning per [`docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md)  
**Baseline date:** 28 November 2026 (Phase 25 Exit: 7 December 2026)  
**Product owner:** User / project owner  
**Development coordinator:** Gemini Chat  
**Implementation environment:** Google AI Studio Build mode and/or Google Antigravity  
**Source control and project memory:** GitHub  
**Canonical product specification:** [`docs/product/MASTER_BLUEPRINT.md`](docs/product/MASTER_BLUEPRINT.md)

---

## 1. Purpose of this handover

This document transfers the Study Buddy product vision, initial decisions, delivery strategy and AI-assisted operating model to Gemini Chat and the coding agent that will work inside Google AI Studio Build mode or Google Antigravity.

The handover is intended to make the repository—not a long-lived chat—the durable project memory. Gemini Chat is responsible for coordinating the work, generating focused prompts, tracking progress and reviewing agent reports. The coding agent is responsible for inspecting the repository, implementing approved tasks, testing, documenting, committing and pushing completed milestones.

This is a project handover and operating agreement. It is not permission to implement the entire platform in one operation.

## 2. Project status: greenfield V1.0

AI Study Buddy is starting from a clean project baseline. No earlier Study Buddy Blueprint V1.0 implementation has been completed. The attached Master Blueprint is the initial authoritative plan, not a renovation plan, migration plan or V2.0 upgrade.

The agent must inspect the target repository before acting. It must not assume that the repository is empty, and must not assume that any code it finds is authoritative. Existing files, if any, must be assessed against the approved blueprint and preserved unless a change is justified and approved.

**Project baseline:** 28 November 2026.  
**Initial delivery state:** planning and repository bootstrap.  
**First milestone:** establish a governed, documented, version-controlled repository and agree the initial technical architecture before building product modules.

## 3. Product vision

**AI Study Buddy — A Universal Learning, Assessment and Educational Infrastructure Platform.**

Study Buddy is an individual-first, universal learner platform. It supports independent learners, school and college students, competitive-exam aspirants, teachers, tutors, parents/guardians, creators, institutions and third-party developers.

It serves two connected markets:

- **B2C learner platform:** personal learning plans, syllabus management, schedules, resources, practice, mock tests, assessment history, progress, learning portfolio and optional AI support.
- **B2B/B2D infrastructure:** reusable syllabus, planning, question-bank, assessment, assignment, results, analytics and integration services offered through controlled APIs and SDKs.

The platform must be modular. A learner may use only the planner, only assessments, or both. An institution or developer may adopt selected services without adopting the complete Study Buddy application.

## 4. Non-negotiable product principles

### 4.1 Universal identity and concurrent roles

One person has one universal account and may simultaneously be an independent learner, student, teacher, parent/guardian, creator and institution member. These are concurrent roles and contexts, not mutually exclusive account types.

Do not force separate accounts for different roles. Role assignments, memberships, permissions and workspaces must be scoped appropriately.

### 4.2 Learner independence and institutional boundaries

Study Buddy remains an independent learner platform, not a school-centric system. Institution integration extends capabilities but does not take over the learner's personal experience.

Institution-owned records, controls and academic information must remain logically separate from a learner's private plans, notes, bookmarks, independent goals, attempts and personal history. An institution may distribute information to learners through authorised teachers/admins; do not indiscriminately push every institutional record to every learner. A learner may voluntarily share selected personal information.

A learner leaving an institution must not lose their universal account or personal Study Buddy data.

### 4.3 Parent/guardian supervision

Support parent/guardian supervision for school-age learners, including Class 12 and below where applicable. Permissions, consent, data visibility and age-appropriate controls must be explicit, scoped and enforced server-side.

### 4.4 Modular capabilities

Build reusable engines and stable contracts, not disconnected mini-apps. Keep modules independently useful while enabling controlled integration across planning, resources, assignments, assessments, marketplace, institutions and developer APIs.

### 4.5 External AI first where cost-effective

A major Prompt Studio and JSON Import Centre must let users use their own ChatGPT, Gemini, Claude or other AI subscription to generate structured content and import it. Copying prompts and importing prepared JSON must not consume Study Buddy AI inference credits. Integrated Study Buddy AI remains optional, metered and cost-controlled.

## 5. Product modules to preserve in the roadmap

The full requirements are in the Master Blueprint. At a glance, the platform includes:

1. Core identity, account, role, membership, permission, tenancy and entitlement foundations.
2. Universal learner workspace and personal dashboard.
3. Syllabus repository and versioning.
4. Resource Library and syllabus/topic resource mapping.
5. Study Buddy Prompt Studio and JSON Import Centre.
6. Learning Planner and internal calendar.
7. Progress, mastery, revision and Error Notebook.
8. Reusable Question Bank and Question Engine.
9. Test Builder and Assessment Engine.
10. Examination delivery, practice and revision modes.
11. Automatic, AI-assisted and manual evaluation.
12. Results, rankings and performance analytics.
13. Academic Assignment Engine.
14. Content discovery, sharing, creator workspace and marketplace.
15. Subscription, commerce and central entitlement management.
16. Live learning: begin with scheduling and external meeting integration; consider native classroom later.
17. Institution integrations and DD-oodle/coaching platform integration.
18. Developer portal, REST APIs, SDKs, webhooks and usage metering.
19. Administration, moderation, support and platform operations.

The order of implementation is dependency-driven; do not build every capability immediately.

## 6. Experience and design principles

These are product-level requirements and must be reflected in `docs/design/` and the relevant component/module specifications.

### 6.1 Responsive across all device classes and orientations

- Fully responsive on mobile phones, tablets and desktops/laptops.
- Support portrait and landscape orientations, including phone landscape and tablet split-space constraints.
- Mobile-first layouts; compact density on small screens without making text or controls difficult to use.
- Use fluid grids, container-aware layouts and sensible breakpoints rather than relying only on device names.
- Account for safe areas, virtual keyboards, browser chrome, zoom, text scaling and narrow viewports.
- Prevent accidental horizontal overflow. Where a dense data table genuinely requires horizontal scrolling, make that behaviour explicit and usable.

### 6.2 Sleek, compact and fluid

- Use clear hierarchy, controlled whitespace, compact navigation and efficient information density.
- Motion and transitions should feel smooth and purposeful, not ornamental or distracting.
- Animate meaningful state changes, navigation, overlays, selection, expansion and loading.
- Respect reduced-motion settings and provide non-animated alternatives.
- Avoid excessive animation, layout shifts, scroll hijacking and motion that delays access to content.

### 6.3 Three primary colours and configurable themes

- Expose exactly three primary brand-colour channels as the core brand system.
- Provide light, dark and system-following modes.
- Provide curated theme presets and user-customisable primary colours through colour pickers.
- Use semantic tokens for text, backgrounds, surfaces, borders, focus, status and contrast. Neutrals and semantic status colours are supporting tokens, not extra primary brand colours.
- Validate chosen colours for legibility and contrast; warn and suggest accessible alternatives rather than silently accepting unusable combinations.
- Persist user theme preferences and support reset to preset/default.
- Never scatter raw colour literals through components when a semantic token exists.

### 6.4 Branded loading system

- Create a reusable SVG logo with an animated loading variant and a static fallback.
- Use the logo animation in global/bootstrap loading experiences.
- Provide page/route-level loading states and content-shaped skeletons for every major page, list, card, form and data-heavy component.
- Avoid blank screens. Distinguish loading, empty, error, permission denied, offline and retry states.
- Use skeletons that approximate the final content geometry to reduce layout shift.
- Ensure the app remains usable with reduced motion and when SVG animation is unavailable.

### 6.5 Authentication-protected and privileged spaces

- Separate public routes from authenticated workspaces and privileged/admin routes.
- Load protected workspace code and data on demand where the framework allows; do not preload large protected feature bundles for users who do not need or cannot access them.
- Authenticate and authorise on the server before returning protected data or performing protected actions.
- Resolve identity, role, membership, permission and entitlement as appropriate before rendering the protected workspace.
- Code splitting and route hiding are performance/UX tools, **not security boundaries**. All APIs, server actions, file access, background jobs and data reads must independently enforce access.
- Direct URL entry, refresh, deep links and API calls must be protected.

### 6.6 Custom controls, overlays and scrolling

- Use cohesive custom-styled drawers, modals, popovers, dropdowns, expandable/collapsible sections, contextual menus and date/time pickers where they improve the workflow.
- Prefer responsive drawers/bottom sheets on small screens and dialogs/side panels on wider screens where appropriate.
- Use sticky toolbars, table headers, section controls or contextual actions only where they improve orientation and efficiency.
- Keep scroll behaviour visually consistent, but preserve platform-native scrolling mechanics and accessibility. Do not disable normal browser scrolling, keyboard navigation or zoom.
- Avoid excessive nested scroll containers. Ensure sticky elements do not obscure content, focus targets or the on-screen keyboard.
- Custom UI must retain semantic HTML, keyboard operation, focus management, touch support, screen-reader labels and visible focus indicators.

## 7. Preferred technical direction

Use the user's established Google ecosystem preference while validating current versions and fit before implementation.

- Next.js App Router and TypeScript.
- Tailwind CSS and a token-driven design system.
- Firebase Authentication.
- Cloud Firestore initially where appropriate, with data-access boundaries that permit future migration for transactional or analytical workloads.
- Cloud Run for backend/API services.
- Cloud Storage for protected media and documents.
- FCM for push notifications.
- Gemini for optional integrated AI features with usage controls.
- Google Calendar integration behind a provider adapter; Study Buddy's internal calendar remains the source of truth.
- OpenAPI as the API contract standard.
- Cloud Tasks, Pub/Sub or Cloud Run Jobs for asynchronous work when justified.
- BigQuery or other analytical storage only when scale and reporting justify it.

Prefer a modular monolith initially. Do not introduce microservices, multiple databases, queue systems or external providers merely for appearance. Design clear module boundaries and application-service contracts so later extraction remains possible.

## 8. Development operating model

### 8.1 Gemini Chat — project coordinator and prompt generator

Gemini Chat is the development in-charge. It must:

- Treat the Master Blueprint and approved repository records as authoritative.
- Keep the roadmap, active milestone, dependencies, risks and decisions current.
- Break work into bounded, sequential implementation tasks.
- Identify whether a task is architecture, implementation, testing, debugging, security, design, documentation or release management.
- Choose the smallest suitable model and thinking level for the task.
- Generate one self-contained, one-click-copyable prompt for the implementation agent.
- Review the implementation response, identify gaps and prepare the smallest useful corrective task.
- Keep responses short and structured. Do not ask the coding agent to rediscover the whole project or write long explanations.

### 8.2 AI Studio Build mode / Antigravity — implementation agent

The implementation agent must:

- Inspect repository state and Git status before any changes.
- Read root `GEMINI.md` / `AGENTS.md` and relevant documentation.
- Read the Master Blueprint and the exact module/phase references needed for the task.
- Implement only the approved scope.
- Test the changed behaviour and required regressions.
- Update the relevant records in the repository.
- Commit and push after each completed milestone/phase, as authorised by this project workflow.
- Return the concise report defined in `docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md`.

### 8.3 Human/project-owner responsibility

The project owner retains final authority over product scope, pricing, legal/privacy policy, high-impact architectural changes, irreversible data operations and release decisions. Do not silently make material choices in these areas. Continue with safe, reversible work while documenting decisions that need approval.

## 9. Model selection and quota discipline

Use the actual current model selector as the final source of availability. As checked on 28 November 2026, Antigravity documentation lists Gemini 4 Hydrogen, Gemini 4 Neon and Gemini 4 Carbon, plus Claude Sonnet 5.5 and Claude Opus 5.5 (alongside some older model entries that may be removed). Model availability and effort controls vary by plan, surface and date.

Default task mapping:

| Work | Default model | Thinking level |
|---|---|---|
| Simple copy/text, documentation, mechanical edit | Hydrogen | Low; Medium if context is not trivial |
| Routine, clearly specified implementation and tests | Hydrogen | Medium |
| Multi-file feature implementation with known boundaries | Hydrogen | Medium or High if complexity warrants |
| Architecture, data model, complex workflows, cross-module planning | Neon | High |
| Security/privacy/authorization/data integrity review | Neon High; Carbon High/Extra only for unusually consequential review when available | High; Extra only when justified |
| Ordinary independent code review | Sonnet | Medium/High supported by selector |
| Difficult adversarial review or complex reasoning | Opus | High/available thinking mode |
| Plan + implement + review using paired planner/executor | Antigravity Orchestrator if available | Planner and executor effort set appropriately |

Use the lowest effort that can safely solve the task. `Extra`/`Extra High` is reserved for rare cases where High is demonstrably insufficient. Do not assume model labels or effort settings are identical in AI Studio and Antigravity. The task prompt must state the preferred model, thinking level, fallback and reason. The agent must report the model it actually used, and must not claim it used an unavailable model.

Official reference: <https://antigravity.google/docs/models>

## 10. GitHub is the single source of truth

The GitHub repository must contain:

- Product blueprint and approved changes to it.
- Project and technical architecture.
- Design system and accessibility rules.
- Module specifications and user journeys.
- JSON schemas, examples and migrations.
- Roadmap, active phase and milestone plans.
- Progress status, known issues and test evidence.
- Changelog and release records.
- Architecture Decision Records (ADRs).
- Prompts, agent response templates and operating instructions.
- Source code, tests, CI workflows and deployment documentation.

Chat history is not a substitute for repository records. Every accepted product or technical decision must be recorded in the appropriate location.

### 10.1 Recommended root structure

```text
study-buddy/
├── README.md
├── GEMINI.md
├── AGENTS.md                         # optional alias/companion; keep consistent
├── CHANGELOG.md
├── CONTRIBUTING.md
├── docs/
│   ├── INDEX.md
│   ├── product/MASTER_BLUEPRINT.md
│   ├── product/PRODUCT_GLOSSARY.md
│   ├── design/DESIGN_SYSTEM.md
│   ├── design/RESPONSIVE_RULES.md
│   ├── design/MOTION_AND_LOADING.md
│   ├── design/ACCESSIBILITY.md
│   ├── architecture/TECHNICAL_ARCHITECTURE.md
│   ├── architecture/DATA_MODEL.md
│   ├── architecture/IDENTITY_AND_AUTHORIZATION.md
│   ├── architecture/API_ARCHITECTURE.md
│   ├── architecture/SECURITY_AND_PRIVACY.md
│   ├── architecture/adr/
│   ├── modules/
│   ├── schemas/
│   ├── plans/MASTER_ROADMAP.md
│   ├── plans/CURRENT_PHASE.md
│   ├── plans/PHASES/
│   ├── progress/STATUS.md
│   ├── progress/MILESTONE_LOG.md
│   ├── progress/TEST_EVIDENCE.md
│   ├── progress/KNOWN_ISSUES.md
│   ├── changelog/YYYY-MM.md
│   ├── prompt-library/GEMINI_SOURCE_PROMPT.md
│   ├── prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md
│   └── prompt-library/AGENT_RESPONSE_TEMPLATE.md
├── app/ or src/app/
├── components/
├── features/
├── lib/
├── server/
├── tests/
├── scripts/
└── .github/
    ├── ISSUE_TEMPLATE/
    ├── PULL_REQUEST_TEMPLATE.md
    └── workflows/
```

The actual code layout may vary if the initial architecture justifies it. Preserve equivalent documentation and governance separation.

### 10.2 Source-of-truth hierarchy

When instructions conflict, use this order:

1. Most recent explicit decision from the project owner.
2. Master Blueprint and approved amendments.
3. Approved architecture documents and ADRs.
4. Current phase plan and acceptance criteria.
5. Current implementation where not contradictory.
6. Agent assumptions.

Do not silently decide a material conflict. State it, recommend a resolution and request owner direction when it changes product scope, privacy, security, money, data ownership or a foundational architecture choice.

### 10.3 Documentation maintenance

- `MASTER_BLUEPRINT.md`: canonical product intent, principles and high-level roadmap.
- Module specs: detailed user flows and requirements.
- Technical architecture: technical design and boundaries.
- ADRs: important decisions, alternatives and consequences.
- `MASTER_ROADMAP.md`: dependency-aware delivery phases.
- `CURRENT_PHASE.md`: one active phase and its task status.
- `STATUS.md`: actual current project state, not aspirations.
- `MILESTONE_LOG.md`: completed milestones, commit references and evidence.
- `TEST_EVIDENCE.md`: commands, results and limitations.
- `KNOWN_ISSUES.md`: unresolved defects and workarounds.
- `CHANGELOG.md` and monthly changelogs: user-visible changes.

Update the existing correct record instead of creating unnecessary duplicate documentation. Keep plan revisions traceable with date, version, rationale and impact.

## 11. Git and milestone release workflow

The project owner has authorised automatic commit and push after every completed milestone/phase. The agent must implement this within the capabilities and permissions of the connected environment.

1. Before work, inspect branch, `git status`, remote and recent history.
2. Work on a milestone/feature branch where the repository workflow supports branches.
3. Do not overwrite uncommitted user work. Do not reset, force-push, rewrite shared history or delete branches without explicit owner approval.
4. Complete acceptance criteria and run the relevant checks.
5. Update the code, tests, docs, status, changelog, milestone log and test evidence as applicable.
6. Inspect the final diff and check for secrets, personal data and unrelated files.
7. Commit a coherent milestone with a descriptive message.
8. Push the branch to the configured GitHub remote using the native integration or Git workflow available in the environment.
9. Verify the remote branch/commit and report the exact commit SHA and push status.
10. Open/update a pull request or merge only according to repository policy. Never bypass branch protection.

**AI Studio note:** Current Google AI Studio Build documentation describes importing an existing GitHub repository and two-way sync through its GitHub controls. The agent must verify the link, branch and actual remote commit in the current workspace. A local generated commit, pending sync or success message without a verified remote state must not be reported as a completed push. If the feature/permissions are unavailable, preserve the local commit and record the exact blocker.

**Antigravity note:** use the connected Git remote/authorised GitHub integration. Verify that the credentials allow the intended repository and branch operation. Never write tokens or secrets into repository files or prompts.

## 12. Roadmap overview

The detailed dependency-aware roadmap lives in the Master Blueprint. The top-level sequence is:

| Stage | Milestone family | Main outcome |
|---|---|---|
| 0 | Governance and repository bootstrap | Versioned docs, GitHub workflow, decisions and task process |
| 1 | Architecture and design foundation | Technical architecture, design tokens, responsive shell, loading system |
| 2 | Core identity and security | Universal account, concurrent roles, memberships, permissions, tenancy and entitlements foundation |
| 3 | Learner workspace | Responsive public shell and protected learner workspace |
| 4 | Syllabus and resource foundation | Syllabus models, provenance, versions and reusable resources |
| 5 | Prompt Studio and Import Centre | External-AI workflow, versioned JSON schemas, validation and review |
| 6–7 | Learning Planner and calendar | Editable plans, schedule, progress, mastery and calendar integration |
| 8–11 | Assessment Engine | Question bank, test builder, delivery, evaluation, results and analytics |
| 12 | Planner–Assessment integration | Plans, learning activities and assessments become connected |
| 13–14 | Community, marketplace and commerce | Sharing, creators, bundles, entitlements and staged payments |
| 15 | Institutions and assignments | Institutional workspaces, assignment distribution and review |
| 16–17 | Developer APIs and ecosystem integrations | Public developer services, DD-oodle/coaching integration |
| 18 | Live learning rollout | Scheduling/external provider first; native classroom later if justified |
| 19 | Scale and advanced platform | Advanced analytics, enterprise, SDK expansion and platform maturity |

Do not reorder these solely for convenience. Dependencies can be revised through documented decisions.

## 13. Immediate first actions

The first task is repository/bootstrap work—not implementation of every feature.

1. Inspect the actual target repository, existing files, branches, remotes, CI and working tree.
2. Confirm the GitHub repository is connected to the intended AI Studio/Antigravity workspace.
3. Place the Master Blueprint at `docs/product/MASTER_BLUEPRINT.md` and this handover at the project root or `docs/`.
4. Install the common project instructions as root `GEMINI.md` (and, if needed, `AGENTS.md` with identical or importing guidance).
5. Create `docs/INDEX.md`, `docs/plans/MASTER_ROADMAP.md`, `docs/plans/CURRENT_PHASE.md`, `docs/progress/STATUS.md`, `docs/progress/MILESTONE_LOG.md`, `docs/progress/TEST_EVIDENCE.md` and a first ADR template.
6. Create the project-specific design and technical architecture specifications from the blueprint; do not guess unresolved high-impact details.
7. Produce an implementation plan for Phase 0 and Phase 1 with bounded tasks, acceptance criteria, recommended model/effort and test evidence.
8. Only then initialise or modify application code, using the agreed stack and smallest viable foundation.
9. Commit and push the completed repository-bootstrap milestone and verify it on GitHub.

## 14. Definition of a completed milestone

A milestone is not complete just because code was generated or the preview looks correct. It is complete only when:

- All scoped acceptance criteria are satisfied.
- No out-of-scope changes were introduced.
- Type checks, lint, targeted tests and required regression checks pass, or limitations are transparently recorded and approved.
- Responsive behaviour is checked at relevant phone/tablet/desktop sizes and orientations.
- Relevant accessibility, loading, error, empty and permission states are tested.
- Server-side authorization and data boundaries are validated where relevant.
- Documentation, status, changelog, progress and evidence are updated.
- The final diff is clean and contains no secrets or unintended files.
- A milestone commit exists and remote push is verified, or the exact blocker is recorded.
- The final agent response follows the response template.

## 15. Required agent response

The implementation agent must return a concise single-copyable report. Use the exact response template in [`docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md`](docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md). It must include status, actual model/effort, changed files, result, checks, risks, Git branch/commit/push evidence and next task.

---

**Handover status:** **Phases 0–25 Engineering, Commercial UX & E2E Readiness COMPLETE** (see [`docs/progress/PHASE_25_ACCEPTANCE_AUDIT.md`](docs/progress/PHASE_25_ACCEPTANCE_AUDIT.md) and [`docs/progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](docs/progress/PLATFORM_RELEASE_READINESS_SIGN_OFF.md)).  
**Production deployment runbook:** [`docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md`](docs/setup/PRODUCTION_DEPLOYMENT_RUNBOOK.md).  
**Authoritative product specification:** [`docs/product/MASTER_BLUEPRINT.md`](docs/product/MASTER_BLUEPRINT.md).  
**Operating instruction:** root [`GEMINI.md`](GEMINI.md).
