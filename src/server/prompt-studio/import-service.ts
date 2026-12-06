import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  createLearnerGoal,
  getActiveLearnerWorkspaceRepository,
  saveLearnerNote,
} from '@/server/learner-workspace/learner-workspace-service';
import {
  LearnerWorkspaceError,
  type LearnerWorkspaceRepository,
} from '@/server/learner-workspace/types';
import {
  createLearningResource,
  createSyllabusDraft,
  getActiveSyllabusResourceRepository,
} from '@/server/syllabus-resources/syllabus-resource-service';
import {
  SyllabusResourceRepositoryError,
  type LearningObjectiveNode,
  type ResourceKind,
  type ResourceSyllabusMapping,
  type SubjectNode,
  type SubtopicNode,
  type SyllabusResourceRepository,
  type TopicNode,
  type UnitNode,
} from '@/server/syllabus-resources/types';
import { FirestoreImportRepository } from './firestore-import-repository';
import { validateImportPayload } from './import-pipeline';
import {
  PromptImportRepositoryError,
  assertValidImportJobId,
  type ImportArtifactKind,
  type ImportJobFilter,
  type ImportJobRecord,
  type ImportRepository,
  type MaterializedDraftTargetType,
} from './types';

export const defaultImportRepository: ImportRepository =
  new FirestoreImportRepository();

let testingImportRepository: ImportRepository | null = null;

export function getActiveImportRepository(): ImportRepository {
  if (testingImportRepository) {
    return testingImportRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().promptStudio;
  }
  return defaultImportRepository;
}

export function setImportRepositoryForTesting(
  repository: ImportRepository | null,
): void {
  testingImportRepository = repository;
}

export interface StageImportDraftInput {
  readonly ownerUserId: string;
  readonly workspaceScope?: 'personal' | 'institution';
  readonly tenantId?: string | null;
  readonly rawInput: string;
  readonly expectedKind?: ImportArtifactKind;
  readonly idempotencyKey?: string;
}

export async function stageImportDraft(
  input: StageImportDraftInput,
  repository: ImportRepository = getActiveImportRepository(),
): Promise<ImportJobRecord> {
  const ownerUserId = input.ownerUserId.trim();
  if (!ownerUserId) {
    throw new PromptImportRepositoryError(
      'INVALID_IMPORT_INPUT',
      'ownerUserId is required to stage an import draft.',
    );
  }

  const workspaceScope = input.workspaceScope ?? 'personal';
  const tenantId = input.tenantId ?? null;

  if (workspaceScope === 'institution' && (!tenantId || !tenantId.trim())) {
    throw new PromptImportRepositoryError(
      'INVALID_IMPORT_INPUT',
      'tenantId is required when staging an institution-scoped import.',
    );
  }

  if (workspaceScope === 'personal' && tenantId !== null) {
    throw new PromptImportRepositoryError(
      'INVALID_IMPORT_INPUT',
      'Personal import drafts must not carry an institutional tenantId.',
    );
  }

  if (input.idempotencyKey?.trim()) {
    const existing = await repository.findByIdempotencyKey(
      ownerUserId,
      workspaceScope,
      input.idempotencyKey.trim(),
    );
    if (existing) {
      return existing;
    }
  }

  const report = validateImportPayload(input.rawInput, input.expectedKind);
  const artifactKind: ImportArtifactKind =
    report.artifactKind ?? input.expectedKind ?? 'syllabus';

  return repository.createJob({
    workspaceScope,
    ownerUserId,
    tenantId,
    artifactKind,
    sourceSchemaVersion: report.schemaVersion ?? 'unknown',
    status: report.valid ? 'validated_draft' : 'rejected_invalid',
    report,
    rawInputSnapshot: input.rawInput,
    idempotencyKey: input.idempotencyKey?.trim() || null,
  });
}

export interface ApproveDraftImportInput {
  readonly jobId: string;
  readonly approvedByUserId: string;
  readonly workspaceScope?: 'personal' | 'institution';
  readonly tenantId?: string | null;
}

