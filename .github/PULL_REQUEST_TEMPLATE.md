## Summary

- **Phase / Task ID:** <!-- e.g., P0-01 -->
- **Milestone / Branch:** <!-- e.g., phase/00-governance-bootstrap -->
- **Objective:** <!-- One concise sentence describing the single main objective -->

## Changes Made

- <!-- Concrete list of changed documents or modules -->

## Out of Scope Confirmed

- [ ] Changes stay strictly within the approved task boundary (no speculative features or broad refactors).
- [ ] No pre-existing owner files or unrelated workspace files were deleted or overwritten without approval.
- [ ] No secrets, tokens, `.env` files, personal data, or unverified dependency version pins are included.

## Non-Negotiable Product Invariants Check (where applicable)

- [ ] Preserves universal learner independence and one-account concurrent-role design.
- [ ] Preserves personal vs institutional data isolation and selective institutional distribution.
- [ ] Preserves zero-credit external AI (Prompt Studio / JSON Import Centre) posture.
- [ ] Enforces authentication, authorization, tenant scoping, and entitlements server-side (never relies on route splitting or UI hiding for security).

## Verification Evidence

Record exact commands run and actual results (`PASS` / `FAIL` / `NOT RUN` with reason):

| Check / Command | Result | Notes |
|---|---|---|
| `...` | PASS / FAIL / NOT RUN | |

## UI / Design System / Accessibility Checklist (when UI changes are included)

- [ ] Checked against `docs/product/MASTER_BLUEPRINT.md` Appendix A (responsive phone/tablet/desktop portrait & landscape, 3-primary-colour semantic tokens, WCAG 2.2 AA contrast, animated SVG logo + 3-level loading/skeletons, reduced motion, accessible keyboard/focus/scroll behaviour).

## Documentation & Governance Updates

- [ ] `docs/progress/STATUS.md` updated with actual observed state.
- [ ] `docs/progress/MILESTONE_LOG.md` updated.
- [ ] `docs/progress/TEST_EVIDENCE.md` updated with exact commands and outcomes.
- [ ] `docs/progress/KNOWN_ISSUES.md` updated with any new blockers or residual risks.
- [ ] `CHANGELOG.md` and `docs/changelog/YYYY-MM.md` updated.
- [ ] Relevant ADRs / plans / `docs/INDEX.md` cross-links verified.
