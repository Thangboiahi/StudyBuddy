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
  VALID_ATTEMPT_MODES,
  type AttemptMode,
} from '@/server/exam-delivery/types';
import {
  deepCloneEvaluation,
  validateEvaluationRecordFields,
} from './memory-evaluation-repository';
import {
  EvaluationRepositoryError,
  VALID_EVALUATION_RELEASE_STATUSES,
  VALID_EVALUATION_STATUSES,
  VALID_EVALUATION_WORKSPACE_SCOPES,
  assertValidEvaluationId,
  type AttemptEvaluationRecord,
  type EvaluationListFilter,
  type EvaluationReleaseStatus,
  type EvaluationRepository,
  type EvaluationStatus,
  type EvaluationWorkspaceScope,
  type QuestionEvaluationEntry,
  type RecalculationRecord,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function normalizeEvaluationRecordFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): AttemptEvaluationRecord | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const attemptId = asNonEmptyString(data.attemptId, '');
  const testId = asNonEmptyString(data.testId, '');
  const publishedSnapshotId = asNonEmptyString(data.publishedSnapshotId, '');
  if (!ownerUserId || !attemptId || !testId || !publishedSnapshotId) {
    return null;
  }

  const workspaceScope: EvaluationWorkspaceScope =
    typeof data.workspaceScope === 'string' &&
    VALID_EVALUATION_WORKSPACE_SCOPES.has(
      data.workspaceScope as EvaluationWorkspaceScope,
    )
      ? (data.workspaceScope as EvaluationWorkspaceScope)
      : 'personal';

  const mode: AttemptMode =
    typeof data.mode === 'string' &&
    VALID_ATTEMPT_MODES.has(data.mode as AttemptMode)
      ? (data.mode as AttemptMode)
      : 'examination';

  const evaluationStatus: EvaluationStatus =
    typeof data.evaluationStatus === 'string' &&
    VALID_EVALUATION_STATUSES.has(data.evaluationStatus as EvaluationStatus)
      ? (data.evaluationStatus as EvaluationStatus)
      : 'pending_review';

  const releaseStatus: EvaluationReleaseStatus =
    typeof data.releaseStatus === 'string' &&
    VALID_EVALUATION_RELEASE_STATUSES.has(
      data.releaseStatus as EvaluationReleaseStatus,
    )
      ? (data.releaseStatus as EvaluationReleaseStatus)
      : 'unreleased';

  const questionEvaluations = Array.isArray(data.questionEvaluations)
    ? deepCloneEvaluation<QuestionEvaluationEntry[]>(
        data.questionEvaluations as QuestionEvaluationEntry[],
      )
    : [];

  const recalculationHistory = Array.isArray(data.recalculationHistory)
    ? deepCloneEvaluation<RecalculationRecord[]>(
        data.recalculationHistory as RecalculationRecord[],
      )
    : [];

  return {
    id,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId,
    tenantId: asNullableString(data.tenantId),
    attemptId,
    testId,
    publishedSnapshotId,
    snapshotVersionNumber:
      typeof data.snapshotVersionNumber === 'number' &&
      Number.isFinite(data.snapshotVersionNumber) &&
      data.snapshotVersionNumber >= 1
        ? Math.round(data.snapshotVersionNumber)
        : 1,
    mode,
    isFirstEligibleRankingAttempt:
      typeof data.isFirstEligibleRankingAttempt === 'boolean'
        ? data.isFirstEligibleRankingAttempt
        : false,
    mandatoryHumanReview:
      typeof data.mandatoryHumanReview === 'boolean'
        ? data.mandatoryHumanReview
        : false,
    evaluationStatus,
    releaseStatus,
    releasedAt: asNullableString(data.releasedAt),
    releasedByUserId: asNullableString(data.releasedByUserId),
    totalObtainedMarks:
      typeof data.totalObtainedMarks === 'number' &&
      Number.isFinite(data.totalObtainedMarks)
        ? data.totalObtainedMarks
        : 0,
    totalMaxMarks:
      typeof data.totalMaxMarks === 'number' &&
      Number.isFinite(data.totalMaxMarks)
        ? data.totalMaxMarks
        : 0,
    totalNegativeMarks:
      typeof data.totalNegativeMarks === 'number' &&
      Number.isFinite(data.totalNegativeMarks)
        ? data.totalNegativeMarks
        : 0,
    accuracyPercent:
      typeof data.accuracyPercent === 'number' &&
      Number.isFinite(data.accuracyPercent)
        ? data.accuracyPercent
        : 0,
    completionPercent:
      typeof data.completionPercent === 'number' &&
      Number.isFinite(data.completionPercent)
        ? data.completionPercent
        : 0,
    timeSpentSeconds:
      typeof data.timeSpentSeconds === 'number' &&
      Number.isFinite(data.timeSpentSeconds) &&
      data.timeSpentSeconds >= 0
        ? Math.round(data.timeSpentSeconds)
        : 0,
    questionEvaluations,
    recalculationHistory,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestoreEvaluationRepository implements EvaluationRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new EvaluationRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Evaluation persistence is not configured.',
      );
    }

    let app: App | undefined = getApps().find(
      (candidate) => candidate.name === FIREBASE_ADMIN_APP_NAME,
    );

    if (!app) {
      app = initializeApp(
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

    return getFirestore(app);
  }

  async createEvaluation(
    record: AttemptEvaluationRecord,
  ): Promise<AttemptEvaluationRecord> {
    validateEvaluationRecordFields(record);
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('attemptEvaluations').doc(record.id);

    try {
      const existing = await docRef.get();
      if (existing.exists) {
        throw new EvaluationRepositoryError(
          'VALIDATION_ERROR',
          `Evaluation "${record.id}" already exists.`,
        );
      }
      const cloned = deepCloneEvaluation(record);
      await docRef.set(cloned);
      return deepCloneEvaluation(cloned);
    } catch (error) {
      if (error instanceof EvaluationRepositoryError) throw error;
      throw new EvaluationRepositoryError(
        'EVALUATION_STORAGE_ERROR',
        `Failed to create evaluation "${record.id}".`,
      );
    }
  }

  async getEvaluationById(
    evaluationId: string,
  ): Promise<AttemptEvaluationRecord | null> {
    const safeId = assertValidEvaluationId(evaluationId, 'evaluationId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('attemptEvaluations').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeEvaluationRecordFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof EvaluationRepositoryError) throw error;
      throw new EvaluationRepositoryError(
        'EVALUATION_STORAGE_ERROR',
        `Failed to retrieve evaluation "${safeId}".`,
      );
    }
  }

  async getEvaluationByAttemptId(
    attemptId: string,
  ): Promise<AttemptEvaluationRecord | null> {
    const safeAttemptId = assertValidEvaluationId(attemptId, 'attemptId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('attemptEvaluations')
        .where('attemptId', '==', safeAttemptId)
        .limit(1)
        .get();
      const firstDoc = snapshot.docs[0];
      if (!firstDoc) return null;
      const data = firstDoc.data();
      if (!isRecord(data)) return null;
      return normalizeEvaluationRecordFromStore(firstDoc.id, data, nowIso);
    } catch (error) {
      if (error instanceof EvaluationRepositoryError) throw error;
      throw new EvaluationRepositoryError(
        'EVALUATION_STORAGE_ERROR',
        `Failed to query evaluation for attempt "${safeAttemptId}".`,
      );
    }
  }

  async saveEvaluation(
    record: AttemptEvaluationRecord,
  ): Promise<AttemptEvaluationRecord> {
    validateEvaluationRecordFields(record);
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('attemptEvaluations').doc(record.id);

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new EvaluationRepositoryError(
          'NOT_FOUND',
          `Evaluation "${record.id}" not found.`,
        );
      }
      const cloned = deepCloneEvaluation(record);
      await docRef.set(cloned);
      return deepCloneEvaluation(cloned);
    } catch (error) {
      if (error instanceof EvaluationRepositoryError) throw error;
      throw new EvaluationRepositoryError(
        'EVALUATION_STORAGE_ERROR',
        `Failed to save evaluation "${record.id}".`,
      );
    }
  }

  async listEvaluations(
    filter?: EvaluationListFilter,
  ): Promise<AttemptEvaluationRecord[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db.collection('attemptEvaluations');
      if (filter?.ownerUserId !== undefined) {
        query = query.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.testId !== undefined) {
        query = query.where('testId', '==', filter.testId);
      }
      if (filter?.attemptId !== undefined) {
        query = query.where('attemptId', '==', filter.attemptId);
      }
      if (filter?.publishedSnapshotId !== undefined) {
        query = query.where(
          'publishedSnapshotId',
          '==',
          filter.publishedSnapshotId,
        );
      }
      if (filter?.mode !== undefined) {
        query = query.where('mode', '==', filter.mode);
      }
      if (filter?.releaseStatus !== undefined) {
        query = query.where('releaseStatus', '==', filter.releaseStatus);
      }
      if (filter?.evaluationStatus !== undefined) {
        query = query.where('evaluationStatus', '==', filter.evaluationStatus);
      }
      if (filter?.tenantId !== undefined) {
        query = query.where('tenantId', '==', filter.tenantId);
      }

      const snapshot = await query.get();
      const results: AttemptEvaluationRecord[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeEvaluationRecordFromStore(doc.id, data, nowIso);
          if (item) results.push(item);
        }
      }
      results.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return results;
    } catch (error) {
      if (error instanceof EvaluationRepositoryError) throw error;
      throw new EvaluationRepositoryError(
        'EVALUATION_STORAGE_ERROR',
        'Failed to list attempt evaluations.',
      );
    }
  }
}
