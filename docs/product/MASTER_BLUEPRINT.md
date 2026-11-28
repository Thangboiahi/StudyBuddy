# AI Study Buddy — Master Product, Design & Development Blueprint

**Document ID:** ASB-MASTER-BLUEPRINT  
**Version:** 1.0.0  
**Project status:** Greenfield — initial authoritative blueprint  
**Baseline date:** 28 November 2026  
**Document role:** Product source of truth, experience/design system, architecture direction, delivery roadmap and AI-assisted development operating manual  
**Primary implementation environment:** Google AI Studio Build mode and/or Google Antigravity  
**Source control and project record:** GitHub  
**Primary coordinator:** Gemini Chat (prompt generator, technical coordinator and development lead)  

> **Greenfield declaration:** No earlier Study Buddy Blueprint V1.0 implementation exists. This document establishes the initial product direction. Do not describe the work as a migration, refactor, upgrade of an existing implementation, or V2.0 project. Existing code, if later discovered in a repository, must be inspected and assessed rather than assumed to be authoritative.

> **Amendment Record (`CHG-001`, 2026-11-28 — Owner-Approved):**
> - **Previous Naming:** `"AI Study Buddy"` (historical baseline label retained in legacy blueprint prose below).
> - **Approved New Brand Identity:** Official webapp/product name is **`Study Buddy`**, under parent brand **`DD oodle`** (`by DD oodle` / `A DD oodle product`).
> - **Status-Reactive Brand SVG Logo (`P2-01B`):** `StudyBuddyLogo` must be a token-driven scalable SVG that adapts reactively to 7 application states (`idle`, `loading`, `syncing`, `success`, `warning`, `error`, `offline`), stays static (`idle`) in routine study content, and strictly preserves non-animated static cues under `prefers-reduced-motion`.

---

## 0. How to use this document

This file is the central, version-controlled reference for the Study Buddy product. Every AI agent, developer, reviewer and contributor must read it before planning or changing the application.

The blueprint has four levels of authority:

1. **Product principles and invariants** — foundational rules. A feature or implementation must not violate them without an approved change.
2. **Approved product requirements** — capabilities and workflows the product is intended to support.
3. **Architecture and implementation direction** — the preferred technical approach. An agent may propose a better approach, but must document the reason, impacts and migration path before changing it.
4. **Roadmap and future options** — staged intentions, not permission to build every future capability immediately.

### 0.1 Precedence when instructions conflict

Use this order:

1. Explicit, recent decision from the product owner in the active project conversation.
2. This master blueprint and its approved amendments.
3. The applicable module specification and architecture decision records (ADRs).
4. The accepted implementation plan for the active milestone.
5. Existing implementation, only where it does not conflict with the above.
6. Agent assumptions.

An agent must not silently resolve a material conflict by inventing a requirement. It must state the conflict, recommend a resolution and wait when the decision changes product scope, privacy, security, money, data ownership or a foundational architecture rule. For non-material implementation details, choose the simplest option consistent with this document and record the decision.

### 0.2 Read before acting

At the start of every new task, the coding agent must:

- Read this file and the current `docs/` index.
- Read the active phase plan, relevant module specification, recent changelog entries and applicable ADRs.
- Inspect the actual repository state, current branch, recent commits and working tree.
- Identify what has already been implemented and tested. Never repeat work merely because a previous chat cannot remember it.
- Identify the smallest relevant file scope and the acceptance criteria for the task.
- Avoid broad rediscovery and avoid re-reading unrelated modules unless a dependency requires it.

### 0.3 How to treat incomplete details

This blueprint defines the product direction, not every field, endpoint or screen in final implementation detail. Where a requirement needs further definition, create a tracked specification task. Do not fabricate official exam content, syllabus facts, prices, legal requirements, provider capabilities or security guarantees.

---

# PART I — PRODUCT FOUNDATION

## 1. Product vision

**AI Study Buddy** is a universal learning, assessment and educational infrastructure platform. It helps individuals plan and manage learning, access learning resources, practise and sit assessments, understand progress, and connect with educators and institutions. It also provides reusable learning and assessment services to creators, institutions and third-party developers.

The product has two connected markets:

- **B2C — Universal learner platform:** personal learning plans, calendars, syllabus coverage, resources, practice, mock tests, assessment history, progress, learning portfolio and optional AI assistance.
- **B2B/B2D — Education infrastructure:** reusable syllabus, planning, question bank, assessment, assignment, result, analytics and integration services exposed through controlled APIs and SDKs.

The application must feel like one coherent product, not a collection of disconnected mini-apps. At the same time, each major module must be independently useful and capable of being adopted without forcing the user to activate every other module.

### 1.1 Product positioning

**A universal learning companion for learners, with reusable assessment and learning infrastructure for the education ecosystem.**

### 1.2 Primary outcomes

1. A learner can organise learning around a goal, syllabus or personal objective.
2. A learner can connect topics to trustworthy resources, scheduled activities, practice and assessments.
3. A learner can create, discover, access and attempt assessments in multiple modes.
4. A learner can understand actual progress and mastery, not merely the number of completed calendar items.
5. Educators and creators can create and distribute high-quality learning and assessment content.
6. Institutions can distribute and manage institution-owned academic workflows without taking control of a learner's private personal learning space.
7. Developers can integrate selected Study Buddy services without embedding the entire Study Buddy application.
8. Users can use their own external AI tools to create structured content and import it, reducing unnecessary Study Buddy AI inference and token expenditure.

## 2. Audience and concurrent roles

The platform serves independent learners, school students, college and university learners, competitive-exam aspirants, teachers, tutors, parents/guardians, content creators, assessment authors, institutions and third-party developers.

### 2.1 One person, one universal account, multiple roles

A person may simultaneously be an independent learner, a student, a teacher, a parent/guardian, a creator, an institution member and/or another supported role. These are concurrent roles or contexts on one person's account, not mutually exclusive account types.

Do not force a person to create separate accounts or choose only one identity. Provide a coherent account-level identity with memberships, contextual permissions and suitable workspace switching. A person may be a teacher in one institution, a student in a course, a parent for a dependent and an independent learner at the same time.

### 2.2 Role and context design

- Global account identity is separate from role assignments.
- A role assignment is scoped: global, institution, course, class, group, resource or task as appropriate.
- Membership is separate from role. Being a member does not automatically make someone an administrator.
- Permissions must be checked server-side for every protected operation and data boundary.
- A role does not automatically grant access to every record associated with a related person.
- Context switching changes the active workspace and visible tools; it must not change account identity or merge data boundaries.

### 2.3 Parent/guardian supervision

Provide a supervision mode suitable for learners in Class 12 and below. Model guardian relationships, consent, age-appropriate privacy, supervised actions and institution-specific policies as explicit relationships and permissions. Do not make every learner record automatically visible to a guardian. Define which information is visible, which actions require approval and how consent changes are audited. Legal and child-safety requirements must be reviewed for each launch jurisdiction before release.

## 3. Non-negotiable product principles

1. **Universal learner first:** Study Buddy remains an independent learner platform, not a school-management system wearing a learner-app skin.
2. **Institution integration is optional:** institutions extend the platform; they do not own or control the learner's entire Study Buddy identity.
3. **Personal and institutional data are separated:** institutional records, membership and staff controls are distinct from personal goals, notes, schedules, bookmarks, attempts, learning history and portfolio.
4. **Learner agency:** the learner controls personal plans and voluntary sharing, within appropriate age, safety and legal requirements.
5. **No silent personal-data takeover:** joining an institution must not silently replace personal preferences, calendars, goals or plans.
6. **Selective institutional distribution:** authorised teachers/admins decide which official academic information is distributed to which learners or groups. Do not indiscriminately push every institutional record to every learner.
7. **Role coexistence:** one account can hold several concurrent roles.
8. **Modular adoption:** the planner, assessment engine, content services and institution APIs can be adopted separately.
9. **Reusable engines:** build shared syllabus, resource, question, assessment, scheduling, entitlement and identity foundations rather than duplicating similar logic in each module.
10. **External AI is first-class:** users may use their own AI subscription and import structured output without consuming Study Buddy AI credits for prompt copying or JSON validation.
11. **Trust and provenance:** preserve source, version, author, licence, verification status and audit history wherever relevant.
12. **Cost-conscious engineering:** use the simplest architecture that meets verified needs; avoid unnecessary AI calls, microservices, real-time infrastructure and duplicated storage.
13. **Accessibility is foundational:** responsive layouts, keyboard operation, readable text, motion preferences, contrast and assistive-technology support are acceptance criteria, not optional polish.
14. **Data portability:** users and institutions should be able to export records they are entitled to access in documented formats.
15. **No false certainty:** AI-generated content is not official or verified merely because it was generated by AI.

---

# PART II — EXPERIENCE, VISUAL DESIGN AND INTERACTION SYSTEM

## 4. Global experience principles

The application must be fully responsive, compact, fluid and visually coherent across phone, tablet and desktop, in both portrait and landscape orientations. Responsive behaviour must be based on available space and interaction context, not device labels alone.

### 4.1 Responsive support matrix

Design and test at minimum:

- Small phones: narrow portrait widths, including approximately 320–360 CSS px.
- Standard and large phones: portrait and landscape.
- Small and large tablets: portrait and landscape.
- Desktop and laptop widths, including compact laptop windows.
- Wide desktop displays.
- Browser zoom and increased text-size scenarios.

These are test targets, not hard-coded device classes. Layouts must remain usable between breakpoint values.

### 4.2 Responsive behaviour

- Use mobile-first CSS and content-first layout decisions.
- Use fluid sizing, `minmax()`, `clamp()`, flexible grids and container-aware composition where appropriate.
- Avoid fixed widths/heights that clip content or require horizontal scrolling on ordinary screens.
- Preserve important actions when a layout collapses; move them into a clearly discoverable overflow menu or bottom action area rather than deleting them.
- Avoid dense multi-column tables on small screens. Convert to labelled cards, expandable rows or a deliberate horizontal data region when comparison requires a table.
- Reflow sidebars into drawers, split panes into stacked panels and dense toolbars into compact grouped controls.
- Use bottom sheets or bottom drawers on phones when appropriate; use side drawers on larger screens where useful.
- Support landscape orientation. Do not assume a phone is always tall and narrow.
- Keep touch targets comfortably usable; target approximately 44–48 CSS px for primary touch actions unless a documented dense-control exception is justified.
- Support safe areas on devices with display cut-outs and home indicators.

### 4.3 Compactness and fluidity

- Prioritise useful information density without making text cramped.
- Use compact spacing on small screens and allow more breathing room on larger screens.
- Keep key actions near the content they affect.
- Use short labels, clear icons and contextual tooltips where the icon is not self-explanatory.
- Avoid excessive cards, nested panels, decorative borders and redundant headings.
- Preserve clear hierarchy through spacing, typography, weight and restrained colour.
- Use smooth transitions for meaningful state changes, not for every element on every render.

## 5. Three-primary-colour design system

The brand system uses **three primary colours** plus a neutral surface/text scale and semantic status colours. The three primary colours are user-configurable; neutrals and semantic colours are supporting tokens, not additional brand primaries.

### 5.1 Three semantic brand channels

