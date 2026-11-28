# ADR-0008 — Parent/Guardian Relationship, Consent Lifecycle, and Age-Appropriate Data Access (Appendix B #4)

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 2 / `P2-01` (blocks `P2-06` feature-flagged schema/contracts; production enablement gated on legal sign-off)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§2.3, §3 #16, §42 Phase 2, Appendix B #4); `docs/product/REQUIREMENTS_REGISTER.md` (`REQ-INV-05`, `REQ-SEC-02`); [`../IDENTITY_AND_AUTHORIZATION.md`](../IDENTITY_AND_AUTHORIZATION.md); [`../DATA_MODEL.md`](../DATA_MODEL.md)

## Context

Master Blueprint §2.3 allows parent/guardian supervision for learners in Class 12 and below through explicit, consent-governed, age-appropriate mechanisms, while prohibiting shared credentials, unrestricted surveillance, or fabricated jurisdiction legal assumptions. Phase 2 (`P2-06`) must establish the `guardianLinks` data model and server policy contracts cleanly without enabling minor supervision in production until jurisdiction-specific legal review is complete.

## Decision Drivers

- **Account separation & learner dignity (`REQ-INV-05`, Blueprint §2.3):** Guardians and learners must maintain separate Universal Accounts; private learner notes and personal study scratchpads must not become default surveillance targets.
- **Verifiable, auditable consent lifecycle (`REQ-SEC-02`):** Every link invitation, verification, permission change, suspension, revocation, and age-out transition must be server-authoritative and logged in immutable `auditEvents`.
- **No fabricated legal rules (`GEMINI.md` / Blueprint §3 #15):** Coding agents must not invent age-of-digital-consent thresholds or statutory parental consent rules for target launch countries.

## Options Considered

### Option A — Shared Parent/Child Account or Unrestricted Mirror Access to All Child Records
Allow parents/guardians to log into the child's account or grant blanket read/write access to every record under `users/{learnerUserId}`.

- **Advantages:**
  - Minimal extra data modelling.
- **Disadvantages:**
  - Violates learner privacy and one-person-one-account integrity, creates credential sharing, fails consent auditability, and exposes private notes/unsubmitted practice drafts.
- **Operational/cost/security implications:** High privacy and academic-integrity risk (guardians could alter learner attempts); conflicts with Blueprint §2.3. **Rejected.**

### Option B — Hard-Coded Single-Jurisdiction Minor Rules Enabled Immediately in Phase 2
Hard-code a single country's age threshold and parental-consent workflow directly into active Phase 2 signup/supervision flows without legal sign-off.

- **Advantages:**
  - Allows immediate UI testing of live minor flows without a feature flag.
- **Disadvantages:**
  - Risks legal non-compliance across target regions (COPPA/GDPR-K/regional minor-consent statutes) and violates the no-fabricated-legal-claims invariant.
- **Operational/cost/security implications:** Unacceptable regulatory and child-safety compliance exposure ahead of legal review. **Rejected.**

### Option C — Explicit `guardianLinks/{linkId}` Relationship + Granular Consent & Visibility Matrix, Gated Behind Feature Flag (`ENABLE_GUARDIAN_SUPERVISION=false`) Pending Jurisdiction Legal Sign-Off (Recommended)
Model guardian relationships via explicit `guardianLinks/{linkId}` documents with granular visibility/approval flags and configurable `ageBandPolicyKey` entries, keeping live supervision disabled behind `ENABLE_GUARDIAN_SUPERVISION=false` until legal review signs off per launch jurisdiction.

- **Advantages:**
  - Separates guardian and learner Universal Accounts cleanly and hides private learner notes/drafts by default.
  - Supports verifiable, revocable consent and clean age-out transitions with full audit trails.
  - Prevents accidental pre-legal-review minor-supervision launch via a fail-closed server feature flag.
- **Disadvantages:**
  - Live guardian UI and onboarding stay inactive in staging/production until jurisdiction legal sign-off is completed.
- **Operational/cost/security implications:** Zero compliance exposure before legal review; low data overhead; clean extensible policy table per jurisdiction.

## Recommended Decision

Adopt **Option C — Explicit `guardianLinks/{linkId}` Relationship + Granular Consent & Visibility Matrix, Gated Behind `ENABLE_GUARDIAN_SUPERVISION=false`**:

1. **`GuardianLink` Record Contract (`guardianLinks/{linkId}`):**
   - `id` (`string`, opaque URL-safe ID)
   - `schemaVersion`: `1`
   - `guardianUserId` (`string`)
   - `learnerUserId` (`string`)
   - `relationshipType`: `'parent' | 'legal_guardian'`
   - `jurisdictionCode` (`string`, e.g., ISO country/region code)
   - `ageBandPolicyKey` (`string`, resolved from a configurable server policy table—never hard-coded as legal advice)
   - `status`: `'pending_verification' | 'active' | 'paused' | 'revoked' | 'aged_out'`
   - `consentMethod` (`string`), `consentVersion` (`string`), `consentVerifiedAt?` (ISO-8601 UTC)
   - `visibilityPermissions`:
     - `viewSummaryProgress` (`boolean`)
     - `viewInstitutionalDeadlines` (`boolean`)
     - `viewScheduledSessions` (`boolean`)
     - `viewOfficialTestResults` (`boolean`)
     - `receiveSafetyAlerts` (`boolean`)
   - `approvalGates`:
     - `approvePaidPurchases` (`boolean`)
     - `approvePublicSharing` (`boolean`)
     - `approveExternalIntegrations` (`boolean`)
   - `createdAt` (ISO-8601 UTC), `updatedAt` (ISO-8601 UTC), `revokedAt?` (ISO-8601 UTC).
2. **Privacy & Assessment Integrity Boundary Invariants:**
   - Private learner study notes, personal scratchpads, bookmarks, Error Notebook reflections, and unsubmitted practice drafts are **NOT visible** to guardians by default.
   - Guardian access **never** grants write, submit, or edit authority over learner assessment attempts or official institutional records.
   - Account credentials, security tokens, and unrelated peer/student data are always denied.
3. **Consent & Audit Lifecycle:**
   - Every transition (`pending_verification` → `active` → `paused` | `revoked` | `aged_out`) and every change to `visibilityPermissions` or `approvalGates` executes server-side and emits an immutable `auditEvents` entry (`ADR-0010`).
4. **Mandatory Pre-Release Legal Gate (`ENABLE_GUARDIAN_SUPERVISION=false`):**
   - Phase 2 builds ONLY the `guardianLinks` schema, server policy contracts, feature-flag fail-closed guard (`ENABLE_GUARDIAN_SUPERVISION=false`), and automated unit/boundary tests.
   - Enabling guardian supervision or minor accounts in staging/production for any launch jurisdiction requires documented legal sign-off covering minor-age thresholds, verifiable parental consent mechanisms, institutional notification rules, and statutory retention/deletion obligations.

## Security, Privacy, and Data-Boundary Implications

- Server guards fail closed (`403` / feature disabled) when `ENABLE_GUARDIAN_SUPERVISION !== 'true'`, regardless of client UI state.
- Guardian reads are strictly filtered server-side by `status === 'active'` and explicit `visibilityPermissions` flags; raw `users/{learnerUserId}` subcollections are never exposed wholesale.
- `auditEvents` records consent actor IDs, timestamps, and `consentVersion` without logging sensitive guardian verification artifacts or private learner notes.

## Consequences

- **Positive:** Protects minor learners' privacy and assessment integrity while preserving a clean, auditable implementation path for Class 12 & below supervision once legal sign-off completes.
- **Negative / trade-offs:** Guardian portal features cannot go live in production until qualified legal review populates jurisdiction policy keys and approves flipping `ENABLE_GUARDIAN_SUPERVISION`.
- **Cost / Quota / Migration:** Minimal Phase 2 footprint (indexed `guardianLinks` queries by `guardianUserId` and `learnerUserId`); policy table versioning cleanly accommodates future regional expansions without schema rewrites.
- **Follow-up work:** Implement `GuardianLink` schema, policy evaluator behind `ENABLE_GUARDIAN_SUPERVISION=false`, and consent/visibility-denial unit tests in `P2-06`; schedule external legal review prior to any minor-supervision release.

## Owner Sign-Off Checklist

- [x] Approve **Option C** (`guardianLinks/{linkId}` schema + default-hidden personal notes + `ENABLE_GUARDIAN_SUPERVISION=false` fail-closed legal gate).
- [x] Confirm Phase 2 (`P2-06`) delivers schema, server policy contracts, and tests only—keeping live supervision disabled until jurisdiction legal review completes.
- [x] Acknowledge pre-release legal sign-off requirement for minor-age thresholds and verifiable parental consent per launch jurisdiction.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P2-02`)
- **Implementation milestone:** Phase 2 / `P2-06` (live rollout gated on legal review)
- **Verification/evidence:** Feature-flag fail-closed & visibility-denial unit tests in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P2-01` | Coding Agent (`P2-01`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P2-02` | Project Owner / Coding Agent (`P2-02`) |
