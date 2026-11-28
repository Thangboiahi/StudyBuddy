# Requirements Traceability Register (Greenfield V1.0 Baseline)

**Version:** 0.1.0  
**Baseline:** 28 November 2026  
**Authority:** [`MASTER_BLUEPRINT.md`](MASTER_BLUEPRINT.md)  
**Roadmap Reference:** [`../plans/MASTER_ROADMAP.md`](../plans/MASTER_ROADMAP.md)  
**Status Legend:**
- `SPECIFIED` — Canonical requirements/outlines or Phase 0 governance/architecture specs exist; **no application code implemented yet**.
- `NOT STARTED` — Roadmap module/capability not yet specified in a detailed module spec or implemented.
- *(Never mark unbuilt application features as complete.)*

---

## 1. Non-Negotiable Product Invariants (`REQ-INV-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-INV-01` | Universal learner platform first; independent use never requires institutional affiliation | §1, §3 #1–2 | Phase 2–3 | Architecture review, E2E independent-learner journey | `SPECIFIED` |
| `REQ-INV-02` | Single Universal Learner Account supports concurrent roles with workspace switching (no forced duplicate accounts) | §2.1–2.2, §3 #7 | Phase 2–3 | Integration tests for multi-role assignment & context switching | `SPECIFIED` |
| `REQ-INV-03` | Strict separation of personal (`users/{uid}`) and institutional (`tenants/{tenantId}`) data; joining never silently overwrites personal plans/preferences; leaving retains personal account/data | §3 #3–5, §21 | Phase 2, 6, 15 | Server permission-denial & membership-revocation integration tests | `SPECIFIED` |
| `REQ-INV-04` | Selective institutional distribution: authorised staff choose exact items and target learners/groups | §3 #6, §21 | Phase 15 | Tenant/distribution-grant unit & integration tests | `SPECIFIED` |
| `REQ-INV-05` | Scoped, consent-driven, age-appropriate parent/guardian supervision for Class 12 and below (with pre-release jurisdiction legal gate) | §2.3 | Phase 2 | Consent lifecycle tests, visibility-denial tests, legal review sign-off | `SPECIFIED` |
| `REQ-INV-06` | External AI Prompt Studio and JSON Import Centre operate as first-class workflows consuming zero Study Buddy AI credits | §3 #10, §19 | Phase 5 | Zero-AI-call unit tests, schema validation & draft-import tests | `SPECIFIED` |
| `REQ-INV-07` | Trust, provenance, licensing, verification status, and "no false certainty" labelling for AI/community/official content | §3 #11, #15, §20 | Phase 4–5, 8 | Schema validation tests & UI provenance assertions | `SPECIFIED` |
| `REQ-INV-08` | Data portability: users and institutions can export records they are entitled to access in documented formats | §3 #14, §46 | Phase 5, 15, 19 | Export contract tests & entitlement-boundary tests | `SPECIFIED` |

---

## 2. Experience, Design System & Accessibility (`REQ-UX-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-UX-01` | Fully responsive, compact, fluid UI across small/standard/large phones, tablets, compact laptops, and wide desktops in portrait & landscape + 200% zoom + safe areas + ~44–48 CSS px touch targets | §4, App A | Phase 1 (`P1-05`) | Appendix A viewport matrix QA + zero horizontal overflow checks | `SPECIFIED` |
| `REQ-UX-02` | Three-primary-colour design system (`Primary`, `Secondary`, `Accent`) strictly separated from neutral surface/text and semantic status tokens; zero hard-coded brand hexes in components | §5.1, §5.4 | Phase 1 (`P1-03`) | Token lint/static check + theme rendering tests | `SPECIFIED` |
| `REQ-UX-03` | Light, Dark, and System modes, 6 curated presets, custom 3-channel colour editor (HEX + visual picker), draft-before-apply, reset, and schema-validated JSON export/import | §5.2–5.3, App B #14 | Phase 1 (`P1-03`, `P1-04`), Phase 2–3 | Unit tests for HEX/schema validation, FOUC check, persistence tests | `SPECIFIED` |
| `REQ-UX-04` | WCAG 2.2 AA accessibility target including live contrast validation/warnings, non-colour status cues, keyboard operability, visible focus, and screen-reader announcements | §5.5, §9–10, App A | Phase 1 (`P1-03`, `P1-07`) | Automated contrast & axe/a11y tests + manual keyboard/SR QA | `SPECIFIED` |
| `REQ-UX-05` | Reusable branded SVG logo (static fallback + CSS-animated loading variant + `prefers-reduced-motion` mode) and 3-level loading/skeleton hierarchy (bootstrap, route, component) plus empty/error/denied/offline/retry states | §7–8, App A | Phase 1 (`P1-06`) | Component tests for reduced-motion, ARIA live regions & state coverage | `SPECIFIED` |
| `REQ-UX-06` | Cohesive custom-styled semantic overlays/controls (drawers, bottom sheets, modals with focus trap/restore, popovers, dropdowns, collapsibles, form controls) and native CSS-styled scrolling/sticky behaviour without disabling browser zoom | §9–10, App A | Phase 1 (`P1-07`) | Focus-trap/restoration tests + touch/wheel/keyboard scroll QA | `SPECIFIED` |
| `REQ-UX-07` | Public vs protected route-group isolation and on-demand workspace lazy loading, paired with server-side guards (explicitly never treating code splitting as security) | §11, App B #15 | Phase 1 (`P1-02`) | Next.js chunk inspection, ESLint boundary check, direct-URL guard tests | `SPECIFIED` |