export async function approveDraftImport(
  input: ApproveDraftImportInput,
  repository: ImportRepository = getActiveImportRepository(),
): Promise<ImportJobRecord> {
  const approverId = input.approvedByUserId.trim();
  if (!approverId) {
    throw new PromptImportRepositoryError(
      'INVALID_IMPORT_INPUT',
      'approvedByUserId is required to approve a draft import.',
    );
  }

  const job = await repository.getJobById(input.jobId);
  if (!job) {
    throw new PromptImportRepositoryError(
      'IMPORT_JOB_NOT_FOUND',
      `Import job "${input.jobId}" not found.`,
    );
  }

  if (job.ownerUserId !== approverId) {
    throw new PromptImportRepositoryError(
      'IMPORT_ACCESS_DENIED',
      'Only the owning user may approve this import draft.',
    );
  }

  if (
    input.workspaceScope !== undefined &&
    job.workspaceScope !== input.workspaceScope
  ) {
    throw new PromptImportRepositoryError(
      'IMPORT_ACCESS_DENIED',
      'Workspace scope mismatch on import approval.',
    );
  }

  if (input.tenantId !== undefined && job.tenantId !== input.tenantId) {
    throw new PromptImportRepositoryError(
      'IMPORT_ACCESS_DENIED',
      'Tenant mismatch on import approval.',
    );
  }

  if (!job.report.valid || job.status === 'rejected_invalid') {
    throw new PromptImportRepositoryError(
      'IMPORT_NOT_VALID',
      'Cannot approve an import draft that contains validation errors.',
    );
  }

  if (job.status === 'approved_imported') {
    return job;
  }

  const updated = await repository.updateJob(job.id, {
    status: 'approved_imported',
    approvedByUserId: approverId,
    approvedAt: new Date().toISOString(),
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'import.draft.approved',
    actorUserId: approverId,
    actorRoleContext: 'learner',
    tenantId: updated.tenantId,
    targetResourceType: 'import_job',
    targetResourceId: updated.id,
    outcome: 'success',
    reasonCode: 'IMPORT_DRAFT_APPROVED',
    requestId: `imp-approve-${updated.id}`,
    metadata: {
      artifactKind: updated.artifactKind,
      workspaceScope: updated.workspaceScope,
      draftOnly: true,
    },
  });

  return updated;
}

export interface MaterializeDraftOptions {
  readonly workspaceScope?: 'personal' | 'institution';
  readonly tenantId?: string | null;
  readonly importRepository?: ImportRepository;
  readonly syllabusResourceRepository?: SyllabusResourceRepository;
  readonly learnerWorkspaceRepository?: LearnerWorkspaceRepository;
}

export interface MaterializeDraftResult {
  readonly record: ImportJobRecord;
  readonly targetType: MaterializedDraftTargetType;
  readonly createdIds: readonly string[];
  readonly summary: string;
  readonly draftOnly: true;
  readonly autoPublished: false;
  readonly autoScheduled: false;
}

const RESOURCE_KINDS = new Set<ResourceKind>([
  'book_reference',
  'document',
  'article',
  'video',
  'question_bank_ref',
  'test_ref',
  'guide',
]);

function asPlainObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function mapObjectiveNodes(
  rawObjectives: unknown,
  prefix: string,
): LearningObjectiveNode[] {
  if (!Array.isArray(rawObjectives)) return [];
  const result: LearningObjectiveNode[] = [];
  rawObjectives.forEach((item, index) => {
    const obj = asPlainObject(item);
    if (!obj) return;
    const title = asTrimmedString(obj.title);
    if (!title) return;
    const code = asTrimmedString(obj.code);
    const summary = asTrimmedString(obj.summary);
    result.push({
      id: asTrimmedString(obj.id) ?? `${prefix}-obj-${index + 1}`,
      title,
      ...(code ? { code } : {}),
      ...(summary ? { summary } : {}),
    });
  });
  return result;
}

function mapSubtopicNodes(rawSubtopics: unknown, prefix: string): SubtopicNode[] {
  if (!Array.isArray(rawSubtopics)) return [];
  const result: SubtopicNode[] = [];
  rawSubtopics.forEach((item, index) => {
    const sub = asPlainObject(item);
    if (!sub) return;
    const title = asTrimmedString(sub.title);
    if (!title) return;
    const id = asTrimmedString(sub.id) ?? `${prefix}-sub-${index + 1}`;
    result.push({
      id,
      title,
      order: typeof sub.order === 'number' ? sub.order : index + 1,
      objectives: mapObjectiveNodes(sub.objectives, id),
    });
  });
  return result;
}

