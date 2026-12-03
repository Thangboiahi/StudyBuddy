import 'server-only';
import type { ImportArtifactKind, PromptSpec, PromptTaskKind } from './types';

export interface BuildExternalAiPromptInput {
  readonly taskKind: PromptTaskKind;
  readonly subject?: string;
  readonly examination?: string;
  readonly syllabusTitle?: string;
  readonly bookTitle?: string;
  readonly bookEdition?: string;
  readonly chapterRange?: string;
  readonly sourceNotes?: string;
  readonly batchSize?: number;
  readonly continuationHint?: string;
}

interface TaskTemplateConfig {
  readonly objective: string;
  readonly artifactType: ImportArtifactKind;
  readonly scopeRules: string;
  readonly contractSkeleton: string;
}

const TASK_CONFIGS: Record<PromptTaskKind, TaskTemplateConfig> = {
  syllabus_extraction: {
    objective:
      'Extract the curriculum topics from the provided source text into a structured Study Buddy syllabus JSON v1.0.0.',
    artifactType: 'syllabus',
    scopeRules:
      'Include only units, topics, subtopics, and objectives explicitly present in the user-supplied source material. Do not add unverified exam chapters.',
    contractSkeleton: `{
  "schema_version": "1.0.0",
  "artifact_type": "syllabus",
  "title": "<string>",
  "version_label": "1.0",
  "metadata": {
    "examination": "<string|null>",
    "subject": "<string|null>",
    "issuer_authority": "<string|null>",
    "applicable_year": "<string|null>",
    "source_reference": "User-supplied source material",
    "ai_generated": true,
    "official_evidence_verified": false,
    "verification_status": "ai_generated_unverified"
  },
  "subjects": [
    {
      "name": "<string>",
      "code": null,
      "order": 1,
      "units": [
        {
          "title": "<string>",
          "order": 1,
          "topics": [
            {
              "title": "<string>",
              "order": 1,
              "subtopics": [],
              "objectives": [{ "title": "<string>", "code": null }]
            }
          ]
        }
      ]
    }
  ]
}`,
  },
  syllabus_hierarchy: {
    objective:
      'Organize the supplied curriculum list into a clean 6-level Study Buddy taxonomy (Subject -> Unit -> Topic -> Subtopic -> Learning Objective).',
    artifactType: 'syllabus',
    scopeRules:
      'Preserve exact wording from the source where possible. Mark any inferred grouping with "verification_status": "ai_generated_unverified".',
    contractSkeleton: `{
  "schema_version": "1.0.0",
  "artifact_type": "syllabus",
  "title": "<string>",
  "version_label": "1.0",
  "metadata": {
    "examination": "<string|null>",
    "subject": "<string|null>",
    "source_reference": "User-provided outline",
    "ai_generated": true,
    "official_evidence_verified": false,
    "verification_status": "ai_generated_unverified"
  },
  "subjects": [
    {
      "name": "<string>",
      "order": 1,
      "units": [
        {
          "title": "<string>",
          "order": 1,
          "topics": [
            {
              "title": "<string>",
              "order": 1,
              "subtopics": [{ "title": "<string>", "order": 1, "objectives": [] }],
              "objectives": [{ "title": "<string>" }]
            }
          ]
        }
      ]
    }
  ]
}`,
  },
  book_toc_extraction: {
    objective:
      'Extract the book table of contents (chapters, subsections, and page references only if explicitly visible) into a Study Buddy book mapping draft JSON v1.0.0.',
    artifactType: 'book_syllabus_mapping',
    scopeRules:
      'Extract only the requested chapter range. Set "page_reference": null whenever exact page numbers are not explicitly provided.',
    contractSkeleton: `{
  "schema_version": "1.0.0",
  "artifact_type": "book_syllabus_mapping",
  "metadata": {
    "examination": "<string|null>",
    "subject": "<string|null>",
    "book_title": "<string>",
    "edition": "<string|null>",
    "ai_generated": true
  },
  "mappings": [
    {
      "syllabus_topic": "Unmapped TOC Entry",
      "book_chapter": "Chapter 1",
      "chapter_title": "<string>",
      "subsections": ["<string>"],
      "page_reference": null,
      "coverage": "unknown",
      "confidence": "medium",
      "verification_status": "requires_review",
      "source_reference": "User-provided book table of contents"
    }
  ]
}`,
  },
  book_syllabus_mapping: {
    objective:
      'Map chapters and subsections of the specified book/edition to syllabus topics with explicit coverage, confidence, and review status.',
    artifactType: 'book_syllabus_mapping',
    scopeRules:
      'Restrict mappings strictly to the supplied book chapters and syllabus topics. Separate confirmed matches from inferred matches.',
    contractSkeleton: `{
  "schema_version": "1.0.0",
  "artifact_type": "book_syllabus_mapping",
  "metadata": {
    "examination": "<string|null>",
    "subject": "<string|null>",
    "book_title": "<string>",
    "edition": "<string|null>",
    "ai_generated": true
  },
  "mappings": [
    {
      "syllabus_topic": "<string>",
      "syllabus_topic_id": null,
      "book_chapter": "Chapter <N>",
      "chapter_title": "<string>",
      "subsections": [],
      "page_reference": null,
      "coverage": "direct",
      "confidence": "high",
      "verification_status": "requires_review",
      "source_reference": "User-provided book contents"
    }
  ]
}`,
  },
  study_plan_generation: {
    objective:
      'Build a structured draft study plan JSON v1.0.0 sequenced across syllabus topics without auto-publishing or silently scheduling calendars.',
    artifactType: 'study_plan',
    scopeRules:
      'Output MUST set "status": "draft" and "auto_schedule": false. Keep all session durations realistic (15-240 minutes).',
    contractSkeleton: `{
  "schema_version": "1.0.0",
  "artifact_type": "study_plan",
  "title": "<string>",
  "status": "draft",
  "auto_schedule": false,
  "metadata": {
    "examination": "<string|null>",
    "subject": "<string|null>",
    "daily_study_minutes": 90,
    "source_reference": "External AI draft plan",
    "verification_status": "ai_generated_unverified"
  },
  "sessions": [
    {
      "title": "<string>",
      "syllabus_topic": "<string>",
      "topic_id": null,
      "day_offset": 0,
      "estimated_minutes": 60,
      "activity_kind": "study",
      "resource_refs": [],
      "notes": null
    }
  ]
}`,
  },
  resource_mapping: {
    objective:
      'Create a reusable Study Buddy resource manifest JSON v1.0.0 linking materials to syllabus topics by filename or URL without embedding base64 files.',
    artifactType: 'resource_manifest',
    scopeRules:
      'Default visibility to "private" unless public attribution is verified. Reference media strictly by filename ("media_filename") or citation URL.',
    contractSkeleton: `{
  "schema_version": "1.0.0",
  "artifact_type": "resource_manifest",
  "metadata": {
    "title": "<string|null>",
    "source_reference": "User-curated resource list"
  },
  "resources": [
    {
      "title": "<string>",
      "resource_kind": "book_reference",
      "visibility": "private",
      "summary": "<string|null>",
      "source_url_or_ref": null,
      "media_filename": null,
      "edition_or_version": null,
      "provenance_note": "User-provided citation",
      "licence_note": null,
      "syllabus_mappings": [
        { "syllabus_id": "<string>", "topic_id": "<string|null>" }
      ]
    }
  ]
}`,
  },
  batch_continuation: {
    objective:
      'Continue generating the next non-overlapping batch of structured v1.0.0 items without repeating previously generated items.',
    artifactType: 'syllabus',
    scopeRules:
      'Resume strictly after the provided continuation marker and preserve exact JSON field names and schema_version "1.0.0".',
    contractSkeleton: `{
  "schema_version": "1.0.0",
  "artifact_type": "syllabus",
  "title": "<string (continuation batch)>",
  "version_label": "1.0",
  "metadata": {
    "source_reference": "Batch continuation",
    "ai_generated": true,
    "official_evidence_verified": false,
    "verification_status": "ai_generated_unverified"
  },
  "subjects": [
    {
      "name": "<string>",
      "order": 1,
      "units": []
    }
  ]
}`,
  },
};