---

## 3. Core Platform, Identity & Entitlements (`REQ-CORE-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-CORE-01` | Firebase Auth integration behind provider abstraction with HTTP-only server-verified session cookies and revocation checks on privileged mutations | §24, App B #2 | Phase 1 (`P1-02`), Phase 2 | Server session verification, revocation & open-redirect unit/integration tests | `SPECIFIED` |
| `REQ-CORE-02` | Universal account profile, concurrent role assignments, scoped memberships, and workspace context switcher | §2, §12.2 | Phase 2–3 | Role/scope integration tests & UI context-switch E2E | `SPECIFIED` |
| `REQ-CORE-03` | Universal learner shell and personal workspace dashboard usable standalone without institution membership | §12.1 | Phase 3 | Standalone learner E2E + responsive/a11y QA | `NOT STARTED` |
| `REQ-CORE-04` | Central Entitlement Management System enforcing consistent access grants across UI, APIs, downloads, media delivery, live classes, and background jobs (no implicit plan-to-paid-resource escalation) | §17, App B #7 | Phase 2, 13–14 | Entitlement contract & cross-surface denial tests | `SPECIFIED` |

---

## 4. Syllabus, Resource Library & Learning Planner (`REQ-PLAN-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-PLAN-01` | Flexible, versioned syllabus hierarchy with provenance, authority, and verification status | §13.3 | Phase 4 | Schema/versioning unit tests & permission checks | `NOT STARTED` |
| `REQ-PLAN-02` | Reusable Resource Library with media/file metadata, licensing, topic mapping, and server-authorised GCS signed URLs | §13.4, App B #8 | Phase 4 | Topic-mapping tests & signed-URL authorization tests | `NOT STARTED` |
| `REQ-PLAN-03` | Study Buddy Learning Planner (SBLP): manual/imported plans, personal derived instances (source updates never silently overwrite learner schedules), schedule CRUD & recurrence | §13.1–13.2, §13.5 | Phase 6 | Derived-instance isolation tests & schedule CRUD integration tests | `NOT STARTED` |
| `REQ-PLAN-04` | Progress coverage tracked separately from mastery, activity status, actual time, confidence, and internal reminders | §13.6 | Phase 6–7 | Domain logic unit tests & notification tests | `NOT STARTED` |
| `REQ-PLAN-05` | Internal calendar as source of truth + Google Calendar provider adapter with conflict/duplicate handling and sync audit | §13.5, §24, App B #10 | Phase 7 | Adapter contract tests & idempotent sync conflict tests | `NOT STARTED` |
| `REQ-PLAN-06` | Error Notebook and user-approved adaptive revision/workload balancing recommendations (no silent schedule rewrites) | §13.7 | Phase 7, 12 | Recommendation approval-gate tests & planner-assessment link tests | `NOT STARTED` |

---

## 5. Prompt Studio, JSON Import Centre & Optional AI (`REQ-PROMPT-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-PROMPT-01` | Prompt Studio task library, context forms, prompt copy/download, and printable/downloadable guidance with zero Study Buddy AI credit usage | §19.1–19.3, §19.7 | Phase 5 | Zero-inference assertion tests & prompt generation tests | `NOT STARTED` |
| `REQ-PROMPT-02` | Versioned JSON schema registry and Import Centre supporting paste/file/ZIP upload with syntax, schema, and business validation, field-level errors, human preview, and draft creation | §19.4–19.6, App B #11 | Phase 5 | Schema-validation matrix tests, malformed/oversized payload security tests | `NOT STARTED` |
| `REQ-PROMPT-03` | Optional, quota-controlled server-side Gemini AI assistance with clear provenance labelling and non-destructive suggestions | §20, §24 | Phase 5+, 11 | Server-only quota tests & provenance/non-overwrite checks | `NOT STARTED` |

---

