# Known Issues and Open Items

**Project:** AI Study Buddy — Greenfield V1.0  
**Last Updated:** 28 November 2026

## Environment & Git Sync Blockers

1. **Unauthenticated Git Push & Remote Inspection in AI Studio Shell (`P0-01`, `P0-02`):** Even if GitHub sync is managed in the AI Studio UI, the container shell has no Git credential helper, `~/.git-credentials`, `~/.netrc`, `~/.ssh`, or `GITHUB_TOKEN`/`GH_TOKEN` environment variables. During `P0-02`, unauthenticated `curl -sI https://api.github.com/repos/Thangboiahi/StudyBuddy` returned `HTTP/2 404` (consistent with private repository visibility), and both `git ls-remote origin` and `GIT_TERMINAL_PROMPT=0 git push -u origin phase/00-governance-bootstrap` failed with `fatal: could not read Username for 'https://github.com': No such device or address` / `terminal prompts disabled`. Local commits (`0341453` and `P0-02`) are preserved safely on `phase/00-governance-bootstrap`; push via AI Studio's two-way GitHub sync panel or an authenticated Antigravity / local Git environment, then verify `git ls-remote origin refs/heads/phase/00-governance-bootstrap`.
2. **Pre-Existing AI Studio Starter Files in Build Sandbox (Owner Decision Required):** The AI Studio Build workspace includes default Next.js 15 starter files (`app/`, `hooks/`, `lib/`, `package.json`, `next.config.ts`, `tsconfig.json`, `metadata.json`, `bun.lock`) and the attached bootstrap prompt asset (`public/assets/aistudio/CODING_AGENT_BOOTSTRAP_PROMPT_12974095.md`). None of these exist on `origin/main`; all remain untouched and unstaged. **Owner checkpoint:** choose whether to discard them or align/adopt them during `P1-01`.

## Pending Owner Decisions (Non-Destructive / Governance)

3. **`study_buddy_handover_pack.zip` Retention / Cleanup (Owner Decision Required):** Preserved intact at repository root (87,530 bytes) per Phase 0 constraint. **Owner checkpoint:** confirm whether to keep archived or delete in a follow-up commit *after* `phase/00-governance-bootstrap` merges into `main`.
4. **`main` Branch Protection Rules (Owner Action on GitHub):** Apply the recommended protection checklist in [`../plans/CURRENT_PHASE.md`](../plans/CURRENT_PHASE.md) on GitHub (`PR required`, `no force-push`, `conversation resolution`, and `required CI checks` once Phase 1 CI exists).

## Architecture & Technical Open Items (Appendix B)

5. **Five Phase 1-Blocking ADRs Pending (`P0-03`):** `ADR-0002` (deployment topology & server/client boundaries), `ADR-0003` (Firebase Auth server-side session verification), `ADR-0004` (Firestore collection/repository abstraction), `ADR-0005` (theme preference persistence/import/export), and `ADR-0006` (route bundle & lazy-loading boundaries) must be drafted and approved by the project owner before `P1-01`.
6. **Remaining 13 Appendix B ADRs:** Tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md) for Phases 2–18 (tenancy/role inheritance, parent/guardian consent & legal review, central entitlements, audit retention, storage signed URLs, external AI JSON schema registry, background jobs, calendar adapter, immutable assessment snapshots, search/discovery, payments/ledger, public APIs/OAuth, live learning).
7. **Framework & SDK Version Verification:** Exact dependency versions for Next.js, Tailwind CSS, Firebase SDKs, and testing tools must be verified against current official documentation during `P0-03` / `P1-01` rather than pinned speculatively in Phase 0.

## Application Defects

- None recorded; no Study Buddy application code has been implemented.
