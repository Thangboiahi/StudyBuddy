# ADR-0005 — Theme Preference Persistence and Custom Theme Export/Import

- **Status:** ACCEPTED
- **Date:** 2026-11-28
- **Approval Date:** 2026-11-28
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 0 / `P0-03` (blocks Phase 1 `P1-03`, `P1-04`)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§5, Appendix A, Appendix B #14); `docs/design/DESIGN_SYSTEM.md`

## Context

Master Blueprint §5 mandates a three-primary-colour design system (`Primary / Brand`, `Secondary / Support`, `Accent / Highlight`) separate from semantic neutral and status tokens, supporting Light/Dark/System modes, 6 curated presets, a custom 3-channel colour editor with live WCAG 2.2 AA contrast validation, persistent user preferences, and theme reset/export/import. Because Phase 1 (`P1-03`–`P1-04`) implements the theme engine *before* Phase 2 authentication exists, we need a persistence and import/export architecture that prevents flash-of-unstyled-content (FOUC), works offline/unauthenticated, syncs cleanly to the user's personal account once authenticated, and prevents CSS/XSS injection via imported theme payloads.

## Decision Drivers

- **Zero FOUC & responsive fluidity (Blueprint §5.2, §7):** Initial paint must respect saved light/dark/system mode and 3 brand channels without jarring theme flicker.
- **Universal personal ownership (Blueprint §3, §5.2):** Theme preferences belong strictly to the learner's personal account (`users/{uid}/preferences/theme`); joining an institution must never silently overwrite a learner's personal theme.
- **WCAG 2.2 AA accessibility (Blueprint §5.3, §5.5):** Imported or edited palettes must be contrast-validated with clear warnings and accessible foreground suggestions before applying.
- **Staged delivery (Phase 1 → Phase 2/3):** Must work seamlessly in Phase 1 without requiring live Firebase Auth/Firestore, then layer account sync in Phase 2/3 without breaking stored schemas.

## Options Considered

### Option A — Hybrid Local Pre-Hydration + Personal Account Sync + Versioned JSON Export/Import (Recommended)
Represent theme preferences with a strict versioned payload:
`{ schemaVersion: 1, mode: "light" | "dark" | "system", presetId: string | null, channels: { primary: "#RRGGBB", secondary: "#RRGGBB", accent: "#RRGGBB" }, updatedAt: ISO8601 }`.
- **Layer 1 (Phase 1 — Immediate & Offline):** Persist validated preferences in `localStorage` (`asb.theme.v1`) and mirror lightweight non-sensitive mode/preset hint for SSR/initial paint via a tiny inline pre-hydration bootstrap script that sets `data-theme` and CSS custom properties (`--color-brand-primary`, `--color-brand-secondary`, `--color-brand-accent`) before React hydrates.
- **Layer 2 (Phase 2/3 — Authenticated Sync):** Sync via a dedicated personal preference endpoint to `users/{uid}/preferences/theme` (`ADR-0004`). Reconcile local vs remote by `updatedAt` (with explicit prompt or predictable last-write-wins when signing in on a new device) and debounce writes to minimise Firestore write operations.
- **Layer 3 (Phase 1 — Export/Import):** Export clean, PII-free JSON (`studybuddy-theme.json`). Import validates JSON syntax, `schemaVersion`, strict 6-digit HEX regex (`^#[0-9A-Fa-f]{6}$`), and runs WCAG 2.2 AA contrast analysis inside a **draft preview** before the user clicks Apply.

- **Advantages:**
  - Eliminates FOUC across both public and protected routes.
  - Fully functional in Phase 1 (`P1-03`, `P1-04`) with zero auth/database dependency, and upgrades cleanly to multi-device sync in Phase 2/3.
  - Strict schema + HEX validation prevents CSS injection or malformed style tokens.
  - Preserves personal theme ownership independent of institutional memberships.
- **Disadvantages:**
  - Requires keeping the tiny pre-hydration bootstrap script strictly deterministic, CSP-compatible (nonce/hash in production), and minimal (<2 KB).
  - Requires simple conflict reconciliation when an offline device reconnects.
- **Operational/cost/security implications:** Near-zero Firestore write cost (debounced writes only on explicit Apply/Reset); strong XSS/CSS-injection resistance.

### Option B — Local Browser Storage Only (`localStorage`) Without Account Sync
Store theme settings solely in the browser and rely on manual export/import to move across devices.

