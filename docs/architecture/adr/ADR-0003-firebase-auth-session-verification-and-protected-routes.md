# ADR-0003 — Firebase Auth Session Verification and Protected Route Implementation

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 0 / `P0-03` (blocks Phase 1 `P1-02`, Phase 2 identity foundation)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§2–§3, §11, §24, §28, Appendix B #2); `docs/architecture/TECHNICAL_ARCHITECTURE.md`

## Context

Study Buddy requires a single Universal Learner Account capable of holding concurrent roles (Learner, Parent/Guardian, Creator, Teacher, Institution Admin, Developer, Platform Admin) while strictly isolating personal vs institutional data and protecting direct URL loads, refreshes, Server Actions, APIs, and file access. We must define how Firebase Authentication sessions are verified server-side and how protected routes fail closed.

## Decision Drivers

- **Universal identity with concurrent roles (Blueprint §2.1–§2.2):** Authentication proves *who* the person is; active workspace context, roles, memberships, and entitlements must be resolved server-side per request rather than trusting client-supplied role headers or claims.
- **Protected direct URLs & refreshes (Blueprint §11.2–§11.3):** Direct navigation or page reload to a protected route must return a safe redirect, loading, or permission-denied response without leaking protected markup or data.
- **Code splitting is not security (Blueprint §11.2):** Middleware/UI guards are UX helpers only; every protected Server Component, Server Action, Route Handler, and storage-URL endpoint must verify identity and authorization server-side.
- **Provider abstraction (Blueprint §24):** Encapsulate Firebase Auth behind an application auth port so future SSO/federation (e.g., Phase 17 DD-oodle/institutional SSO) integrates cleanly.

## Options Considered

### Option A — Server-Verified HTTP-Only Firebase Session Cookies + Server Guard Layer (Recommended)
After client-side Firebase Auth sign-in, the browser submits the fresh Firebase ID token to a CSRF-protected `POST /api/auth/session` endpoint. The server verifies the ID token via Firebase Admin SDK and issues an `HttpOnly`, `Secure`, `SameSite=Lax` Firebase session cookie (`__session`) with bounded lifetime. Protected RSC layouts/pages, Server Actions, and Route Handlers invoke a centralized server-only guard (`requireAuth()` / `requireWorkspaceAccess()`) that verifies the session cookie via Firebase Admin SDK (`verifySessionCookie`), checks revocation on sensitive mutations, and loads authoritative roles/memberships/entitlements from server stores.

- **Advantages:**
  - Works seamlessly with Next.js App Router SSR/RSC, direct URL access, and hard page refreshes with zero unauthenticated content flash.
  - Protects session material from XSS theft (`HttpOnly` cookie inaccessible to `document.cookie`).
  - Centralises authentication, workspace-context resolution, and open-redirect sanitization in one auditable server guard module.
  - Supports immediate server-side session revocation (`revokeRefreshTokens` + `checkRevoked: true` on high-risk operations).
- **Disadvantages:**
  - Requires explicit session-exchange/logout endpoints and CSRF origin verification on cookie-authenticated mutations.
  - Requires careful cookie domain/Secure flags across local dev (`http://localhost`) vs staging/production HTTPS.
- **Operational/cost/security implications:** Strongest security posture for SSR Next.js + Firebase Auth; minimal extra latency (Firebase Admin public-key signature verification is cached locally in-process; revocation checks invoked selectively on privileged mutations).

### Option B — Client-Side Bearer ID Tokens Only (No Server Session Cookie)
Keep Firebase Auth purely in client memory/IndexedDB and attach `Authorization: Bearer <idToken>` only to client `fetch()` calls.

- **Advantages:**
  - No session cookie endpoint or cookie-based CSRF handling.
- **Disadvantages:**
  - Server Components cannot authenticate the user on initial page load or refresh, forcing every protected page into client-only shells or risking hydration flicker and delayed permission-denied states.
  - Weakens SSR performance and complicates clean server-side protected route isolation (`ADR-0006`).
- **Operational/cost/security implications:** Poor fit for App Router SSR/RSC security model; higher risk of accidental unauthenticated data-fetch patterns.

