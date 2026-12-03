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
  deepCloneAttempt,
  validateAttemptRecordFields,
} from './memory-attempt-repository';
import {
  ExamDeliveryRepositoryError,
  VALID_ATTEMPT_MODES,
  VALID_ATTEMPT_STATUSES,
  VALID_ATTEMPT_WORKSPACE_SCOPES,
  assertValidExamDeliveryId,
  type AttemptAnswerRecord,
  type AttemptListFilter,
  type AttemptMode,
  type AttemptRepository,
  type AttemptSectionRuntime,
  type AttemptStatus,
  type AttemptWorkspaceScope,
  type TestAttemptRecord,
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

function normalizeAttemptRecordFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): TestAttemptRecord | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const testId = asNonEmptyString(data.testId, '');
  const publishedSnapshotId = asNonEmptyString(data.publishedSnapshotId, '');
  if (!ownerUserId || !testId || !publishedSnapshotId) return null;

  const workspaceScope: AttemptWorkspaceScope =
    typeof data.workspaceScope === 'string' &&
    VALID_ATTEMPT_WORKSPACE_SCOPES.has(
      data.workspaceScope as AttemptWorkspaceScope,
    )
      ? (data.workspaceScope as AttemptWorkspaceScope)
      : 'personal';

  const mode: AttemptMode =
    typeof data.mode === 'string' &&
    VALID_ATTEMPT_MODES.has(data.mode as AttemptMode)
      ? (data.mode as AttemptMode)
      : 'examination';

  const status: AttemptStatus =
    typeof data.status === 'string' &&
    VALID_ATTEMPT_STATUSES.has(data.status as AttemptStatus)
      ? (data.status as AttemptStatus)
      : 'waiting_lobby';

  const sectionRuntimes = Array.isArray(data.sectionRuntimes)
    ? deepCloneAttempt<AttemptSectionRuntime[]>(
        data.sectionRuntimes as AttemptSectionRuntime[],
      )
    : [];

  const answersByQuestionSnapshotId = isRecord(data.answersByQuestionSnapshotId)
    ? deepCloneAttempt<Record<string, AttemptAnswerRecord>>(
        data.answersByQuestionSnapshotId as Record<string, AttemptAnswerRecord>,
      )
    : {};

  return {
    id,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId,
    tenantId: asNullableString(data.tenantId),
    testId,
    publishedSnapshotId,
    snapshotVersionNumber:
      typeof data.snapshotVersionNumber === 'number' &&
      Number.isFinite(data.snapshotVersionNumber) &&
      data.snapshotVersionNumber >= 1
        ? Math.round(data.snapshotVersionNumber)
        : 1,
    mode,
    attemptNumber:
      typeof data.attemptNumber === 'number' &&
      Number.isFinite(data.attemptNumber) &&
      data.attemptNumber >= 1
        ? Math.round(data.attemptNumber)
        : 1,
    isFirstEligibleRankingAttempt:
      typeof data.isFirstEligibleRankingAttempt === 'boolean'
        ? data.isFirstEligibleRankingAttempt
        : false,
    status,
    waitingLobbyEnteredAt: asNonEmptyString(
      data.waitingLobbyEnteredAt,
      nowIso,
    ),
    lobbyCountdownEndsAt: asNonEmptyString(data.lobbyCountdownEndsAt, nowIso),
    startedAt: asNullableString(data.startedAt),
    officialDeadlineAt: asNullableString(data.officialDeadlineAt),
    graceDeadlineAt: asNullableString(data.graceDeadlineAt),
    submittedAt: asNullableString(data.submittedAt),
    activeSectionId: asNullableString(data.activeSectionId),
    sectionRuntimes,
    answersByQuestionSnapshotId,
    submissionIdempotencyKey: asNullableString(data.submissionIdempotencyKey),
    clientDisconnectEvents:
      typeof data.clientDisconnectEvents === 'number' &&
      Number.isFinite(data.clientDisconnectEvents) &&
      data.clientDisconnectEvents >= 0
        ? Math.round(data.clientDisconnectEvents)
        : 0,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestoreAttemptRepository implements AttemptRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new ExamDeliveryRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Exam delivery persistence is not configured.',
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

  async createAttempt(record: TestAttemptRecord): Promise<TestAttemptRecord> {
    validateAttemptRecordFields(record);
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('testAttempts').doc(record.id);

    try {
      const existing = await docRef.get();
      if (existing.exists) {
        throw new ExamDeliveryRepositoryError(
          'VALIDATION_ERROR',
          `Attempt "${record.id}" already exists.`,
        );
      }
      const cloned = deepCloneAttempt(record);
      await docRef.set(cloned);
      return deepCloneAttempt(cloned);
    } catch (error) {
      if (error instanceof ExamDeliveryRepositoryError) throw error;
      throw new ExamDeliveryRepositoryError(
        'EXAM_DELIVERY_STORAGE_ERROR',
        `Failed to create attempt "${record.id}".`,
      );
    }
  }

  async getAttemptById(attemptId: string): Promise<TestAttemptRecord | null> {
    const safeId = assertValidExamDeliveryId(attemptId, 'attemptId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('testAttempts').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeAttemptRecordFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof ExamDeliveryRepositoryError) throw error;
      throw new ExamDeliveryRepositoryError(
        'EXAM_DELIVERY_STORAGE_ERROR',
        `Failed to retrieve attempt "${safeId}".`,
      );
    }
  }

  async saveAttempt(record: TestAttemptRecord): Promise<TestAttemptRecord> {
    validateAttemptRecordFields(record);
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('testAttempts').doc(record.id);

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new ExamDeliveryRepositoryError(
          'NOT_FOUND',
          `Attempt "${record.id}" not found.`,
        );
      }
      const cloned = deepCloneAttempt(record);
      await docRef.set(cloned);
      return deepCloneAttempt(cloned);
    } catch (error) {
      if (error instanceof ExamDeliveryRepositoryError) throw error;
      throw new ExamDeliveryRepositoryError(
        'EXAM_DELIVERY_STORAGE_ERROR',
        `Failed to save attempt "${record.id}".`,
      );
    }
  }

  async listAttempts(filter?: AttemptListFilter): Promise<TestAttemptRecord[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db.collection('testAttempts');
      if (filter?.ownerUserId !== undefined) {
        query = query.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.testId !== undefined) {
        query = query.where('testId', '==', filter.testId);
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
      if (filter?.status !== undefined) {
        query = query.where('status', '==', filter.status);
      }
      if (filter?.tenantId !== undefined) {
        query = query.where('tenantId', '==', filter.tenantId);
      }

      const snapshot = await query.get();
      const results: TestAttemptRecord[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeAttemptRecordFromStore(doc.id, data, nowIso);
          if (item) results.push(item);
        }
      }
      results.sort((a, b) => {
        if (a.attemptNumber !== b.attemptNumber) {
          return a.attemptNumber - b.attemptNumber;
        }
        return a.createdAt.localeCompare(b.createdAt);
      });
      return results;
    } catch (error) {
      if (error instanceof ExamDeliveryRepositoryError) throw error;
      throw new ExamDeliveryRepositoryError(
        'EXAM_DELIVERY_STORAGE_ERROR',
        'Failed to list test attempts.',
      );
    }
  }

  async findByOwnerAndTest(
    ownerUserId: string,
    testId: string,
  ): Promise<TestAttemptRecord[]> {
    const safeOwnerId = assertValidExamDeliveryId(ownerUserId, 'ownerUserId');
    const safeTestId = assertValidExamDeliveryId(testId, 'testId');
    return this.listAttempts({
      ownerUserId: safeOwnerId,
      testId: safeTestId,
    });
  }

  async findByOwnerAndIdempotencyKey(
    ownerUserId: string,
    submissionIdempotencyKey: string,
  ): Promise<TestAttemptRecord | null> {
    const safeOwnerId = assertValidExamDeliveryId(ownerUserId, 'ownerUserId');
    const trimmedKey = submissionIdempotencyKey.trim();
    if (!trimmedKey) return null;

    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('testAttempts')
        .where('ownerUserId', '==', safeOwnerId)
        .where('submissionIdempotencyKey', '==', trimmedKey)
        .limit(1)
        .get();

      const firstDoc = snapshot.docs[0];
      if (!firstDoc) return null;
      const data = firstDoc.data();
      if (!isRecord(data)) return null;
      return normalizeAttemptRecordFromStore(firstDoc.id, data, nowIso);
    } catch (error) {
      if (error instanceof ExamDeliveryRepositoryError) throw error;
      throw new ExamDeliveryRepositoryError(
        'EXAM_DELIVERY_STORAGE_ERROR',
        'Failed to query attempt by idempotency key.',
      );
    }
  }
}
