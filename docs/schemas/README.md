# Study Buddy Import & Prompt Studio JSON Schemas (`v1.0.0`)

**Project:** Study Buddy (by DD oodle) — Greenfield V1.0 (`CHG-001`)  
**Baseline:** 1 December 2026 (`P5-01`)  
**Authority:** [`../product/MASTER_BLUEPRINT.md`](../product/MASTER_BLUEPRINT.md) (§19.4–§19.6), [`../architecture/DATA_MODEL.md`](../architecture/DATA_MODEL.md)

## 1. Purpose

These versioned JSON Schema (`2020-12`) contracts define the structured external-AI authoring and JSON Import Centre payloads for Study Buddy. Generating prompts and validating/importing JSON payloads consume **zero** Study Buddy AI inference credits.

## 2. Schema Inventory (`schema_version: "1.0.0"`)

| Artifact Kind | Schema File | Target Draft / Import Behaviour |
|---|---|---|
| `syllabus` | [`syllabus/syllabus-import.v1.schema.json`](syllabus/syllabus-import.v1.schema.json) | Stages as draft/unverified unless explicit non-AI official evidence is verified (`Principle 15`). |
| `book_syllabus_mapping` | [`syllabus/book-syllabus-mapping.v1.schema.json`](syllabus/book-syllabus-mapping.v1.schema.json) | Preserves confidence, page-reference uncertainty (`null`), and review status (`requires_review`). |
| `resource_manifest` | [`resource-manifest/resource-manifest.v1.schema.json`](resource-manifest/resource-manifest.v1.schema.json) | Registers metadata and filename references (`media_filename`) without embedding large base64 payloads. |
| `study_plan` | [`study-plan/study-plan-draft.v1.schema.json`](study-plan/study-plan-draft.v1.schema.json) | **Draft-only entry:** `status` MUST be `"draft"`; never auto-published or silently scheduled. |

## 3. Versioning, Unknown Fields & Migration Policy

1. **Explicit `schema_version`:** Every payload must specify `schema_version` (`"1.0.0"`). Unsupported or missing schema versions are rejected with a field-level `schema_version` validation error.
2. **Preserve Unknown / Extension Fields:** Schemas intentionally allow `additionalProperties: true` while the Import Centre validation pipeline surfaces unrecognized property paths in `unsupportedFields` with non-fatal warnings and preserves the full `rawInputSnapshot`. Study Buddy never silently drops user-authored metadata.
3. **Provenance & No False Certainty:** AI-generated and imported syllabuses/mappings cannot self-assert `officially_verified` status without explicit official authority evidence. Missing page references or unconfirmed chapters must use `null` or explicit uncertainty markers rather than invented facts.
4. **Explicit Migrations:** Future `2.0.0` schema revisions will ship deterministic upcasters in `src/server/prompt-studio/` rather than breaking existing `1.0.0` archives.
