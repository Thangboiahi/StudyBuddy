import 'server-only';
import {
  PromptImportRepositoryError,
  assertValidImportJobId,
  type CreateImportJobInput,
  type ImportJobFilter,
  type ImportJobRecord,
  type ImportRepository,
  type UpdateImportJobInput,
} from './types';

export class MemoryImportRepository implements ImportRepository {
  readonly providerName = 'in-memory-prompt-import';

  private jobs: ImportJobRecord[] = [];
  private counter = 100;

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.jobs = [];
    this.counter = 100;
  }

  async createJob(input: CreateImportJobInput): Promise<ImportJobRecord> {
    const ownerUserId = input.ownerUserId.trim();
    if (!ownerUserId) {
      throw new PromptImportRepositoryError(
        'INVALID_IMPORT_INPUT',
        'ownerUserId is required.',
      );
    }

    const id = input.id
      ? assertValidImportJobId(input.id, 'jobId')
      : `imp-${++this.counter}`;
    const nowIso = new Date().toISOString();

    const record: ImportJobRecord = {
      id,
      schemaVersion: 1,
      workspaceScope: input.workspaceScope,
      ownerUserId,
      tenantId: input.tenantId,
      artifactKind: input.artifactKind,
      sourceSchemaVersion: input.sourceSchemaVersion,
      status: input.status,
      report: JSON.parse(JSON.stringify(input.report)),
      rawInputSnapshot: input.rawInputSnapshot,
      approvedByUserId: null,
      approvedAt: null,
      materializedTargetType: null,
      materializedTargetIds: [],
      materializedAt: null,
      materializedSummary: null,
      idempotencyKey: input.idempotencyKey ?? null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.jobs.push(record);
    return { ...record };
  }

  async getJobById(id: string): Promise<ImportJobRecord | null> {
    const safeId = assertValidImportJobId(id, 'jobId');
    const found = this.jobs.find((j) => j.id === safeId);
    return found ? { ...found } : null;
  }

  async findByIdempotencyKey(
    ownerUserId: string,
    workspaceScope: 'personal' | 'institution',
    idempotencyKey: string,
  ): Promise<ImportJobRecord | null> {
    const trimmedKey = idempotencyKey.trim();
    if (!trimmedKey) return null;

    const match = this.jobs.find(
      (j) =>
        j.ownerUserId === ownerUserId &&
        j.workspaceScope === workspaceScope &&
        j.idempotencyKey === trimmedKey,
    );
    return match ? { ...match } : null;
  }

  async updateJob(
    id: string,
    patch: UpdateImportJobInput,
  ): Promise<ImportJobRecord> {
    const safeId = assertValidImportJobId(id, 'jobId');
    const idx = this.jobs.findIndex((j) => j.id === safeId);
    if (idx === -1) {
      throw new PromptImportRepositoryError(
        'IMPORT_JOB_NOT_FOUND',
        `Import job "${safeId}" not found.`,
      );
    }

    const existing = this.jobs[idx]!;
    const nowIso = new Date().toISOString();
    const updated: ImportJobRecord = {
      ...existing,
      status: patch.status ?? existing.status,
      approvedByUserId:
        patch.approvedByUserId !== undefined
          ? patch.approvedByUserId
          : existing.approvedByUserId,
      approvedAt:
        patch.approvedAt !== undefined ? patch.approvedAt : existing.approvedAt,
      materializedTargetType:
        patch.materializedTargetType !== undefined
          ? patch.materializedTargetType
          : (existing.materializedTargetType ?? null),
      materializedTargetIds:
        patch.materializedTargetIds !== undefined
          ? [...patch.materializedTargetIds]
          : [...(existing.materializedTargetIds ?? [])],
      materializedAt:
        patch.materializedAt !== undefined
          ? patch.materializedAt
          : (existing.materializedAt ?? null),
      materializedSummary:
        patch.materializedSummary !== undefined
          ? patch.materializedSummary
          : (existing.materializedSummary ?? null),
      updatedAt: nowIso,
    };

    this.jobs[idx] = updated;
    return { ...updated };
  }

  async listJobs(filter?: ImportJobFilter): Promise<ImportJobRecord[]> {
    return this.jobs
      .filter((j) => {
        if (filter?.ownerUserId !== undefined && j.ownerUserId !== filter.ownerUserId) {
          return false;
        }
        if (filter?.workspaceScope !== undefined && j.workspaceScope !== filter.workspaceScope) {
          return false;
        }
        if (filter?.tenantId !== undefined && j.tenantId !== filter.tenantId) {
          return false;
        }
        if (filter?.artifactKind !== undefined && j.artifactKind !== filter.artifactKind) {
          return false;
        }
        if (filter?.status !== undefined && j.status !== filter.status) {
          return false;
        }
        return true;
      })
      .map((j) => ({ ...j }));
  }
}
