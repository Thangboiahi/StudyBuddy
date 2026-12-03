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
  deepCloneLearningLoop,
  validateLinkFields,
  validateTopicMasteryFields,
} from './memory-learning-loop-repository';
import {
  LearningLoopRepositoryError,
  VALID_LINKED_ACTIVITY_KINDS,
  assertValidLearningLoopId,
  assertValidTopicKey,
  type LearningLoopRepository,
  type LinkedActivityKind,
  type PlanActivityAssessmentLink,
  type TopicMasteryRecord,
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

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asNullablePercent(value: unknown): number | null {
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
    ? value
    : null;
}

function normalizeLinkFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): PlanActivityAssessmentLink | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const instanceId = asNonEmptyString(data.instanceId, '');
  const scheduleItemId = asNonEmptyString(data.scheduleItemId, '');
  if (!ownerUserId || !instanceId || !scheduleItemId) {
    return null;
  }

  const kind: LinkedActivityKind =
    typeof data.kind === 'string' &&
    VALID_LINKED_ACTIVITY_KINDS.has(data.kind as LinkedActivityKind)
      ? (data.kind as LinkedActivityKind)
      : 'practice';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId,
    instanceId,
    scheduleItemId,
    kind,
    testId: asNullableString(data.testId),
    publishedSnapshotId: asNullableString(data.publishedSnapshotId),
    externalAssignmentRef: asNullableString(data.externalAssignmentRef),
    titleSnapshot: asNonEmptyString(data.titleSnapshot, 'Linked Activity'),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeTopicMasteryFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): TopicMasteryRecord | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const topicKey = asNonEmptyString(data.topicKey, '');
  if (!ownerUserId || !topicKey) {
    return null;
  }

  const assessedQuestionCount = Math.max(
    0,
    Math.round(asFiniteNumber(data.assessedQuestionCount, 0)),
  );
  const correctQuestionCount = Math.min(
    assessedQuestionCount,
    Math.max(0, Math.round(asFiniteNumber(data.correctQuestionCount, 0))),
  );
  const syncedEvaluationIds = Array.isArray(data.syncedEvaluationIds)
    ? data.syncedEvaluationIds.filter(
        (item): item is string =>
          typeof item === 'string' && item.trim().length > 0,
      )
    : [];

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId,
    topicKey,
    syllabusId: asNullableString(data.syllabusId),
    subjectId: asNullableString(data.subjectId),
    selfReportedCoveragePercent: Math.min(
      100,
      Math.max(0, asFiniteNumber(data.selfReportedCoveragePercent, 0)),
    ),
    measuredAssessmentMasteryPercent: Math.min(
      100,
      Math.max(0, asFiniteNumber(data.measuredAssessmentMasteryPercent, 0)),
    ),
    assessedQuestionCount,
    correctQuestionCount,
    practiceAccuracyPercent: asNullablePercent(data.practiceAccuracyPercent),
    examinationAccuracyPercent: asNullablePercent(
      data.examinationAccuracyPercent,
    ),
    syncedEvaluationIds,
    lastAssessedAt: asNullableString(data.lastAssessedAt),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestoreLearningLoopRepository implements LearningLoopRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new LearningLoopRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Learning loop persistence is not configured.',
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

  async saveLink(
    link: PlanActivityAssessmentLink,
  ): Promise<PlanActivityAssessmentLink> {
    validateLinkFields(link);
    const db = this.getFirestoreOrThrow();

    try {
      const cloned = deepCloneLearningLoop(link);
      await db.collection('planActivityLinks').doc(cloned.id).set(cloned);
      return deepCloneLearningLoop(cloned);
    } catch (error) {
      if (error instanceof LearningLoopRepositoryError) throw error;
      throw new LearningLoopRepositoryError(
        'LEARNING_LOOP_STORAGE_ERROR',
        `Failed to save plan activity link "${link.id}".`,
      );
    }
  }

  async getLinkById(
    linkId: string,
  ): Promise<PlanActivityAssessmentLink | null> {
    const safeId = assertValidLearningLoopId(linkId, 'linkId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('planActivityLinks').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeLinkFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof LearningLoopRepositoryError) throw error;
      throw new LearningLoopRepositoryError(
        'LEARNING_LOOP_STORAGE_ERROR',
        `Failed to load plan activity link "${safeId}".`,
      );
    }
  }

  async listLinksByOwner(
    ownerUserId: string,
    instanceId?: string,
  ): Promise<PlanActivityAssessmentLink[]> {
    const safeOwner = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
    const safeInstance =
      instanceId !== undefined
        ? assertValidLearningLoopId(instanceId, 'instanceId')
        : undefined;
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db
        .collection('planActivityLinks')
        .where('ownerUserId', '==', safeOwner);
      if (safeInstance !== undefined) {
        query = query.where('instanceId', '==', safeInstance);
      }

      const snapshot = await query.get();
      const results: PlanActivityAssessmentLink[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeLinkFromStore(doc.id, data, nowIso);
          if (item) results.push(item);
        }
      }
      results.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return results;
    } catch (error) {
      if (error instanceof LearningLoopRepositoryError) throw error;
      throw new LearningLoopRepositoryError(
        'LEARNING_LOOP_STORAGE_ERROR',
        'Failed to list plan activity links.',
      );
    }
  }

  async deleteLink(linkId: string): Promise<void> {
    const safeId = assertValidLearningLoopId(linkId, 'linkId');
    const db = this.getFirestoreOrThrow();

    try {
      await db.collection('planActivityLinks').doc(safeId).delete();
    } catch (error) {
      if (error instanceof LearningLoopRepositoryError) throw error;
      throw new LearningLoopRepositoryError(
        'LEARNING_LOOP_STORAGE_ERROR',
        `Failed to delete plan activity link "${safeId}".`,
      );
    }
  }

  async upsertTopicMastery(
    record: TopicMasteryRecord,
  ): Promise<TopicMasteryRecord> {
    validateTopicMasteryFields(record);
    const db = this.getFirestoreOrThrow();

    try {
      const cloned = deepCloneLearningLoop(record);
      await db.collection('topicMasteryRecords').doc(cloned.id).set(cloned);
      return deepCloneLearningLoop(cloned);
    } catch (error) {
      if (error instanceof LearningLoopRepositoryError) throw error;
      throw new LearningLoopRepositoryError(
        'LEARNING_LOOP_STORAGE_ERROR',
        `Failed to save topic mastery record "${record.id}".`,
      );
    }
  }

  async getTopicMasteryByOwnerAndTopic(
    ownerUserId: string,
    topicKey: string,
  ): Promise<TopicMasteryRecord | null> {
    const safeOwner = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
    const safeTopic = assertValidTopicKey(topicKey);
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('topicMasteryRecords')
        .where('ownerUserId', '==', safeOwner)
        .where('topicKey', '==', safeTopic)
        .limit(1)
        .get();
      const firstDoc = snapshot.docs[0];
      if (!firstDoc) return null;
      const data = firstDoc.data();
      if (!isRecord(data)) return null;
      return normalizeTopicMasteryFromStore(firstDoc.id, data, nowIso);
    } catch (error) {
      if (error instanceof LearningLoopRepositoryError) throw error;
      throw new LearningLoopRepositoryError(
        'LEARNING_LOOP_STORAGE_ERROR',
        `Failed to retrieve topic mastery record for "${safeTopic}".`,
      );
    }
  }

  async listTopicMasteryByOwner(
    ownerUserId: string,
  ): Promise<TopicMasteryRecord[]> {
    const safeOwner = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('topicMasteryRecords')
        .where('ownerUserId', '==', safeOwner)
        .get();
      const results: TopicMasteryRecord[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeTopicMasteryFromStore(doc.id, data, nowIso);
          if (item) results.push(item);
        }
      }
      results.sort((a, b) => a.topicKey.localeCompare(b.topicKey));
      return results;
    } catch (error) {
      if (error instanceof LearningLoopRepositoryError) throw error;
      throw new LearningLoopRepositoryError(
        'LEARNING_LOOP_STORAGE_ERROR',
        'Failed to list topic mastery records.',
      );
    }
  }
}
