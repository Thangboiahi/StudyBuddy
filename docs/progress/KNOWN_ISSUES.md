# Known Issues and Open Items

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Last Updated:** 3 December 2026

## Environment & Git Sync Notes

1. **AI Studio GitHub UI Sync vs Container Shell Git (`P0-01`–`P19-03`):** `P0-01` and `P0-02` were verified pushed to remote `main @ b7240f0` (`a8f54d0` → `1d106dd` → `b7240f0`) via AI Studio's **Push Changes** UI workflow. The container shell itself has no Git credential helper or GitHub token, and in recycled sandbox environments `.git` may not be mounted into the container shell (`fatal: not a git repository`). Click **Push Changes** in the AI Studio GitHub sync UI to publish `P0-03`–`P19-03` on `phase/04-syllabus-and-resources` (or active branch) to GitHub.
2. **Container Shell `NODE_ENV=development` During Manual `npm run build`:** The AI Studio container shell exports `NODE_ENV=development` by default. Running bare `npm run build` inside that shell causes Next.js 15 to warn about non-standard `NODE_ENV` and fail prerendering `/_error`. Prefixing `NODE_ENV=production` (and in GitHub Actions CI where `NODE_ENV` is unset) resolves this warning.
3. **4 GB / 0-Swap Sandbox RAM Ceiling During Combined `next build` (`P15-02`–`P19-03`):** The AI Studio sandbox container allocates `4096 MB` RAM with `0` swap (~`973 MB` tmpfs `shared` + ~`932 MB` running `next dev` RSS). With `next dev` active, uncapped `npm run build` or concurrent `compile_applet` + `lint_applet` exceeds the cgroup ceiling during Next.js's `"Linting and checking validity of types ..."` worker pass. Running sequential `npm run lint` (`eslint .`), `npm run typecheck` (`tsc --noEmit`), `npm test`, and `NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS="--max-old-space-size=1024" npx next build --no-lint` (preserving full webpack compilation, Next type validation, static page generation, and standalone trace output) completes cleanly within memory limits.

## Owner Action Pending in GitHub Settings UI

4. **`main` Branch Protection Rules (Policy Approved — Pending GitHub Settings UI Toggle):** On `2026-11-28`, the project owner approved a PR-gated, no-force-push protection policy for `main`. With `.github/workflows/ci.yml` (`verify`) authored in `P1-01`, toggle branch protection and required CI status checks in GitHub Settings after syncing to GitHub, ensuring compatibility with AI Studio's GitHub UI sync workflow.

## Architecture, Legal & Technical Open Items (Phase 2+)

5. **Mandatory Pre-Release Legal & Child-Safety Gate (Class 12 & Below Supervision):** Per [`../architecture/IDENTITY_AND_AUTHORIZATION.md`](../architecture/IDENTITY_AND_AUTHORIZATION.md) and [`ADR-0008`](../architecture/adr/ADR-0008-parent-guardian-relationship-consent-and-age-access.md), jurisdiction-specific minor-consent and child-safety legal review is required before enabling parent/guardian supervision or minor accounts in production (`P2-06` feature flag disabled by default).
6. **Remaining Staged Appendix B ADRs:** `ADR-0002`–`ADR-0010` (`2026-11-28`), `ADR-0010`/`ADR-0017` (Commerce Ledger & Payment Gateway Boundary, `2026-12-02`), `ADR-0011`/`ADR-0012` (Developer API Auth, OAuth Scopes, Webhooks & Usage Metering, `2026-12-02`), `ADR-0012`/`ADR-0019` (Live Learning Provider Boundary & Access Gating, `2026-12-02`), and `ADR-0013` (Platform Operations Governance, Data Residency, Privacy Lifecycle & Fail-Closed Release Readiness, `2026-12-02`) are `ACCEPTED`, while any remaining optional Appendix B ADRs remain `STAGED` in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
7. **Live Firebase Project Credentials (Optional Local Runtime Configuration):** `firebase` and `firebase-admin` SDKs are installed and wired fail-closed (`P2-02`). Until `NEXT_PUBLIC_FIREBASE_*` and `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` are supplied via `set_up_firebase` / environment variables, `/auth/sign-in` displays a clean unconfigured state and server guards deny all protected workspaces (`503 AUTH_NOT_CONFIGURED` on `/api/auth/session` `POST`).
8. **Live Payment Gateway Credentials & Compliance Readiness (`ADR-0010`):** `UnconfiguredPaymentGatewayAdapter` fails closed (`503 PAYMENT_GATEWAY_NOT_CONFIGURED`) until production payment gateway adapters, merchant payout KYC verification, and webhook signature secrets are configured.
9. **Live Video/Meeting Provider Credentials & Readiness (`ADR-0012`):** `UnconfiguredLiveProviderAdapter` fails closed (`LIVE_PROVIDER_NOT_CONFIGURED`) on `provider_managed` sessions until an approved external meeting provider adapter (LiveKit, Zoom, Google Meet, or Jitsi) and credentials are configured; `external_https_link` sessions remain strictly validated via HTTPS/SSRF guards.
10. **Production Platform Operator Identity Provisioning (`ADR-0013`):** `PLATFORM_OPERATOR_USER_IDS` defaults to empty in `.env.example` so `isPlatformOperator()` fails closed for all users until explicit operator Firebase UIDs are provisioned in production secret management.

