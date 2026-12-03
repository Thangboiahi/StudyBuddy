import 'server-only';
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
  type CreateTestSectionInput,
  type LateEntryPolicy,
  type PublishedTestSnapshot,
  type RankingVisibility,
  type ResultReleasePolicy,
  type TestDefinitionRecord,
  type TestEvaluationMode,
  type TestListFilter,
  type TestMonetizationKind,
  type TestSectionConfig,
  type TestSectionQuestionRef,
  type TestStatus,
  type TestTimingMode,
  type TestVisibility,
} from './types';

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      deepFreeze(item);
    }
    return Object.freeze(value);
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    deepFreeze(record[key]);
  }
  return Object.freeze(value);
}

export function validateAndNormalizeSections(
  rawSections: readonly CreateTestSectionInput[] | undefined,
  timingMode: TestTimingMode,
): TestSectionConfig[] {
  if (!Array.isArray(rawSections) || rawSections.length === 0) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'A test must define at least one section.',
    );
  }

  const seenSectionIds = new Set<string>();
  return rawSections.map((section, idx) => {
    const id = assertValidAssessmentId(
      section.id?.trim() || `sec-${idx + 1}`,
      'section.id',
    );
    if (seenSectionIds.has(id)) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Duplicate section id "${id}".`,
      );
    }
    seenSectionIds.add(id);

    const title = section.title?.trim() ?? '';
    if (!title || title.length > 160) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Section "${id}" title must be between 1 and 160 characters.`,
      );
    }

    if (
      !Array.isArray(section.questionRefs) ||
      section.questionRefs.length === 0
    ) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Section "${title}" must include at least one question reference.`,
      );
    }

    const timeLimitMinutes =
      section.timeLimitMinutes === undefined ||
      section.timeLimitMinutes === null
        ? null
        : Math.round(section.timeLimitMinutes);

    if (
      (timingMode === 'sectional' || timingMode === 'combined') &&
      (timeLimitMinutes === null ||
        !Number.isFinite(timeLimitMinutes) ||
        timeLimitMinutes <= 0)
    ) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Section "${title}" requires a positive timeLimitMinutes when timingMode is "${timingMode}".`,
      );
    }

    if (
      timeLimitMinutes !== null &&
      (!Number.isFinite(timeLimitMinutes) || timeLimitMinutes <= 0)
    ) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Section "${title}" timeLimitMinutes must be a positive number or null.`,
      );
    }

    const marksPerQuestionDefault =
      section.marksPerQuestionDefault ?? 1;
    if (
      typeof marksPerQuestionDefault !== 'number' ||
      !Number.isFinite(marksPerQuestionDefault) ||
      marksPerQuestionDefault <= 0
    ) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Section "${title}" marksPerQuestionDefault must be greater than 0.`,
      );
    }

    const negativeMarksDefault = section.negativeMarksDefault ?? 0;
    if (
      typeof negativeMarksDefault !== 'number' ||
      !Number.isFinite(negativeMarksDefault) ||
      negativeMarksDefault < 0
    ) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Section "${title}" negativeMarksDefault must be 0 or greater.`,
      );
    }

    const seenQuestionKeys = new Set<string>();
    const questionRefs: TestSectionQuestionRef[] = section.questionRefs.map(
      (qRef: TestSectionQuestionRef, qIdx: number) => {
        const bankId = assertValidAssessmentId(
          qRef.bankId,
          `section[${idx}].questionRefs[${qIdx}].bankId`,
        );
        const questionId = assertValidAssessmentId(
          qRef.questionId,
          `section[${idx}].questionRefs[${qIdx}].questionId`,
        );
        const compositeKey = `${bankId}:${questionId}`;
        if (seenQuestionKeys.has(compositeKey)) {
          throw new AssessmentRepositoryError(
            'INVALID_ASSESSMENT_INPUT',
            `Duplicate question "${questionId}" inside section "${title}".`,
          );
        }
        seenQuestionKeys.add(compositeKey);

        if (
          qRef.marksOverride !== undefined &&
          qRef.marksOverride !== null &&
          (!Number.isFinite(qRef.marksOverride) || qRef.marksOverride <= 0)
        ) {
          throw new AssessmentRepositoryError(
            'INVALID_ASSESSMENT_INPUT',
            `Question "${questionId}" marksOverride must be greater than 0.`,
          );
        }

        if (
          qRef.negativeMarksOverride !== undefined &&
          qRef.negativeMarksOverride !== null &&
          (!Number.isFinite(qRef.negativeMarksOverride) ||
            qRef.negativeMarksOverride < 0)
        ) {
          throw new AssessmentRepositoryError(
            'INVALID_ASSESSMENT_INPUT',
            `Question "${questionId}" negativeMarksOverride must be 0 or greater.`,
          );
        }

        return {
          bankId,
          questionId,
          mandatory: qRef.mandatory ?? true,
          ...(qRef.marksOverride !== undefined
            ? {
                marksOverride:
                  qRef.marksOverride === null
                    ? null
                    : Math.round(qRef.marksOverride * 100) / 100,
              }
            : {}),
          ...(qRef.negativeMarksOverride !== undefined
            ? {
                negativeMarksOverride:
                  qRef.negativeMarksOverride === null
                    ? null
                    : Math.round(qRef.negativeMarksOverride * 100) / 100,
              }
            : {}),
        };
      },
    );

    return {
      id,
      title,
      instructions: section.instructions?.trim() ?? '',
      order:
        typeof section.order === 'number' && Number.isFinite(section.order)
          ? Math.round(section.order)
          : idx + 1,
      questionRefs,
      timeLimitMinutes,
      marksPerQuestionDefault:
        Math.round(marksPerQuestionDefault * 100) / 100,
      negativeMarksDefault: Math.round(negativeMarksDefault * 100) / 100,
      shuffleQuestions: section.shuffleQuestions ?? false,
      shuffleOptions: section.shuffleOptions ?? false,
      allowRevisit: section.allowRevisit ?? true,
      lockOnExit: section.lockOnExit ?? false,
    };
  });
}

export function validateTestDraftRecordFields(input: {
  workspaceScope: TestDefinitionRecord['workspaceScope'];
  tenantId: string | null;
  title: string;
  timingMode: TestTimingMode;
  overallDurationMinutes: number;
  preTestCountdownSeconds: number;
  lateEntryPolicy: LateEntryPolicy;
  graceWindowMinutes: number;
  maxAttempts: number;
  visibility: TestVisibility;
  monetizationKind: TestMonetizationKind;
  evaluationMode: TestEvaluationMode;
  resultReleasePolicy: ResultReleasePolicy;
  rankingVisibility: RankingVisibility;
  status: TestStatus;
  sections: readonly TestSectionConfig[];
}): void {
  if (!VALID_TEST_SCOPES.has(input.workspaceScope)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported test workspaceScope "${String(input.workspaceScope)}".`,
    );
  }
  if (input.workspaceScope === 'institution' && !input.tenantId) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'tenantId is required for institution-scoped tests.',
    );
  }
  if (input.workspaceScope === 'personal' && input.tenantId !== null) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'Personal tests must not carry an institutional tenantId.',
    );
  }

  const title = input.title?.trim() ?? '';
  if (!title || title.length > 200) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'Test title must be between 1 and 200 characters.',
    );
  }

  if (!VALID_TEST_TIMING_MODES.has(input.timingMode)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported timingMode "${String(input.timingMode)}".`,
    );
  }

  if (
    typeof input.overallDurationMinutes !== 'number' ||
    !Number.isFinite(input.overallDurationMinutes) ||
    input.overallDurationMinutes <= 0
  ) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'overallDurationMinutes must be a positive number.',
    );
  }

  if (
    typeof input.preTestCountdownSeconds !== 'number' ||
    !Number.isFinite(input.preTestCountdownSeconds) ||
    input.preTestCountdownSeconds < 0 ||
    input.preTestCountdownSeconds > 600
  ) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'preTestCountdownSeconds must be between 0 and 600.',
    );
  }

  if (!VALID_LATE_ENTRY_POLICIES.has(input.lateEntryPolicy)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported lateEntryPolicy "${String(input.lateEntryPolicy)}".`,
    );
  }

  if (
    typeof input.graceWindowMinutes !== 'number' ||
    !Number.isFinite(input.graceWindowMinutes) ||
    input.graceWindowMinutes < 0
  ) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'graceWindowMinutes must be 0 or greater.',
    );
  }

  if (
    typeof input.maxAttempts !== 'number' ||
    !Number.isFinite(input.maxAttempts) ||
    input.maxAttempts < 1
  ) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'maxAttempts must be at least 1.',
    );
  }

  if (!VALID_TEST_VISIBILITIES.has(input.visibility)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported visibility "${String(input.visibility)}".`,
    );
  }

  if (
    input.workspaceScope === 'personal' &&
    input.visibility === 'institution_restricted'
  ) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'Personal tests cannot use institution_restricted visibility.',
    );
  }

  if (!VALID_TEST_MONETIZATION_KINDS.has(input.monetizationKind)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported monetizationKind "${String(input.monetizationKind)}".`,
    );
  }

  if (!VALID_TEST_EVALUATION_MODES.has(input.evaluationMode)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported evaluationMode "${String(input.evaluationMode)}".`,
    );
  }

  if (!VALID_RESULT_RELEASE_POLICIES.has(input.resultReleasePolicy)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported resultReleasePolicy "${String(input.resultReleasePolicy)}".`,
    );
  }

  if (!VALID_RANKING_VISIBILITIES.has(input.rankingVisibility)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported rankingVisibility "${String(input.rankingVisibility)}".`,
    );
  }

  if (!VALID_TEST_STATUSES.has(input.status)) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      `Unsupported status "${String(input.status)}".`,
    );
  }

  validateAndNormalizeSections(input.sections, input.timingMode);
}

export function buildNormalizedTestDraftRecord(
  input: CreateTestDraftInput,
  resolvedId: string,
  nowIso: string,
): TestDefinitionRecord {
  const ownerUserId = assertValidAssessmentId(
    input.ownerUserId,
    'ownerUserId',
  );
  const tenantId = input.tenantId?.trim() || null;
  const timingMode: TestTimingMode = input.timingMode ?? 'overall';
  const sections = validateAndNormalizeSections(input.sections, timingMode);

  const visibility: TestVisibility =
    input.visibility ?? defaultVisibilityForTestScope(input.workspaceScope);
  const monetizationKind: TestMonetizationKind =
    input.monetizationKind ??
    defaultMonetizationForTestScope(input.workspaceScope);
  const evaluationMode: TestEvaluationMode =
    input.evaluationMode ?? 'deterministic_auto';
  const resultReleasePolicy: ResultReleasePolicy =
    input.resultReleasePolicy ?? 'immediate_after_submission';
  const rankingVisibility: RankingVisibility =
    input.rankingVisibility ?? 'public';
  const lateEntryPolicy: LateEntryPolicy =
    input.lateEntryPolicy ?? 'disallow';
  const preTestCountdownSeconds = Math.round(
    input.preTestCountdownSeconds ?? 15,
  );
  const overallDurationMinutes = Math.round(input.overallDurationMinutes);
  const graceWindowMinutes = Math.round(input.graceWindowMinutes ?? 0);
  const maxAttempts = Math.round(input.maxAttempts ?? 1);

  validateTestDraftRecordFields({
    workspaceScope: input.workspaceScope,
    tenantId,
    title: input.title,
    timingMode,
    overallDurationMinutes,
    preTestCountdownSeconds,
    lateEntryPolicy,
    graceWindowMinutes,
    maxAttempts,
    visibility,
    monetizationKind,
    evaluationMode,
    resultReleasePolicy,
    rankingVisibility,
    status: 'draft',
    sections,
  });

  return {
    id: resolvedId,
    schemaVersion: 1,
    workspaceScope: input.workspaceScope,
    ownerUserId,
    tenantId,
    title: input.title.trim(),
    description: input.description?.trim() ?? '',
    categoryTag: input.categoryTag?.trim() || 'general',
    subjectTag: input.subjectTag?.trim() || 'general',
    language: input.language?.trim() || 'en',
    instructions:
      input.instructions?.trim() ||
      'Read all instructions carefully before beginning the assessment.',
    waitingLobbyMessage:
      input.waitingLobbyMessage?.trim() ||
      'Please verify your setup in the waiting lobby before starting.',
    preTestCountdownSeconds,
    timingMode,
    overallDurationMinutes,
    availabilityStartAt: input.availabilityStartAt?.trim() || null,
    availabilityEndAt: input.availabilityEndAt?.trim() || null,
    timezone: input.timezone?.trim() || 'UTC',
    registrationDeadlineAt: input.registrationDeadlineAt?.trim() || null,
    lateEntryPolicy,
    graceWindowMinutes,
    maxAttempts,
    officialRankingFirstAttemptOnly:
      input.officialRankingFirstAttemptOnly ?? true,
    visibility,
    monetizationKind,
    evaluationMode,
    resultReleasePolicy,
    rankingVisibility,
    status: 'draft',
    currentVersionNumber: 0,
    latestPublishedSnapshotId: null,
    sections,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export class MemoryAssessmentRepository implements AssessmentRepository {
  readonly providerName = 'memory';
  private readonly tests = new Map<string, TestDefinitionRecord>();
  private readonly publishedSnapshots = new Map<
    string,
    PublishedTestSnapshot
  >();
  private sequence = 0;

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.tests.clear();
    this.publishedSnapshots.clear();
    this.sequence = 0;
  }

  private nextId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-${this.sequence}`;
  }

  async createTest(
    input: CreateTestDraftInput,
  ): Promise<TestDefinitionRecord> {
    const resolvedId = input.id
      ? assertValidAssessmentId(input.id, 'testId')
      : this.nextId('test');
    const nowIso = new Date().toISOString();
    const record = buildNormalizedTestDraftRecord(input, resolvedId, nowIso);
    this.tests.set(record.id, deepClone(record));
    return deepClone(record);
  }

  async getTestById(testId: string): Promise<TestDefinitionRecord | null> {
    const safeId = assertValidAssessmentId(testId, 'testId');
    const found = this.tests.get(safeId);
    return found ? deepClone(found) : null;
  }

  async saveTest(
    record: TestDefinitionRecord,
  ): Promise<TestDefinitionRecord> {
    const safeId = assertValidAssessmentId(record.id, 'testId');
    if (!this.tests.has(safeId)) {
      throw new AssessmentRepositoryError(
        'TEST_NOT_FOUND',
        `Test "${safeId}" not found.`,
      );
    }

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
    this.tests.set(safeId, deepClone(normalized));
    return deepClone(normalized);
  }

  async listTests(filter?: TestListFilter): Promise<TestDefinitionRecord[]> {
    const results: TestDefinitionRecord[] = [];
    for (const test of this.tests.values()) {
      if (
        filter?.ownerUserId !== undefined &&
        test.ownerUserId !== filter.ownerUserId
      ) {
        continue;
      }
      if (
        filter?.tenantId !== undefined &&
        test.tenantId !== filter.tenantId
      ) {
        continue;
      }
      if (
        filter?.workspaceScope !== undefined &&
        test.workspaceScope !== filter.workspaceScope
      ) {
        continue;
      }
      if (filter?.status !== undefined && test.status !== filter.status) {
        continue;
      }
      if (
        filter?.visibility !== undefined &&
        test.visibility !== filter.visibility
      ) {
        continue;
      }
      results.push(deepClone(test));
    }
    return results;
  }

  async savePublishedSnapshot(
    snapshot: PublishedTestSnapshot,
  ): Promise<PublishedTestSnapshot> {
    const safeId = assertValidAssessmentId(snapshot.id, 'snapshotId');
    if (this.publishedSnapshots.has(safeId)) {
      throw new AssessmentRepositoryError(
        'INVALID_ASSESSMENT_INPUT',
        `Published snapshot "${safeId}" already exists and is immutable.`,
      );
    }
    const frozen = deepFreeze(deepClone(snapshot));
    this.publishedSnapshots.set(safeId, frozen);
    return deepFreeze(deepClone(frozen));
  }

  async getPublishedSnapshotById(
    snapshotId: string,
  ): Promise<PublishedTestSnapshot | null> {
    const safeId = assertValidAssessmentId(snapshotId, 'snapshotId');
    const found = this.publishedSnapshots.get(safeId);
    return found ? deepFreeze(deepClone(found)) : null;
  }

  async listPublishedSnapshotsForTest(
    testId: string,
  ): Promise<PublishedTestSnapshot[]> {
    const safeTestId = assertValidAssessmentId(testId, 'testId');
    const snapshots: PublishedTestSnapshot[] = [];
    for (const snap of this.publishedSnapshots.values()) {
      if (snap.testId === safeTestId) {
        snapshots.push(deepFreeze(deepClone(snap)));
      }
    }
    snapshots.sort((a, b) => a.versionNumber - b.versionNumber);
    return snapshots;
  }
}
