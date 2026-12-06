import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  EntitlementService,
  getActiveEntitlementRepository,
} from '@/server/entitlements/entitlement-service';
import type {
  EntitlementAction,
  EntitlementCheckResult,
  EntitlementRepository,
} from '@/server/entitlements/types';
import {
  buildImmutableQuestionSnapshot,
  getActiveQuestionBankRepository,
  getQuestionEntryById,
} from '@/server/question-bank/question-bank-service';
import type {
  ImmutableQuestionSnapshot,
  QuestionBankRepository,
} from '@/server/question-bank/types';
import { FirestoreAssessmentRepository } from './firestore-assessment-repository';
import {
  deepClone,
  deepFreeze,
  validateAndNormalizeSections,
} from './memory-assessment-repository';
import {
  AssessmentRepositoryError,
  assertValidAssessmentId,
  mapTestToEntitlementVisibility,
  type AssessmentActorContext,
  type AssessmentRepository,
  type CandidateSafeOptionPreview,
  type CandidateSafeQuestionPreview,
  type CandidateSafeSectionPreview,
  type CandidateSafeTestPreview,
  type CreateTestDraftInput,
  type PublishedTestSectionSnapshot,
  type PublishedTestSnapshot,
  type TestDefinitionRecord,
  type TestListFilter,
  type UpdateTestDraftPatch,
} from './types';

export const defaultAssessmentRepository: AssessmentRepository =
  new FirestoreAssessmentRepository();

let testingAssessmentRepository: AssessmentRepository | null = null;

export function getActiveAssessmentRepository(): AssessmentRepository {
  if (testingAssessmentRepository) {
    return testingAssessmentRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().assessments;
  }
  return defaultAssessmentRepository;
}

export function setAssessmentRepositoryForTesting(
  repository: AssessmentRepository | null,
): void {
  testingAssessmentRepository = repository;
}

function resolveActorContext(
  actorOrUserId: string | AssessmentActorContext,
): AssessmentActorContext {
  if (typeof actorOrUserId === 'string') {
    return { userId: assertValidAssessmentId(actorOrUserId, 'actorUserId') };
  }
  return {
    userId: assertValidAssessmentId(actorOrUserId.userId, 'actorUserId'),
    tenantIds: actorOrUserId.tenantIds,
  };
}

function assertTestWriteAuthorized(
  test: TestDefinitionRecord,
  actor: AssessmentActorContext,
): void {
  if (test.ownerUserId !== actor.userId) {
    throw new AssessmentRepositoryError(
      'ASSESSMENT_ACCESS_DENIED',
      `Access denied: user "${actor.userId}" does not own test "${test.id}".`,
    );
  }
  if (
    test.workspaceScope === 'institution' &&
    actor.tenantIds !== undefined
  ) {
    if (!test.tenantId || !actor.tenantIds.includes(test.tenantId)) {
      throw new AssessmentRepositoryError(
        'ASSESSMENT_ACCESS_DENIED',
        `Access denied: tenant boundary mismatch for institutional test "${test.id}".`,
      );
    }
  }
}

export async function createTestDraft(
  input: CreateTestDraftInput,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
  actorContext?: AssessmentActorContext,
): Promise<TestDefinitionRecord> {
  if (actorContext) {
    const safeActorId = assertValidAssessmentId(
      actorContext.userId,
      'actorUserId',
    );
    if (safeActorId !== input.ownerUserId.trim()) {
      throw new AssessmentRepositoryError(
        'ASSESSMENT_ACCESS_DENIED',
        'Cannot create a test draft on behalf of another ownerUserId.',
      );
    }
    if (
      input.workspaceScope === 'institution' &&
      actorContext.tenantIds !== undefined &&
      (!input.tenantId ||
        !actorContext.tenantIds.includes(input.tenantId.trim()))
    ) {
      throw new AssessmentRepositoryError(
        'ASSESSMENT_ACCESS_DENIED',
        'Actor is not scoped to the requested institutional tenantId.',
      );
    }
  }

  const created = await repository.createTest(input);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.test.created',
    actorUserId: created.ownerUserId,
    actorRoleContext:
      created.workspaceScope === 'institution' ? 'teacher' : 'learner',
    tenantId: created.tenantId,
    targetResourceType: 'test',
    targetResourceId: created.id,
    outcome: 'success',
    reasonCode: 'TEST_DRAFT_CREATED',
    requestId: `test-create-${created.id}`,
    metadata: {
      workspaceScope: created.workspaceScope,
      timingMode: created.timingMode,
      visibility: created.visibility,
      monetizationKind: created.monetizationKind,
      sectionCount: created.sections.length,
    },
  });

  return created;
}

