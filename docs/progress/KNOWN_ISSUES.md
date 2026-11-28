# Known Issues and Open Items

**Project:** AI Study Buddy — Greenfield V1.0  
**Last Updated:** 28 November 2026

## Environment & Git Sync Notes

1. **AI Studio GitHub UI Sync vs Container Shell Git (`P0-01`–`P2-01`):** `P0-01` and `P0-02` were verified pushed to remote `main @ b7240f0` (`a8f54d0` → `1d106dd` → `b7240f0`) via AI Studio's **Push Changes** UI workflow. However, the container shell itself has no Git credential helper, SSH key, or `GITHUB_TOKEN`, so shell `git push` / `git fetch` fail (`fatal: could not read Username for 'https://github.com': terminal prompts disabled`). Click **Push Changes** in the AI Studio GitHub sync UI to publish `P0-03` (`b20f67e`), `P0-04` (`5bfc816`), `P0-05` (`40eb3eb`), `P1-01` (`bb92f63`), `P1-02` (`e9abcc7`), `P1-03` (`f2d12f7`), `P1-04` (`fb369c0`), `P1-05` (`0ed1adc` on `phase/01-foundation`), and `P2-01` (`phase/02-identity-and-security`) to GitHub.
2. **Container Shell `NODE_ENV=development` During Manual `npm run build`:** The AI Studio container shell exports `NODE_ENV=development` by default. Running bare `npm run build` inside that shell causes Next.js 15 to warn about non-standard `NODE_ENV` and fail prerendering `/_error`. Prefixing `NODE_ENV=production npm run build` (as well as AI Studio's `compile_applet` tool and GitHub Actions CI where `NODE_ENV` is unset) passes cleanly.

## Owner Action Pending in GitHub Settings UI

3. **`main` Branch Protection Rules (Policy Approved — Pending GitHub Settings UI Toggle):** On `2026-11-28`, the project owner approved a PR-gated, no-force-push protection policy for `main`. With `.github/workflows/ci.yml` (`verify`) authored in `P1-01`, toggle branch protection and required CI status checks in GitHub Settings after syncing to GitHub, ensuring compatibility with AI Studio's GitHub UI sync workflow.

## Architecture, Legal & Technical Open Items (Phase 1+)

4. **Mandatory Pre-Release Legal & Child-Safety Gate (Class 12 & Below Supervision):** Per [`../architecture/IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md), jurisdiction-specific minor-consent and child-safety legal review is required before enabling parent/guardian supervision or minor accounts in production (staged in Phase 2 `ADR-0008`).
5. **Phase 2 Proposed ADRs & Remaining 9 Appendix B ADRs:** `ADR-0007`–`ADR-0010` are currently `PROPOSED — Awaiting Project Owner Approval` (`P2-01`), and the remaining 9 Appendix B ADRs (`ADR-0011`–`ADR-0019`) remain `STAGED` for Phases 4–18 in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
6. **Phase 2+ Cloud SDK Version Verification:** Firebase Admin/Client SDK and GCS/FCM package versions will be verified against official documentation when Phase 2+ provisioning begins.

## Resolved Items (`2026-11-28`)

- **Pre-Existing AI Studio Starter Files (`P1-01`):** **RESOLVED** — Removed/replaced `app/`, `hooks/`, `lib/`, `.eslintrc.json`, and starter `package.json` with the clean `src/` + `tests/` modular monolith scaffold; added `metadata.json`, `bun.lock`, `public/assets/aistudio/`, and `next-env.d.ts` to `.gitignore`.
- **Phase 1 Framework & Toolchain Version Verification (`P1-01`):** **RESOLVED** — Verified live versions (`Node 22.23.5`, `Next.js 15.5.29`, `React 19.3.1`, `TypeScript 5.9.3`, `Tailwind CSS 4.1.11`, `ESLint 9.39.1`, `Vitest 5.1.2`, `Zod 4.6.7`, `server-only 0.0.1`) and documented in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
- **Five Phase 1-Blocking ADRs (`ADR-0002`–`ADR-0006`, `P0-05`):** **RESOLVED** — Explicitly approved by the project owner on `2026-11-28` and transitioned to `ACCEPTED`.
- **`study_buddy_handover_pack.zip` Retention / Cleanup (`P0-05`):** **RESOLVED** — Removed cleanly via `git rm study_buddy_handover_pack.zip`.

## Application Defects

- None recorded; `P1-05` lint, strict type-check, 58 unit & Appendix A audit tests, zero-hex scan, and production standalone build all pass. Note: headless browser visual rendering (Playwright) is not installed in the container, so interactive responsive/keyboard/reduced-motion checks are marked `PENDING MANUAL PREVIEW SPOT-CHECK` in [`PHASE_01_ACCEPTANCE_AUDIT.md`](PHASE_01_ACCEPTANCE_AUDIT.md) for the owner's 3-minute AI Studio Preview walkthrough.