function mapTopicNodes(rawTopics: unknown, prefix: string): TopicNode[] {
  if (!Array.isArray(rawTopics)) return [];
  const result: TopicNode[] = [];
  rawTopics.forEach((item, index) => {
    const topic = asPlainObject(item);
    if (!topic) return;
    const title = asTrimmedString(topic.title);
    if (!title) return;
    const id = asTrimmedString(topic.id) ?? `${prefix}-topic-${index + 1}`;
    result.push({
      id,
      title,
      order: typeof topic.order === 'number' ? topic.order : index + 1,
      subtopics: mapSubtopicNodes(topic.subtopics, id),
      objectives: mapObjectiveNodes(topic.objectives, id),
    });
  });
  return result;
}

function mapUnitNodes(rawUnits: unknown, prefix: string): UnitNode[] {
  if (!Array.isArray(rawUnits)) return [];
  const result: UnitNode[] = [];
  rawUnits.forEach((item, index) => {
    const unit = asPlainObject(item);
    if (!unit) return;
    const title = asTrimmedString(unit.title);
    if (!title) return;
    const id = asTrimmedString(unit.id) ?? `${prefix}-unit-${index + 1}`;
    result.push({
      id,
      title,
      order: typeof unit.order === 'number' ? unit.order : index + 1,
      topics: mapTopicNodes(unit.topics, id),
    });
  });
  return result;
}

function mapSubjectNodes(rawSubjects: unknown, jobId: string): SubjectNode[] {
  if (!Array.isArray(rawSubjects)) return [];
  const result: SubjectNode[] = [];
  rawSubjects.forEach((item, index) => {
    const subj = asPlainObject(item);
    if (!subj) return;
    const name = asTrimmedString(subj.name);
    if (!name) return;
    const id = asTrimmedString(subj.id) ?? `${jobId}-subj-${index + 1}`;
    const code = asTrimmedString(subj.code);
    result.push({
      id,
      name,
      ...(code ? { code } : {}),
      order: typeof subj.order === 'number' ? subj.order : index + 1,
      units: mapUnitNodes(subj.units, id),
    });
  });
  return result;
}

function mapDownstreamPersistenceError(error: unknown): never {
  if (error instanceof PromptImportRepositoryError) {
    throw error;
  }
  if (
    error instanceof SyllabusResourceRepositoryError ||
    error instanceof LearnerWorkspaceError
  ) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      throw new PromptImportRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        error.message,
      );
    }
    throw new PromptImportRepositoryError('IMPORT_NOT_VALID', error.message);
  }
  throw error;
}

/**
 * Approves a valid staged import draft (or reuses an existing approval idempotently)
 * and materialises personal draft workspace records without auto-publishing or
 * silently scheduling calendar sessions.
 */