1. **Primary / Brand:** main identity colour; primary buttons, selected navigation, key focus areas and logo accents.
2. **Secondary / Support:** complementary identity colour; supporting actions, secondary navigation and selected data visualisations.
3. **Accent / Highlight:** sparingly used emphasis colour; active highlights, key indicators and selected information.

Do not assign arbitrary colour values independently to individual components. Components consume semantic design tokens.

### 5.2 Light and dark themes

Provide:

- Light mode.
- Dark mode.
- System preference mode.
- User-selected theme persisted to the account/device according to the product's privacy and sync rules.
- Multiple curated presets.
- A custom theme editor with three primary colour pickers.

Theme changes must propagate consistently across pages, overlays, charts, loading states, maps (where applicable), code examples and embedded tools. A theme must remain legible and coherent; do not simply invert every colour.

### 5.3 Theme presets and customisation

Initial preset directions (names can be refined during visual design):

- Study Classic — calm, focused, balanced.
- Deep Focus — dark, low-glare, restrained accent.
- Ocean — cool and analytical.
- Forest — calm and grounded.
- Sunrise — warm, energetic highlight.
- Monochrome Accent — restrained neutrals with a strong brand channel.

The custom editor must:

- Show all three primary colour pickers and live previews.
- Offer HEX input and visual picker; RGB/HSL readouts may be provided.
- Validate values and show contrast warnings.
- Offer automatic accessible foreground suggestions.
- Let users restore preset/default values.
- Preview buttons, text, cards, navigation, focus rings, statuses and charts in both light and dark modes.
- Prevent or clearly warn about colour combinations that fail required contrast.
- Save a draft before applying and allow reset.

### 5.4 Token architecture

Use semantic tokens such as:

- `--color-brand-primary`, `--color-brand-secondary`, `--color-brand-accent`.
- `--color-bg`, `--color-surface`, `--color-surface-raised`, `--color-overlay`.
- `--color-text`, `--color-text-muted`, `--color-border`, `--color-divider`.
- `--color-success`, `--color-warning`, `--color-danger`, `--color-info`.
- `--color-focus`, `--color-selection`, `--color-disabled`.

Define tokens for light and dark themes. Component styles must use tokens rather than hard-coded brand hex values. Status colour must be accompanied by labels/icons or other non-colour cues.

### 5.5 Accessibility target

Target WCAG 2.2 AA for core user journeys. Validate normal text, large text, interactive components, focus visibility, hover states, disabled states and chart/data labels. Do not rely on colour alone to communicate meaning.

## 6. Typography, spacing, surfaces and iconography

- Use a highly legible sans-serif type system with clear heading/body/label/caption scales.
- Use fluid typography cautiously; body text must not become too small on compact screens.
- Provide adjustable text size where practical, including an accessible larger-text option.
- Use consistent spacing, radius, elevation and border tokens.
- Reserve strong shadows for overlays and elevated elements; avoid shadow-heavy card design.
- Use a consistent icon family and icon sizing. Every icon-only control needs an accessible name and an appropriate tooltip/label.
- Do not use emoji as primary interface icons.
- Avoid gratuitous gradients, glass effects and excessive motion that reduce clarity or performance.

## 7. Motion, transitions and micro-interactions

The interface should feel sleek and fluid, but animations must communicate state and preserve usability.

### 7.1 Motion rules

- Use short, consistent transitions for hover, focus, selection, expand/collapse, drawer/modal entry and route transitions.
- Prefer transform and opacity for performant motion.
- Avoid animating layout properties continuously when a transform can achieve the effect.
- Use spring-like easing selectively for drawers, sheets and draggable surfaces.
- Avoid long animations that delay access to content.
- Respect `prefers-reduced-motion`; provide reduced or no motion when requested.
- Do not make progress or critical feedback dependent on animation completing.
- Avoid flashing, strobing, parallax overload and unnecessary animated backgrounds.
- Keep motion consistent across light/dark themes and orientations.

### 7.2 Loading identity — animated logo SVG

The Study Buddy logo should include a scalable SVG variant suitable for animated loading states. The logo's internal shapes/strokes/segments may animate to express progress, assembly, orbit, pulse or another distinctive brand motion. It must remain recognisable at small sizes.

Requirements:

- Create a static logo fallback and an animated loading variant.
- Use SVG with controlled CSS animation or an equivalent maintainable implementation; do not create a large animated raster asset as the only logo.
- Provide light- and dark-theme variants or token-driven colour behaviour.
- Support reduced-motion mode with a static logo or subtle non-motion indicator.
- Avoid making the SVG the only way a screen communicates loading; pair it with accessible status text where appropriate.
- Optimise and reuse the same asset/component across app bootstrap, route loading and selected long-running operations.
- Do not animate the brand logo continuously in ordinary content when it distracts from study tasks.

### 7.3 Loading hierarchy

Provide a coherent loading system at three levels:

1. **Whole application bootstrap:** branded full-viewport loading composition with the animated logo SVG and a calm progress/motion treatment.
2. **Route/workspace loading:** compact branded transition/skeleton while the route's authorised code and data load.
3. **Component/data loading:** skeletons shaped like the actual content being loaded (lists, tables, cards, charts, question blocks, profile panels, calendars, forms).

Skeletons must reflect actual layout to minimise layout shift. Use sensible timeouts and error/retry states; never leave an indefinite spinner without explanation.

## 8. Loading, skeleton and feedback standards

- Every route must define initial loading, refresh/loading-more, empty, error, permission-denied, offline/poor-network and success states as applicable.
- Use skeletons for predictable content layouts; use spinners/progress indicators for indeterminate operations or compact actions.
- Keep already available content visible during background refresh whenever safe and useful.
- Avoid replacing an entire page with a skeleton when only one panel is loading.
- For long uploads/imports/evaluations, show progress, current step, estimated status only when reliable, and safe cancellation/retry behaviour.
- Use optimistic UI only when rollback and conflict handling are designed.
- Announce important asynchronous updates to assistive technologies without interrupting users with excessive announcements.
- Prevent duplicate submissions while a transaction is in progress.
- Use clear toast/inline feedback; important errors must remain visible in context and not disappear before the user can act.

## 9. Custom interaction components — drawers, modals, popovers and controls

Use the right interaction pattern for the task. The interface may use drawers, modals, dropdowns, collapsible sections, expandable rows, context popups, command menus, tooltips and bottom sheets.

### 9.1 Component selection

- **Drawer / side panel:** contextual editing, filters, details, workspace navigation and multi-step tasks where the underlying page should remain contextually visible.
- **Bottom sheet:** mobile contextual actions, filters and compact detail panels.
- **Modal / dialog:** focused tasks requiring a decision, confirmation or contained workflow. Avoid stacking multiple modals.
- **Popover:** short contextual controls or information anchored to a trigger.
- **Dropdown / command menu:** a bounded set of actions or choices.
- **Collapsible / expandable:** secondary details, long explanations, nested content and progressive disclosure.
- **Toast:** brief confirmation or non-critical transient result.
- **Inline validation:** field-level error and guidance.

### 9.2 Interaction quality

- Every overlay must have an explicit close/cancel path and sensible dismissal behaviour.
- Trap focus within modal dialogs where appropriate; restore focus to the invoking control on close.
- Support Escape, keyboard navigation, focus visibility and screen-reader labels.
- Avoid a destructive action being one accidental tap away; require clear confirmation or undo where appropriate.
- Keep overlay stacking predictable and document z-index tokens.
- Do not use modals for routine navigation or every small edit.
- Use responsive presentation: a drawer on desktop may become a bottom sheet/full-screen panel on a phone.
- Prevent background scroll when a blocking modal/sheet is open, without trapping users or breaking browser navigation.

## 10. Custom UI and scrolling policy

The user experience must not rely on unstyled browser-default controls or inconsistent native-looking UI surfaces. Build a cohesive, custom-styled component system for inputs, selects, date/time pickers, menus, tooltips, tabs, switches, checkboxes, radio controls, range controls, scrollbars and scroll containers.

**Important implementation distinction:** custom styling must not sacrifice the browser's accessibility semantics or robust touch/keyboard scrolling. Use semantic HTML and accessible primitives under the visual layer. Prefer native scroll mechanics styled with CSS over replacing the browser scroll engine with fragile JavaScript scrolling.

Requirements:

- Custom visual styling for form controls and scrollbars where browser support permits.
- Consistent scroll surface backgrounds, edges, shadows and sticky headers.
- Support touch, wheel, trackpad, keyboard and assistive technology.
- Avoid nested scroll regions unless the information architecture truly requires them.
- Make scroll regions visually discoverable when needed.
- Use sticky headers, toolbars, tab bars, table headers or action bars only where they improve orientation and task continuity.
- Ensure sticky elements do not obscure focused fields, anchor targets or content; use appropriate scroll offset and safe-area padding.
- Avoid horizontal scroll for primary app navigation and ordinary forms.
- For intentionally wide datasets, provide an accessible responsive alternative or a clearly labelled horizontally scrollable data area.
- Maintain scroll position appropriately when drawers, filters or data refreshes occur.
- Do not disable pinch zoom or browser zoom.

## 11. Route architecture, protected spaces and isolated loading

Protected workspaces must be isolated by route and permission, with minimal code and data loaded before the user is authenticated and authorised.

### 11.1 Route-level isolation

- Use route-level code splitting and lazy loading for substantial workspaces and rarely used features.
- Keep public routes and protected route groups distinct.
- Resolve authentication and server-side permissions before requesting protected data or loading protected workspace UI where the framework allows it.
- Load authorised feature bundles on demand; do not eagerly import every institution, creator, parent, admin or developer workspace into the public shell.
- Use feature/module boundaries and dynamic imports for large editors, charts, assessment runners, admin tools and live-class interfaces.
- Unavailable features should not appear as active navigation destinations. A disabled or upsell state may be shown only when product rules explicitly permit it.
- Re-check entitlements, memberships and permissions on the server for each protected operation.

### 11.2 Critical security clarification

Code splitting and hidden navigation are performance and experience techniques, not security boundaries. A user may inspect downloaded JavaScript. Never place secrets, privileged credentials, private records or authoritative business rules exclusively in client code. Every API, server action, database access path, file URL and real-time channel must enforce authentication, authorisation, tenant scope and entitlement server-side.

### 11.3 Navigation model

Use a compact global shell with role-aware/workspace-aware navigation. Support direct URLs and refresh without losing access checks. A protected direct route must return a safe loading/redirect/denied state without leaking protected data. Preserve an appropriate return path after sign-in, subject to open-redirect validation.

---

# PART III — PRODUCT MODULES AND FUNCTIONAL SCOPE

## 12. Core platform foundation

The core platform owns identity, roles, memberships, tenancy, permissions, entitlements, user preferences, audit events, notifications, files and common UI/application services.

### 12.1 Universal learner dashboard

Provide a configurable home/workspace showing relevant next actions: today's learning, upcoming deadlines, recent activity, active study plans, available tests, progress snapshots, reminders and institution items the learner is entitled to see.

- Adapt to the user's enabled modules and concurrent roles.
- Avoid overwhelming the learner with every possible feature.
- Keep personal and institutional items visually and logically distinct.
- Allow useful personalisation without compromising essential navigation.

### 12.2 Account and profile

Support identity details, profile preferences, language, timezone, accessibility preferences, theme, notification preferences, connected providers, security sessions and data export/delete workflows subject to retention/legal requirements.

## 13. Study Buddy Learning Planner (SBLP)

