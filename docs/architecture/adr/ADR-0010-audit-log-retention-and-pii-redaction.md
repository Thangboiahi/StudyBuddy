# ADR-0010 — Audit Log Retention and Sensitive-Data Redaction Policy (Appendix B #13)

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 2 / `P2-01` (blocks `P2-05`, Phase 2+ security & compliance logging)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§26, §28, §45–§46, Appendix B #13); `docs/product/REQUIREMENTS_REGISTER.md` (`REQ-SEC-02`, `REQ-SEC-05`); [`../IDENTITY_AND_AUTHORIZATION.md`](../IDENTITY_AND_AUTHORIZATION.md); [`../DATA_MODEL.md`](../DATA_MODEL.md)

## Context

Study Buddy requires verifiable audit trails for authentication events, role and membership changes, guardian consent transitions, entitlement grants/revocations, assessment publication, result/mark overrides, permission denials, and financial actions. At the same time, Master Blueprint §28 and §45–§46 forbid logging credentials, tokens, raw assessment answers, private learner notes, or unredacted personal data into immutable telemetry or audit records. Phase 2 (`P2-05`) implements the append-only audit logger and needs an approved schema, redaction pipeline, and retention baseline.

## Decision Drivers

- **Tamper-resistant accountability (`REQ-SEC-02`, Blueprint §26):** Security-critical state changes and access denials must persist as immutable, append-only audit records.
- **Privacy & secret hygiene (`REQ-SEC-05`, Blueprint §28):** Audit payloads and application logs must never capture passwords, session cookies, tokens, API keys, raw user answers, private notes, or arbitrary PII.
- **Operability & cost control:** Operational audit logs must stay queryable by tenant, actor, resource, and `requestId` without unbounded Firestore storage growth.
- **Jurisdiction honesty:** Final statutory retention windows (minor consent, financial/tax, institutional compliance) must be confirmed with legal review prior to production launch rather than fabricated.

## Options Considered

### Option A — Unstructured `console.log` Text Output Only
Write free-form `console.log` lines to stdout/Cloud Logging without a structured `auditEvents` store or formal redaction pipeline.

- **Advantages:**
  - Zero database writes or schema maintenance.
- **Disadvantages:**
  - Unqueryable from admin/institution audit workflows, easy for developers to accidentally log tokens/PII, and lacks an application-level append-only compliance ledger.
- **Operational/cost/security implications:** Fails Blueprint §26 & §28 auditability requirements. **Rejected.**

### Option B — Full Raw Before/After Document Snapshots Inside `auditEvents`
Serialize complete before/after Firestore documents directly into immutable `auditEvents` entries on every mutation.

- **Advantages:**
  - Captures complete historical field diffs automatically.
- **Disadvantages:**
  - Copies PII (emails, names), private learner notes, and assessment responses into immutable append-only logs, creating severe GDPR/deletion and privacy liabilities and inflating storage costs.
- **Operational/cost/security implications:** High privacy/deletion risk and high Firestore write/storage cost. **Rejected.**

### Option C — Structured Append-Only `auditEvents/{eventId}` with Strict Allow-Listed Metadata, Automated Server-Side Redaction Pipeline, and Tiered Retention (Recommended)
Store typed `AuditEvent` records under `auditEvents/{eventId}` through an append-only server repository with strict allow-listed scalar/ID metadata passed through a mandatory `redactAuditMetadata()` sanitizer, backed by tiered retention and archival rules.

- **Advantages:**
  - Tamper-resistant append-only auditability (no `update()` or `delete()` repository methods; default-deny client rules).
  - Prevents secret/PII leakage structurally via both allow-listed metadata and automated sensitive-key stripping.
  - Keeps Firestore operational costs predictable via bounded field sizes and tiered cold archival later.
- **Disadvantages:**
  - Historical diffs capture structured summaries/reason codes rather than full raw text payloads (intended for privacy).
- **Operational/cost/security implications:** Low storage per event; zero secret/raw-note leakage; cleanly supports GCS/BigQuery archival in Phases 14–19.

## Recommended Decision

Adopt **Option C — Structured Append-Only `auditEvents/{eventId}` with Allow-Listed Metadata, Automated Redaction, and Tiered Retention**:

