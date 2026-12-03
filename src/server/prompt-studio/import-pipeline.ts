import 'server-only';
import type {
  ImportArtifactKind,
  ImportIssue,
  ImportValidationReport,
} from './types';

const SUPPORTED_SCHEMA_VERSION = '1.0.0';

const VALID_ARTIFACT_KINDS = new Set<ImportArtifactKind>([
  'syllabus',
  'book_syllabus_mapping',
  'resource_manifest',
  'study_plan',
]);

const VALID_RESOURCE_KINDS = new Set([
  'book_reference',
  'document',
  'article',
  'video',
  'question_bank_ref',
  'test_ref',
  'guide',
]);

const SYLLABUS_TOP_KEYS = new Set([
  'schema_version',
  'artifact_type',
  'title',
  'version_label',
  'metadata',
  'subjects',
]);

const BOOK_MAPPING_TOP_KEYS = new Set([
  'schema_version',
  'artifact_type',
  'metadata',
  'mappings',
]);

const RESOURCE_MANIFEST_TOP_KEYS = new Set([
  'schema_version',
  'artifact_type',
  'metadata',
  'resources',
]);

const STUDY_PLAN_TOP_KEYS = new Set([
  'schema_version',
  'artifact_type',
  'title',
  'status',
  'auto_schedule',
  'metadata',
  'sessions',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function collectUnknownKeys(
  obj: Record<string, unknown>,
  knownKeys: Set<string>,
  prefix: string,
  unsupportedFields: string[],
  issues: ImportIssue[],
): void {
  for (const key of Object.keys(obj)) {
    if (!knownKeys.has(key)) {
      const path = `${prefix}.${key}`;
      unsupportedFields.push(path);
      issues.push({
        severity: 'warning',
        stage: 'fields',
        path,
        code: 'UNSUPPORTED_FIELD_PRESERVED',
        message: `Unrecognized field "${path}" was preserved in the raw snapshot without automatic mapping.`,
      });
    }
  }
}

export function validateImportPayload(
  rawJsonOrText: string,
  expectedKind?: ImportArtifactKind,
): ImportValidationReport {
  const issues: ImportIssue[] = [];
  const unsupportedFields: string[] = [];

  // Stage 1: Parse input & validate JSON syntax
  const trimmed = typeof rawJsonOrText === 'string' ? rawJsonOrText.trim() : '';
  if (!trimmed) {
    issues.push({
      severity: 'error',
      stage: 'syntax',
      path: '$',
      code: 'EMPTY_INPUT',
      message: 'Import input is empty. Paste valid JSON or upload a .json file.',
    });
    return finalizeReport(null, null, issues, unsupportedFields, 'Empty Input', 0);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    issues.push({
      severity: 'error',
      stage: 'syntax',
      path: '$',
      code: 'INVALID_JSON_SYNTAX',
      message:
        err instanceof Error
          ? `Invalid JSON syntax: ${err.message}`
          : 'Invalid JSON syntax.',
    });
    return finalizeReport(null, null, issues, unsupportedFields, 'Invalid JSON', 0);
  }

  if (!isPlainObject(parsed)) {
    issues.push({
      severity: 'error',
      stage: 'syntax',
      path: '$',
      code: 'ROOT_MUST_BE_OBJECT',
      message: 'Import payload root must be a JSON object.',
    });
    return finalizeReport(null, null, issues, unsupportedFields, 'Invalid JSON Root', 0);
  }

  // Stage 2: Schema & version validation
  const rawSchemaVersion =
    typeof parsed.schema_version === 'string' ? parsed.schema_version.trim() : null;

  if (!rawSchemaVersion) {
    issues.push({
      severity: 'error',
      stage: 'schema_version',
      path: '$.schema_version',
      code: 'MISSING_SCHEMA_VERSION',
      message: 'Missing required "schema_version". Expected "1.0.0".',
    });
  } else if (rawSchemaVersion !== SUPPORTED_SCHEMA_VERSION) {
    issues.push({
      severity: 'error',
      stage: 'schema_version',
      path: '$.schema_version',
      code: 'UNSUPPORTED_SCHEMA_VERSION',
      message: `Unsupported schema_version "${rawSchemaVersion}". Supported version is "${SUPPORTED_SCHEMA_VERSION}".`,
    });
  }

  const rawArtifactType =
    typeof parsed.artifact_type === 'string' ? parsed.artifact_type.trim() : null;

  let resolvedKind: ImportArtifactKind | null = null;
  if (!rawArtifactType) {
    issues.push({
      severity: 'error',
      stage: 'schema_version',
      path: '$.artifact_type',
      code: 'MISSING_ARTIFACT_TYPE',
      message:
        'Missing required "artifact_type" ("syllabus", "book_syllabus_mapping", "resource_manifest", or "study_plan").',
    });
    resolvedKind = expectedKind ?? null;
  } else if (!VALID_ARTIFACT_KINDS.has(rawArtifactType as ImportArtifactKind)) {
    issues.push({
      severity: 'error',
      stage: 'schema_version',
      path: '$.artifact_type',
      code: 'UNSUPPORTED_ARTIFACT_TYPE',
      message: `Unsupported artifact_type "${rawArtifactType}".`,
    });
  } else {
    resolvedKind = rawArtifactType as ImportArtifactKind;
    if (expectedKind && resolvedKind !== expectedKind) {
      issues.push({
        severity: 'error',
        stage: 'schema_version',
        path: '$.artifact_type',
        code: 'ARTIFACT_TYPE_MISMATCH',
        message: `Expected artifact_type "${expectedKind}" but received "${resolvedKind}".`,
      });
    }
  }

  // Track preview summary defaults
  let previewTitle = asNonEmptyString(parsed.title) ?? 'Untitled Import Draft';
  let itemCount = 0;

  if (!resolvedKind) {
    return finalizeReport(
      null,
      rawSchemaVersion,
      issues,
      unsupportedFields,
      previewTitle,
      itemCount,
    );
  }

  // Stage 3–6 per artifactKind
  if (resolvedKind === 'syllabus') {
    collectUnknownKeys(parsed, SYLLABUS_TOP_KEYS, '$', unsupportedFields, issues);
    const title = asNonEmptyString(parsed.title);
    if (!title) {
      issues.push({
        severity: 'error',
        stage: 'fields',
        path: '$.title',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Syllabus "title" is required and must be a non-empty string.',
      });
    } else {
      previewTitle = title;
    }

    if (!Array.isArray(parsed.subjects) || parsed.subjects.length === 0) {
      issues.push({
        severity: 'error',
        stage: 'fields',
        path: '$.subjects',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Syllabus "subjects" must be a non-empty array.',
      });
    } else {
      itemCount = parsed.subjects.length;
      const seenSubjects = new Set<string>();
      const knownSubjKeys = new Set(['id', 'code', 'name', 'order', 'units']);

      parsed.subjects.forEach((subj, sIdx) => {
        const sPath = `$.subjects[${sIdx}]`;
        if (!isPlainObject(subj)) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: sPath,
            code: 'INVALID_ITEM_TYPE',
            message: 'Each subject entry must be an object.',
          });
          return;
        }
        collectUnknownKeys(subj, knownSubjKeys, sPath, unsupportedFields, issues);

        const sName = asNonEmptyString(subj.name);
        if (!sName) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: `${sPath}.name`,
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Subject "name" is required.',
          });
        } else {
          const normKey = sName.toLowerCase();
          if (seenSubjects.has(normKey)) {
            issues.push({
              severity: 'error',
              stage: 'duplicates',
              path: `${sPath}.name`,
              code: 'DUPLICATE_SUBJECT',
              message: `Duplicate subject name "${sName}" detected.`,
            });
          } else {
            seenSubjects.add(normKey);
          }
        }

        if (subj.units !== undefined && !Array.isArray(subj.units)) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: `${sPath}.units`,
            code: 'INVALID_FIELD_TYPE',
            message: 'Subject "units" must be an array when present.',
          });
        } else if (Array.isArray(subj.units)) {
          subj.units.forEach((unit, uIdx) => {
            const uPath = `${sPath}.units[${uIdx}]`;
            if (!isPlainObject(unit) || !asNonEmptyString(unit.title)) {
              issues.push({
                severity: 'error',
                stage: 'fields',
                path: `${uPath}.title`,
                code: 'MISSING_REQUIRED_FIELD',
                message: 'Each unit must have a non-empty "title".',
              });
            }
          });
        }
      });
    }

    // Business rule: Principle 15 anti-auto-verification
    if (isPlainObject(parsed.metadata)) {
      const meta = parsed.metadata;
      if (
        meta.verification_status === 'officially_verified' &&
        (meta.ai_generated === true || meta.official_evidence_verified !== true)
      ) {
        issues.push({
          severity: 'error',
          stage: 'business_rules',
          path: '$.metadata.verification_status',
          code: 'UNVERIFIED_OFFICIAL_CLAIM',
          message:
            'AI-generated or imported syllabuses cannot claim "officially_verified" without verified official authority evidence.',
        });
      }
    }
  } else if (resolvedKind === 'book_syllabus_mapping') {
    collectUnknownKeys(parsed, BOOK_MAPPING_TOP_KEYS, '$', unsupportedFields, issues);
    const meta = isPlainObject(parsed.metadata) ? parsed.metadata : null;
    const bookTitle = meta ? asNonEmptyString(meta.book_title) : null;
    if (!meta || !bookTitle) {
      issues.push({
        severity: 'error',
        stage: 'fields',
        path: '$.metadata.book_title',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Book mapping "metadata.book_title" is required.',
      });
    } else {
      previewTitle = `${bookTitle} — Syllabus Mapping`;
    }

    if (!Array.isArray(parsed.mappings) || parsed.mappings.length === 0) {
      issues.push({
        severity: 'error',
        stage: 'fields',
        path: '$.mappings',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Book mapping "mappings" must be a non-empty array.',
      });
    } else {
      itemCount = parsed.mappings.length;
      const seenPairs = new Set<string>();
      const knownMappingKeys = new Set([
        'syllabus_topic',
        'syllabus_topic_id',
        'book_chapter',
        'chapter_title',
        'subsections',
        'page_reference',
        'coverage',
        'confidence',
        'verification_status',
        'source_reference',
        'official_evidence_verified',
      ]);

      parsed.mappings.forEach((m, idx) => {
        const mPath = `$.mappings[${idx}]`;
        if (!isPlainObject(m)) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: mPath,
            code: 'INVALID_ITEM_TYPE',
            message: 'Each mapping entry must be an object.',
          });
          return;
        }
        collectUnknownKeys(m, knownMappingKeys, mPath, unsupportedFields, issues);

        const topic = asNonEmptyString(m.syllabus_topic);
        const chapter = asNonEmptyString(m.book_chapter);
        const chapterTitle = asNonEmptyString(m.chapter_title);

        if (!topic) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: `${mPath}.syllabus_topic`,
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Mapping "syllabus_topic" is required.',
          });
        }
        if (!chapter || !chapterTitle) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: `${mPath}.book_chapter`,
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Mapping "book_chapter" and "chapter_title" are required.',
          });
        }

        if (topic && chapter) {
          const pairKey = `${topic.toLowerCase()}::${chapter.toLowerCase()}`;
          if (seenPairs.has(pairKey)) {
            issues.push({
              severity: 'error',
              stage: 'duplicates',
              path: mPath,
              code: 'DUPLICATE_MAPPING',
              message: `Duplicate book-to-syllabus mapping for topic "${topic}" and "${chapter}".`,
            });
          } else {
            seenPairs.add(pairKey);
          }
        }

        if (
          m.verification_status === 'officially_verified' &&
          m.official_evidence_verified !== true
        ) {
          issues.push({
            severity: 'error',
            stage: 'business_rules',
            path: `${mPath}.verification_status`,
            code: 'UNVERIFIED_OFFICIAL_CLAIM',
            message:
              'Book mapping entry cannot claim "officially_verified" without explicit official evidence verification.',
          });
        }
      });
    }
  } else if (resolvedKind === 'resource_manifest') {
    collectUnknownKeys(parsed, RESOURCE_MANIFEST_TOP_KEYS, '$', unsupportedFields, issues);
    if (isPlainObject(parsed.metadata)) {
      previewTitle = asNonEmptyString(parsed.metadata.title) ?? 'Resource Manifest Draft';
    } else {
      previewTitle = 'Resource Manifest Draft';
    }

    if (!Array.isArray(parsed.resources) || parsed.resources.length === 0) {
      issues.push({
        severity: 'error',
        stage: 'fields',
        path: '$.resources',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Resource manifest "resources" must be a non-empty array.',
      });
    } else {
      itemCount = parsed.resources.length;
      const seenTitles = new Set<string>();
      const knownResourceKeys = new Set([
        'id',
        'title',
        'resource_kind',
        'visibility',
        'summary',
        'source_url_or_ref',
        'media_filename',
        'edition_or_version',
        'provenance_note',
        'licence_note',
        'syllabus_mappings',
      ]);

      parsed.resources.forEach((res, idx) => {
        const rPath = `$.resources[${idx}]`;
        if (!isPlainObject(res)) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: rPath,
            code: 'INVALID_ITEM_TYPE',
            message: 'Each resource entry must be an object.',
          });
          return;
        }
        collectUnknownKeys(res, knownResourceKeys, rPath, unsupportedFields, issues);

        const title = asNonEmptyString(res.title);
        if (!title) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: `${rPath}.title`,
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Resource "title" is required.',
          });
        } else {
          const normTitle = title.toLowerCase();
          if (seenTitles.has(normTitle)) {
            issues.push({
              severity: 'error',
              stage: 'duplicates',
              path: `${rPath}.title`,
              code: 'DUPLICATE_RESOURCE',
              message: `Duplicate resource "${title}" detected in manifest.`,
            });
          } else {
            seenTitles.add(normTitle);
          }
        }

        const kind = asNonEmptyString(res.resource_kind);
        if (!kind || !VALID_RESOURCE_KINDS.has(kind)) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: `${rPath}.resource_kind`,
            code: 'INVALID_RESOURCE_KIND',
            message: 'Resource "resource_kind" must be one of the supported resource kinds.',
          });
        }

        if (
          typeof res.source_url_or_ref === 'string' &&
          res.source_url_or_ref.startsWith('data:') &&
          res.source_url_or_ref.length > 512
        ) {
          issues.push({
            severity: 'error',
            stage: 'references',
            path: `${rPath}.source_url_or_ref`,
            code: 'EMBEDDED_BASE64_DISALLOWED',
            message:
              'Large embedded base64 assets are not allowed in JSON manifests. Reference media by filename using "media_filename".',
          });
        }

        if (Array.isArray(res.syllabus_mappings)) {
          res.syllabus_mappings.forEach((mapItem, mIdx) => {
            if (!isPlainObject(mapItem) || !asNonEmptyString(mapItem.syllabus_id)) {
              issues.push({
                severity: 'error',
                stage: 'references',
                path: `${rPath}.syllabus_mappings[${mIdx}].syllabus_id`,
                code: 'INVALID_SYLLABUS_REFERENCE',
                message: 'Each syllabus mapping reference requires a non-empty "syllabus_id".',
              });
            }
          });
        }
      });
    }
  } else if (resolvedKind === 'study_plan') {
    collectUnknownKeys(parsed, STUDY_PLAN_TOP_KEYS, '$', unsupportedFields, issues);
    const title = asNonEmptyString(parsed.title);
    if (!title) {
      issues.push({
        severity: 'error',
        stage: 'fields',
        path: '$.title',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Study plan "title" is required.',
      });
    } else {
      previewTitle = title;
    }

    // Business Rule (§19.4): Study plans MUST enter as drafts and NEVER auto-schedule
    if (parsed.status !== 'draft') {
      issues.push({
        severity: 'error',
        stage: 'business_rules',
        path: '$.status',
        code: 'STUDY_PLAN_MUST_BE_DRAFT',
        message:
          'Imported study plans must enter with "status": "draft" and cannot auto-publish.',
      });
    }

    if (parsed.auto_schedule === true) {
      issues.push({
        severity: 'error',
        stage: 'business_rules',
        path: '$.auto_schedule',
        code: 'AUTO_SCHEDULE_FORBIDDEN',
        message:
          'Imported study plans must not silently auto-schedule calendars ("auto_schedule" must be false or omitted).',
      });
    }

    if (!Array.isArray(parsed.sessions) || parsed.sessions.length === 0) {
      issues.push({
        severity: 'error',
        stage: 'fields',
        path: '$.sessions',
        code: 'MISSING_REQUIRED_FIELD',
        message: 'Study plan "sessions" must be a non-empty array.',
      });
    } else {
      itemCount = parsed.sessions.length;
      const seenSessions = new Set<string>();
      const knownSessionKeys = new Set([
        'id',
        'title',
        'syllabus_topic',
        'topic_id',
        'day_offset',
        'estimated_minutes',
        'activity_kind',
        'resource_refs',
        'notes',
      ]);

      parsed.sessions.forEach((sess, idx) => {
        const sPath = `$.sessions[${idx}]`;
        if (!isPlainObject(sess)) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: sPath,
            code: 'INVALID_ITEM_TYPE',
            message: 'Each study plan session must be an object.',
          });
          return;
        }
        collectUnknownKeys(sess, knownSessionKeys, sPath, unsupportedFields, issues);

        const sTitle = asNonEmptyString(sess.title);
        if (!sTitle) {
          issues.push({
            severity: 'error',
            stage: 'fields',
            path: `${sPath}.title`,
            code: 'MISSING_REQUIRED_FIELD',
            message: 'Study plan session "title" is required.',
          });
        } else {
          const dayKey =
            typeof sess.day_offset === 'number' ? String(sess.day_offset) : 'any';
          const dupKey = `${sTitle.toLowerCase()}::${dayKey}`;
          if (seenSessions.has(dupKey)) {
            issues.push({
              severity: 'error',
              stage: 'duplicates',
              path: sPath,
              code: 'DUPLICATE_PLAN_SESSION',
              message: `Duplicate study session "${sTitle}" on day_offset ${dayKey}.`,
            });
          } else {
            seenSessions.add(dupKey);
          }
        }

        if (sess.estimated_minutes !== undefined && sess.estimated_minutes !== null) {
          if (
            typeof sess.estimated_minutes !== 'number' ||
            !Number.isFinite(sess.estimated_minutes) ||
            sess.estimated_minutes <= 0 ||
            sess.estimated_minutes > 720
          ) {
            issues.push({
              severity: 'error',
              stage: 'business_rules',
              path: `${sPath}.estimated_minutes`,
              code: 'INVALID_SESSION_DURATION',
              message: 'Session "estimated_minutes" must be between 1 and 720.',
            });
          }
        }
      });
    }
  }

  return finalizeReport(
    resolvedKind,
    rawSchemaVersion,
    issues,
    unsupportedFields,
    previewTitle,
    itemCount,
  );
}

function finalizeReport(
  artifactKind: ImportArtifactKind | null,
  schemaVersion: string | null,
  issues: ImportIssue[],
  unsupportedFields: string[],
  title: string,
  itemCount: number,
): ImportValidationReport {
  let warningsCount = 0;
  let errorsCount = 0;

  for (const issue of issues) {
    if (issue.severity === 'error') {
      errorsCount++;
    } else {
      warningsCount++;
    }
  }

  return {
    valid: errorsCount === 0,
    artifactKind,
    schemaVersion,
    issues,
    warningsCount,
    errorsCount,
    unsupportedFields,
    previewSummary: {
      title,
      itemCount,
      draftOnly: true,
      requiresApproval: true,
    },
  };
}
