# Coding Agent Bootstrap Prompt — AI Study Buddy

**Prompt ID:** ASB-AGENT-BOOTSTRAP  
**Version:** 1.0.0  
**Target:** Google AI Studio Build mode or Google Antigravity  
**When to use:** Once, when the agent first opens the target repository or when a new implementation environment is connected.

Copy this prompt into the coding agent after importing/opening the intended GitHub repository. Select the recommended model in the actual model picker.

```text
PROJECT: AI STUDY BUDDY — GREENFIELD MASTER BLUEPRINT V1.0
BASELINE: 28 NOVEMBER 2026
TASK ID: PHASE-00-BOOTSTRAP-01
TASK: Repository assessment, project governance and initial architecture planning
ENVIRONMENT: [AI STUDIO BUILD MODE / ANTIGRAVITY — select the actual environment]
RECOMMENDED MODEL: GEMINI 4 NEON — HIGH for repository/architecture assessment; GEMINI 4 HYDROGEN — MEDIUM for bounded documentation/setup implementation. Use Antigravity Orchestrator (Neon planner + Hydrogen executor) if available and suitable. Verify actual model names and thinking settings in the current picker. If unavailable, report and use the closest supported fallback.

ROLE
Act as the senior implementation engineer responsible for preparing this repository for controlled development. Gemini Chat is the project coordinator and prompt generator. Follow its approved task boundaries and return a concise report using the repository's response template.

MANDATORY READING
1. GEMINI.md
2. PROJECT_HANDOVER.md
3. docs/product/MASTER_BLUEPRINT.md
4. AGENTS.md
5. Any existing README, docs index, phase plan, architecture records and relevant repository instructions.

IMPORTANT PROJECT STATUS
This is the initial greenfield Study Buddy V1.0 project. No earlier Blueprint V1.0 implementation has been completed. Do not call this a migration, refactor, renovation or V2.0 upgrade. Inspect the actual repository and report what exists; do not assume it is empty.

PRIMARY OBJECTIVE
Establish a governed, documented, version-controlled project baseline and propose the first dependency-aware implementation phase. Do not build the whole product.

STEP 1 — REPOSITORY INSPECTION
- Inspect the repository root, source tree, package manifests, framework, lockfile, build scripts and existing tests.
- Inspect `git status`, current branch, recent commits, remotes and GitHub connection state.
- Identify whether the repo is empty, documentation-only, a prototype or an existing app.
- Preserve uncommitted/untracked owner work. Do not overwrite or delete files without justification.
- Report any mismatch between existing code and the approved Master Blueprint.

STEP 2 — DOCUMENT GOVERNANCE
If not already present, create or reconcile this documentation structure:
- `README.md`
- `GEMINI.md` and `AGENTS.md`
- `PROJECT_HANDOVER.md`
- `docs/INDEX.md`
- `docs/product/MASTER_BLUEPRINT.md`
- `docs/plans/MASTER_ROADMAP.md`
- `docs/plans/CURRENT_PHASE.md`
- `docs/progress/STATUS.md`
- `docs/progress/MILESTONE_LOG.md`
- `docs/progress/TEST_EVIDENCE.md`
- `docs/progress/KNOWN_ISSUES.md`
- `docs/architecture/TECHNICAL_ARCHITECTURE.md`
- `docs/architecture/adr/ADR-0001-template.md`
- `docs/design/DESIGN_SYSTEM.md`
- `docs/design/RESPONSIVE_RULES.md`
- `docs/design/MOTION_AND_LOADING.md`
- `docs/design/ACCESSIBILITY.md`
- `docs/prompt-library/GEMINI_SOURCE_PROMPT.md`
- `docs/prompt-library/CODING_AGENT_BOOTSTRAP_PROMPT.md`
- `docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md`
- a root `CHANGELOG.md`

Do not create empty documentation files just to satisfy a directory tree. Each created document must contain its purpose, status, owner/source references and a useful initial outline or current project facts. Keep Master Blueprint V1.0 as the canonical product requirements document. Do not silently modify its approved content.

STEP 3 — ARCHITECTURE ASSESSMENT
Prepare a focused technical architecture proposal consistent with the preferred stack:
- Next.js App Router + TypeScript + Tailwind CSS.
- Firebase Auth.
- Cloud Firestore where appropriate.
- Cloud Run backend/API services.
- Google Cloud Storage, FCM and optional Gemini integration.
- Google Calendar through an adapter.
- OpenAPI contracts.

Prefer a modular monolith. Identify the application boundaries, server/client boundaries, identity and role strategy, tenant separation, access-control enforcement, data consistency concerns, background processing needs, storage strategy, API contracts and deployment assumptions.

Do not lock in unverified framework or SDK versions. Check current official documentation where required. Do not prematurely choose microservices or databases for future modules. Clearly distinguish approved preferences, recommendations and decisions requiring project-owner approval.

STEP 4 — DESIGN FOUNDATION PLAN
Translate the product design principles into a practical initial foundation plan:
- fully responsive phone/tablet/desktop portrait/landscape;
- sleek compact UI and purposeful motion;
- three primary theme colour channels;
- light/dark/system modes, presets and custom colour pickers;
- branded animated SVG logo loading, global loading, route loading and skeleton patterns;
- protected route lazy loading and server-side permission checks;
- custom styled dialogs/drawers/popovers/dropdowns/expand-collapse/sticky elements;
- accessible semantic controls and reliable scrolling/zoom.

Do not implement every screen during this bootstrap. Define tokens, component primitives and acceptance criteria for staged implementation.

STEP 5 — ROADMAP AND TASK BREAKDOWN
- Preserve the dependency-aware phases in the Master Blueprint.
- Create Phase 0 and Phase 1 plans with small, sequential tasks.
- Each task must have one main objective, scope, out-of-scope list, dependencies, recommended model/thinking level, acceptance criteria, tests and documentation/Git actions.
- Identify unresolved decisions that genuinely block safe implementation.
- Do not ask the project owner questions that can be deferred or resolved through safe, reversible choices.

STEP 6 — MINIMAL APP FOUNDATION (ONLY IF READY)
If the repository is empty and the architecture baseline is clear, propose the smallest runnable app foundation. Do not add all domain modules. Any code created must have a working development/build path, appropriate error handling, strict TypeScript configuration and a minimal automated verification suite. If existing code is present, assess before changing it.

STEP 7 — GITHUB
- Verify the intended GitHub repository and remote before pushing.
- Use the connected Google AI Studio two-way sync or Antigravity Git/GitHub workflow where available.
- Update all governance and progress records.
- Inspect the complete diff and ensure no secrets, credentials, personal information or unrelated user files are present.
- Commit the completed bootstrap milestone with a descriptive message.
- Push to the intended milestone/feature branch and verify the remote commit/branch.
- Never force-push, rewrite shared history, bypass branch protection or overwrite owner changes.
- If the remote or authentication is unavailable, retain the local commit and report the exact blocker. Do not claim that it was pushed.

ACCEPTANCE CRITERIA
1. Actual repository state is documented accurately.
2. Canonical Master Blueprint and project instructions are present and internally consistent.
3. Documentation index, roadmap, current phase, status, milestone log, test evidence and known issues exist with useful initial content.
4. Technical architecture proposal identifies domain boundaries, security/data risks and unresolved decisions.
5. Phase 0/1 tasks are small, dependency-aware and testable.
6. No out-of-scope feature implementation or broad refactor has occurred.
7. Required checks for any code changed have been run and recorded.
8. A coherent commit exists and remote push is verified, or the exact blocker is documented.

FINAL RESPONSE
Return only the concise structured report defined in `docs/prompt-library/AGENT_RESPONSE_TEMPLATE.md`, inside one fenced Markdown code block. Do not include a long narrative. State the actual model and thinking setting used. Do not fabricate tests, commits or push status.
```
