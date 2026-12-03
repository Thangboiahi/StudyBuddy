export type PromptTaskKindView =
  | 'syllabus_extraction'
  | 'syllabus_hierarchy'
  | 'book_toc_extraction'
  | 'book_syllabus_mapping'
  | 'study_plan_generation'
  | 'resource_mapping'
  | 'batch_continuation';

export type ImportArtifactKindView =
  | 'syllabus'
  | 'book_syllabus_mapping'
  | 'resource_manifest'
  | 'study_plan';

export type ImportIssueSeverityView = 'warning' | 'error';

export type ImportIssueStageView =
  | 'syntax'
  | 'schema_version'
  | 'fields'
  | 'references'
  | 'duplicates'
  | 'business_rules';

export interface ImportIssueView {
  readonly severity: ImportIssueSeverityView;
  readonly stage: ImportIssueStageView;
  readonly path: string;
  readonly code: string;
  readonly message: string;
}

export interface ImportPreviewSummaryView {
  readonly title: string;
  readonly itemCount: number;
  readonly draftOnly: true;
  readonly requiresApproval: true;
}

export interface ImportValidationReportView {
  readonly valid: boolean;
  readonly artifactKind: ImportArtifactKindView | null;
  readonly schemaVersion: string | null;
  readonly issues: readonly ImportIssueView[];
  readonly warningsCount: number;
  readonly errorsCount: number;
  readonly unsupportedFields: readonly string[];
  readonly previewSummary: ImportPreviewSummaryView;
}

export type ImportJobStatusView =
  | 'validated_draft'
  | 'approved_imported'
  | 'rejected_invalid';

export type MaterializedDraftTargetTypeView =
  | 'syllabus_draft'
  | 'learning_resource_draft'
  | 'personal_goal_draft'
  | 'personal_note_draft';

