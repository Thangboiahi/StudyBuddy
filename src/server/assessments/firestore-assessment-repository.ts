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
  buildNormalizedTestDraftRecord,
  deepClone,
  deepFreeze,
  validateAndNormalizeSections,
  validateTestDraftRecordFields,
} from './memory-assessment-repository';
import {
  AssessmentRepositoryError,
  VALID_LATE_ENTRY_POLICIES,
  VALID_RANKING_VISIBILITIES,
  VALID_RESULT_RELEASE_POLICIES,
  VALID_TEST_EVALUATION_MODES,
  VALID_TEST_MONETIZATION_KINDS,
  VALID_TEST_SCOPES,
  VALID_TEST_STATUSES,
  VALID_TEST_TIMING_MODES,
  VALID_TEST_VISIBILITIES,
  assertValidAssessmentId,
  defaultMonetizationForTestScope,
  defaultVisibilityForTestScope,
  type AssessmentRepository,
  type CreateTestDraftInput,
  type LateEntryPolicy,
  type PublishedTestSnapshot,
  type RankingVisibility,
  type ResultReleasePolicy,
  type TestDefinitionRecord,
  type TestEvaluationMode,
  type TestListFilter,
  type TestMonetizationKind,
  type TestScope,
  type TestSectionConfig,
  type TestStatus,
  type TestTimingMode,
  type TestVisibility,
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

function normalizeTestDefinitionFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): TestDefinitionRecord | null {
  const title = asNonEmptyString(data.title, '');
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  if (!title || !ownerUserId) return null;

  const workspaceScope: TestScope =
    typeof data.workspaceScope === 'string' &&
    VALID_TEST_SCOPES.has(data.workspaceScope as TestScope)
      ? (data.workspaceScope as TestScope)
      : 'personal';

  const timingMode: TestTimingMode =
    typeof data.timingMode === 'string' &&
    VALID_TEST_TIMING_MODES.has(data.timingMode as TestTimingMode)
      ? (data.timingMode as TestTimingMode)
      : 'overall';

  const visibility: TestVisibility =
    typeof data.visibility === 'string' &&
    VALID_TEST_VISIBILITIES.has(data.visibility as TestVisibility)
      ? (data.visibility as TestVisibility)
      : defaultVisibilityForTestScope(workspaceScope);

  const monetizationKind: TestMonetizationKind =
    typeof data.monetizationKind === 'string' &&
    VALID_TEST_MONETIZATION_KINDS.has(
      data.monetizationKind as TestMonetizationKind,
    )
      ? (data.monetizationKind as TestMonetizationKind)
      : defaultMonetizationForTestScope(workspaceScope);

  const evaluationMode: TestEvaluationMode =
    typeof data.evaluationMode === 'string' &&
    VALID_TEST_EVALUATION_MODES.has(data.evaluationMode as TestEvaluationMode)
      ? (data.evaluationMode as TestEvaluationMode)
      : 'deterministic_auto';

  const resultReleasePolicy: ResultReleasePolicy =
    typeof data.resultReleasePolicy === 'string' &&
    VALID_RESULT_RELEASE_POLICIES.has(
      data.resultReleasePolicy as ResultReleasePolicy,
    )
      ? (data.resultReleasePolicy as ResultReleasePolicy)
      : 'immediate_after_submission';

  const rankingVisibility: RankingVisibility =
    typeof data.rankingVisibility === 'string' &&
    VALID_RANKING_VISIBILITIES.has(data.rankingVisibility as RankingVisibility)
      ? (data.rankingVisibility as RankingVisibility)
      : 'public';

  const lateEntryPolicy: LateEntryPolicy =
    typeof data.lateEntryPolicy === 'string' &&
    VALID_LATE_ENTRY_POLICIES.has(data.lateEntryPolicy as LateEntryPolicy)
      ? (data.lateEntryPolicy as LateEntryPolicy)
      : 'disallow';

  const status: TestStatus =
    typeof data.status === 'string' &&
    VALID_TEST_STATUSES.has(data.status as TestStatus)
      ? (data.status as TestStatus)
      : 'draft';

  const sections = Array.isArray(data.sections)
    ? (deepClone(data.sections) as TestSectionConfig[])
    : [];

  return {
    id,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId,
    tenantId: asNullableString(data.tenantId),
    title,
    description: typeof data.description === 'string' ? data.description : '',
    categoryTag: asNonEmptyString(data.categoryTag, 'general'),
    subjectTag: asNonEmptyString(data.subjectTag, 'general'),
    language: asNonEmptyString(data.language, 'en'),
    instructions: asNonEmptyString(
      data.instructions,
      'Read all instructions carefully before beginning the assessment.',
    ),
    waitingLobbyMessage: asNonEmptyString(
      data.waitingLobbyMessage,
      'Please verify your setup in the waiting lobby before starting.',
    ),
    preTestCountdownSeconds:
      typeof data.preTestCountdownSeconds === 'number' &&
      Number.isFinite(data.preTestCountdownSeconds) &&
      data.preTestCountdownSeconds >= 0
        ? Math.round(data.preTestCountdownSeconds)
        : 15,
    timingMode,
    overallDurationMinutes:
      typeof data.overallDurationMinutes === 'number' &&
      Number.isFinite(data.overallDurationMinutes) &&
      data.overallDurationMinutes > 0
        ? Math.round(data.overallDurationMinutes)
        : 60,
    availabilityStartAt: asNullableString(data.availabilityStartAt),
    availabilityEndAt: asNullableString(data.availabilityEndAt),
    timezone: asNonEmptyString(data.timezone, 'UTC'),
    registrationDeadlineAt: asNullableString(data.registrationDeadlineAt),
    lateEntryPolicy,
    graceWindowMinutes:
      typeof data.graceWindowMinutes === 'number' &&
      Number.isFinite(data.graceWindowMinutes) &&
      data.graceWindowMinutes >= 0
        ? Math.round(data.graceWindowMinutes)
        : 0,
    maxAttempts:
      typeof data.maxAttempts === 'number' &&
      Number.isFinite(data.maxAttempts) &&
      data.maxAttempts >= 1
        ? Math.round(data.maxAttempts)
        : 1,
    officialRankingFirstAttemptOnly:
      typeof data.officialRankingFirstAttemptOnly === 'boolean'
        ? data.officialRankingFirstAttemptOnly
        : true,
    visibility,
    monetizationKind,
    evaluationMode,
    resultReleasePolicy,
    rankingVisibility,
    status,
    currentVersionNumber:
      typeof data.currentVersionNumber === 'number' &&
      Number.isFinite(data.currentVersionNumber) &&
      data.currentVersionNumber >= 0
        ? Math.round(data.currentVersionNumber)
        : 0,
    latestPublishedSnapshotId: asNullableString(data.latestPublishedSnapshotId),
    sections,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestoreAssessmentRepository implements AssessmentRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new AssessmentRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Assessment persistence is not configured.',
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

  async createTest(
    input: CreateTestDraftInput,
  ): Promise<TestDefinitionRecord> {
    const db = this.getFirestoreOrThrow();
    const docRef = input.id
      ? db
          .collection('tests')
          .doc(assertValidAssessmentId(input.id, 'testId'))
      : db.collection('tests').doc();
    const nowIso = new Date().toISOString();
    const record = buildNormalizedTestDraftRecord(input, docRef.id, nowIso);

    try {
      await docRef.set(record);
      return deepClone(record);
    } catch (error) {
      if (error instanceof AssessmentRepositoryError) throw error;
      throw new AssessmentRepositoryError(
        'ASSESSMENT_STORAGE_ERROR',
        `Failed to create test "${docRef.id}".`,
      );
    }
  }

  async getTestById(testId: string): Promise<TestDefinitionRecord | null> {
    const safeId = assertValidAssessmentId(testId, 'testId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('tests').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeTestDefinitionFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof AssessmentRepositoryError) throw error;
      throw new AssessmentRepositoryError(
        'ASSESSMENT_STORAGE_ERROR',
        `Failed to retrieve test "${safeId}".`,
      );
    }
  }

  async saveTest(
    record: TestDefinitionRecord,
  ): Promise<TestDefinitionRecord> {
    const safeId = assertValidAssessmentId(record.id, 'testId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('tests').doc(safeId);

    validateTestDraftRecordFields({
      workspaceScope: record.workspaceScope,
      tenantId: record.tenantId,
      title: record.title,
      timingMode: record.timingMode,
      overallDurationMinutes: record.overallDurationMinutes,
      preTestCountdownSeconds: record.preTestCountdownSeconds,
      lateEntryPolicy: record.lateEntryPolicy,
      graceWindowMinutes: record.graceWindowMinutes,
      maxAttempts: record.maxAttempts,
      visibility: record.visibility,
      monetizationKind: record.monetizationKind,
      evaluationMode: record.evaluationMode,
      resultReleasePolicy: record.resultReleasePolicy,
      rankingVisibility: record.rankingVisibility,
      status: record.status,
      sections: record.sections,
    });

    const normalized: TestDefinitionRecord = {
      ...deepClone(record),
      sections: validateAndNormalizeSections(
        record.sections,
        record.timingMode,
      ),
    };

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new AssessmentRepositoryError(
          'TEST_NOT_FOUND',
          `Test "${safeId}" not found.`,
        );
      }
      await docRef.set(normalized);
      return deepClone(normalized);
    } catch (error) {
      if (error instanceof AssessmentRepositoryError) throw error;
      throw new AssessmentRepositoryError(
        'ASSESSMENT_STORAGE_ERROR',
        `Failed to save test "${safeId}".`,
      );
    }
  }

  async listTests(filter?: TestListFilter): Promise<TestDefinitionRecord[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db.collection('tests');
      if (filter?.ownerUserId !== undefined) {
        query = query.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.tenantId !== undefined) {
        query = query.where('tenantId', '==', filter.tenantId);
      }
      if (filter?.workspaceScope !== undefined) {
        query = query.where('workspaceScope', '==', filter.workspaceScope);
      }
      if (filter?.status !== undefined) {
        query = query.where('status', '==', filter.status);
      }
      if (filter?.visibility !== undefined) {
        query = query.where('visibility', '==', filter.visibility);
      }

      const snapshot = await query.get();
      const tests: TestDefinitionRecord[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeTestDefinitionFromStore(doc.id, data, nowIso);
          if (item) tests.push(item);
        }
      }
      return tests;
    } catch (error) {
      if (error instanceof AssessmentRepositoryError) throw error;
      throw new AssessmentRepositoryError(
        'ASSESSMENT_STORAGE_ERROR',
        'Failed to query tests.',
      );
    }
  }

  async savePublishedSnapshot(
    snapshot: PublishedTestSnapshot,
  ): Promise<PublishedTestSnapshot> {
    const safeId = assertValidAssessmentId(snapshot.id, 'snapshotId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('publishedTestSnapshots').doc(safeId);

    try {
      const existing = await docRef.get();
      if (existing.exists) {
        throw new AssessmentRepositoryError(
          'INVALID_ASSESSMENT_INPUT',
          `Published snapshot "${safeId}" already exists and is immutable.`,
        );
      }
      const cloned = deepClone(snapshot);
      await docRef.set(cloned);
      return deepFreeze(deepClone(cloned));
    } catch (error) {
      if (error instanceof AssessmentRepositoryError) throw error;
      throw new AssessmentRepositoryError(
        'ASSESSMENT_STORAGE_ERROR',
        `Failed to save published snapshot "${safeId}".`,
      );
    }
  }

  async getPublishedSnapshotById(
    snapshotId: string,
  ): Promise<PublishedTestSnapshot | null> {
    const safeId = assertValidAssessmentId(snapshotId, 'snapshotId');
    const db = this.getFirestoreOrThrow();

    try {
      const doc = await db.collection('publishedTestSnapshots').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return deepFreeze(deepClone(data as unknown as PublishedTestSnapshot));
    } catch (error) {
      if (error instanceof AssessmentRepositoryError) throw error;
      throw new AssessmentRepositoryError(
        'ASSESSMENT_STORAGE_ERROR',
        `Failed to retrieve published snapshot "${safeId}".`,
      );
    }
  }

  async listPublishedSnapshotsForTest(
    testId: string,
  ): Promise<PublishedTestSnapshot[]> {
    const safeTestId = assertValidAssessmentId(testId, 'testId');
    const db = this.getFirestoreOrThrow();

    try {
      const snapshot = await db
        .collection('publishedTestSnapshots')
        .where('testId', '==', safeTestId)
        .get();
      const results: PublishedTestSnapshot[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          results.push(
            deepFreeze(deepClone(data as unknown as PublishedTestSnapshot)),
          );
        }
      }
      results.sort((a, b) => a.versionNumber - b.versionNumber);
      return results;
    } catch (error) {
      if (error instanceof AssessmentRepositoryError) throw error;
      throw new AssessmentRepositoryError(
        'ASSESSMENT_STORAGE_ERROR',
        `Failed to list published snapshots for test "${safeTestId}".`,
      );
    }
  }
}
