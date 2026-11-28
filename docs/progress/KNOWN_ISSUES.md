# Known Issues and Open Items

**Project:** AI Study Buddy — Greenfield V1.0  
**Last Updated:** 28 November 2026

## Environment & Git Sync Blockers

1. **Unauthenticated Git Push in AI Studio Sandbox (`P0-01`):** The execution shell environment does not contain GitHub push credentials or a pre-bound AI Studio two-way GitHub sync token. Remote read access (`git ls-remote`, `git fetch`) succeeded against public `https://github.com/Thangboiahi/StudyBuddy.git`, and a clean local commit was prepared on branch `phase/00-governance-bootstrap`, but pushing to `origin` requires linking the repository in AI Studio's GitHub sync UI or pushing from an authenticated Antigravity / local Git environment.
2. **Pre-Existing AI Studio Starter Files in Build Sandbox:** The AI Studio Build workspace includes default Next.js 15 starter files (`app/`, `hooks/`, `lib/`, `package.json`, `next.config.ts`, `tsconfig.json`, `metadata.json`, `bun.lock`) and the attached bootstrap prompt asset (`public/assets/aistudio/CODING_AGENT_BOOTSTRAP_PROMPT_12974095.md`). None of these files exist on `origin/main`, and per Phase 0 out-of-scope rules they were left untouched and excluded from the `P0-01` governance commit. Reconcile workspace vs repository initialization in `P0-02` / `P1-01`.

## Pending Owner Decisions (Non-Destructive / Governance)

3. **`study_buddy_handover_pack.zip` Retention:** Preserved intact at repository root (87,530 bytes) per Phase 0 constraint. Owner decision required in `P0-02` on whether to keep it archived or delete it now that all canonical files are unpacked.
4. **Branch Protection Confirmation:** Confirm `main` branch protection rules and PR review workflow on GitHub (`P0-02`).

## Architecture & Technical Open Items (Appendix B)

5. **Five Phase 1-Blocking ADRs Pending (`P0-03`):** `ADR-0002` (deployment topology & server/client boundaries), `ADR-0003` (Firebase Auth server-side session verification), `ADR-0004` (Firestore collection/repository abstraction), `ADR-0005` (theme preference persistence/import/export), and `ADR-0006` (route bundle & lazy-loading boundaries) must be drafted and approved by the project owner before `P1-01`.
6. **Remaining 13 Appendix B ADRs:** Tracked in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md) for Phases 2–18 (tenancy/role inheritance, parent/guardian consent & legal review, central entitlements, audit retention, storage signed URLs, external AI JSON schema registry, background jobs, calendar adapter, immutable assessment snapshots, search/discovery, payments/ledger, public APIs/OAuth, live learning).
7. **Framework & SDK Version Verification:** Exact dependency versions for Next.js, Tailwind CSS, Firebase SDKs, and testing tools must be verified against current official documentation during `P0-03` / `P1-01` rather than pinned speculatively in Phase 0.

## Application Defects

- None recorded; no Study Buddy application code has been implemented.
