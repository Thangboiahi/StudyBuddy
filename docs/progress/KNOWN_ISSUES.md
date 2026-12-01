# Known Issues and Open Items

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Last Updated:** 28 November 2026

## Environment & Git Sync Notes

1. **AI Studio GitHub UI Sync vs Container Shell Git (`P0-01`–`P3-02`):** `P0-01` and `P0-02` were verified pushed to remote `main @ b7240f0` (`a8f54d0` → `1d106dd` → `b7240f0`) via AI Studio's **Push Changes** UI workflow. However, the container shell itself has no Git credential helper, SSH key, or `GITHUB_TOKEN`, so shell `git push` / `git fetch` fail (`fatal: could not read Username for 'https://github.com': terminal prompts disabled`). Click **Push Changes** in the AI Studio GitHub sync UI to publish `P0-03`–`P3-02` on `phase/03-learner-workspace` to GitHub.
2. **Container Shell `NODE_ENV=development` During Manual `npm run build`:** The AI Studio container shell exports `NODE_ENV=development` by default. Running bare `npm run build` inside that shell causes Next.js 15 to warn about non-standard `NODE_ENV` and fail prerendering `/_error`. Prefixing `NODE_ENV=production npm run build` (as well as AI Studio's `compile_applet` tool and GitHub Actions CI where `NODE_ENV` is unset) passes cleanly.

## Owner Action Pending in GitHub Settings UI

3. **`main` Branch Protection Rules (Policy Approved — Pending GitHub Settings UI Toggle):** On `2026-11-28`, the project owner approved a PR-gated, no-force-push protection policy for `main`. With `.github/workflows/ci.yml` (`verify`) authored in `P1-01`, toggle branch protection and required CI status checks in GitHub Settings after syncing to GitHub, ensuring compatibility with AI Studio's GitHub UI sync workflow.

## Architecture, Legal & Technical Open Items (Phase 2+)

4. **Mandatory Pre-Release Legal & Child-Safety Gate (Class 12 & Below Supervision):** Per [`../architecture/IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md) and [`ADR-0008`](../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md), jurisdiction-specific minor-consent and child-safety legal review is required before enabling parent/guardian supervision or minor accounts in production (`P2-06` feature flag disabled by default).
5. **Remaining 9 Appendix B ADRs:** `ADR-0002`–`ADR-0010` are `ACCEPTED` (`2026-11-28`), while the remaining 9 Appendix B ADRs (`ADR-0011`–`ADR-0019`) remain `STAGED` for Phases 4–18 in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
6. **Live Firebase Project Credentials (Optional Local Runtime Configuration):** `firebase` and `firebase-admin` SDKs are installed and wired fail-closed (`P2-02`). Until `NEXT_PUBLIC_FIREBASE_*` and `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` are supplied via `set_up_firebase` / environment variables, `/auth/sign-in` displays a clean unconfigured state and server guards deny all protected workspaces (`503 AUTH_NOT_CONFIGURED` on `/api/auth/session` `POST`).

## Resolved Items (`2026-11-28`)

- **Phase 2 ADRs (`ADR-0007`–`ADR-0010`) & Phase 1 Exit Approval (`P2-02`):** **RESOLVED** — Explicitly approved by the project owner on `2026-11-28`; `ADR-0007`–`ADR-0010` transitioned to `ACCEPTED` and Phase 1 marked `COMPLETE`.
- **Pre-Existing AI Studio Starter Files (`P1-01`):** **RESOLVED** — Removed/replaced `app/`, `hooks/`, `lib/`, `.eslintrc.json`, and starter `package.json` with the clean `src/` + `tests/` modular monolith scaffold; added `metadata.json`, `bun.lock`, `public/assets/aistudio/`, and `next-env.d.ts` to `.gitignore`.
- **Phase 1 Framework & Toolchain Version Verification (`P1-01`):** **RESOLVED** — Verified live versions (`Node 22.23.5`, `Next.js 15.5.29`, `React 19.3.1`, `TypeScript 5.9.3`, `Tailwind CSS 4.1.11`, `ESLint 9.39.1`, `Vitest 5.1.2`, `Zod 4.6.7`, `server-only 0.0.1`) and documented in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
- **Five Phase 1-Blocking ADRs (`ADR-0002`–`ADR-0006`, `P0-05`):** **RESOLVED** — Explicitly approved by the project owner on `2026-11-28` and transitioned to `ACCEPTED`.
- **`study_buddy_handover_pack.zip` Retention / Cleanup (`P0-05`):** **RESOLVED** — Removed cleanly via `git rm study_buddy_handover_pack.zip`.

## Application Defects

- None recorded; `P3-02` lint, strict type-check, unit & API integration tests, zero-hex scan, and production standalone build all pass. Note: headless browser visual rendering (Playwright) is not installed in the container.