1. **`AuditEvent` Record Contract (`auditEvents/{eventId}`):**
   - `id` (`string`, opaque URL-safe ID)
   - `schemaVersion`: `1`
   - `eventType` (typed dot-delimited union covering: `auth.session.*`, `role.assignment.*`, `institution.membership.*`, `guardian.consent.*`, `entitlement.*`, `assessment.published`, `assessment.evaluation_overridden`, `access.denied`, `finance.ledger.*`)
   - `occurredAt` (`string`, server ISO-8601 UTC timestamp)
   - `actorUserId` (`string` opaque user ID or `'system'`)
   - `actorRoleContext` (`string`)
   - `tenantId`: `string | null`
   - `targetResourceType` (`string`)
   - `targetResourceId` (`string`)
   - `outcome`: `'success' | 'denied' | 'failure'`
   - `reasonCode` (`string`)
   - `requestId` (`string` correlation ID)
   - `metadata` (`Record<string, string | number | boolean | null>`, allow-listed scalar/ID summary only).
2. **Mandatory Redaction Pipeline (`redactAuditMetadata()`):**
   - Every audit write and structured server logger invocation MUST pass metadata through `redactAuditMetadata()`, which strips or replaces with `'[REDACTED]'` any key matching (case-insensitive substring/regex): `password`, `secret`, `token`, `cookie`, `authorization`, `apiKey`, `email`, `phone`, `privateKey`, `answerText`, `privateNote`, `rawBody`.
   - Enforces bounded string lengths (e.g., max `256` chars per scalar value) and drops nested arbitrary objects so unvetted payloads cannot enter `auditEvents` or telemetry.
3. **Immutability Enforcement:**
   - The `AuditEventRepository` exposes `append()` and scoped read/pagination queries ONLY—never `update()` or `delete()` methods.
   - Firestore Security Rules block all direct client reads and writes (`allow read, write: if false;`) to `auditEvents`.
4. **Tiered Retention & Archival Policy (Baseline Pending Production Legal Review):**
   - Security, authentication, role/membership, and access-denial operational events retained online in Firestore for **180–365 days**.
   - Guardian consent, assessment-integrity (`published`, `evaluation_overridden`), and financial audit events archived to encrypted cold storage (GCS / BigQuery) when operational scale or retention windows warrant it.
   - Final statutory retention periods per jurisdiction must be confirmed with legal review before production release (`REQ-SEC-05`).

## Security, Privacy, and Data-Boundary Implications

- Opaque `actorUserId` references preserve accountability while allowing personal profile deletion/anonymisation without leaving raw email/phone PII inside immutable logs.
- Institutional admins may query only `auditEvents` scoped to their own `tenantId` (`ADR-0007`), never cross-tenant or platform-global audit streams.
- Automated unit tests verify that sensitive keys (`token`, `cookie`, `email`, `privateNote`, `answerText`, etc.) are scrubbed before persistence.

## Consequences

- **Positive:** Auditable security, consent, assessment, and commerce trails with defence-in-depth redaction against accidental developer logging leaks.
- **Negative / trade-offs:** Debugging payload-level content bugs relies on safe local reproduction or explicitly scoped non-PII validation codes rather than raw user input in audit logs.
- **Cost / Quota / Migration:** Compact scalar-only audit documents keep Firestore write/storage spend bounded; cold archival to GCS/BigQuery can be added asynchronously in later phases without altering the `AuditEventRepository` interface.
- **Follow-up work:** Implement `AuditEventLogger` and `redactAuditMetadata()` + unit redaction/immutability tests in `P2-05`; verify final regional retention windows before production launch.

## Owner Sign-Off Checklist

- [x] Approve **Option C** (Structured append-only `auditEvents/{eventId}` + allow-listed metadata + mandatory `redactAuditMetadata()` sanitizer).
- [x] Approve the `180–365` day online operational retention baseline with cold archival and pre-production legal verification of statutory retention windows.
- [x] Confirm omission of `update()`/`delete()` methods on `AuditEventRepository` and blocking of all direct client access.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P2-02`)
- **Implementation milestone:** Phase 2 / `P2-05`
- **Verification/evidence:** Redaction & append-only repository unit tests in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P2-01` | Coding Agent (`P2-01`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P2-02` | Project Owner / Coding Agent (`P2-02`) |