export async function materializeApprovedImportDraft(
  jobId: string,
  actorUserId: string,
  options: MaterializeDraftOptions = {},
): Promise<MaterializeDraftResult> {
  const safeActorId = actorUserId.trim();
  if (!safeActorId) {
    throw new PromptImportRepositoryError(
      'INVALID_IMPORT_INPUT',
      'actorUserId is required to materialise an import draft.',
    );
  }
  const safeJobId = assertValidImportJobId(jobId, 'jobId');

  const importRepo = options.importRepository ?? getActiveImportRepository();
  const syllabusResourceRepo =
    options.syllabusResourceRepository ?? getActiveSyllabusResourceRepository();
  const learnerWorkspaceRepo =
    options.learnerWorkspaceRepository ?? getActiveLearnerWorkspaceRepository();

  const approvedJob = await approveDraftImport(
    {
      jobId: safeJobId,
      approvedByUserId: safeActorId,
      workspaceScope: options.workspaceScope,
      tenantId: options.tenantId,
    },
    importRepo,
  );

  // Idempotent return if this job was already materialised
  if (
    approvedJob.materializedAt &&
    approvedJob.materializedTargetType &&
    approvedJob.materializedTargetIds &&
    approvedJob.materializedTargetIds.length > 0
  ) {
    return {
      record: approvedJob,
      targetType: approvedJob.materializedTargetType,
      createdIds: [...approvedJob.materializedTargetIds],
      summary:
        approvedJob.materializedSummary ??
        'Import draft already materialised into personal workspace drafts.',
      draftOnly: true,
      autoPublished: false,
      autoScheduled: false,
    };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(approvedJob.rawInputSnapshot);
  } catch {
    throw new PromptImportRepositoryError(
      'IMPORT_NOT_VALID',
      'Stored import snapshot is not valid JSON and cannot be materialised.',
    );
  }

  const parsed = asPlainObject(parsedRaw);
  if (!parsed) {
    throw new PromptImportRepositoryError(
      'IMPORT_NOT_VALID',
      'Stored import snapshot must be a JSON object.',
    );
  }

  let targetType: MaterializedDraftTargetType;
  let createdIds: string[] = [];
  let summary: string;

  try {
    if (approvedJob.artifactKind === 'syllabus') {
      const meta = asPlainObject(parsed.metadata);
      const syllabus = await createSyllabusDraft(
        {
          ownerUserId: safeActorId,
          tenantId: null,
          workspaceScope: 'personal',
          title:
            asTrimmedString(parsed.title) ??
            approvedJob.report.previewSummary.title,
          versionLabel: asTrimmedString(parsed.version_label) ?? '1.0.0-draft',
          issuerAuthority: asTrimmedString(meta?.issuer_authority) ?? null,
          sourceKind: 'imported',
          sourceReference: asTrimmedString(meta?.source_reference) ?? null,
          applicableYear: asTrimmedString(meta?.applicable_year) ?? null,
          verificationStatus:
            meta?.ai_generated === true
              ? 'ai_generated_unverified'
              : 'imported_unverified',
          isAiGenerated: meta?.ai_generated === true,
          isImported: true,
          hasOfficialEvidence: false,
          licenceNote: asTrimmedString(meta?.licence_note) ?? null,
          subjects: mapSubjectNodes(parsed.subjects, approvedJob.id),
        },
        syllabusResourceRepo,
      );
      targetType = 'syllabus_draft';
      createdIds = [syllabus.id];
      summary = `Materialised personal syllabus draft "${syllabus.title}" (${syllabus.verificationStatus}; not auto-published).`;
    } else if (approvedJob.artifactKind === 'resource_manifest') {
      const rawResources = Array.isArray(parsed.resources) ? parsed.resources : [];
      if (rawResources.length === 0) {
        throw new PromptImportRepositoryError(
          'IMPORT_NOT_VALID',
          'Resource manifest contains no resource entries to materialise.',
        );
      }

      const ids: string[] = [];
      for (const entry of rawResources) {
        const resObj = asPlainObject(entry);
        if (!resObj) continue;
        const rawKind = asTrimmedString(resObj.resource_kind) as ResourceKind | null;
        const resourceKind: ResourceKind =
          rawKind && RESOURCE_KINDS.has(rawKind) ? rawKind : 'guide';
        const mappings: ResourceSyllabusMapping[] = Array.isArray(
          resObj.syllabus_mappings,
        )
          ? resObj.syllabus_mappings
              .map((m) => asPlainObject(m))
              .filter((m): m is Record<string, unknown> => m !== null)
              .map((m) => {
                const syllabusId = asTrimmedString(m.syllabus_id) ?? 'unlinked-draft';
                const subjectId = asTrimmedString(m.subject_id);
                const unitId = asTrimmedString(m.unit_id);
                const topicId = asTrimmedString(m.topic_id);
                const subtopicId = asTrimmedString(m.subtopic_id);
                return {
                  syllabusId,
                  ...(subjectId ? { subjectId } : {}),
                  ...(unitId ? { unitId } : {}),
                  ...(topicId ? { topicId } : {}),
                  ...(subtopicId ? { subtopicId } : {}),
                };
              })
          : [];

        const rawProvenance = asTrimmedString(resObj.provenance_note);
        const createdResource = await createLearningResource(
          {
            ownerUserId: safeActorId,
            tenantId: null,
            workspaceScope: 'personal',
            title: asTrimmedString(resObj.title) ?? 'Imported Resource Draft',
            resourceKind,
            // Never auto-publish imported manifests; keep private draft visibility
            visibility: 'private',
            summary: asTrimmedString(resObj.summary) ?? '',
            sourceUrlOrRef:
              asTrimmedString(resObj.source_url_or_ref) ??
              asTrimmedString(resObj.media_filename) ??
              null,
            editionOrVersion: asTrimmedString(resObj.edition_or_version) ?? null,
            provenanceNote: rawProvenance
              ? `${rawProvenance} (draft unverified import)`
              : 'Imported via JSON Import Centre (draft unverified provenance)',
            licenceNote: asTrimmedString(resObj.licence_note) ?? null,
            syllabusMappings: mappings,
          },
          syllabusResourceRepo,
        );
        ids.push(createdResource.id);
      }

      if (ids.length === 0) {
        throw new PromptImportRepositoryError(
          'IMPORT_NOT_VALID',
          'No valid resource entries could be materialised.',
        );
      }
      targetType = 'learning_resource_draft';
      createdIds = ids;
      summary = `Materialised ${ids.length} private personal resource draft(s) (draft unverified provenance; not auto-published).`;
    } else if (approvedJob.artifactKind === 'study_plan') {
      const sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
      const planTitle =
        asTrimmedString(parsed.title) ?? approvedJob.report.previewSummary.title;
      // Study plans create ONLY a personal goal draft — never auto-schedule calendar items
      const goal = await createLearnerGoal(
        safeActorId,
        {
          title: `${planTitle} (Draft Plan)`,
          targetLabel: `${sessions.length} draft session(s) — manual scheduling only`,
        },
        learnerWorkspaceRepo,
      );
      targetType = 'personal_goal_draft';
      createdIds = [goal.id];
      summary = `Materialised personal goal draft "${goal.title}" (draft only; zero calendar sessions auto-scheduled).`;
    } else {
      // book_syllabus_mapping -> create personal study note draft summarizing mapped chapters
      const meta = asPlainObject(parsed.metadata);
      const bookTitle = asTrimmedString(meta?.book_title) ?? 'Book Mapping Draft';
      const mappings = Array.isArray(parsed.mappings) ? parsed.mappings : [];
      const previewLines = mappings
        .slice(0, 10)
        .map((entry) => {
          const obj = asPlainObject(entry);
          if (!obj) return null;
          const topic = asTrimmedString(obj.syllabus_topic) ?? 'Topic';
          const chapter = asTrimmedString(obj.book_chapter) ?? 'Chapter';
          const chapterTitle = asTrimmedString(obj.chapter_title) ?? '';
          return `- ${topic}: ${chapter}${chapterTitle ? ` (${chapterTitle})` : ''}`;
        })
        .filter((line): line is string => line !== null);

      const note = await saveLearnerNote(
        safeActorId,
        {
          title: `${bookTitle} — Syllabus Mapping Draft`,
          topicTag: 'book-mapping-draft',
          body:
            previewLines.length > 0
              ? `Imported draft mapping (${mappings.length} entries; unverified):\n${previewLines.join('\n')}`
              : `Imported draft mapping (${mappings.length} entries; unverified).`,
        },
        learnerWorkspaceRepo,
      );
      targetType = 'personal_note_draft';
      createdIds = [note.id];
      summary = `Materialised personal book-mapping note draft "${note.title}" (draft only; not auto-published).`;
    }
  } catch (error) {
    mapDownstreamPersistenceError(error);
  }

  const updatedRecord = await importRepo.updateJob(approvedJob.id, {
    materializedTargetType: targetType,
    materializedTargetIds: createdIds,
    materializedAt: new Date().toISOString(),
    materializedSummary: summary,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'import.draft.materialized',
    actorUserId: safeActorId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: targetType,
    targetResourceId: createdIds[0] ?? approvedJob.id,
    outcome: 'success',
    reasonCode: 'IMPORT_DRAFT_MATERIALIZED_PERSONAL',
    requestId: `imp-materialize-${approvedJob.id}`,
    metadata: {
      jobId: approvedJob.id,
      artifactKind: approvedJob.artifactKind,
      createdCount: createdIds.length,
      draftOnly: true,
      autoPublished: false,
      autoScheduled: false,
    },
  });

  return {
    record: updatedRecord,
    targetType,
    createdIds,
    summary,
    draftOnly: true,
    autoPublished: false,
    autoScheduled: false,
  };
}

export async function listImportJobsForOwner(
  filter: ImportJobFilter,
  repository: ImportRepository = getActiveImportRepository(),
): Promise<ImportJobRecord[]> {
  return repository.listJobs(filter);
}

export const PromptImportService = {
  stageImportDraft,
  approveDraftImport,
  materializeApprovedImportDraft,
  listImportJobsForOwner,
} as const;