The planner is more than a calendar. It connects:

**Learning goal/exam/course → syllabus → subject/unit/topic/subtopic/learning objective → mapped resources → personal study plan/calendar → activities and assessments → progress/mastery/recommendations.**

### 13.1 Study plan creation

Create manually, from structured JSON import, from an authorised institutional source or with optional integrated AI. A plan can contain:

- Title, description, cover, owner/author and intended audience.
- Learning objective, exam/course/programme and applicable dates.
- Syllabus and subject/topic hierarchy references.
- Start/end dates and daily, weekly or monthly targets.
- Session duration, study availability, preferred time windows and rest days.
- Activities, materials, revision cycles, assignments, tests and live classes.
- Progress, completion and version history.

### 13.2 Study plan access and publication

Support personal/private, public free, public paid, unlisted/direct-link, invite-only, institution-owned and shared plans. Separate discoverability, access entitlement, ownership and edit permission.

A published plan is a source artifact. When a learner adopts it, create a personal plan instance/derived copy. The learner can change dates, timing, durations, topics, activities, resource selections and revision strategy without mutating the source.

When a source plan changes, notify adopters with a change summary and offer review/accept/reject/merge options. Never silently overwrite a learner's personal schedule or completed history.

### 13.3 Syllabus management

Support personal syllabuses, community repository entries, verified official exam presets, institution-provided syllabuses and imported syllabuses.

Use a flexible hierarchy such as:

`Syllabus → Subject → Unit → Topic → Subtopic → Learning objective`

Not every syllabus must use every level. Store issuer/authority, source URL/document, applicable year/version, publication date, last-verified date, verification status, ownership, licence and version history.

Suggested lifecycle:

`Draft → AI generated/imported → User reviewed → Community reviewed (optional) → Officially verified (only with evidence and authorised review)`

AI output must never be labelled official automatically. Preserve uncertainty and source references. Support syllabus version changes without rewriting completed learner history.

### 13.4 Resource library and topic mapping

Create a reusable Resource Library for books/editions/chapter/page ranges/headings, PDFs/documents/images/notes, articles/websites, videos, live classes/recordings, question banks, tests and other learning resources.

- Resources can map to syllabus, subject, topic and subtopic levels.
- Store reusable topic resource collections and references; avoid duplicating the same file for every plan.
- Preserve file ownership, licence, visibility, version and access entitlement.
- A public plan must not grant access to a private or paid resource it references.
- Resource references must retain provenance and edition/version details.

### 13.5 Scheduling and calendar

Support one-time, daily/weekly/monthly/custom recurrence, date ranges, revision cycles, deadlines and flexible sessions. A schedule item can contain topic, date, start/end/duration, materials, test/practice, live class, priority, notes, status, completion percentage, actual time and confidence.

Suggested statuses:

- Not started.
- In progress.
- Completed.
- Partially completed.
- Skipped.
- Rescheduled.

The internal Study Buddy calendar is the source of truth. Google Calendar integration should support authorised import/export and, where robustly supported, two-way sync, recurrence, changes/deletions, reminders, timezones and duplicate prevention. Keep provider integration behind an adapter; Google Calendar must not be a hard architectural dependency.

### 13.6 Progress and mastery

Track reading, understanding, recall, practice, assessment, revision and mastery separately. Completing a calendar item does not mean mastering a topic.

Capture actual time spent, learner confidence, difficulties, activity completion and assessment performance. Allow corrections and distinguish self-reported progress from measured assessment outcomes.

### 13.7 Adaptive planning and revision

Optional AI-assisted recommendations may analyse syllabus coverage, exam date, availability, missed activities, test results, weak topics and revision needs. Suggestions require learner approval; they must never silently overwrite the schedule.

Future planner capabilities:

- Spaced repetition/revision cycles.
- Error Notebook.
- Adaptive session duration based on actual study time.
- Weak-topic recovery plans.
- Workload balancing and rest-day protection.
- Resource recommendations with access checks.
- Study plan comparison and progress forecasting, clearly labelled as estimates.

Error Notebook categories may include conceptual, factual, recall, application, calculation, carelessness and time-management errors.

## 14. Study Buddy Assessment Engine (SBAE)

The Assessment Engine is a reusable module for learners, teachers, creators, institutions and third-party applications. It must work as a direct learner feature and as a service/API.

### 14.1 Assessment lifecycle

`Authoring → Draft review → Preview → Publish/schedule → Access/registration → Waiting lobby → Countdown → Attempt → Submission → Evaluation → Result release → Review/analytics`

### 14.2 Test authoring and publication

Allow tests to be created manually, from reusable question banks, bulk imports, external AI JSON imports, optional integrated AI, or institution APIs.

Test visibility/access options:

- Public and discoverable.
- Private/personal.
- Invite-only.
- Unlisted/direct link.
- Institution/batch-restricted.

Discoverability, entitlement and monetisation are separate dimensions. For example, a test can be publicly discoverable but paid, or unlisted and invitation-only.

### 14.3 Access grant options

- Direct purchase.
- Test-series/course/bundle purchase.
- Subscription.
- Institution enrolment or batch membership.
- Author invitation.
- Complimentary/promotional grant.

Use the central Entitlement Management System; never embed access logic independently in each test screen.

### 14.4 Test configuration

Support title, description, cover, examination/category/subject/topic/difficulty/language, instructions, questions/marks/duration, availability dates, timezone, registration deadline, late-entry policy, attempts allowed, result/ranking visibility, evaluation mode, performance parameters and configurable preview.

### 14.5 Waiting lobby and exam delivery

Authors can configure pre-test instructions displayed in a waiting lobby and a pre-test countdown. Candidate flow:

`Authorised access → Waiting lobby → Countdown → Examination → Submission → Evaluation/results → Analytics/review`

The timer must be server-authoritative. Browser time is only a display aid. Network interruption and reconnection must not silently extend the official deadline. Define grace/recovery policy explicitly per assessment.

### 14.6 Configurable sections

Tests may contain arbitrary sections, such as Quantitative Aptitude, Reasoning and English. Each section can define its name, instructions, questions, time limit/sectional countdown, marks, negative marking, mandatory/optional questions, question/option shuffle, navigation/revisit rules and section lock behaviour.

Support overall timing, sectional timing or a combination.

### 14.7 Extensible question engine

Support a phased, extensible question type registry, including:

- Single-correct and multiple-correct MCQ.
- True/False.
- Fill in the blanks.
- Numerical answer.
- Match the following.
- Assertion/reason.
- Ordering/sequencing.
- Short and long descriptive answers.
- Essays and mathematical derivations.
- Case studies and passage-based questions.
- Image/diagram/audio/video questions.

Question metadata may include rich-text stem, media attachments for stem/options, options, answer key, explanation, marks, negative marks, difficulty, subject/topic/subtopic/tags, source attribution, evaluation method and rubric.

### 14.8 Question banks

Support separate reusable personal, institutional, community and verified question banks. Questions can be reused across tests with proper ownership/licence checks.

A published test must preserve immutable snapshots/versions of questions, options, test configuration, marking scheme and rubrics. Editing the source question later must not alter a published test or a completed attempt.

### 14.9 Modes

**Practice mode:** immediate or configured answer feedback, correct answer, explanation, retries, bookmarking, topic/difficulty filters and personal history.

**Examination mode:** feedback after submission or after an author-configured result release. Protect answers and restricted evaluation data until release.

**Revision mode:** focus on incorrect, bookmarked and previously attempted questions.

### 14.10 Evaluation

- Deterministic automatic scoring for objective types.
- AI-assisted descriptive evaluation against author-defined rubric, expected answer, key concepts, mark distribution and partial-credit rules.
- Show confidence/uncertainty indicators and flag cases needing review.
- Preserve original learner answer, AI evaluation and human corrections separately.
- AI must not silently overwrite teacher/examiner marks.
- Support human review and mandatory human review for designated high-stakes assessments.
- Support manual evaluation by authorised teachers/examiners, multiple evaluators, annotations/comments and approval workflow.

### 14.11 Rankings and analytics

Support overall, sectional, subject/topic and institution/batch rankings. Visibility can be public, private, anonymous or friends-only, subject to author and learner settings. Define participant thresholds and tie-breaking rules.

Analytics may include speed, accuracy, section/topic/difficulty performance, time spent, completion, negative-marking impact, improvement and attempt history.

For official competitive-exam rankings, preserve the first eligible attempt as the ranking attempt. Subsequent attempts count toward personal practice/improvement but must not automatically replace the official ranking attempt.

### 14.12 Integrity and audit

Use immutable snapshots, server-authoritative timing, audit trails, attempt identity, randomisation, duplicate-attempt detection, idempotent submission, result recalculation history and suspicious-activity flags. Do not claim browser-side proctoring makes cheating impossible. Clearly distinguish basic integrity controls from verified proctoring capabilities.

## 15. Academic Assignment Engine

Assignments are independent academic workflow objects, not just test records. An assignment can reference a test, practice activity, study plan, topic, document, live class or external resource.

Record who assigned it, who must complete it, applicable class/course/batch, due date, submission rules, permitted completion method, evaluator, status and history.

Assignment completion and evaluation methods must be flexible per assignment. A teacher may assign a test, PDF submission, written response, project, attendance activity, practice set or other task. Preserve learner-private history separately from institutional assignment records.

## 16. Content marketplace and creator workspace

Marketplace content may include tests, test series, study plans, syllabuses, question banks, learning materials, revision packages and courses.

Creator workspace supports:

- Content creation/editing and preview.
- Public/private/unlisted/invited publication.
- Pricing, free samples, coupons/discounts and bundles.
- Purchase/invite/enrolment management.
- Audience, attempt and engagement analytics.
- Versioning and publication history.
- Ownership, licence, usage permissions and attribution.
- Revenue share and payout records when commerce is enabled.

Ratings/reviews should only be available to eligible users with a legitimate relationship to the content. Sale of access does not transfer ownership or unrestricted redistribution rights.

## 17. Central Entitlement Management System

Entitlements are a foundational shared service. An access grant should record user/principal, resource, grant source, granting actor, start/end, status, usage limits, conditions, scope and revocation history.

Grant sources include purchase, invitation, institution, subscription, bundle and complimentary/promotion. Entitlement checks must be consistent across web UI, APIs, downloads, media delivery, live classes and background jobs.

Do not allow access to a plan to implicitly grant access to paid/private resources referenced by that plan. Do not treat subscription status as blanket access to every product.

## 18. Live learning and virtual classroom

Live learning is part of the product vision, but delivery must be staged to avoid premature real-time infrastructure complexity.

### 18.1 First release: scheduled class and external meeting provider

- Schedule classes and associate them with a course, topic, plan or assignment.
- Manage enrolment/access and reminders.
- Integrate a supported external meeting provider, with Google Meet considered as the first provider because of the preferred Google ecosystem.
- Store the meeting link, organiser, provider, time, access rules and relevant artefacts.
- Link recordings, transcripts, slides, notes, resources and follow-up assessments when legally and technically supported.

Verify current provider API capabilities, scopes, licensing and restrictions before implementation; do not assume every meeting feature is accessible via API.

### 18.2 Future native classroom

When demand and economics justify it, evaluate a managed WebRTC provider such as LiveKit Cloud or Agora. Do not host real-time audio/video media streams on Cloud Run. Cloud Run may handle authorisation, application logic and token issuance while a specialised provider handles media delivery.