export interface ImportJobRecordView {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal' | 'institution';
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly artifactKind: ImportArtifactKindView;
  readonly sourceSchemaVersion: string;
  readonly status: ImportJobStatusView;
  readonly report: ImportValidationReportView;
  readonly rawInputSnapshot: string;
  readonly approvedByUserId?: string | null;
  readonly approvedAt?: string | null;
  readonly materializedTargetType?: MaterializedDraftTargetTypeView | null;
  readonly materializedTargetIds?: readonly string[];
  readonly materializedAt?: string | null;
  readonly materializedSummary?: string | null;
  readonly idempotencyKey?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MaterializationSummaryView {
  readonly targetType: MaterializedDraftTargetTypeView;
  readonly createdIds: readonly string[];
  readonly summary: string;
  readonly draftOnly: true;
  readonly autoPublished: false;
  readonly autoScheduled: false;
}

export interface PromptSpecView {
  readonly taskKind: PromptTaskKindView;
  readonly creditsConsumed: 0;
  readonly zeroCreditExternalAi: true;
  readonly promptText: string;
  readonly expectedSchemaVersion: '1.0.0';
  readonly guidanceChecklist: readonly string[];
}

export interface GuidanceGuide {
  readonly id: string;
  readonly title: string;
  readonly category: 'syllabus' | 'books' | 'planner' | 'resources' | 'batching' | 'import';
  readonly summary: string;
  readonly filename: string;
  readonly markdownBody: string;
}

export const PROMPT_STUDIO_TASK_OPTIONS: ReadonlyArray<{
  readonly value: PromptTaskKindView;
  readonly label: string;
}> = [
  { value: 'syllabus_extraction', label: 'Syllabus extraction (v1.0.0)' },
  { value: 'syllabus_hierarchy', label: 'Syllabus hierarchy organisation (6-level)' },
  { value: 'book_toc_extraction', label: 'Book table-of-contents extraction' },
  { value: 'book_syllabus_mapping', label: 'Book-to-syllabus mapping' },
  { value: 'study_plan_generation', label: 'Study plan draft generation (draft-only)' },
  { value: 'resource_mapping', label: 'Resource manifest mapping' },
  { value: 'batch_continuation', label: 'Batch continuation (resume without duplicates)' },
];

export const IMPORT_ARTIFACT_OPTIONS: ReadonlyArray<{
  readonly value: '' | ImportArtifactKindView;
  readonly label: string;
}> = [
  { value: '', label: 'Auto-detect from JSON artifact_type' },
  { value: 'syllabus', label: 'Syllabus JSON (v1.0.0)' },
  { value: 'book_syllabus_mapping', label: 'Book-to-syllabus mapping JSON (v1.0.0)' },
  { value: 'resource_manifest', label: 'Resource manifest JSON (v1.0.0)' },
  { value: 'study_plan', label: 'Study plan draft JSON (v1.0.0)' },
];

export const PROMPT_STUDIO_GUIDANCE_LIBRARY: readonly GuidanceGuide[] = [
  {
    id: 'guide-syllabus-extraction',
    title: 'Syllabus Extraction & Official Verification Rules',
    category: 'syllabus',
    summary:
      'Extract clean 6-level syllabuses from user-supplied notes without inventing official syllabus points.',
    filename: 'study-buddy-syllabus-extraction-guide.md',
    markdownBody: [
      '# Study Buddy Guide — Syllabus Extraction (Zero AI Credits)',
      '',
      '1. **Zero Study Buddy AI Credits:** Copy prompts from Prompt Studio and run them inside your own ChatGPT, Claude, or Gemini session.',
      '2. **Source Fidelity:** Only include units, topics, subtopics, and objectives explicitly present in the source text you paste.',
      '3. **Principle 15 Verification Guard:** AI-generated or imported syllabuses MUST keep `"verification_status": "ai_generated_unverified"` unless verified non-AI official evidence is attached.',
      '4. **Required Envelope:** Keep `"schema_version": "1.0.0"`, `"artifact_type": "syllabus"`, and a non-empty `"subjects"` array.',
    ].join('\n'),
  },
  {
    id: 'guide-book-mapping',
    title: 'Book Editions, Chapter Mapping & Page Uncertainty',
    category: 'books',
    summary:
      'Map book chapters to syllabus topics while preserving edition scope and null page references when unknown.',
    filename: 'study-buddy-book-mapping-guide.md',
    markdownBody: [
      '# Study Buddy Guide — Book-to-Syllabus Mapping',
      '',
      '1. **Edition Pinning:** Always enter the exact book title and edition before generating your mapping prompt.',
      '2. **No Invented Page Numbers:** When page numbers are not explicitly visible in your source excerpt, instruct the model to keep `"page_reference": null`.',
      '3. **Confidence & Review:** Separate confirmed matches from inferred matches (`"confidence": "high" | "medium" | "low" | "uncertain"` and `"verification_status": "requires_review"`).',
    ].join('\n'),
  },
  {
    id: 'guide-study-plan-drafts',
    title: 'Draft-Only Study Plans & Calendar Safety',
    category: 'planner',
    summary:
      'Generate structured draft study plans that never auto-publish or silently overwrite personal calendars.',
    filename: 'study-buddy-study-plan-drafts-guide.md',
    markdownBody: [
      '# Study Buddy Guide — Study Plan Drafts & Schedule Safety',
      '',
      '1. **Draft-Only Entry:** Study plan JSON imports MUST set `"status": "draft"` and `"auto_schedule": false`.',
      '2. **No Silent Calendar Mutations:** Study Buddy blocks `"status": "published"` and `"auto_schedule": true` during validation.',
      '3. **Realistic Durations:** Keep session `"estimated_minutes"` between `1` and `720` minutes and avoid duplicate session titles on the same `day_offset`.',
    ].join('\n'),
  },
  {
    id: 'guide-resource-manifest',
    title: 'Reusable Resource Manifests & Media References',
    category: 'resources',
    summary:
      'Reference external URLs or filenames without embedding large base64 files inside JSON.',
    filename: 'study-buddy-resource-manifest-guide.md',
    markdownBody: [
      '# Study Buddy Guide — Resource Manifests & Media Rules',
      '',
      '1. **Filename References Only:** Reference local PDFs or slides via `"media_filename"` rather than embedding large `data:...;base64,...` blobs.',
      '2. **Non-Transitive Access:** Resources keep explicit `"visibility"` (`"private"` by default) and never inherit public access merely from being cited in a shared syllabus.',
      '3. **No Duplicates:** Ensure each entry in `"resources"` has a distinct title.',
    ].join('\n'),
  },
  {
    id: 'guide-batch-continuation',
    title: 'Batch Generation & Continuation Without Duplicates',
    category: 'batching',
    summary:
      'Split large books or syllabuses into 10–25 item batches and resume cleanly after the last extracted heading.',
    filename: 'study-buddy-batch-continuation-guide.md',
    markdownBody: [
      '# Study Buddy Guide — Batch Generation & Continuation',
      '',
      '1. **Use Bounded Batches:** Set `batchSize` (for example `15` or `25`) to prevent external AI truncation.',
      '2. **Exact Continuation Marker:** Pass the last completed chapter or topic in `continuationHint` (e.g., `"After Chapter 6 Section 6.3"`).',
      '3. **Deduplicate Before Approval:** Use the Import Centre stage report to verify zero duplicate subjects, chapters, or sessions before approving.',
    ].join('\n'),
  },
  {
    id: 'guide-review-and-import',
    title: 'JSON Import Pipeline, Unknown Fields & Approval Checklist',
    category: 'import',
    summary:
      'Understand the 6 validation stages, preserved unsupported fields, and explicit draft approval workflow.',
    filename: 'study-buddy-json-import-checklist.md',
    markdownBody: [
      '# Study Buddy Guide — JSON Import & Approval Checklist',
      '',
      '1. **Six Validation Stages:** Syntax -> Schema & Version (`1.0.0`) -> Required Fields -> References & Base64 Guard -> Duplicates -> Business Rules.',
      '2. **Unknown Fields Preserved:** Unrecognized keys appear as warnings under `unsupportedFields` and stay preserved in `rawInputSnapshot` rather than being silently deleted.',
      '3. **Explicit Approval Required:** Staging creates a `validated_draft` or `rejected_invalid` job. Only valid drafts can be approved by the owning user.',
    ].join('\n'),
  },
];
