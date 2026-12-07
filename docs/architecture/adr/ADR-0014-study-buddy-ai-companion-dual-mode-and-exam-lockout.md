# ADR-0014 — Study Buddy AI Companion: Dual-Mode Architecture, Active Exam Lockout & Fail-Closed Tutor Boundary

- **Status:** Accepted
- **Date:** 2026-12-07
- **Phase / Task:** Phase 24 (`P24-01`)
- **Authoritative References:** `docs/product/MASTER_BLUEPRINT.md` (§13, §14, §19, §20), `docs/architecture/DATA_MODEL.md` (§1, §3), `docs/architecture/adr/ADR-0009-central-entitlement-evaluation-contract.md`, `docs/architecture/adr/ADR-0010-audit-log-retention-and-pii-redaction.md`, `src/server/companion/types.ts`, `src/server/companion/companion-service.ts`, `src/server/companion/companion-provider.ts`

---

## 1. Context & Problem Statement

Study Buddy is a universal learning workspace serving independent learners, students, teachers, guardians, creators, developers, and platform operators. Learners frequently benefit from two complementary AI workflows:

1. **Zero-Credit External-AI Copilot (`creditsConsumed: 0`)**: Learners who use external AI subscriptions or tools (ChatGPT, Claude, Gemini web) should be able to generate context-grounded, schema-compliant structured prompts (using their own active syllabus, today's plan tasks, weak topics, and Error Notebook entries) without ever consuming Study Buddy AI credits or accepting integrated AI inference billing.
2. **Optional Integrated AI Tutor (Consent-Gated & Metered)**: Learners who opt into integrated tutoring inside Study Buddy need doubt explanations, weak-topic drills, and non-destructive study-plan adjustment suggestions grounded in their personal records — without requiring external SDK dependencies and without leaking answer keys or silently rewriting their schedules.

These workflows introduce four strict security, academic integrity, and privacy invariants:

- **Exam Integrity Lockout:** When a learner has an active `in_progress` graded `"examination"` attempt, the AI Companion MUST be blocked server-side (`423 EXAM_LOCKOUT_ACTIVE`) across BOTH Integrated Tutor and External-AI Copilot endpoints, while allowing `"practice"` and `"revision"` modes to remain unlocked.
- **Zero Silent Schedule Overwrites:** Companion plan-adjustment recommendations MUST remain explicit preview proposals (`requiresApproval: true`) that direct learners to `/app/planner` and NEVER silently mutate `PersonalPlanInstance.items`.
- **Strict Credit, Consent & Provider Isolation:** Integrated AI Tutor mode MUST require explicit `integratedAiAccepted === true` (`403 AI_CONSENT_REQUIRED`), enforce per-user monthly quota limits (`429 AI_QUOTA_EXCEEDED`), evaluate `GEMINI_API_KEY` lazily at call time, and fail closed (`503 AI_PROVIDER_NOT_CONFIGURED`) when unconfigured in non-demo environments. External-AI Copilot mode MUST consume `0` credits and NEVER require integrated AI consent.
- **Strict Personal Ownership & Guardian Privacy Isolation:** Companion context and history MUST read strictly `ownerUserId === session.userId`. A `guardian_observer` MUST receive zero private personal notes, personal study plans, or Error Notebook entries belonging to a supervised learner.

---

## 2. Decision

### 2.1 Dual-Mode Companion Separation & API Surface

- Implement a `server-only` companion domain module (`src/server/companion/`) exposed strictly through authenticated, CSRF/origin-protected, `.strict()` Zod-validated API routes returning `Cache-Control: no-store`:
  - `GET /api/workspace/companion/context` — returns `CompanionContextSnapshot` (including `examLockout`) and the authenticated user's own `CompanionMessageRecord[]` list.
  - `POST /api/workspace/companion/context` — handles explicit consent updates (`action: "update_consent"`) and owner-only history deletion (`action: "clear_history"`).
  - `POST /api/workspace/companion/copilot` — builds a context-grounded prompt (`creditsConsumed: 0`, `zeroCreditExternalAi: true`) reusing `buildExternalAiPrompt` (`src/server/prompt-studio/prompt-builder.ts`) and returning the destination `/app/imports` or `/app/question-bank` link without touching integrated AI quotas.
  - `POST /api/workspace/companion/chat` — executes Integrated Conversational Tutor mode, enforcing the mandatory gate order:
    1. `checkActiveExamLockout` -> `423 EXAM_LOCKOUT_ACTIVE`
    2. `integratedAiAccepted === true` -> `403 AI_CONSENT_REQUIRED`
    3. `quotaUsedThisPeriod < quotaMonthlyLimit` -> `429 AI_QUOTA_EXCEEDED`
    4. `provider.isConfigured()` -> `503 AI_PROVIDER_NOT_CONFIGURED`

### 2.2 Server-Authoritative Graded Exam Lockout

- `checkActiveExamLockout(userId)` queries `AttemptRepository.listAttempts({ ownerUserId: userId, mode: 'examination', status: 'in_progress' })` directly on the server.
- Only `mode === 'examination'` with `status === 'in_progress'` activates `examLockout.active === true`. Attempts in `'practice'`, `'revision'`, `'waiting_lobby'`, `'submitted'`, or `'auto_submitted_expired'` NEVER trigger lockout.
- Submitting or auto-expiring the graded attempt immediately lifts lockout on the next request.
- Blocked companion attempts emit a redacted `'companion.lockout.blocked'` audit event without leaking unreleased test answers or rubrics.

### 2.3 Dependency-Free Provider Adapter & Lazy Fail-Closed Configuration

- `CompanionProviderAdapter` (`src/server/companion/companion-provider.ts`) decouples tutoring logic from transport:
  - `DemoCompanionProvider` serves deterministic, context-grounded tutoring in Demo Mode (`isDemoModeEnabled()`).
  - `GeminiRestCompanionProvider` reads `process.env.GEMINI_API_KEY` and `process.env.STUDY_BUDDY_GEMINI_MODEL` (default `'gemini-2.5-flash'`) **lazily at call time**, treats `.env.example` placeholder tokens as unconfigured, calls the Gemini Generative Language REST API over native `fetch` with `AbortSignal.timeout(15000)` and header `'x-goog-api-key'` (never query-string API keys), and maps network/HTTP/payload failures cleanly to `502 AI_PROVIDER_ERROR` without exposing credentials or upstream error payloads.
- Zero external AI SDK packages (`@google/genai`, etc.) are added.

### 2.4 Per-Owner Persistence & Redacted Audit Trail

- `FirestoreCompanionRepository` (`src/server/companion/firestore-companion-repository.ts`) reads Firebase configuration lazily and stores companion state under strict per-owner subcollections:
  - `users/{userId}/companionState/current`
  - `users/{userId}/companionMessages/{messageId}`
- All client writes remain blocked by default-deny `firestore.rules`.
- `AuditEventLogger` records `'companion.consent.updated'`, `'companion.copilot.generated'`, `'companion.chat.completed'`, and `'companion.lockout.blocked'` using metadata counts/booleans/IDs only (never raw chat text or learner notes).

---

## 3. Consequences & Trade-Offs

- **Positive:** Guarantees exam-runner integrity on the server regardless of UI state, keeps External-AI Copilot 100% free and decoupled from integrated AI billing/consent, protects guardian-supervised minors' private workspace boundaries, and keeps bundle size minimal with zero external AI SDK dependencies.
- **Trade-Off:** Live non-demo Integrated Tutor mode stays fail-closed (`503 AI_PROVIDER_NOT_CONFIGURED`) until an operator provisions `GEMINI_API_KEY` in server secrets; learners in unconfigured environments still have full access to Zero-Credit External-AI Copilot mode (unless locked by an active graded exam).
- **Follow-Up (`P24-02`):** Deliver the persistent docked/slide-over Study Buddy AI Companion UI drawer, mode switcher, live exam lockout banner, consent modal, and one-click Import Centre / Planner proposal handoffs with real-browser QA and Phase 24 acceptance audit.