## 6. Study Buddy Assessment Engine (`REQ-ASSESS-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-ASSESS-01` | Extensible Question Engine & permissioned Question Banks supporting rich-text/media, metadata, and versioning | §14.7–14.8 | Phase 8 | Question-type registry tests & bank permission tests | `NOT STARTED` |
| `REQ-ASSESS-02` | Test Builder with draft/publish workflow, configurable sections, access grants, and immutable published snapshots (questions, rules, marking schemes, rubrics) | §14.2–14.6, App B #6 | Phase 9 | Snapshot immutability tests (editing source bank never mutates published test) | `NOT STARTED` |
| `REQ-ASSESS-03` | Examination delivery (waiting lobby, server-authoritative timer, recovery, idempotent submission) plus practice and revision modes without unverified tamper-proof claims | §14.5, §14.9, §14.12 | Phase 10 | Idempotent submission, timer authority & network-recovery tests | `NOT STARTED` |
| `REQ-ASSESS-04` | Deterministic, optional AI-assisted, and manual evaluation preserving original responses, AI suggestions, and human corrections independently (AI never silently overwrites human marks) | §14.10 | Phase 11 | Evaluation audit-trail & non-overwrite integration tests | `NOT STARTED` |
| `REQ-ASSESS-05` | Release-policy-gated results, rankings (first eligible attempt governing official rankings while later attempts remain personal practice), and analytics | §14.11–14.12 | Phase 11 | Release-policy denial tests & official-vs-practice ranking tests | `NOT STARTED` |

---

## 7. Academic Assignments, Marketplace, Institutions, APIs & Live Learning (`REQ-ASSIGN-*`, `REQ-MKT-*`, `REQ-INST-*`, `REQ-DEV-*`, `REQ-LIVE-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-ASSIGN-01` | Academic Assignment Engine: creation, selective institutional distribution, submission collection, flexible evaluation, and permitted feedback release | §15 | Phase 15 | Tenant-isolated assignment lifecycle integration tests | `NOT STARTED` |
| `REQ-MKT-01` | Community sharing, discovery, creator workspace controls, provenance/licensing, and entitlement-gated marketplace listings | §16, App B #16 | Phase 13 | Discovery/entitlement access & creator permission tests | `NOT STARTED` |
| `REQ-MKT-02` | Commerce, subscriptions, creator monetisation, idempotent purchase workflows, and append-only financial ledger (payment gateway staged after core stability) | §23, App B #17 | Phase 14 | Idempotent ledger transaction & webhook signature tests | `NOT STARTED` |
| `REQ-INST-01` | Institutional multi-tenant platform with strict tenant separation, roster/role management, selective distribution, and DD-oodle/coaching SSO & modular integration | §21 | Phase 15, 17 | Cross-tenant isolation & SSO account-linking tests | `NOT STARTED` |
| `REQ-DEV-01` | Developer portal and versioned public OpenAPI contracts with OAuth scopes, signed webhooks, rate limiting, and usage metering | §22, App B #12 | Phase 16 | OpenAPI schema validation, OAuth scope-denial & webhook signature tests | `NOT STARTED` |
| `REQ-LIVE-01` | Live learning rollout: scheduled sessions with external meeting provider adapter first; native virtual classroom deferred until justified | §18, App B #18 | Phase 18 | Provider adapter & recording/transcript permission tests | `NOT STARTED` |

---

## 8. Security, Architecture, Reliability & Governance (`REQ-SEC-*`)

| Req ID | Requirement Summary | Blueprint Ref | Target Phase | Verification Method | Status |
|---|---|---|---|---|---|
| `REQ-SEC-01` | Modular monolith architecture on Google-centric baseline (Next.js App Router, TypeScript, Tailwind, Firebase Auth, Firestore behind repository abstractions, Cloud Run, GCS, FCM) | §24–25, App B #1, #5 | Phase 0–1 | ADR sign-off (`ADR-0002`, `ADR-0004`) + boundary lint/build checks | `SPECIFIED` |
| `REQ-SEC-02` | Server-authoritative transactions, idempotency keys, immutable snapshots, append-only audit logs, and default-deny client Firestore rules | §26, §28, App B #5, #13 | Phase 1–2+ | Transaction/idempotency unit tests & Firestore rules verification | `SPECIFIED` |
| `REQ-SEC-03` | Secret hygiene (managed secret storage, `.env.example` placeholders only, zero committed credentials), upload validation/scanning, CSRF protection, and API rate limiting | §28, App B #8 | Phase 0–2+ | Staged secret scan, upload fuzz/validation & CSRF/rate-limit tests | `SPECIFIED` |
| `REQ-SEC-04` | Async background processing with retries, deduplication, and dead-letter handling (adopted only when required) | §27, App B #9 | Phase 5–7 | Idempotent consumer & DLQ integration tests | `NOT STARTED` |
| `REQ-SEC-05` | Observability (structured logs with PII redaction, metrics, error reporting), separate dev/staging/prod projects, and backup/restore/deletion lifecycle before production data | §28, §44–46 | Phase 1+, Pre-Prod | Log-redaction tests, environment config audit & restore drill | `SPECIFIED` |
| `REQ-SEC-06` | Repository governance: canonical Blueprint, ADRs, roadmap, progress registers, test evidence, changelogs, PR/issue templates, and verified milestone commits | §31–34, App A | Phase 0 (ongoing) | Link integrity checks, PR/CI gates, milestone audit | `SPECIFIED` |