### Option C — Custom Self-Managed Auth & JWT System Instead of Firebase Auth
Build custom password hashing, MFA, email verification, and JWT issuance backed by Firestore.

- **Advantages:**
  - Complete control over token schema without third-party auth vendor coupling.
- **Disadvantages:**
  - Contradicts Blueprint §24 preferred Firebase Auth baseline; introduces high security maintenance burden (password resets, brute-force protection, account takeover defences, MFA) before core learning features exist.
- **Operational/cost/security implications:** Unacceptable security risk and schedule drag for Phase 1–2.

## Recommended Decision

Adopt **Option A — Server-Verified HTTP-Only Firebase Session Cookies + Centralized Server Guard Layer**, implemented behind an `AuthSessionPort` abstraction:

1. **Two-tier route protection (defence in depth):**
   - *Outer UX layer (optional lightweight edge check):* Checks cookie presence only to fast-redirect obvious anonymous requests from protected paths to `/sign-in?next=<sanitizedPath>`. **Never treated as an authorization check.**
   - *Authoritative server guard (`requireAuth`, `requireWorkspacePermission`):* Invoked inside every protected RSC layout/page, Server Action, and `/api/*` Route Handler. Verifies `__session` cryptographically via Firebase Admin SDK and resolves roles/memberships/entitlements from server repositories (`ADR-0004`).
2. **Untrusted client claims rule:** Custom claims in tokens may act only as non-authoritative hints or fast-path metadata; all tenant memberships, institution roles, parent/guardian consent scopes, and entitlements are verified server-side against authoritative records, with `checkRevoked: true` on sensitive mutations (role/tenant changes, security settings, test publication, billing, exports).
3. **Open-redirect & CSRF safeguards:**
   - Validate all `next` / return-URL parameters server-side (must start with a single `/`, reject `//`, `http:`, `https:`, backslash tricks, and control characters; fall back to `/app`).
   - Enforce `SameSite=Lax` + Origin/Host verification on cookie-authenticated state-changing endpoints.
4. **Phase 1 boundary stub:** In `P1-02`, implement the `AuthSessionPort` interface, fail-closed `requireAuth()` guard, safe redirect sanitizer, and route-level `denied`/`error` states; wire live Firebase Auth credentials and sign-in flows in Phase 2.

## Security, Privacy, and Data-Boundary Implications

- Unauthenticated or unauthorised requests to protected URLs return HTTP 307/401/403 with zero protected user/institutional fields in HTML, RSC payload, or JSON body.
- Audit logs record sign-in, sign-out, session revocation, workspace-context escalation, and permission-denied events with redacted identifiers (never logging raw tokens or session cookies).
- Leaving an institution revokes only institutional membership/permissions; the learner's Universal Account session and personal data remain intact.

## Consequences

- **Positive:** Clean SSR/RSC support, XSS-resilient session storage, fail-closed direct URL protection, and reusable guard contracts for Phase 2–16.
- **Negative / trade-offs:** Requires testing cookie behavior in local dev vs HTTPS staging and enforcing CSRF checks on mutating API routes.
- **Follow-up work:** Implement guard interfaces & redirect sanitization tests in `P1-02`; wire Firebase Auth provider & session endpoints in Phase 2; define tenant role inheritance and parent/guardian consent scopes in `ADR-0007` and `ADR-0008`.

## Owner Sign-Off Checklist

- [x] Approve **Option A** (HTTP-only server-verified Firebase session cookies + fail-closed server guard layer).
- [x] Approve fail-closed Phase 1 guard stub in `P1-02` ahead of Phase 2 Firebase Auth wiring.
- [x] Confirm session lifetime policy (e.g., standard sliding/bounded window with revocation checks on privileged actions) prior to Phase 2.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P0-05`)
- **Implementation milestone:** `P1-02` (guard interface & fail-closed boundaries), Phase 2 (live Firebase Auth wiring)
- **Verification/evidence:** `P1-02` unit tests for open-redirect sanitization and fail-closed route guard in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P0-03` | Coding Agent (`P0-03`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P0-05` | Project Owner / Coding Agent (`P0-05`) |
