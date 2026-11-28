# Feature Modules (`src/features/`)

Each product domain module added in Phases 2–18 follows the modular monolith layering defined in `ADR-0002`, `ADR-0004`, and `docs/architecture/TECHNICAL_ARCHITECTURE.md`:

- `domain/` — pure TypeScript types, invariants, and schema validators (zero framework or database SDK imports).
- `application/` — server-only application services enforcing authentication, concurrent-role permissions, tenant scope, and central entitlements.
- `infrastructure/` — server-only repository adapters (Firestore, GCS, Gemini, Calendar) implementing domain repository ports.
- `ui/` — thin presentation components consuming semantic design tokens (never importing `application/` or `infrastructure/` directly).

No Phase 2+ product modules are implemented in Phase 1 (`P1-01`).