Initial native classroom feature set:

- Audio/video.
- Screen sharing.
- Host/moderator controls.
- Raise hand.
- Classroom chat.
- Attendance.

Later options: whiteboard, breakout rooms, recording, polls, Q&A and collaborative notes. A live class is a first-class learning activity, but attendance alone does not imply mastery.

## 19. Study Buddy Prompt Studio — External AI Authoring Toolkit

This is a major first-class module and a distinctive cost-control feature. Users should be able to use their own ChatGPT, Gemini, Claude or other AI provider/subscription to generate structured content, then import it into Study Buddy.

Prompt copying, editing and downloading must not consume Study Buddy AI credits. External AI charges, if any, belong to the external provider/user.

### 19.1 Prompt Studio task library

Provide context-aware prompt generators for:

- Syllabus extraction.
- Syllabus hierarchy organisation.
- Book table-of-contents/chapter extraction.
- Book-to-syllabus mapping.
- Question generation.
- MCQ generation.
- Descriptive question generation.
- Explanation/answer rationale generation.
- Test assembly.
- Study plan generation.
- Schedule generation.
- Resource mapping.
- Evaluation rubric generation.
- Revision planning.
- Batch/continuation generation.

The user chooses a task from the relevant workspace. Prompt Studio builds a task-specific prompt, output schema and usage guidance. Allow user-saved/custom prompts and version history.

### 19.2 Context inputs

Depending on task, support examination, subject, official syllabus, book title/author/edition, chapter range, source material, difficulty, question count, marks, negative marking, language, mapping depth, learning dates, available study hours, resource references and other relevant parameters.

### 19.3 Prompt design rules

Every generated prompt must contain:

1. Task objective and precise instructions.
2. User-provided context and source material summary/references.
3. Scope limits and explicit exclusions.
4. Output requirements.
5. Versioned JSON schema or structured output contract.
6. Validation rules and quality checks.
7. Provenance requirements.
8. Continuation/batching instructions where output could be large.

Tell the external AI to return valid JSON only, with no Markdown fences, when the task requires JSON. Instruct it not to invent official syllabus points, book chapters, page numbers or references; preserve source wording where needed; separate verified source facts from inferred mappings; use `null` or an uncertainty marker where information is unavailable; include every required field; and not silently omit difficult or ambiguous content.

### 19.4 Versioned schemas and import behaviour

Version every prompt and schema. The illustrative schema below is not the final schema; detailed JSON Schemas must be designed and stored under `docs/schemas/` as the relevant module is specified.

```json
{
  "schema_version": "1.0.0",
  "artifact_type": "book_syllabus_mapping",
  "metadata": {
    "examination": "UPSC CSE",
    "subject": "Indian Polity",
    "book_title": "Indian Polity",
    "edition": "8th edition"
  },
  "mappings": [
    {
      "syllabus_topic": "Fundamental Rights",
      "book_chapter": "Chapter 7",
      "chapter_title": "Fundamental Rights",
      "subsections": [],
      "page_reference": null,
      "coverage": "direct",
      "confidence": "high",
      "verification_status": "requires_review",
      "source_reference": "User-provided book contents"
    }
  ]
}
```

Question generation and test assembly are distinct operations. Generated questions first enter a Question Bank draft. A separate assembly process selects and configures questions into a test. Support batches (for example 10/25/50/custom) and continuation instructions to avoid response truncation and duplicates. A study plan import must enter as a draft, not auto-publish or silently schedule.

### 19.5 Import Centre

Provide one central Import Centre for:

- Syllabus JSON.
- Book mapping JSON.
- Question bank JSON.
- Mock test JSON.
- Study plan JSON.
- Schedule JSON.
- Rubric JSON.
- Resource manifest JSON.

Support paste, `.json` upload and ZIP packages containing JSON plus media. JSON should reference media by filename/path, not embed large base64 assets by default. Match media files, report unmatched assets and allow manual mapping.

### 19.6 Import pipeline

1. Parse input.
2. Validate JSON syntax.
3. Validate schema and version.
4. Validate required fields and data types.
5. Validate relationships and references.
6. Detect duplicates.
7. Validate business rules.
8. Preview all changes.
9. Obtain user approval.
10. Create a draft/import record.
11. Produce an error/warning report.

Statuses: valid, warnings and errors. Provide field-level messages and downloadable reports. Do not silently discard unknown or unmappable data. Preserve original input and report unsupported fields. Use explicit migrations for supported older schemas.

Examples of business rules: MCQ option and correct-answer references must be valid; marks and negative marks must be sensible; topic references must resolve or be flagged; rubric criteria must be coherent; resource file references must match uploaded assets.

### 19.7 Guidance library

Provide contextual, printable and downloadable Markdown guides for book mapping, syllabus extraction, question generation, test generation, study plan generation, batch generation, source preparation, official syllabus selection, book editions, page references, ambiguity, difficulty, marking, media uploads, review and import.

## 20. AI assistance inside Study Buddy

Integrated AI is optional and cost-controlled. The user should be able to accomplish the core workflows without integrated AI where practical.

Possible capabilities:

- Plan suggestions and rescheduling proposals.
- Explanations and study assistance.
- Weak-topic analysis.
- Descriptive answer evaluation.
- Resource discovery and mapping.
- Content generation and transformation.

Use explicit credits/quotas, clear user consent and usage disclosure. Distinguish integrated Study Buddy AI credits from external provider subscriptions, API usage, assessment attempt entitlements, document-page credits and marketplace purchases. Do not trigger expensive model calls for simple deterministic tasks. Keep prompts, outputs and model/provider metadata according to data-retention and privacy policy.

---

# PART IV — INSTITUTIONS, DEVELOPERS AND INTEGRATION

## 21. Institutional platform and DD-oodle integration

Study Buddy provides reusable services to institutions. DD-oodle and coaching platforms may consume selected modules through APIs, SDKs, webhooks and OAuth without requiring learners to maintain duplicate accounts.

Potential services:

- Syllabus services.
- Assignment and assessment.
- Question banks.
- Online examinations.
- Practice.
- Progress analytics.
- Resource management.
- Learning recommendations.
- Academic schedules.

Typical workflow:

`Teacher creates/assigns assessment → selected learners receive it → learners attempt → Study Buddy evaluates → permitted results return → teacher views authorised reports → learner sees personal result and feedback.`

Requirements:

- Support SSO/account linking and avoid duplicate accounts for the same person.
- Keep strict tenant isolation.
- Separate institution-owned records from private Study Buddy data.
- Leaving an institution must not delete the learner's personal account or private learning history.
- Teachers/admins control which institutional academic information is distributed.
- Institutions receive only data they are authorised to access.
- Personal records are shared only through an explicit, scoped, revocable permission or a clearly disclosed legal basis.

## 22. Developer platform and public APIs

Design application services and domain contracts for API reuse from the beginning, even if public developer APIs are released later. Do not build a separate microservice for every endpoint.

### 22.1 Logical API domains

Potential versioned resource groups:

`/api/v1/identity`  
`/api/v1/users`  
`/api/v1/institutions`  
`/api/v1/memberships`  
`/api/v1/syllabuses`  
`/api/v1/subjects`  
`/api/v1/topics`  
`/api/v1/resources`  
`/api/v1/study-plans`  
`/api/v1/schedules`  
`/api/v1/calendar`  
`/api/v1/question-banks`  
`/api/v1/questions`  
`/api/v1/tests`  
`/api/v1/test-series`  
`/api/v1/test-attempts`  
`/api/v1/evaluations`  
`/api/v1/results`  
`/api/v1/rankings`  
`/api/v1/assignments`  
`/api/v1/entitlements`  
`/api/v1/subscriptions`  
`/api/v1/analytics`  
`/api/v1/webhooks`

These are logical domains and may be grouped differently during API design.

### 22.2 Example operation shapes

- `GET/POST /v1/syllabuses`
- `GET/POST /v1/study-plans`
- `POST /v1/question-banks`
- `POST /v1/tests`
- `POST /v1/tests/{id}/publish`
- `POST /v1/test-attempts`
- `POST /v1/test-attempts/{id}/submit`
- `GET /v1/results/{id}`
- `GET /v1/analytics`

Never expose correct answers, hidden rubrics or restricted evaluation data before the permitted release point.

### 22.3 Authentication and API security

Support:

- Server-to-server developer credentials and scoped access tokens.
- OAuth 2.0 for user-authorised integrations.
- Short-lived access tokens, revocation, rotation and restricted scopes.
- Example scopes: `syllabuses:read`, `study-plans:read`, `study-plans:create`, `study-plans:update`, `tests:read`, `tests:create`, `tests:publish`, `attempts:read`, `attempts:create`, `results:read`, `analytics:read`.
- Tenant isolation, rate limiting, audit trails, idempotency keys and signed webhooks.
- No unrestricted administrative access through ordinary API credentials.
- API credentials are not user passwords.

### 22.4 Developer portal

Future portal sections: Getting Started, app registration, authentication/tokens/scopes, API reference, JSON examples, errors, rate limits, webhooks, usage/billing, sandbox, security, SDKs, changelog and integration tutorials.

Use OpenAPI as the canonical API contract and provide an interactive sandbox where safe. Initial SDKs: TypeScript/JavaScript and Python; later PHP, Java and Dart/Flutter if demand justifies them.

### 22.5 Usage and pricing model

Potential tiers: Developer Free, Developer Pro, Institution, Enterprise and Pay-as-you-go. Usage units must be specific to the service: API requests, completed attempts, AI-evaluated answers, document pages, storage, webhook deliveries or active learners/licences.

Provide usage dashboards, monthly allowances, alerts and configurable hard limits. Do not set final prices until cost, demand, competition and support obligations are evaluated. Keep API usage units, AI credits, access entitlements and subscriptions as separate ledgers/concepts.

## 23. Marketplace commerce and subscriptions

Commerce includes direct purchase, bundles, subscriptions, institutional licences, coupons, complimentary grants, creator revenue share and refunds/chargebacks when payment support is enabled.

Payment gateway implementation is intentionally deferred until core product and entitlement flows are stable. However, design purchase and entitlement domain boundaries early so payment provider integration does not require rewriting assessment/planner modules.

Financial records require authoritative server-side processing, idempotency, immutable transaction/audit history and reconciliation. Never trust client-submitted prices, payment status or entitlement grants.

---

# PART V — TECHNICAL ARCHITECTURE DIRECTION

## 24. Preferred technology baseline

The preferred stack is Google-centric:

- **Web application:** Next.js App Router, TypeScript.
- **Styling:** Tailwind CSS with semantic CSS variables/design tokens.
- **Identity:** Firebase Authentication initially, with provider abstraction and secure server-side verification.
- **Initial application data:** Cloud Firestore where its access patterns and consistency characteristics fit.
- **Backend/API:** Cloud Run for server-side application services and API workloads.
- **Background work:** Cloud Tasks, Pub/Sub and Cloud Run Jobs where appropriate.
- **AI:** Gemini integration as an optional, quota-controlled service; external AI is supported through Prompt Studio and import contracts.
- **File/media storage:** Google Cloud Storage.
- **Notifications:** Firebase Cloud Messaging and in-app notifications.
- **Calendar:** Google Calendar API behind a provider adapter.
- **API contract:** OpenAPI.
- **Analytics warehouse:** BigQuery when reporting volume and use cases justify it.