export async function updateTestDraft(
  testId: string,
  actorOrUserId: string | AssessmentActorContext,
  patch: UpdateTestDraftPatch,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<TestDefinitionRecord> {
  const safeTestId = assertValidAssessmentId(testId, 'testId');
  const actor = resolveActorContext(actorOrUserId);

  const existing = await repository.getTestById(safeTestId);
  if (!existing) {
    throw new AssessmentRepositoryError(
      'TEST_NOT_FOUND',
      `Test "${safeTestId}" not found.`,
    );
  }

  assertTestWriteAuthorized(existing, actor);

  const nextTimingMode = patch.timingMode ?? existing.timingMode;
  const nextSections =
    patch.sections !== undefined
      ? validateAndNormalizeSections(patch.sections, nextTimingMode)
      : validateAndNormalizeSections(existing.sections, nextTimingMode);

  const updated: TestDefinitionRecord = {
    ...existing,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    description:
      patch.description !== undefined
        ? patch.description.trim()
        : existing.description,
    categoryTag:
      patch.categoryTag !== undefined
        ? patch.categoryTag.trim() || 'general'
        : existing.categoryTag,
    subjectTag:
      patch.subjectTag !== undefined
        ? patch.subjectTag.trim() || 'general'
        : existing.subjectTag,
    language:
      patch.language !== undefined
        ? patch.language.trim() || 'en'
        : existing.language,
    instructions:
      patch.instructions !== undefined
        ? patch.instructions.trim()
        : existing.instructions,
    waitingLobbyMessage:
      patch.waitingLobbyMessage !== undefined
        ? patch.waitingLobbyMessage.trim()
        : existing.waitingLobbyMessage,
    preTestCountdownSeconds:
      patch.preTestCountdownSeconds !== undefined
        ? Math.round(patch.preTestCountdownSeconds)
        : existing.preTestCountdownSeconds,
    timingMode: nextTimingMode,
    overallDurationMinutes:
      patch.overallDurationMinutes !== undefined
        ? Math.round(patch.overallDurationMinutes)
        : existing.overallDurationMinutes,
    availabilityStartAt:
      patch.availabilityStartAt !== undefined
        ? patch.availabilityStartAt?.trim() || null
        : existing.availabilityStartAt,
    availabilityEndAt:
      patch.availabilityEndAt !== undefined
        ? patch.availabilityEndAt?.trim() || null
        : existing.availabilityEndAt,
    timezone:
      patch.timezone !== undefined
        ? patch.timezone.trim() || 'UTC'
        : existing.timezone,
    registrationDeadlineAt:
      patch.registrationDeadlineAt !== undefined
        ? patch.registrationDeadlineAt?.trim() || null
        : existing.registrationDeadlineAt,
    lateEntryPolicy: patch.lateEntryPolicy ?? existing.lateEntryPolicy,
    graceWindowMinutes:
      patch.graceWindowMinutes !== undefined
        ? Math.round(patch.graceWindowMinutes)
        : existing.graceWindowMinutes,
    maxAttempts:
      patch.maxAttempts !== undefined
        ? Math.round(patch.maxAttempts)
        : existing.maxAttempts,
    officialRankingFirstAttemptOnly:
      patch.officialRankingFirstAttemptOnly ??
      existing.officialRankingFirstAttemptOnly,
    visibility: patch.visibility ?? existing.visibility,
    monetizationKind: patch.monetizationKind ?? existing.monetizationKind,
    evaluationMode: patch.evaluationMode ?? existing.evaluationMode,
    resultReleasePolicy:
      patch.resultReleasePolicy ?? existing.resultReleasePolicy,
    rankingVisibility: patch.rankingVisibility ?? existing.rankingVisibility,
    status: patch.status ?? existing.status,
    sections: nextSections,
    updatedAt: new Date().toISOString(),
  };

  const saved = await repository.saveTest(updated);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.test.updated',
    actorUserId: actor.userId,
    actorRoleContext:
      saved.workspaceScope === 'institution' ? 'teacher' : 'learner',
    tenantId: saved.tenantId,
    targetResourceType: 'test',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'TEST_DRAFT_UPDATED',
    requestId: `test-update-${saved.id}-${Date.now()}`,
    metadata: {
      timingMode: saved.timingMode,
      visibility: saved.visibility,
      monetizationKind: saved.monetizationKind,
      status: saved.status,
      currentVersionNumber: saved.currentVersionNumber,
    },
  });

  return saved;
}