export function buildExternalAiPrompt(input: BuildExternalAiPromptInput): PromptSpec {
  const cfg = TASK_CONFIGS[input.taskKind];

  const contextLines: string[] = [
    `- Task Kind: ${input.taskKind}`,
    `- Subject: ${input.subject?.trim() || 'Not specified (derive only from user source)'}`,
    `- Examination / Standard: ${input.examination?.trim() || 'General / Independent Learner'}`,
    `- Syllabus Title: ${input.syllabusTitle?.trim() || 'Not specified'}`,
    `- Book Title: ${input.bookTitle?.trim() || 'Not applicable'}`,
    `- Book Edition: ${input.bookEdition?.trim() || 'Not specified (use null if unknown)'}`,
    `- Chapter Range: ${input.chapterRange?.trim() || 'Full supplied scope'}`,
    `- User Source Notes / Excerpt: ${input.sourceNotes?.trim() || 'See attached user notes'}`,
  ];

  const batchSizeText =
    typeof input.batchSize === 'number' && input.batchSize > 0
      ? `Generate at most ${input.batchSize} items in this response.`
      : 'If the source is large, split output into manageable batches (e.g., 10-25 items per response).';

  const continuationText = input.continuationHint?.trim()
    ? `Resume strictly after: ${input.continuationHint.trim()}. Do not repeat earlier items.`
    : 'Include a clear note in metadata if additional continuation batches are needed to finish the remaining chapters/topics.';

  const promptText = [
    '=== 1. TASK OBJECTIVE ===',
    cfg.objective,
    '',
    '=== 2. USER-PROVIDED CONTEXT ===',
    ...contextLines,
    '',
    '=== 3. SCOPE LIMITS & EXCLUSIONS ===',
    cfg.scopeRules,
    '- Do NOT invent official syllabus points, exam weights, book chapters, page numbers, ISBNs, or citations.',
    '- Do NOT silently omit difficult, ambiguous, or partially matched sections.',
    '',
    '=== 4. OUTPUT REQUIREMENTS ===',
    '- Return valid JSON ONLY, with NO Markdown code fences (no ```json) and NO explanatory prose before or after the JSON.',
    '- Include every required field defined in the schema contract below.',
    '',
    '=== 5. VERSIONED JSON CONTRACT (schema_version: "1.0.0") ===',
    cfg.contractSkeleton,
    '',
    '=== 6. VALIDATION & QUALITY CHECKS ===',
    '- Confirm "schema_version" is literally "1.0.0".',
    `- Confirm "artifact_type" is literally "${cfg.artifactType}".`,
    '- Ensure arrays contain no duplicate entries or conflicting IDs.',
    '- Ensure study plans always set "status": "draft" and "auto_schedule": false.',
    '',
    '=== 7. PROVENANCE & UNCERTAINTY RULES ===',
    '- Never claim "officially_verified" status unless explicit non-AI official evidence is supplied by the user.',
    '- Separate confirmed facts from inferred mappings using "confidence" ("high" | "medium" | "low" | "uncertain") and "verification_status" ("requires_review" or "ai_generated_unverified").',
    '- Use null when page numbers, codes, editions, or dates are unavailable in the provided source.',
    '',
    '=== 8. BATCHING & CONTINUATION INSTRUCTIONS ===',
    `- ${batchSizeText}`,
    `- ${continuationText}`,
  ].join('\n');

  const guidanceChecklist = [
    'Zero Study Buddy AI credits consumed: copy and paste this prompt into your external AI tool (ChatGPT, Claude, Gemini, etc.).',
    'Verify source accuracy before pasting the JSON back into the Import Centre; AI outputs remain unverified until reviewed.',
    'Keep "schema_version": "1.0.0" intact and remove any extra commentary outside the JSON object.',
    'Imported study plans enter strictly as drafts and will never alter your calendar without explicit approval.',
  ];

  return {
    taskKind: input.taskKind,
    creditsConsumed: 0,
    zeroCreditExternalAi: true,
    promptText,
    expectedSchemaVersion: '1.0.0',
    guidanceChecklist,
  };
}