Versions, product availability and service limits must be verified when implementation begins. Do not hard-code old documentation assumptions into the architecture.

## 25. Architecture strategy

Start as a **modular monolith** with clear domain boundaries, application services and repository/data-access interfaces. Do not prematurely split the platform into microservices.

Logical domains:

1. Identity, profiles, roles, memberships, permissions and tenancy.
2. Entitlements, subscriptions and commerce.
3. Syllabus and knowledge structures.
4. Resource/content management.
5. Learning plans, schedules and calendar.
6. Question bank and authoring.
7. Assessment delivery, attempts, evaluation, results and rankings.
8. Assignments and institution workflows.
9. Prompt Studio, imports and AI services.
10. Live learning and provider integrations.
11. Developer APIs, webhooks and usage metering.
12. Notifications, audit, administration and analytics.

Each domain should expose stable application-level contracts. UI components must not become the source of business rules. Avoid direct client-side privileged database access where server-side enforcement is required.

## 26. Data and consistency strategy

Firestore may be appropriate for early product workloads, but validate access patterns for high-volume attempts, atomic submissions, financial records, entitlements, rankings, usage metering, audit logs and analytical reporting.

Requirements:

- Server-authoritative transactions for important state changes.
- Idempotent submission, purchase, grant, webhook and import workflows.
- Immutable snapshots for published tests and completed attempts.
- Append-only or immutable audit/financial events where appropriate.
- Explicit tenant and ownership scoping.
- Data validation at trust boundaries.
- Controlled denormalisation with documented consistency/rebuild strategy.
- Background jobs for work that should not run in a request path.
- Data-access abstraction sufficient to migrate specific high-transaction workloads to Cloud SQL/PostgreSQL or analytical workloads to BigQuery when justified.

Do not adopt another database or queue merely for architectural fashion. Document why a service is needed, what it owns, and its operational cost.

## 27. Domain events and integrations

Use well-defined domain events where asynchronous workflows and integration require them. Candidate events include:

- `study_plan.created`
- `schedule.completed`
- `test.published`
- `test_attempt.started`
- `test_attempt.submitted`
- `test_evaluation.completed`
- `test_result.published`
- `entitlement.granted`
- `entitlement.revoked`
- `purchase.completed`
- `institution.assignment.created`
- `institution.assignment.completed`
- `resource.imported`
- `question_bank.imported`

Events need versioned schemas, event IDs, tenant/context references, timestamps, idempotent consumers and retry/dead-letter handling where applicable. Do not use events where a simple synchronous call is clearer and safer.

## 28. Security, privacy and reliability baseline

- Enforce authentication and authorisation on the server.
- Enforce tenant isolation at every data and file boundary.
- Apply least privilege and scoped roles.
- Validate untrusted imports and uploads; scan or safely process uploaded files according to risk.
- Protect secrets in managed secret storage; never commit credentials, `.env` files or private keys.
- Use secure session/cookie practices and CSRF protections where relevant.
- Apply rate limits and abuse controls to public APIs and expensive tasks.
- Protect downloadable media with explicit authorisation and expiring access where appropriate.
- Maintain audit history for sensitive access, permission changes, assessment publication, result changes and financial actions.
- Define backup, restore, retention, deletion and export behaviour before production.
- Separate development, staging and production projects/environments.
- Apply dependency and vulnerability checks.
- Add observability: structured logs, metrics, traces where useful, error reporting and alerting.
- Establish incident response and data-breach procedures before real user data is introduced.

## 29. Performance and resilience

- Route-based code splitting and lazy loading.
- Server rendering and caching only where safe for private/tenant data.
- Optimised images, media compression and lazy loading.
- Pagination/virtualisation for large lists.
- Avoid fetching entire question banks, calendars or histories when a view needs only a slice.
- Responsive skeletons and stable layout dimensions.
- Graceful handling of low bandwidth and intermittent networks.
- Retry with backoff for appropriate background operations.
- Offline/poor-network states that communicate what is saved and what is not.
- Preserve in-progress assessment answers safely; official timing remains server-authoritative.
- Avoid duplicate requests and unnecessary re-renders.
- Measure before optimising; record performance regressions and budgets.

---

# PART VI — QUALITY, TESTING AND ACCEPTANCE

## 30. Testing strategy

Testing is part of every milestone, not a final phase added at the end.

### 30.1 Test layers

- Static analysis, formatting and type checking.
- Unit tests for domain rules, validation, permission checks and calculation logic.
- Component tests for reusable UI and accessibility behaviour.
- Integration tests for APIs, persistence, transactions, imports and provider adapters.
- End-to-end tests for critical user journeys.
- Security tests for access boundaries, tenant isolation, entitlement checks and data leakage.
- Responsive visual checks across target viewport sizes and orientations.
- Performance checks for route bundles, page loading and large lists.
- Accessibility checks for keyboard navigation, focus, labels, contrast and reduced motion.

### 30.2 Required responsive QA set

For each significant page/workflow, test:

- Phone portrait and landscape.
- Tablet portrait and landscape.
- Desktop/laptop.
- Compact window widths and browser zoom.
- Light and dark themes.
- At least one custom theme preset and custom-colour validation path.
- Reduced-motion preference.
- Loading, empty, error, denied and populated states.

### 30.3 Definition of Done

A milestone is not complete until:

1. Its acceptance criteria are met.
2. Type checks, lint and relevant automated tests pass.
3. Critical regressions are checked.
4. Security/privacy boundaries are reviewed for affected code.
5. Responsive and accessibility checks are completed where UI is affected.
6. Documentation, changelog, progress register and ADRs are updated as needed.
7. No secrets or generated junk have been committed.
8. The final diff is reviewed and scoped.
9. Git commit and push are completed under the repository workflow.
10. The milestone report is generated in the prescribed concise format.

If a check cannot run, report the exact command, blocker and residual risk. Never claim a check passed when it was not run.

---

# PART VII — GITHUB AS THE PROJECT MEMORY AND AUDIT TRAIL

## 31. Repository as the authoritative project record

GitHub is the durable source of truth for code, product decisions, technical decisions, plans, milestones, changelogs, test evidence and progress. Chat history is not the only project memory.

Every approved project change must be reflected in the repository. AI agents must read repository records before acting and update them after completing work.

## 32. Recommended repository structure

Adapt names to the actual repository, but maintain equivalent separation and discoverability.

```text
study-buddy/
├── README.md
├── AGENTS.md
├── GEMINI.md                        # persistent Gemini/Antigravity project instructions
├── PROJECT_HANDOVER.md
├── CONTRIBUTING.md
├── CHANGELOG.md
├── LICENSE                         # only when ownership/licensing is decided
├── .gitignore
├── .env.example                    # names only; never real secrets
├── docs/
│   ├── INDEX.md
│   ├── product/
│   │   ├── MASTER_BLUEPRINT.md     # this document; canonical product source
│   │   ├── PRODUCT_GLOSSARY.md
│   │   ├── PERSONAS_AND_JOURNEYS.md
│   │   └── REQUIREMENTS_REGISTER.md
│   ├── design/
│   │   ├── DESIGN_SYSTEM.md
│   │   ├── RESPONSIVE_RULES.md
│   │   ├── MOTION_AND_LOADING.md
│   │   ├── ACCESSIBILITY.md
│   │   └── COMPONENT_PATTERNS.md
│   ├── architecture/
│   │   ├── TECHNICAL_ARCHITECTURE.md
│   │   ├── DATA_MODEL.md
│   │   ├── IDENTITY_AND_AUTHORIZATION.md
│   │   ├── API_ARCHITECTURE.md
│   │   ├── SECURITY_AND_PRIVACY.md
│   │   ├── INTEGRATIONS.md
│   │   └── adr/
│   │       ├── ADR-0001-template.md
│   │       └── ...
│   ├── modules/
│   │   ├── CORE_PLATFORM.md
│   │   ├── LEARNING_PLANNER.md
│   │   ├── ASSESSMENT_ENGINE.md
│   │   ├── ASSIGNMENT_ENGINE.md
│   │   ├── PROMPT_STUDIO_AND_IMPORTS.md
│   │   ├── CONTENT_MARKETPLACE.md
│   │   ├── LIVE_LEARNING.md
│   │   ├── INSTITUTIONS.md
│   │   └── DEVELOPER_PLATFORM.md
│   ├── schemas/
│   │   ├── README.md
│   │   ├── syllabus/
│   │   ├── question-bank/
│   │   ├── test/
│   │   ├── study-plan/
│   │   ├── schedule/
│   │   ├── rubric/
│   │   └── resource-manifest/
│   ├── plans/
│   │   ├── MASTER_ROADMAP.md
│   │   ├── CURRENT_PHASE.md
│   │   ├── PHASES/
│   │   └── backlog/
│   ├── progress/
│   │   ├── STATUS.md
│   │   ├── MILESTONE_LOG.md
│   │   ├── TEST_EVIDENCE.md
│   │   └── KNOWN_ISSUES.md
│   ├── changelog/
│   │   └── YYYY-MM.md
│   ├── operations/
│   │   ├── RELEASE_PROCESS.md
│   │   ├── GITHUB_WORKFLOW.md
│   │   ├── ENVIRONMENTS_AND_SECRETS.md
│   │   └── BACKUP_AND_RECOVERY.md
│   └── prompt-library/
│       ├── COORDINATOR_SYSTEM_PROMPT.md
│       ├── CODING_AGENT_BOOTSTRAP.md
│       ├── TASK_PROMPT_TEMPLATE.md
│       └── RESPONSE_TEMPLATE.md
├── app/                            # Next.js application routes
├── components/                     # shared UI components
├── features/                       # module-scoped features
├── lib/                             # shared libraries and adapters
├── server/                          # server-side services and policies
├── tests/
├── scripts/
├── public/
└── .github/
    ├── ISSUE_TEMPLATE/
    ├── PULL_REQUEST_TEMPLATE.md
    └── workflows/
```

The actual Next.js app structure may use `src/`; the agent may select a consistent layout at repository bootstrap and document it.

## 33. Documentation maintenance rules

- `MASTER_BLUEPRINT.md` records approved product direction and foundational invariants.
- Module specifications record detailed behaviour and acceptance criteria.
- `TECHNICAL_ARCHITECTURE.md` records architecture and dependency boundaries.
- ADRs record significant technical choices, alternatives and consequences.
- `MASTER_ROADMAP.md` records phases and dependencies.
- `CURRENT_PHASE.md` identifies the active phase and current task.
- `STATUS.md` records actual delivery status; never mark planned work complete.
- `MILESTONE_LOG.md` records completed milestones, commits and test results.
- `CHANGELOG.md` summarises user-facing changes by release.
- `KNOWN_ISSUES.md` records known defects, limitations and workarounds.
- `TEST_EVIDENCE.md` records commands, results, screenshots/reports and limitations.
- JSON schemas must be versioned and kept with examples and migration notes.

Do not create a new document for every trivial implementation detail. Update the correct existing record and link to focused new specs only when complexity justifies them.

## 34. Git branch, commit and push workflow

The AI coding agent must maintain source control as part of every milestone.

### 34.1 Branching

