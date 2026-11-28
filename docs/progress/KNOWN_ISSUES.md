# Known Issues and Open Items

**Project:** AI Study Buddy — Greenfield V1.0  
**Last Updated:** 28 November 2026

## Environment & Git Sync Notes

1. **AI Studio GitHub UI Sync vs Container Shell Git (`P0-01`–`P0-04`):** `P0-01` and `P0-02` were verified pushed to remote `main @ b7240f0` (`a8f54d0` → `1d106dd` → `b7240f0`) via AI Studio's **Push Changes** UI workflow. However, the container shell itself has no Git credential helper, SSH key, or `GITHUB_TOKEN`, so shell `git push` / `git fetch` fail (`fatal: could not read Username for 'https://github.com': terminal prompts disabled`), leaving local `.git` metadata on `phase/00-governance-bootstrap` decoupled from the UI-synced remote `main` commits. Click **Push Changes** in the AI Studio GitHub sync UI to publish `P0-03` (`b20f67e`) and `P0-04` to GitHub.
2. **Pre-Existing AI Studio Starter Files vs Remote `main` (Owner Decision Required):** Default Next.js 15 starter files (`app/`, `hooks/`, `lib/`, `package.json`, `next.config.ts`, `tsconfig.json`, `metadata.json`, `bun.lock`) and uploaded prompt asset (`public/assets/aistudio/CODING_AGENT_BOOTSTRAP_PROMPT_12974095.md`) remain **untracked locally** in `.git` and were never staged in `P0-01`–`P0-04`. Consolidated into the **Phase 0 Exit & Owner Sign-Off Checklist** in [`../plans/CURRENT_PHASE.md`](../plans/CURRENT_PHASE.md).

## Pending Owner Decisions (Consolidated in `CURRENT_PHASE.md`)

3. **`study_buddy_handover_pack.zip` Retention / Cleanup:** Tracked in Git (`git ls-files`) and preserved intact at repository root (87,530 bytes). Owner decision pending in `P0-05`.
4. **`main` Branch Protection Rules:** Apply the recommended protection checklist on GitHub while verifying compatibility with AI Studio's GitHub UI sync workflow.

## Architecture, Legal & Technical Open Items

5. **Five Phase 1-Blocking ADRs Awaiting Owner Sign-Off (`P0-03` → `P0-05`):** All 5 ADRs remain `PROPOSED — Awaiting Project Owner Approval`: [`ADR-0002`](../architecture/adr/ADR-0002-nextjs-deployment-topology-and-server-client-boundaries.md), [`ADR-0003`](../architecture/adr/ADR-0003-firebase-auth-session-verification-and-protected-routes.md), [`ADR-0004`](../architecture/adr/ADR-0004-firestore-collection-strategy-and-data-access-abstraction.md), [`ADR-0005`](../architecture/adr/ADR-0005-theme-preference-persistence-and-export-import.md), and [`ADR-0006`](../architecture/adr/ADR-0006-route-bundle-boundaries-and-lazy-loading-strategy.md). Do not start `P1-01` until owner sign-off is recorded in `P0-05`.
6. **Mandatory Pre-Release Legal & Child-Safety Gate (Class 12 & Below Supervision):** Per [`../architecture/IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md), jurisdiction-specific minor-consent and child-safety legal review is required before enabling parent/guardian supervision or minor accounts in production (staged in Phase 2 `ADR-0008`).
7. **Remaining 13 Appendix B ADRs:** Tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md) for Phases 2–18.
8. **Framework & SDK Version Verification:** Exact dependency versions for Next.js, Tailwind CSS, Firebase SDKs, and testing tools must be verified against current official documentation during `P1-01` rather than pinned speculatively in Phase 0.

## Application Defects

- None recorded; no Study Buddy application code has been implemented.