export async function listTestsForOwner(
  ownerUserId: string,
  filter?: Omit<TestListFilter, 'ownerUserId'>,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<TestDefinitionRecord[]> {
  const safeOwnerId = assertValidAssessmentId(ownerUserId, 'ownerUserId');
  return repository.listTests({
    ...filter,
    ownerUserId: safeOwnerId,
  });
}

export async function getTestById(
  testId: string,
  actorOrUserId?: string | AssessmentActorContext,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<TestDefinitionRecord | null> {
  const safeTestId = assertValidAssessmentId(testId, 'testId');
  const test = await repository.getTestById(safeTestId);
  if (!test) return null;

  if (actorOrUserId !== undefined) {
    const actor = resolveActorContext(actorOrUserId);
    if (test.ownerUserId === actor.userId) {
      if (
        test.workspaceScope === 'institution' &&
        actor.tenantIds !== undefined &&
        (!test.tenantId || !actor.tenantIds.includes(test.tenantId))
      ) {
        throw new AssessmentRepositoryError(
          'ASSESSMENT_ACCESS_DENIED',
          `Access denied: tenant mismatch for test "${test.id}".`,
        );
      }
      return test;
    }

    const access = await checkTestAccessWithEntitlement(
      {
        principalUserId: actor.userId,
        testId: test.id,
        action: 'read',
        tenantId: test.tenantId,
        testOverride: test,
      },
      repository,
      entitlementRepo,
    );
    if (!access.allowed) {
      throw new AssessmentRepositoryError(
        'ASSESSMENT_ACCESS_DENIED',
        `Access denied (${access.reasonCode}) for test "${test.id}".`,
      );
    }
  }

  return test;
}

/**
 * Publishes an immutable point-in-time snapshot (`PublishedTestSnapshot`) of a test.
 * Resolves all referenced Question Bank questions, applies section/question mark overrides,
 * deep-freezes every question snapshot and section configuration, increments `versionNumber`,
 * updates the test draft metadata, and emits a redacted audit event.
 *
 * Subsequent edits to the source Question Bank questions OR the draft `TestDefinitionRecord`
 * MUST NEVER alter any previously published `PublishedTestSnapshot`.
 */
export async function publishTestVersion(
  testId: string,
  actorOrUserId: string | AssessmentActorContext,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
  questionBankRepo: QuestionBankRepository = getActiveQuestionBankRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<PublishedTestSnapshot> {
  const safeTestId = assertValidAssessmentId(testId, 'testId');
  const actor = resolveActorContext(actorOrUserId);

  const test = await repository.getTestById(safeTestId);
  if (!test) {
    throw new AssessmentRepositoryError(
      'TEST_NOT_FOUND',
      `Test "${safeTestId}" not found.`,
    );
  }

  assertTestWriteAuthorized(test, actor);

  const normalizedSections = validateAndNormalizeSections(
    test.sections,
    test.timingMode,
  );

  const nextVersionNumber = test.currentVersionNumber + 1;
  const snapshotId = `tsnap-${test.id}-v${nextVersionNumber}`;
  const publishedAt = new Date().toISOString();

  let totalMarks = 0;
  let totalQuestions = 0;
  const publishedSections: PublishedTestSectionSnapshot[] = [];

  for (const section of normalizedSections) {
    const resolvedQuestions: Array<{
      readonly mandatory: boolean;
      readonly snapshot: ImmutableQuestionSnapshot;
    }> = [];

    for (const qRef of section.questionRefs) {
      const sourceQuestion = await getQuestionEntryById(
        qRef.questionId,
        {
          userId: actor.userId,
          tenantIds: actor.tenantIds,
        },
        questionBankRepo,
        entitlementRepo,
      );

      if (!sourceQuestion || sourceQuestion.bankId !== qRef.bankId) {
        throw new AssessmentRepositoryError(
          'INVALID_ASSESSMENT_INPUT',
          `Referenced question "${qRef.questionId}" in bank "${qRef.bankId}" was not found.`,
        );
      }

      const effectiveMarks =
        qRef.marksOverride !== undefined && qRef.marksOverride !== null
          ? Math.round(qRef.marksOverride * 100) / 100
          : sourceQuestion.marks;

      const effectiveNegativeMarks =
        qRef.negativeMarksOverride !== undefined &&
        qRef.negativeMarksOverride !== null
          ? Math.round(qRef.negativeMarksOverride * 100) / 100
          : sourceQuestion.negativeMarks;

      const questionWithEffectiveScoring = {
        ...sourceQuestion,
        marks: effectiveMarks,
        negativeMarks: effectiveNegativeMarks,
      };

      const itemSnapshotId = `qsnap-${test.id}-v${nextVersionNumber}-${section.id}-${sourceQuestion.id}`;
      const frozenQuestionSnapshot = buildImmutableQuestionSnapshot(
        questionWithEffectiveScoring,
        itemSnapshotId,
      );

      totalMarks = Math.round((totalMarks + effectiveMarks) * 100) / 100;
      totalQuestions += 1;

      resolvedQuestions.push(
        deepFreeze({
          mandatory: qRef.mandatory,
          snapshot: frozenQuestionSnapshot,
        }),
      );
    }

    publishedSections.push(
      deepFreeze({
        id: section.id,
        title: section.title,
        instructions: section.instructions,
        order: section.order,
        timeLimitMinutes: section.timeLimitMinutes,
        shuffleQuestions: section.shuffleQuestions,
        shuffleOptions: section.shuffleOptions,
        allowRevisit: section.allowRevisit,
        lockOnExit: section.lockOnExit,
        questions: deepFreeze(resolvedQuestions),
      }),
    );
  }

  if (totalQuestions === 0) {
    throw new AssessmentRepositoryError(
      'INVALID_ASSESSMENT_INPUT',
      'Cannot publish a test with zero resolved questions.',
    );
  }

  const publishedSnapshot: PublishedTestSnapshot = deepFreeze({
    id: snapshotId,
    schemaVersion: 1,
    testId: test.id,
    versionNumber: nextVersionNumber,
    publishedAt,
    publishedByUserId: actor.userId,
    workspaceScope: test.workspaceScope,
    ownerUserId: test.ownerUserId,
    tenantId: test.tenantId,
    title: test.title,
    description: test.description,
    instructions: test.instructions,
    waitingLobbyMessage: test.waitingLobbyMessage,
    preTestCountdownSeconds: test.preTestCountdownSeconds,
    timingMode: test.timingMode,
    overallDurationMinutes: test.overallDurationMinutes,
    lateEntryPolicy: test.lateEntryPolicy,
    graceWindowMinutes: test.graceWindowMinutes,
    maxAttempts: test.maxAttempts,
    officialRankingFirstAttemptOnly: test.officialRankingFirstAttemptOnly,
    visibility: test.visibility,
    monetizationKind: test.monetizationKind,
    evaluationMode: test.evaluationMode,
    resultReleasePolicy: test.resultReleasePolicy,
    rankingVisibility: test.rankingVisibility,
    totalMarks,
    totalQuestions,
    sections: deepFreeze(publishedSections),
  });

  const savedSnapshot = await repository.savePublishedSnapshot(
    publishedSnapshot,
  );

  await repository.saveTest({
    ...test,
    status: 'published',
    currentVersionNumber: nextVersionNumber,
    latestPublishedSnapshotId: savedSnapshot.id,
    updatedAt: publishedAt,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.test.published',
    actorUserId: actor.userId,
    actorRoleContext:
      test.workspaceScope === 'institution' ? 'teacher' : 'learner',
    tenantId: test.tenantId,
    targetResourceType: 'test',
    targetResourceId: test.id,
    outcome: 'success',
    reasonCode: 'TEST_VERSION_PUBLISHED',
    requestId: `test-publish-${test.id}-v${nextVersionNumber}`,
    metadata: {
      snapshotId: savedSnapshot.id,
      versionNumber: nextVersionNumber,
      totalQuestions,
      totalMarks,
      visibility: test.visibility,
      monetizationKind: test.monetizationKind,
    },
  });

  return savedSnapshot;
}

export async function listPublishedSnapshotsForTest(
  testId: string,
  actorOrUserId?: string | AssessmentActorContext,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<PublishedTestSnapshot[]> {
  const safeTestId = assertValidAssessmentId(testId, 'testId');
  if (actorOrUserId !== undefined) {
    const test = await getTestById(
      safeTestId,
      actorOrUserId,
      repository,
      entitlementRepo,
    );
    if (!test) {
      throw new AssessmentRepositoryError(
        'TEST_NOT_FOUND',
        `Test "${safeTestId}" not found.`,
      );
    }
  }
  return repository.listPublishedSnapshotsForTest(safeTestId);
}

export async function getPublishedSnapshotById(
  snapshotId: string,
  actorOrUserId?: string | AssessmentActorContext,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<PublishedTestSnapshot | null> {
  const safeSnapshotId = assertValidAssessmentId(snapshotId, 'snapshotId');
  const snapshot = await repository.getPublishedSnapshotById(safeSnapshotId);
  if (!snapshot) return null;

  if (actorOrUserId !== undefined) {
    const actor = resolveActorContext(actorOrUserId);
    if (snapshot.ownerUserId !== actor.userId) {
      const access = await checkTestAccessWithEntitlement(
        {
          principalUserId: actor.userId,
          testId: snapshot.testId,
          action: 'read',
          tenantId: snapshot.tenantId,
          testOverride: snapshot,
        },
        repository,
        entitlementRepo,
      );
      if (!access.allowed) {
        throw new AssessmentRepositoryError(
          'ASSESSMENT_ACCESS_DENIED',
          `Access denied (${access.reasonCode}) for published snapshot "${snapshot.id}".`,
        );
      }
    } else if (
      snapshot.workspaceScope === 'institution' &&
      actor.tenantIds !== undefined &&
      (!snapshot.tenantId || !actor.tenantIds.includes(snapshot.tenantId))
    ) {
      throw new AssessmentRepositoryError(
        'ASSESSMENT_ACCESS_DENIED',
        `Access denied: tenant mismatch for published snapshot "${snapshot.id}".`,
      );
    }
  }

  return snapshot;
}

/**
 * Produces a candidate-safe preview of a `PublishedTestSnapshot` that strictly strips
 * all answer keys, `isCorrect` flags, accepted answers, numerical ranges, rubrics,
 * and explanation fields/media before release (Master Blueprint §14.4, §14.8, §7).
 */
export function buildCandidateSafePreview(
  snapshot: PublishedTestSnapshot,
): CandidateSafeTestPreview {
  const safeSections: CandidateSafeSectionPreview[] = snapshot.sections.map(
    (section) => {
      const safeQuestions: CandidateSafeQuestionPreview[] =
        section.questions.map(({ mandatory, snapshot: qSnap }) => {
          const safeOptions: CandidateSafeOptionPreview[] = qSnap.options.map(
            (opt) => ({
              id: opt.id,
              label: opt.label,
              text: opt.text,
              ...(opt.matchTarget !== undefined
                ? { matchTarget: opt.matchTarget }
                : {}),
              ...(opt.orderIndex !== undefined
                ? { orderIndex: opt.orderIndex }
                : {}),
              ...(opt.mediaRefs
                ? { mediaRefs: deepClone(opt.mediaRefs) }
                : {}),
            }),
          );

          const safeMedia = qSnap.mediaAttachments
            .filter((media) => media.targetSlot !== 'explanation')
            .map((media) => deepClone(media));

          return {
            snapshotId: qSnap.snapshotId,
            sourceQuestionId: qSnap.sourceQuestionId,
            sourceVersionNumber: qSnap.sourceVersionNumber,
            bankId: qSnap.bankId,
            questionType: qSnap.questionType,
            stemRichText: qSnap.stemRichText,
            passageText: qSnap.passageText,
            mediaAttachments: safeMedia,
            options: safeOptions,
            marks: qSnap.marks,
            negativeMarks: qSnap.negativeMarks,
            difficulty: qSnap.difficulty,
            evaluationMethod: qSnap.evaluationMethod,
            mandatory,
          };
        });

      return {
        id: section.id,
        title: section.title,
        instructions: section.instructions,
        order: section.order,
        timeLimitMinutes: section.timeLimitMinutes,
        shuffleQuestions: section.shuffleQuestions,
        shuffleOptions: section.shuffleOptions,
        allowRevisit: section.allowRevisit,
        lockOnExit: section.lockOnExit,
        questions: safeQuestions,
      };
    },
  );

  return deepFreeze({
    snapshotId: snapshot.id,
    testId: snapshot.testId,
    versionNumber: snapshot.versionNumber,
    publishedAt: snapshot.publishedAt,
    title: snapshot.title,
    description: snapshot.description,
    instructions: snapshot.instructions,
    waitingLobbyMessage: snapshot.waitingLobbyMessage,
    preTestCountdownSeconds: snapshot.preTestCountdownSeconds,
    timingMode: snapshot.timingMode,
    overallDurationMinutes: snapshot.overallDurationMinutes,
    lateEntryPolicy: snapshot.lateEntryPolicy,
    graceWindowMinutes: snapshot.graceWindowMinutes,
    maxAttempts: snapshot.maxAttempts,
    officialRankingFirstAttemptOnly: snapshot.officialRankingFirstAttemptOnly,
    evaluationMode: snapshot.evaluationMode,
    resultReleasePolicy: snapshot.resultReleasePolicy,
    rankingVisibility: snapshot.rankingVisibility,
    totalMarks: snapshot.totalMarks,
    totalQuestions: snapshot.totalQuestions,
    sections: safeSections,
  });
}

export interface CheckTestAccessInput {
  readonly principalUserId: string | null;
  readonly testId: string;
  readonly action?: EntitlementAction;
  readonly tenantId?: string | null;
  readonly testOverride?: TestDefinitionRecord | PublishedTestSnapshot;
  readonly now?: Date;
}

export async function checkTestAccessWithEntitlement(
  input: CheckTestAccessInput,
  repository: AssessmentRepository = getActiveAssessmentRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<EntitlementCheckResult> {
  const target =
    input.testOverride ?? (await repository.getTestById(input.testId));

  if (!target) {
    if (!input.principalUserId || input.principalUserId.trim().length === 0) {
      return { allowed: false, reasonCode: 'DENIED_UNAUTHENTICATED' };
    }
    return { allowed: false, reasonCode: 'DENIED_NO_ENTITLEMENT' };
  }

  const targetResourceId =
    'testId' in target ? target.testId : target.id;
  const resourceVisibility = mapTestToEntitlementVisibility(
    target.visibility,
    target.monetizationKind,
  );

  return EntitlementService.evaluateAccess(
    {
      principalUserId: input.principalUserId,
      resourceType: 'test',
      resourceId: targetResourceId,
      action: input.action ?? 'read',
      tenantId:
        input.tenantId !== undefined ? input.tenantId : target.tenantId,
      resourceOwnerUserId: target.ownerUserId,
      resourceVisibility,
      now: input.now,
    },
    entitlementRepo,
  );
}

export const AssessmentService = {
  createTestDraft,
  updateTestDraft,
  listTestsForOwner,
  getTestById,
  publishTestVersion,
  listPublishedSnapshotsForTest,
  getPublishedSnapshotById,
  buildCandidateSafePreview,
  checkTestAccessWithEntitlement,
} as const;
