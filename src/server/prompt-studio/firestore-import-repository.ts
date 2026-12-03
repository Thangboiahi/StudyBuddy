import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
import {
  PromptImportRepositoryError,
  assertValidImportJobId,
  type CreateImportJobInput,
  type ImportArtifactKind,
  type ImportJobFilter,
  type ImportJobRecord,
  type ImportJobStatus,
  type ImportRepository,
  type ImportValidationReport,
  type UpdateImportJobInput,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

const VALID_ARTIFACT_KINDS = new Set<ImportArtifactKind>([
  'syllabus',
  'book_syllabus_mapping',
  'resource_manifest',
  'study_plan',
]);

const VALID_JOB_STATUSES = new Set<ImportJobStatus>([
  'validated_draft',
  'approved_imported',
  'rejected_invalid',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function normalizeJob(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): ImportJobRecord | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  if (!ownerUserId) return null;

  const workspaceScope =
    data.workspaceScope === 'institution' ? 'institution' : 'personal';

  const artifactKind: ImportArtifactKind =
    typeof data.artifactKind === 'string' &&
    VALID_ARTIFACT_KINDS.has(data.artifactKind as ImportArtifactKind)
      ? (data.artifactKind as ImportArtifactKind)
      : 'syllabus';

  const status: ImportJobStatus =
    typeof data.status === 'string' &&
    VALID_JOB_STATUSES.has(data.status as ImportJobStatus)
      ? (data.status as ImportJobStatus)
      : 'rejected_invalid';

  const report: ImportValidationReport = isRecord(data.report)
    ? (data.report as unknown as ImportValidationReport)
    : {
        valid: false,
        artifactKind,
        schemaVersion: null,
        issues: [],
        warningsCount: 0,
        errorsCount: 1,
        unsupportedFields: [],
        previewSummary: {
          title: 'Corrupted Import Record',
          itemCount: 0,
          draftOnly: true,
          requiresApproval: true,
        },
      };

  return {
    id,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId,
    tenantId: typeof data.tenantId === 'string' ? data.tenantId : null,
    artifactKind,
    sourceSchemaVersion: asNonEmptyString(data.sourceSchemaVersion, '1.0.0'),
    status,
    report,
    rawInputSnapshot: typeof data.rawInputSnapshot === 'string' ? data.rawInputSnapshot : '',
    approvedByUserId:
      typeof data.approvedByUserId === 'string' ? data.approvedByUserId : null,
    approvedAt: typeof data.approvedAt === 'string' ? data.approvedAt : null,
    materializedTargetType:
      data.materializedTargetType === 'syllabus_draft' ||
      data.materializedTargetType === 'learning_resource_draft' ||
      data.materializedTargetType === 'personal_goal_draft' ||
      data.materializedTargetType === 'personal_note_draft'
        ? data.materializedTargetType
        : null,
    materializedTargetIds: Array.isArray(data.materializedTargetIds)
      ? data.materializedTargetIds.filter((v): v is string => typeof v === 'string')
      : [],
    materializedAt:
      typeof data.materializedAt === 'string' ? data.materializedAt : null,
    materializedSummary:
      typeof data.materializedSummary === 'string'
        ? data.materializedSummary
        : null,
    idempotencyKey:
      typeof data.idempotencyKey === 'string' ? data.idempotencyKey : null,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestoreImportRepository implements ImportRepository {
  readonly providerName = 'firestore-prompt-import';

  private cachedApp: App | null = null;
  private cachedDb: Firestore | null = null;

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new PromptImportRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firebase Admin persistence is not configured for import jobs.',
      );
    }
  }

  private getDb(): Firestore {
    if (this.cachedDb) {
      return this.cachedDb;
    }

    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new PromptImportRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firebase Admin persistence is not configured for import jobs.',
      );
    }

    const existing = getApps().find((a) => a.name === FIREBASE_ADMIN_APP_NAME);
    if (existing) {
      this.cachedApp = existing;
    } else {
      this.cachedApp = initializeApp(
        {
          credential: cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey,
          }),
          projectId: config.projectId,
        },
        FIREBASE_ADMIN_APP_NAME,
      );
    }

    this.cachedDb = getFirestore(this.cachedApp);
    return this.cachedDb;
  }

  async createJob(input: CreateImportJobInput): Promise<ImportJobRecord> {
    this.assertConfigured();
    const db = this.getDb();
    const ownerUserId = input.ownerUserId.trim();
    if (!ownerUserId) {
      throw new PromptImportRepositoryError(
        'INVALID_IMPORT_INPUT',
        'ownerUserId is required.',
      );
    }

    const docRef = input.id
      ? db.collection('importJobs').doc(assertValidImportJobId(input.id, 'jobId'))
      : db.collection('importJobs').doc();
    const nowIso = new Date().toISOString();

    const record: ImportJobRecord = {
      id: docRef.id,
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

    try {
      await docRef.set(record);
      return record;
    } catch {
      throw new PromptImportRepositoryError(
        'IMPORT_STORAGE_ERROR',
        'Unable to create import job in Firestore.',
      );
    }
  }

  async getJobById(id: string): Promise<ImportJobRecord | null> {
    this.assertConfigured();
    const safeId = assertValidImportJobId(id, 'jobId');
    try {
      const snap = await this.getDb().collection('importJobs').doc(safeId).get();
      if (!snap.exists) return null;
      const data = snap.data();
      if (!isRecord(data)) return null;
      return normalizeJob(safeId, data, new Date().toISOString());
    } catch (error) {
      if (error instanceof PromptImportRepositoryError) throw error;
      throw new PromptImportRepositoryError(
        'IMPORT_STORAGE_ERROR',
        'Unable to read import job from Firestore.',
      );
    }
  }

  async findByIdempotencyKey(
    ownerUserId: string,
    workspaceScope: 'personal' | 'institution',
    idempotencyKey: string,
  ): Promise<ImportJobRecord | null> {
    this.assertConfigured();
    const trimmedKey = idempotencyKey.trim();
    if (!trimmedKey) return null;

    try {
      const snap = await this.getDb()
        .collection('importJobs')
        .where('ownerUserId', '==', ownerUserId)
        .where('workspaceScope', '==', workspaceScope)
        .where('idempotencyKey', '==', trimmedKey)
        .limit(1)
        .get();

      const doc = snap.docs[0];
      if (!doc) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeJob(doc.id, data, new Date().toISOString());
    } catch (error) {
      if (error instanceof PromptImportRepositoryError) throw error;
      throw new PromptImportRepositoryError(
        'IMPORT_STORAGE_ERROR',
        'Unable to query import idempotency key.',
      );
    }
  }

  async updateJob(
    id: string,
    patch: UpdateImportJobInput,
  ): Promise<ImportJobRecord> {
    this.assertConfigured();
    const safeId = assertValidImportJobId(id, 'jobId');
    const db = this.getDb();
    const docRef = db.collection('importJobs').doc(safeId);

    try {
      const snap = await docRef.get();
      if (!snap.exists) {
        throw new PromptImportRepositoryError(
          'IMPORT_JOB_NOT_FOUND',
          `Import job "${safeId}" not found.`,
        );
      }
      const existingData = snap.data();
      if (!isRecord(existingData)) {
        throw new PromptImportRepositoryError(
          'IMPORT_STORAGE_ERROR',
          'Corrupted import job record.',
        );
      }

      const nowIso = new Date().toISOString();
      const updateFields: Record<string, unknown> = {
        updatedAt: nowIso,
      };
      if (patch.status !== undefined) updateFields.status = patch.status;
      if (patch.approvedByUserId !== undefined) {
        updateFields.approvedByUserId = patch.approvedByUserId;
      }
      if (patch.approvedAt !== undefined) {
        updateFields.approvedAt = patch.approvedAt;
      }
      if (patch.materializedTargetType !== undefined) {
        updateFields.materializedTargetType = patch.materializedTargetType;
      }
      if (patch.materializedTargetIds !== undefined) {
        updateFields.materializedTargetIds = [...patch.materializedTargetIds];
      }
      if (patch.materializedAt !== undefined) {
        updateFields.materializedAt = patch.materializedAt;
      }
      if (patch.materializedSummary !== undefined) {
        updateFields.materializedSummary = patch.materializedSummary;
      }

      await docRef.update(updateFields);
      const existing = normalizeJob(safeId, existingData, nowIso);
      if (!existing) {
        throw new PromptImportRepositoryError(
          'IMPORT_STORAGE_ERROR',
          'Unable to normalize updated import job.',
        );
      }

      return {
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
    } catch (error) {
      if (error instanceof PromptImportRepositoryError) throw error;
      throw new PromptImportRepositoryError(
        'IMPORT_STORAGE_ERROR',
        'Unable to update import job in Firestore.',
      );
    }
  }

  async listJobs(filter?: ImportJobFilter): Promise<ImportJobRecord[]> {
    this.assertConfigured();
    try {
      let queryRef: FirebaseFirestore.Query = this.getDb().collection('importJobs');
      if (filter?.ownerUserId !== undefined) {
        queryRef = queryRef.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.workspaceScope !== undefined) {
        queryRef = queryRef.where('workspaceScope', '==', filter.workspaceScope);
      }
      if (filter?.tenantId !== undefined && filter.tenantId !== null) {
        queryRef = queryRef.where('tenantId', '==', filter.tenantId);
      }

      const snap = await queryRef.get();
      const nowIso = new Date().toISOString();
      const results: ImportJobRecord[] = [];
      for (const doc of snap.docs) {
        const data = doc.data();
        if (!isRecord(data)) continue;
        const normalized = normalizeJob(doc.id, data, nowIso);
        if (!normalized) continue;
        if (filter?.tenantId === null && normalized.tenantId !== null) continue;
        if (
          filter?.artifactKind !== undefined &&
          normalized.artifactKind !== filter.artifactKind
        ) {
          continue;
        }
        if (filter?.status !== undefined && normalized.status !== filter.status) {
          continue;
        }
        results.push(normalized);
      }
      return results;
    } catch (error) {
      if (error instanceof PromptImportRepositoryError) throw error;
      throw new PromptImportRepositoryError(
        'IMPORT_STORAGE_ERROR',
        'Unable to list import jobs from Firestore.',
      );
    }
  }
}