- **Advantages:**
  - Simplest implementation with zero backend schema or API surface.
- **Disadvantages:**
  - Poor multi-device learner experience (phone, tablet, laptop reset to defaults unless manually re-imported).
  - Does not satisfy Blueprint §5.2 ("User-selected theme persisted to the account/device").
- **Operational/cost/security implications:** Low cost, but fails multi-device persistence requirement.

### Option C — Server-Only Database Persistence Without Local Pre-Hydration Cache
Load theme settings exclusively from Firestore on every page request.

- **Advantages:**
  - Single server-side source of truth.
- **Disadvantages:**
  - Unauthenticated users on public routes cannot persist theme/mode preferences.
  - Adds unnecessary Firestore read overhead on every navigation and degrades offline/poor-network resilience.
- **Operational/cost/security implications:** Higher read cost and broken offline/public-route theming.

## Recommended Decision

Adopt **Option A — Hybrid Local Pre-Hydration + Personal Account Sync + Versioned JSON Export/Import**:

1. **Strict token contract:** Only the 3 primary brand channels (`primary`, `secondary`, `accent`) and mode (`light` | `dark` | `system`) are user-editable; neutral surfaces, typography, borders, focus rings, and semantic status tokens (`success`, `warning`, `danger`, `info`) derive deterministically from the theme system (`DESIGN_SYSTEM.md`).
2. **Draft-before-apply & reset:** Custom edits and JSON imports always load into a live draft preview showing light/dark contrast ratios and accessible foreground suggestions before overwriting saved state; one-click reset restores any of the 6 curated presets (`Study Classic`, `Deep Focus`, `Ocean`, `Forest`, `Sunrise`, `Monochrome Accent`).
3. **Personal scope guarantee:** Account-synced theme records live exclusively under `users/{uid}/preferences/theme`. Future institutional branding (if ever added in Phase 15+) must remain visually scoped and never silently replace the learner's personal theme.

## Security, Privacy, and Data-Boundary Implications

- **Zero CSS injection:** Parsers reject any string not matching `^#[0-9A-Fa-f]{6}$` and whitelisted enum keys (`mode`, `presetId`). Raw CSS rules, `var(...)`, `url(...)`, or arbitrary properties are never accepted in imported JSON or written to DOM styles.
- **CSP compatibility:** Pre-hydration theme script uses static deterministic logic compatible with Content Security Policy (nonce/hash) and never uses `eval` or `innerHTML`.
- **Zero PII in exports:** Exported theme JSON contains only `schemaVersion`, `mode`, `presetId`, and the 3 HEX channel values—never `userId`, email, or institution identifiers.

## Consequences

- **Positive:** Instant, flicker-free theming in Phase 1; multi-device personal sync in Phase 2/3; safe, contrast-checked sharing of custom themes.
- **Negative / trade-offs:** Slight extra complexity maintaining pre-hydration script parity with React theme provider; mitigated by unit tests verifying token derivation and hydration parity.
- **Follow-up work:** Implement Phase 1 local persistence, presets, WCAG contrast calculator, and JSON export/import in `P1-03` and `P1-04`; wire authenticated account sync endpoint in Phase 2/3.

## Owner Sign-Off Checklist

- [x] Approve **Option A** (Hybrid local pre-hydration + personal account sync + versioned JSON export/import).
- [x] Approve strict 6-digit HEX-only validation and draft-before-apply WCAG contrast gating on all custom/imported themes.
- [x] Confirm personal theme preferences remain strictly under `users/{uid}` and cannot be silently overwritten by institutions.
- **Owner approval:** Approved by Project Owner (`Thangboiahi`) on `2026-11-28` (`P0-05`)
- **Implementation milestone:** `P1-03`, `P1-04` (local + export/import), Phase 2/3 (account sync)
- **Verification/evidence:** Unit tests for WCAG contrast, HEX/JSON validation, and preset coverage in `docs/progress/TEST_EVIDENCE.md`

## Revision History

| Date | Change | Author |
|---|---|---|
| 2026-11-28 | Initial draft authored in `P0-03` | Coding Agent (`P0-03`) |
| 2026-11-28 | Approved and transitioned to `ACCEPTED` by Project Owner in `P0-05` | Project Owner / Coding Agent (`P0-05`) |