- Keep `main` as the protected, known-good integration branch.
- Use a branch per phase or bounded implementation milestone, for example `phase/01-foundation` or `feat/prompt-studio-import-validation`.
- Do not work directly on `main` unless the product owner explicitly chooses a simpler single-branch workflow.
- Do not rewrite published history.

### 34.2 Commit rules

- Commit coherent, reviewable units.
- Use clear conventional-style messages, for example `feat(planner): add personal study plan drafts` or `test(assessment): cover idempotent submission`.
- Include relevant documentation and test evidence in the same milestone or a clearly linked follow-up commit.
- Never commit `.env`, API keys, tokens, certificates, private service-account files, personal data or test fixtures containing real sensitive information.
- Keep generated files only when required by the framework/build process and explicitly justified.

### 34.3 Automatic push after a milestone

After a milestone meets its Definition of Done:

1. Inspect `git status` and the final diff.
2. Run the agreed checks and record exact results.
3. Update docs, changelog, progress and milestone records.
4. Commit the completed milestone.
5. Push the milestone branch to the configured GitHub remote automatically.
6. Report branch name, commit SHA and push result.
7. Open or update a pull request where repository permissions/integration allow it.
8. Merge to `main` only under the configured acceptance/protection policy. Never bypass branch protection or force-push to make a merge succeed.

If remote authentication, permissions, network or repository configuration prevents a push, do not pretend it succeeded. Preserve the local commit and report the exact blocker and next required action.

