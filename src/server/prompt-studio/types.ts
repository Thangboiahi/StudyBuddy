import 'server-only';

export type PromptTaskKind =
  | 'syllabus_extraction'
  | 'syllabus_hierarchy'
  | 'book_toc_extraction'
  | 'book_syllabus_mapping'
  | 'study_plan_generation'
  | 'resource_mapping'
  | 'batch_continuation';

export type ImportArtifactKind =
  | 'syllabus'
  | 'book_syllabus_mapping'
  | 'resource_manifest'
  | 'study_plan';

export type ImportIssueSeverity = 'warning' | 'error';

export type ImportIssueStage =
  | 'syntax'
  | 'schema_version'
  | 'fields'
  | 'references'
  | 'duplicates'
  | 'business_rules';

export interface ImportIssue {
  readonly severity: ImportIssueSeverity;
  readonly stage: ImportIssueStage;
  readonly path: string;
  readonly code: string;
  readonly message: string;
}

export interface ImportPreviewSummary {
  readonly title: string;
  readonly itemCount: number;
  readonly draftOnly: true;
  readonly requiresApproval: true;
}

export interface ImportValidationReport {
  readonly valid: boolean;
  readonly artifactKind: ImportArtifactKind | null;
  readonly schemaVersion: string | null;
  readonly issues: ImportIssue[];
  readonly warningsCount: number;
  readonly errorsCount: number;
  readonly unsupportedFields: string[];
  readonly previewSummary: ImportPreviewSummary;
}

export type ImportJobStatus =
  | 'validated_draft'
  | 'approved_imported'
  | 'rejected_invalid';

export type MaterializedDraftTargetType =
  | 'syllabus_draft'
  | 'learning_resource_draft'
  | 'personal_goal_draft'
  | 'personal_note_draft';

export interface ImportJobRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal' | 'institution';
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly artifactKind: ImportArtifactKind;
  readonly sourceSchemaVersion: string;
  readonly status: ImportJobStatus;
  readonly report: ImportValidationReport;
  readonly rawInputSnapshot: string;
  readonly approvedByUserId?: string | null;
  readonly approvedAt?: string | null;
  readonly materializedTargetType?: MaterializedDraftTargetType | null;
  readonly materializedTargetIds?: readonly string[];
  readonly materializedAt?: string | null;
  readonly materializedSummary?: string | null;
  readonly idempotencyKey?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PromptSpec {
  readonly taskKind: PromptTaskKind;
  readonly creditsConsumed: 0;
  readonly zeroCreditExternalAi: true;
  readonly promptText: string;
  readonly expectedSchemaVersion: '1.0.0';
  readonly guidanceChecklist: string[];
}

export type PromptImportErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'IMPORT_JOB_NOT_FOUND'
  | 'INVALID_IMPORT_INPUT'
  | 'IMPORT_ACCESS_DENIED'
  | 'IMPORT_NOT_VALID'
  | 'IMPORT_STORAGE_ERROR';

export class PromptImportRepositoryError extends Error {
  constructor(
    public readonly code: PromptImportErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'PromptImportRepositoryError';
  }
}

export function assertValidImportJobId(value: string, label = 'jobId'): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new PromptImportRepositoryError(
      'INVALID_IMPORT_INPUT',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

export interface CreateImportJobInput {
  readonly id?: string;
  readonly workspaceScope: 'personal' | 'institution';
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly artifactKind: ImportArtifactKind;
  readonly sourceSchemaVersion: string;
  readonly status: ImportJobStatus;
  readonly report: ImportValidationReport;
  readonly rawInputSnapshot: string;
  readonly idempotencyKey?: string | null;
}

export interface UpdateImportJobInput {
  readonly status?: ImportJobStatus;
  readonly approvedByUserId?: string | null;
  readonly approvedAt?: string | null;
  readonly materializedTargetType?: MaterializedDraftTargetType | null;
  readonly materializedTargetIds?: readonly string[];
  readonly materializedAt?: string | null;
  readonly materializedSummary?: string | null;
}

export interface ImportJobFilter {
  readonly ownerUserId?: string;
  readonly workspaceScope?: 'personal' | 'institution';
  readonly tenantId?: string | null;
  readonly artifactKind?: ImportArtifactKind;
  readonly status?: ImportJobStatus;
}

export interface ImportRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createJob(input: CreateImportJobInput): Promise<ImportJobRecord>;
  getJobById(id: string): Promise<ImportJobRecord | null>;
  findByIdempotencyKey(
    ownerUserId: string,
    workspaceScope: 'personal' | 'institution',
    idempotencyKey: string,
  ): Promise<ImportJobRecord | null>;
  updateJob(id: string, patch: UpdateImportJobInput): Promise<ImportJobRecord>;
  listJobs(filter?: ImportJobFilter): Promise<ImportJobRecord[]>;
}