## Resolved Items (`2026-11-28`)

- **Phase 2 ADRs (`ADR-0007`–`ADR-0010`) & Phase 1 Exit Approval (`P2-02`):** **RESOLVED** — Explicitly approved by the project owner on `2026-11-28`; `ADR-0007`–`ADR-0010` transitioned to `ACCEPTED` and Phase 1 marked `COMPLETE`.
- **Pre-Existing AI Studio Starter Files (`P1-01`):** **RESOLVED** — Removed/replaced `app/`, `hooks/`, `lib/`, `.eslintrc.json`, and starter `package.json` with the clean `src/` + `tests/` modular monolith scaffold; added `metadata.json`, `bun.lock`, `public/assets/aistudio/`, and `next-env.d.ts` to `.gitignore`.
- **Phase 1 Framework & Toolchain Version Verification (`P1-01`):** **RESOLVED** — Verified live versions (`Node 22.23.5`, `Next.js 15.5.29`, `React 19.3.1`, `TypeScript 5.9.3`, `Tailwind CSS 4.1.11`, `ESLint 9.39.1`, `Vitest 5.1.2`, `Zod 4.6.7`, `server-only 0.0.1`) and documented in [`../architecture/TECHNICAL_ARCHITECTURE.md`](../architecture/TECHNICAL_ARCHITECTURE.md).
- **Five Phase 1-Blocking ADRs (`ADR-0002`–`ADR-0006`, `P0-05`):** **RESOLVED** — Explicitly approved by the project owner on `2026-11-28` and transitioned to `ACCEPTED`.
- **`study_buddy_handover_pack.zip` Retention / Cleanup (`P0-05`):** **RESOLVED** — Removed cleanly via `git rm study_buddy_handover_pack.zip`.

## Application Defects

- None recorded; `P19-03` ESLint (`npm run lint`), strict type-check (`npm run typecheck`), unit, API & SSR resilience tests (`29` test files, `366/366` passing; `13/13` in `tests/unit/platform-ops.test.ts`, `21/21` in `tests/unit/learner-workspace.test.ts`), route path sanity check, zero-hex scan, zero client `@/server/` import check, `87`-file Markdown link check, secret scan, and memory-capped production standalone build (`npx next build --no-lint` with `--max-old-space-size=1024`, `47/47` static pages in `15.5s`) all pass. Note: headless browser visual rendering (Playwright) is not installed in the container, and live production launch remains fail-closed `NO_GO` until external gates in [`PLATFORM_RELEASE_READINESS_SIGN_OFF.md`](PLATFORM_RELEASE_READINESS_SIGN_OFF.md) are provisioned and verified.