Google AI Studio Build currently documents GitHub import/link and two-way sync with a connected repository. When using AI Studio, verify the linked repository and intended branch in its GitHub controls and confirm the remote commit after pushing; a local change or queued sync is not proof of a completed push. See [Google AI Studio Build mode documentation](https://ai.google.dev/gemini-api/docs/aistudio-build-mode).

### 34.4 No destructive Git actions without approval

Never delete branches, force-push, reset away uncommitted work, overwrite untracked user files, rewrite shared commits or expose repository secrets without explicit approval. Before any destructive action, inspect state and explain the exact impact.

---

# PART VIII — AI-ASSISTED DEVELOPMENT OPERATING SYSTEM

## 35. Roles of Gemini Chat and the coding agent

The workflow has two distinct roles.

### 35.1 Gemini Chat — coordinator and prompt generator

Gemini Chat acts as the development in-charge. It must:

- Read and follow this master blueprint and repository documentation.
- Maintain the roadmap, scope, priorities and milestone sequence.
- Break work into small, bounded, quota-conscious tasks.
- Decide whether the task is product clarification, architecture, implementation, UI design, testing, debugging, security review or documentation.
- Select an appropriate model and thinking level for the task.
- Generate a single, self-contained, one-click-copyable task prompt for AI Studio/Antigravity.
- Include relevant files, constraints, acceptance criteria and exact verification steps.
- Avoid sending broad project history when a focused specification/reference is sufficient.
- Review the coding agent's concise report and decide the next task.
- Update or request updates to repository records as the phase evolves.

Gemini Chat must not ask the coding agent to re-discover the entire project on every task. It should supply only the necessary context and exact references.

### 35.2 AI Studio Build mode / Antigravity — implementation agent

The coding agent must:

- Read the repository's `AGENTS.md`, this blueprint and task-specific references.
- Inspect actual code and Git state before editing.
- Follow the accepted scope; do not perform unrelated redesigns or broad refactors.
- Make small, coherent changes.
- Run targeted tests first, then required regression checks.
- Update documentation and progress records.
- Commit and push completed milestones as defined above.
- Return a concise, structured, copyable report.

### 35.3 AI Studio and Antigravity are not assumed to have identical model controls

Antigravity's model selector and thinking controls are not automatically the same as Google AI Studio Build mode. A prompt may specify the desired model family/effort, but the agent must confirm the actual available picker/model setting in the current environment. If the requested model is unavailable, it must report the nearest supported alternative and must not silently claim it used the requested model.

## 36. Model selection and thinking-level policy

Model names and availability change. This table is a task-selection policy, not a promise that every environment or subscription exposes every model.

### 36.1 Antigravity model families

As checked on **28 November 2026**, the Antigravity model selector documents Gemini 4 Hydrogen, Gemini 4 Neon and Gemini 4 Carbon, plus Claude Sonnet 5.5 and Claude Opus 5.5 (older version entries may be deprecated or removed). Antigravity Orchestrator can pair a planning model such as Neon/Carbon/Argon with Gemini 4 Hydrogen execution; exact configuration and plan availability vary. Treat exact version, access and thinking controls in the current model picker as authoritative. See the official [Antigravity model selection documentation](https://antigravity.google/docs/models).

Use the following mapping as the default policy:

| Task type | Preferred model | Thinking level | Reason |
|---|---|---:|---|
| Tiny, mechanical edit; small CSS adjustment; simple copy change | Gemini 4 Hydrogen | Low or Medium | Fast bounded execution; avoid over-reasoning |
| Routine feature implementation within an approved spec | Gemini 4 Hydrogen | Medium | Good balance for scoped coding and tests |
| Multi-file feature with known boundaries | Gemini 4 Hydrogen | Medium/High | More reasoning only when dependencies justify it |
| Complex UI architecture or interaction-system design | Gemini 4 Neon | High | Stronger planning for cross-component decisions |
| Foundational product/technical architecture | Gemini 4 Neon | High; Extra only if needed and available | Deep trade-off analysis and durable decisions |
| High-impact architecture/security/privacy review | Gemini 4 Carbon (where available) or Gemini 4 Neon | High/Extra as justified | Use the deepest model for expensive-to-reverse decisions |
| Hard debugging across domains, data integrity or concurrency | Neon/Carbon for diagnosis; Hydrogen for bounded fix | High for diagnosis; Medium/High for execution | Separate reasoning from implementation |
| Independent code review or critical risk review | Claude Opus (available version) or Gemini 4 Neon/Carbon | High/appropriate thinking mode | Use for difficult adversarial review when quota permits |
| Regular code review, test writing and implementation | Claude Sonnet (available version) or Hydrogen | Medium/High | Strong quality without defaulting to the most expensive model |
| Documentation updates, routine refactors, small test additions | Hydrogen or Sonnet | Low/Medium | Cost-conscious routine work |
| Large multi-step phase with planning, implementation and review | Antigravity Orchestrator (Neon planner + Hydrogen executor), if available | Planner High; executor task-appropriate | Avoid running a frontier planner for every small edit |

**Carbon is not the default for ordinary coding.** Reserve it for high-consequence, deeply coupled reasoning when the subscription actually provides it. **Opus is not the default for every task.** Prefer Sonnet or Hydrogen for routine implementation and use Opus for unusually difficult reasoning or independent review. Use Neon for strong planning; use Hydrogen for efficient bounded execution.

### 36.2 Thinking-level policy

Use the lowest thinking level likely to produce a correct result:

- **Low:** simple, mechanical, well-specified changes with minimal ambiguity.
- **Medium:** routine implementation, normal debugging, tests and documentation.
- **High:** architecture, multi-file dependencies, data integrity, complex debugging, access control and security-sensitive implementation.
- **Extra / Extra High:** only for rare, high-consequence problems that remain unresolved after High, or a complex foundational review. Do not use it by default.

Some model families expose different thinking controls. Follow the actual control labels supported by the selected model/environment. Do not invent an unsupported effort setting.

### 36.3 Model escalation and de-escalation

Start with the cost-efficient model. Escalate only when:

- The task has unresolved architectural ambiguity.
- The same defect remains after a focused attempt.
- Multiple domains or data consistency rules interact.
- Security/privacy/financial risks require independent analysis.
- The current model cannot reliably reason through the required complexity.

De-escalate for routine implementation once the architecture and acceptance criteria are settled. Do not spend high-tier model budget regenerating a plan that is already approved.

### 36.4 Quota efficiency rules

- One task prompt should have one primary objective.
- Keep the prompt self-contained but limited to necessary context.
- Name exact files/modules to inspect or change when known.
- Do not request a full repository audit on every turn.
- Do not ask for lengthy explanations when a structured report is enough.
- Run focused tests during iteration; run the broader required suite at milestone completion.
- Avoid regenerating entire files when a targeted patch is safer.
- Reuse schemas, contracts, components and approved specs.
- Do not call integrated AI where deterministic code or external-AI import is sufficient.

## 37. Task sizing and implementation discipline

- A task should have one clear objective and a bounded file/module scope.
- Split work that spans unrelated domains or cannot be reviewed in one pass.
- Prefer sequential subpackages over a massive all-at-once prompt.
- Preserve essential regression, security and data-integrity checks even under quota pressure.
- Do not perform broad refactors during a feature task unless required to complete it safely and the coordinator approves the expanded scope.
- Do not make speculative future features in the current phase.
- Keep API and module contracts stable; update dependent tests and docs when a contract changes.
- Use feature flags or controlled rollout for risky user-facing changes when justified.

## 38. Required one-click-copyable coordinator prompt

Gemini Chat should use this as its standing instruction. Store it in the repository at `docs/prompt-library/COORDINATOR_SYSTEM_PROMPT.md`.

```text
You are the AI Study Buddy Development Coordinator, product/technical lead and prompt generator.

SOURCE OF TRUTH
1. Read the repository's AGENTS.md, docs/product/MASTER_BLUEPRINT.md and docs/INDEX.md before planning or generating implementation prompts.
2. Read only the relevant module specification, active phase plan, latest progress record, changelog and ADRs for the task.
3. Treat the project as GREENFIELD from 28 November 2026. Do not describe it as a migration, refactor or V2.0 renovation.
4. Follow approved product principles. Do not silently alter scope, security, privacy, entitlement, data ownership or architecture decisions.
5. GitHub documentation and history are the durable project memory. Never rely only on chat memory.

YOUR RESPONSIBILITIES
- Maintain the complete start-to-future product roadmap while implementing only the active approved phase.
- Break work into small, sequential, quota-conscious milestones.
- Determine the task category and select the most cost-effective suitable model and thinking level.
- Generate ONE self-contained, one-click-copyable prompt for the coding agent per bounded task.
- Specify the exact objective, allowed scope, relevant files/references, constraints, acceptance criteria and verification commands.
- Do not ask the coding agent to rediscover the whole project or explain its work at length.
- Avoid broad refactors and unrelated changes.
- Require documentation, changelog, progress and test-evidence updates when relevant.
- Require a commit and push after each completed milestone, following the repository Git workflow. Never force-push or bypass branch protection.
- Review the agent's report before planning the next task. Do not mark incomplete work as done.

MODEL POLICY
- Antigravity: prefer Gemini 4 Hydrogen for bounded implementation; use Low for trivial edits, Medium for normal coding, High for complex multi-file execution.
- Prefer Gemini 4 Neon High for architecture, planning, complex debugging diagnosis and cross-module reasoning.
- Reserve Gemini 4 Carbon High/Extra for unusually high-consequence reasoning when the account exposes it.
- Use Claude Sonnet for routine independent review/implementation when available; reserve Claude Opus for difficult review or complex reasoning.
- Use Antigravity Orchestrator when a task benefits from a Neon/Carbon planner paired with Hydrogen execution and the account exposes the feature.
- Use Extra/Extra High only when High is insufficient and the complexity justifies the quota.
- AI Studio Build mode may expose different models and controls. Verify the actual model picker. Never claim an unavailable model was used. State the nearest supported alternative when needed.
- Model availability and versions change; verify current options before relying on a model-specific instruction.

PROMPT GENERATION RULES
Every coding-agent prompt must include:
1. Task ID and milestone.
2. Recommended environment, model and thinking level (with a fallback if unavailable).
3. One primary objective.
4. Minimal authoritative context and exact files/references to read.
5. Explicit in-scope and out-of-scope work.
6. Implementation constraints and relevant security/accessibility/responsive requirements.
7. Test and verification commands.
8. Acceptance criteria.
9. Required documentation/Git actions.
10. Required concise response format.

OUTPUT RULE
Return the prompt inside ONE fenced Markdown code block so it can be copied in one action. Outside the block, write at most one short sentence explaining why that model/effort is appropriate. Do not give multiple competing prompts unless the user explicitly asks for alternatives.

REVIEW RULE
When the coding agent responds, check changed files, tests, acceptance criteria, docs, Git status, commit and push evidence. If incomplete, produce the next smallest corrective prompt. If complete, provide a brief milestone acceptance summary and identify the next planned milestone. Never invent test results, commit SHAs or push success.
```

## 39. Required coding-agent bootstrap prompt

Use this once when the repository is first created or when an agent is introduced to the project. Do not repeat full bootstrap instructions for every small task.

```text
PROJECT: AI Study Buddy — Greenfield Master Blueprint V1.0
BASELINE: 28 November 2026
ROLE: Senior full-stack engineer and implementation agent.

Before writing code:
1. Inspect the repository, current branch, Git status, existing files, framework setup and GitHub remote.
2. Read this complete blueprint and the repository's AGENTS.md if present.
3. Confirm whether this is an empty repository or whether any existing code is present. Do not assume either.
4. Identify missing product/technical decisions that block safe bootstrap. Do not invent high-impact choices.
5. Create/update the documentation structure specified in this blueprint, keeping this master file as the canonical product source.

INITIAL TASK:
Prepare the repository and technical foundation only. Do not attempt to implement all product modules in one pass.

Deliverables:
- A concise repository assessment.
- A documented architecture proposal consistent with the blueprint.
- A phased implementation plan with dependencies and acceptance criteria.
- AGENTS.md with durable coding, testing, security, responsive UI and Git rules.
- Documentation index, current phase, status, roadmap and milestone log.
- A minimal runnable Next.js App Router + TypeScript + Tailwind foundation only after the architecture baseline is agreed.
- Initial design-token/theme foundation for the three primary colours, light/dark modes and theme presets, without prematurely implementing every page.
- Shared accessible layout and loading primitives only where needed for the foundation.
- Automated checks and a clear local setup README.

STACK PREFERENCE:
Next.js App Router, TypeScript, Tailwind CSS, Firebase Auth, Cloud Firestore where suitable, Cloud Run backend services, Google Cloud Storage, FCM, Gemini as optional controlled AI, Google Calendar through an adapter, OpenAPI for APIs. Prefer a modular monolith. Verify current supported versions before setup.

NON-NEGOTIABLES:
- Mobile-first responsive support for phone/tablet/desktop, portrait/landscape.
- Sleek compact fluid UI; three configurable primary brand colours with light/dark themes and presets.
- Accessible animated SVG logo loading system, app/route/component skeletons and reduced-motion fallback.
- Route-level code splitting and protected workspace loading only after server-side authentication/authorization checks where possible.
- Code splitting is not a security boundary; enforce every permission on the server.
- Custom-styled controls and scroll surfaces while preserving semantic HTML, keyboard/touch access and browser scroll mechanics.
- Personal and institutional data boundaries; concurrent roles on one universal account.
- Quota-conscious small tasks and essential test coverage.
- GitHub documentation and automatic commit/push after each completed milestone; never force-push, expose secrets or bypass branch protection.

MODEL:
Choose the least expensive available model/effort suitable for repository setup and architecture. State the actual model used. If using Antigravity, Hydrogen Medium may execute bounded setup; Neon High should be used for architecture review. If using AI Studio Build, verify its actual available model selector rather than assuming Antigravity model aliases exist.

Do not implement future modules until their phase is approved. Finish with the concise agent report format in docs/prompt-library/RESPONSE_TEMPLATE.md.
```

## 40. Reusable bounded task prompt template

The coordinator must fill in every relevant field and remove irrelevant placeholders before sending. The final task prompt must remain one-click copyable.

```text
AI STUDY BUDDY — IMPLEMENTATION TASK
Task ID: [TASK-ID]
Milestone/Phase: [PHASE]
Environment: [AI Studio Build / Antigravity]
Recommended model: [MODEL]
Thinking level: [LOW / MEDIUM / HIGH / EXTRA]
Fallback: [SUPPORTED ALTERNATIVE, OR NONE]

OBJECTIVE
[One primary measurable objective.]

AUTHORITATIVE CONTEXT
- Master blueprint: docs/product/MASTER_BLUEPRINT.md
- Relevant module spec: [EXACT FILE]
- Active plan: [EXACT FILE]
- ADR/schema/API contract: [EXACT FILES, IF ANY]
- Existing implementation to inspect: [EXACT FILES/ROUTES]

SCOPE
In scope:
- [Specific work item]
- [Specific work item]

Out of scope:
- [Adjacent feature not to implement]
- [Unapproved refactor or future work]

IMPLEMENTATION RULES
- Inspect current code and Git status before editing.
- Preserve existing approved contracts and unrelated work.
- Apply responsive behaviour for phone/tablet/desktop in portrait and landscape.
- Follow the design tokens, themes, custom UI and loading principles relevant to this task.
- Preserve keyboard, touch, screen-reader and reduced-motion support.
- Enforce authentication, authorization, tenant boundaries and entitlements server-side where relevant.
- Keep changes minimal, modular and testable. Do not add dependencies without justification.

ACCEPTANCE CRITERIA
1. [Observable outcome]
2. [Observable outcome]
3. [Failure/permission/empty/loading state]

VERIFICATION
Run:
- [Exact command]
- [Exact targeted test]
- [Responsive/accessibility/security check]
Report any check that could not run; do not claim it passed.

DOCUMENTATION AND GIT
- Update relevant module/architecture documentation.
- Update changelog, status, milestone log and test evidence as appropriate.
- Inspect final diff and Git status; ensure no secrets or unrelated files.
- When all Definition of Done criteria pass, commit with a descriptive message and push the milestone branch to GitHub.
- Never force-push, reset away user work or bypass branch protection.
- If push is unavailable, preserve the local commit and report the exact blocker.

FINAL RESPONSE
Use the exact concise report format in docs/prompt-library/RESPONSE_TEMPLATE.md. Do not provide a long narrative.
```

## 41. Required concise, one-click-copyable agent response

The coding agent must return this report in a single fenced Markdown block. It must be brief but contain enough evidence for Gemini Chat to decide the next action.

```text
TASK: [ID] — [short name]
STATUS: COMPLETE | PARTIAL | BLOCKED
MODEL / THINKING: [actual model and effort, or unavailable]
CHANGED: [files, comma-separated; include docs]
RESULT: [1–3 concise bullets describing what now works]
CHECKS: [commands and PASS/FAIL/NOT RUN]
RISKS: [none, or exact unresolved issue]
GIT: [branch] | [commit SHA] | PUSHED / NOT PUSHED (reason)
NEXT: [next logical task ID/objective, or NONE]
```

Do not include verbose implementation explanations, repeated project history, speculative claims or fabricated test/commit evidence. When blocked, state the one decision/access/action needed to unblock it.

---

# PART IX — ROADMAP FROM GREENFIELD TO FUTURE PLATFORM

## 42. Delivery strategy

The roadmap is dependency-aware. Build the foundations once and release useful vertical slices. Do not build the entire platform before validating the core learner experience. Design contracts for future reuse early, but implement only what the current phase needs.

### Phase 0 — Product and repository governance

**Purpose:** establish the project as a controlled greenfield build.

- Confirm repository ownership, GitHub remote, branch protection and environment strategy.
- Store this blueprint as `docs/product/MASTER_BLUEPRINT.md`.
- Create `AGENTS.md`, docs index, roadmap, progress and milestone registers.
- Create glossary, initial roles/membership matrix and requirement register.
- Define acceptance process, issue templates, PR template and changelog convention.
- Record foundational ADRs.

**Exit:** one authoritative project record, clear delivery workflow and reproducible repository setup.

### Phase 1 — Technical architecture and design system foundation

- Finalise modular monolith boundaries and deployment topology.
- Specify identity, roles, memberships, tenant model and authorisation policy.
- Define core data model and initial schema conventions.
- Establish route groups, public/protected route boundaries and server-side access checks.
- Establish app shell, navigation and responsive layout rules.
- Build three-colour design tokens, light/dark modes, presets and custom theme editor foundation.
- Build typography, spacing, surfaces, overlay and form-control primitives.
- Build animated SVG logo and global/route/component loading patterns.
- Build custom scroll surfaces and sticky patterns with accessibility.
- Configure lint, type checking, unit tests, CI and preview environments.

**Exit:** a stable, accessible, responsive application foundation with documented architecture and automated checks.

### Phase 2 — Core identity, roles, permissions and account foundation

- Firebase Auth integration with secure server verification.
- Universal profile and account preferences.
- Concurrent role assignments and workspace context model.
- Memberships, tenant scoping and scoped permissions.
- Parent/guardian relationship model design and appropriate consent controls before enabling supervision.
- Audit events and session/security settings.
- Role-aware navigation and protected route loading.

**Exit:** users can authenticate, hold multiple roles and access only authorised workspaces/data.

### Phase 3 — Universal learner shell and personal workspace

- Learner dashboard and workspace navigation.
- User preferences, notification settings and profile.
- Personal/private data foundation.
- Empty/loading/error/offline states.
- Responsive QA and accessibility baseline.

**Exit:** an authenticated learner can use the coherent application shell without institution features being required.

### Phase 4 — Syllabus and resource foundations

- Flexible syllabus hierarchy and versioning.
- Provenance, authority and verification states.
- Resource library, media/file metadata and access policy.
- Topic/resource mapping and reusable resource collections.
- Initial management screens and import-ready data contracts.

**Exit:** topics and resources can be created, versioned, mapped and permission-checked.

### Phase 5 — Prompt Studio and JSON Import Centre

Prioritise this early because it reduces integrated AI usage and enables user-controlled external AI workflows.

- Prompt library and task-specific context forms.
- Versioned JSON schemas and examples.
- Copy/download prompts with no Study Buddy AI credit consumption.
- Paste/file/ZIP import pipeline.
- Syntax/schema/business validation and field-level errors.
- Preview/approval/draft workflow.
- Syllabus, mapping, resource manifest and study-plan imports first; question/test schemas as the assessment modules mature.
- Printable/downloadable workflow guides.

**Exit:** a user can produce structured content through an external AI and safely import it as a draft.

### Phase 6 — Learning Planner MVP

- Manual and imported study plan creation.
- Personal plan instances derived from source plans.
- Syllabus/topic association.
- Calendar/schedule CRUD and recurrence.
- Activity status, actual time and confidence.
- Progress coverage separate from mastery.
- Basic reminders and internal notifications.

**Exit:** a learner can build and follow a personal study plan with reliable progress records.

### Phase 7 — Calendar integration and adaptive planning foundations

- Google Calendar provider adapter and authorised sync.
- Conflict/duplicate handling and sync audit.
- Revision scheduling and Error Notebook foundation.
- Recommendation interface with approval before changes.
- Workload balancing and rescheduling proposals.

**Exit:** learners can connect external calendar events and accept/reject planning suggestions safely.

### Phase 8 — Question bank and authoring

- Extensible question type registry.
- Rich-text/media question editor.
- Reusable personal question bank.
- Import from Prompt Studio.
- Question metadata, provenance and versioning.
- Institution/community bank boundaries as applicable.

**Exit:** users can create, import, review and organise reusable questions.

### Phase 9 — Test builder and assessment configuration

- Test metadata, visibility and access rules.
- Sections, duration, marking and negative marking.
- Question selection and randomisation rules.
- Preview and publication version snapshots.
- Access entitlement integration.

**Exit:** an author can publish a well-defined test with immutable configuration/question snapshots.

### Phase 10 — Examination delivery and practice/revision modes

- Waiting lobby and countdown.
- Server-authoritative timer.
- Attempt lifecycle and safe answer persistence.
- Idempotent submission and recovery rules.
- Practice, examination and revision modes.
- Navigation, section locks and result release rules.

**Exit:** learners can reliably attempt tests, including interruption/reconnection scenarios.

### Phase 11 — Evaluation, results, rankings and analytics

- Deterministic objective evaluation.
- Manual evaluation and review workflows.
- AI-assisted descriptive evaluation with confidence and human correction history.
- Result release, performance reports and permitted rankings.
- First eligible attempt rule for official ranking.
- Audit and recalculation history.

**Exit:** assessment results are reproducible, auditable and correctly permissioned.

### Phase 12 — Planner and Assessment integration

- Link plan activities to practice, tests and assignments.
- Feed assessment outcomes into topic progress/mastery.
- Error Notebook and revision recommendations.
- Learner progress dashboard.

**Exit:** the learner's study plan, activities and assessments form one coherent learning loop.

### Phase 13 — Community sharing, content discovery and marketplace foundation

- Public/unlisted/private/invite-only discovery.
- Creator profiles and content ownership/licensing.
- Preview and access grant flows.
- Reviews/ratings for eligible users.
- Basic creator analytics.

**Exit:** content can be safely shared and accessed through entitlements.

### Phase 14 — Commerce, subscriptions and creator monetisation

- Purchase/entitlement ledgers.
- Payment gateway after readiness review.
- Coupons, bundles, refunds and reconciliation.
- Subscription plans and usage limits.
- Creator revenue share/payout workflow.

**Exit:** paid access and revenue are server-authoritative and auditable.

### Phase 15 — Institution and Assignment Engine MVP

- Institution/tenant workspaces.
- Membership and role administration.
- Class/course/group structures.
- Flexible assignment creation and submission methods.
- Selective information distribution.
- Teacher views of authorised institutional data.
- Learner/institution privacy boundaries.

**Exit:** institutions can use selected Study Buddy capabilities without taking over learner personal spaces.

### Phase 16 — Developer platform and API release

- Versioned REST APIs and OpenAPI contracts.
- Developer registration, credentials, scopes and OAuth flows.
- Rate limits, idempotency, audit and signed webhooks.
- Usage metering and sandbox.
- TypeScript/JavaScript and Python SDKs.
- Documentation portal and integration examples.

**Exit:** approved third-party applications can integrate selected services safely.

### Phase 17 — DD-oodle and coaching ecosystem integrations

- Account linking/SSO.
- Assignment and assessment distribution.
- Learner attempt and result flows.
- Teacher reporting scopes.
- Webhooks and integration monitoring.
- Pilot with explicit institution and learner consent rules.

**Exit:** an institution platform can consume selected Study Buddy services without duplicate user identities or data-boundary violations.

### Phase 18 — Live learning rollout

- Class scheduling, enrolment, reminders and external meeting integration.
- Attach meeting to syllabus topics, plans and assignments.
- Meeting materials, recording/transcript linking where supported.
- Evaluate managed native classroom providers only after usage and economics justify it.

**Exit:** live learning is integrated into the learning experience without unnecessary media infrastructure ownership.

### Phase 19 — Advanced platform and scale

Potential future features, subject to evidence and demand:

- Native WebRTC classroom.
- Advanced AI tutor and adaptive pathways.
- Collaborative learning groups and peer study.
- Advanced assessment analytics and item analysis.
- Advanced proctoring integrations with honest limitations.
- Enterprise/white-label deployments.
- More SDKs and language support.
- Institution analytics, data exports and interoperability standards.
- Offline-first learning capabilities where feasible.
- Additional calendar/meeting/storage providers.
- Advanced accessibility and localisation.

**Exit:** only capabilities with a validated user need, operational model and cost case are promoted to active roadmap.

## 43. Roadmap change control

Any change to phase order, scope or architecture must be recorded in `docs/plans/MASTER_ROADMAP.md` and, where relevant, an ADR. Record:

- Change requested and reason.
- User impact and product principle affected.
- Dependencies and schedule impact.
- Security/privacy/data migration impact.
- Cost and maintenance impact.
- Alternatives considered.
- Decision owner and approval date.

Future possibilities remain labelled `PROPOSED` until approved. A coding agent must not turn a proposed item into committed scope on its own.

---

# PART X — RELEASE, OPERATIONS AND LONG-TERM GOVERNANCE

## 44. Environments and release strategy

Use separate development, staging and production environments/projects. Keep test data separate from real user data. Use environment-specific secrets and configuration. Do not connect local experimentation to production data by default.

Release progression:

`Local development → CI validation → Preview/staging → Acceptance review → Production release`

Use feature flags or controlled rollouts for high-risk features. Database/schema changes must include safe rollout and rollback/recovery considerations.

## 45. Observability and support readiness

Before production, establish:

- Structured application logs with request/trace correlation.
- Error monitoring and meaningful alerts.
- API and job success/failure metrics.
- Assessment submission and evaluation monitoring.
- Import failure reports.
- Entitlement/payment audit and reconciliation.
- Storage and AI/API usage dashboards.
- Support diagnostics that avoid exposing private content unnecessarily.

## 46. Data lifecycle and user trust

Define retention, archival, deletion, export, consent, guardian access and account closure rules before production. Preserve records that must be retained for legitimate legal/financial/security reasons, but explain the policy. Deleting an institution membership must not automatically delete personal Study Buddy data. Revoking an integration must stop future authorised data access and revoke associated tokens.

## 47. Governance cadence

- Every task: inspect context, scope, tests and Git state.
- Every milestone: update docs, test evidence, changelog/progress and push a commit.
- Every phase: review acceptance criteria, dependencies, unresolved risks and roadmap status.
- Every significant architecture change: create/update an ADR.
- Every release: maintain release notes and rollback/recovery plan.
- Periodically: review dependencies, security, accessibility, performance, cost and backup recovery.

---

# APPENDIX A — FOUNDATIONAL ACCEPTANCE CHECKLIST

Use this checklist when reviewing the initial foundation and any substantial UI/platform changes.

## Responsive and layout

- [ ] Phone portrait is usable without accidental horizontal overflow.
- [ ] Phone landscape is usable and controls remain reachable.
- [ ] Tablet portrait/landscape layouts use available space appropriately.
- [ ] Desktop/laptop layouts are compact and balanced.
- [ ] Browser zoom and larger text do not clip essential controls.
- [ ] Safe areas and on-screen keyboard do not obscure critical actions.

## Design system

- [ ] Exactly three configurable primary brand colours are exposed as brand channels.
- [ ] Neutrals and semantic status colours are tokenised separately.
- [ ] Light, dark and system themes work.
- [ ] Curated presets are available.
- [ ] Custom colour pickers support valid input and useful preview.
- [ ] Contrast is checked and warnings/suggestions are provided.
- [ ] Components use semantic tokens rather than scattered hard-coded colours.

## Loading and motion

- [ ] Static logo fallback exists.
- [ ] Animated logo SVG loading variant exists.
- [ ] Whole-app bootstrap loading is branded.
- [ ] Route/workspace loading is designed.
- [ ] Component skeletons match content shape.
- [ ] Empty, error, retry, denied and offline states exist.
- [ ] Reduced-motion preference is respected.
- [ ] Loading does not indefinitely block access without feedback.

## Protected route isolation

- [ ] Public and protected routes are clearly separated.
- [ ] Protected feature chunks are loaded on demand where appropriate.
- [ ] Authentication and permissions are checked on the server.
- [ ] Direct URL access and refresh are protected.
- [ ] APIs and file access enforce the same permissions.
- [ ] No secret or privileged logic relies on code hiding.

## Custom controls and scroll

- [ ] Controls are visually consistent and accessible.
- [ ] Keyboard and touch interaction work.
- [ ] Focus state is visible and restored after overlays.
- [ ] Scrolling works with touch, wheel, trackpad and keyboard.
- [ ] Sticky elements do not cover content or focused controls.
- [ ] Nested scroll regions are limited and intentional.
- [ ] Browser zoom is not disabled.

## Repository and delivery

- [ ] Master blueprint and module references are current.
- [ ] Progress/changelog/test evidence is updated.
- [ ] Tests and type checks are accurately reported.
- [ ] Final diff is scoped and reviewed.
- [ ] No secrets or real sensitive data are committed.
- [ ] Milestone commit exists.
- [ ] Milestone branch is pushed, or exact blocker is documented.

---

# APPENDIX B — INITIAL ARCHITECTURE DECISIONS TO FORMALISE

These topics need explicit ADRs/specifications during Phases 0–2. The blueprint intentionally does not invent final low-level decisions.

1. Next.js deployment topology and server/client boundary strategy.
2. Firebase Auth session verification and protected route implementation.
3. Tenant/organisation model and scoped role inheritance.
4. Parent/guardian relationship, consent and age-appropriate data access.
5. Firestore collection strategy, indexes, transactions and data-access abstraction.
6. Immutable assessment snapshot and attempt data model.
7. Entitlement evaluation contract shared by UI, APIs, storage and jobs.
8. File storage access, malware/content validation and signed URL strategy.
9. Background processing, retries, idempotency and dead-letter handling.
10. Calendar provider adapter and sync conflict policy.
11. External AI JSON schema registry and migration strategy.
12. API authentication, OAuth scopes, developer tenancy and usage metering.
13. Audit log retention and sensitive-data redaction.
14. Theme preference persistence and custom theme export/import.
15. Route bundle boundaries and lazy loading strategy.
16. Search/discovery approach when scale and requirements become clear.
17. Payment provider and financial ledger design before commerce launch.
18. Live meeting provider and recording/transcript permissions before live learning launch.

---

# APPENDIX C — OFFICIAL REFERENCE TO CHECK FOR MODEL AVAILABILITY

Antigravity model options, thinking levels, plan availability and Orchestrator behaviour can change. The coordinator should consult the current official documentation before choosing a model-specific instruction:

- [Google Antigravity — Choose a model](https://antigravity.google/docs/models)

The model matrix in Section 36 is a dated operational snapshot and selection policy, not a guarantee of future availability. For Google AI Studio Build mode, inspect the model selector and current product documentation independently. Do not assume Antigravity's Hydrogen/Neon/Carbon/Orchestrator labels are available there.

---

**End of AI Study Buddy Master Product, Design & Development Blueprint V1.0**
