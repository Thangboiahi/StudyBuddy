import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import {
  createAdaptivePlanningProposal,
  getActiveAdaptivePlanningRepository,
  recordErrorNotebookEntry,
} from '@/server/adaptive-planning/adaptive-planning-service';
import type {
  AdaptivePlanningRepository,
  ErrorNotebookCategory,
} from '@/server/adaptive-planning/types';
import {
  checkTestAccessWithEntitlement,
  getActiveAssessmentRepository,
} from '@/server/assessments/assessment-service';
import type {
  AssessmentRepository,
  PublishedTestSnapshot,
  TestDefinitionRecord,
} from '@/server/assessments/types';
import { AuditEventLogger } from '@/server/audit/audit-service';
import { getActiveEntitlementRepository } from '@/server/entitlements/entitlement-service';
import type { EntitlementRepository } from '@/server/entitlements/types';
import { getActiveEvaluationRepository } from '@/server/evaluation/evaluation-service';
import type {
  AttemptEvaluationRecord,
  EvaluationRepository,
  QuestionEvaluationEntry,
} from '@/server/evaluation/types';
import { getActiveAttemptRepository } from '@/server/exam-delivery/exam-delivery-service';
import type {
  AttemptRepository,
  TestAttemptRecord,
} from '@/server/exam-delivery/types';
import { getActivePlannerRepository } from '@/server/learning-planner/planner-service';
import {
  computeProgressCoveragePercent,
  type LearningPlannerRepository,
  type PersonalPlanInstance,
  type ScheduleActivityItem,
} from '@/server/learning-planner/types';
import { getActiveQuestionBankRepository } from '@/server/question-bank/question-bank-service';
import type {
  ImmutableQuestionSnapshot,
  QuestionBankRepository,
  QuestionRecord,
} from '@/server/question-bank/types';
import { FirestoreLearningLoopRepository } from './firestore-learning-loop-repository';
import { MemoryLearningLoopRepository } from './memory-learning-loop-repository';
import {
  LearningLoopRepositoryError,
  VALID_LINKED_ACTIVITY_KINDS,
  WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT,
  assertValidLearningLoopId,
  buildTopicMasteryRecordId,
  type BuildLearnerSummaryOptions,
  type LearnerLearningLoopSummary,
  type LearningLoopRepository,
  type LearningLoopSyncOutcome,
  type LinkScheduleItemToAssessmentInput,
  type LinkedActivityStatusView,
  type PlanActivityAssessmentLink,
  type SyncReleasedEvaluationInput,
  type TopicMasteryRecord,
} from './types';

export const defaultLearningLoopRepository: LearningLoopRepository =
  new FirestoreLearningLoopRepository();

let testingLearningLoopRepository: LearningLoopRepository | null = null;

export function getActiveLearningLoopRepository(): LearningLoopRepository {
  if (testingLearningLoopRepository) {
    return testingLearningLoopRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().learningLoop;
  }
  return defaultLearningLoopRepository;
}

export function setLearningLoopRepositoryForTesting(
  repository: LearningLoopRepository | null,
): void {
  testingLearningLoopRepository = repository;
}

export interface LearningLoopServiceDependencies {
  readonly learningLoopRepository?: LearningLoopRepository;
  readonly plannerRepository?: LearningPlannerRepository;
  readonly adaptiveRepository?: AdaptivePlanningRepository;
  readonly assessmentRepository?: AssessmentRepository;
  readonly attemptRepository?: AttemptRepository;
  readonly evaluationRepository?: EvaluationRepository;
  readonly entitlementRepository?: EntitlementRepository;
  readonly questionBankRepository?: QuestionBankRepository;
}

function resolveDeps(deps?: LearningLoopServiceDependencies) {
  return {
    learningLoopRepository:
      deps?.learningLoopRepository ?? getActiveLearningLoopRepository(),
    plannerRepository: deps?.plannerRepository ?? getActivePlannerRepository(),
    adaptiveRepository:
      deps?.adaptiveRepository ?? getActiveAdaptivePlanningRepository(),
    assessmentRepository:
      deps?.assessmentRepository ?? getActiveAssessmentRepository(),
    attemptRepository: deps?.attemptRepository ?? getActiveAttemptRepository(),
    evaluationRepository:
      deps?.evaluationRepository ?? getActiveEvaluationRepository(),
    entitlementRepository:
      deps?.entitlementRepository ?? getActiveEntitlementRepository(),
    questionBankRepository:
      deps?.questionBankRepository ?? getActiveQuestionBankRepository(),
  };
}

function roundPercent(value: number): number {
  const clamped = Math.min(100, Math.max(0, value));
  return Math.round(clamped * 100) / 100;
}

function generateLinkId(repository: LearningLoopRepository): string {
  if (repository instanceof MemoryLearningLoopRepository) {
    return repository.nextLinkId();
  }
  const suffix = Math.random().toString(36).slice(2, 10);
  return `pal-${Date.now()}-${suffix}`;
}

function findScheduleItemInPlan(
  instance: PersonalPlanInstance,
  scheduleItemId: string,
): ScheduleActivityItem | undefined {
  return instance.items.find(
    (item) => item.id === scheduleItemId || item.itemId === scheduleItemId,
  );
}

function computeTopicCoverageFromInstances(
  instances: readonly PersonalPlanInstance[],
  topicKey: string,
): number {
  const matchingItems: ScheduleActivityItem[] = [];
  const normalizedTarget = topicKey.trim().toLowerCase();

  for (const instance of instances) {
    for (const item of instance.items) {
      const itemTopic = item.topicId?.trim().toLowerCase();
      if (itemTopic && itemTopic === normalizedTarget) {
        matchingItems.push(item);
      }
    }
  }

  if (matchingItems.length === 0) {
    return 0;
  }

  const totalCompletion = matchingItems.reduce(
    (sum, item) => sum + Math.min(100, Math.max(0, item.completionPercent)),
    0,
  );
  return roundPercent(totalCompletion / matchingItems.length);
}

function isQuestionEntryCorrectForMastery(
  entry: QuestionEvaluationEntry,
): boolean {
  if (entry.deterministicOutcome?.status === 'correct') {
    return true;
  }
  if (entry.deterministicOutcome?.status === 'incorrect') {
    return false;
  }
  if (entry.deterministicOutcome?.status === 'unattempted') {
    return false;
  }
  if (entry.maxMarks <= 0) {
    return false;
  }
  return entry.effectiveAwardedMarks >= entry.maxMarks * 0.7;
}

function classifyErrorCategoryForQuestion(
  entry: QuestionEvaluationEntry,
  attempt: TestAttemptRecord | null,
): ErrorNotebookCategory {
  if (
    attempt?.status === 'auto_submitted_expired' ||
    entry.deterministicOutcome?.status === 'unattempted'
  ) {
    return 'time_management';
  }
  if (entry.questionType === 'numerical') {
    return 'calculation';
  }
  if (
    entry.questionType === 'fill_in_blank' ||
    entry.questionType === 'true_false'
  ) {
    return 'recall';
  }
  return 'conceptual';
}

function addDaysIsoDate(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
  return next.toISOString().slice(0, 10);
}

function buildDeterministicId(prefix: string, a: string, b: string): string {
  const cleanA = a.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 44);
  const cleanB = b.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 44);
  return `${prefix}-${cleanA}-${cleanB}`.slice(0, 128);
}

function createEmptyErrorCategoryCounts(): Record<
  ErrorNotebookCategory,
  number
> {
  return {
    conceptual: 0,
    factual: 0,
    recall: 0,
    application: 0,
    calculation: 0,
    carelessness: 0,
    time_management: 0,
  };
}

interface ResolvedQuestionTopicInfo {
  readonly topicKey: string;
  readonly syllabusId: string | null;
  readonly subjectId: string | null;
  readonly stemSnippet: string;
  readonly explanationSnippet: string | null;
}

async function resolveQuestionTopicMap(
  snapshot: PublishedTestSnapshot,
  questionBankRepository: QuestionBankRepository,
): Promise<Map<string, ResolvedQuestionTopicInfo>> {
  const result = new Map<string, ResolvedQuestionTopicInfo>();
  const questionCache = new Map<string, QuestionRecord | null>();

  for (const section of snapshot.sections) {
    for (const item of section.questions) {
      const qSnap: ImmutableQuestionSnapshot = item.snapshot;
      let sourceQuestion: QuestionRecord | null = null;

      if (questionCache.has(qSnap.sourceQuestionId)) {
        sourceQuestion = questionCache.get(qSnap.sourceQuestionId) ?? null;
      } else {
        try {
          if (questionBankRepository.isConfigured()) {
            sourceQuestion = await questionBankRepository.getQuestionById(
              qSnap.sourceQuestionId,
            );
          }
        } catch {
          sourceQuestion = null;
        }
        questionCache.set(qSnap.sourceQuestionId, sourceQuestion);
      }

      const topicFromQuestion = sourceQuestion?.topicId?.trim();
      const firstTag = sourceQuestion?.tags
        .map((tag) => tag.trim())
        .find((tag) => tag.length > 0);
      const topicKey =
        topicFromQuestion ||
        firstTag ||
        section.title.trim() ||
        section.id;

      result.set(qSnap.snapshotId, {
        topicKey,
        syllabusId: sourceQuestion?.syllabusId ?? null,
        subjectId: sourceQuestion?.subjectId ?? null,
        stemSnippet: qSnap.stemRichText.trim().slice(0, 220),
        explanationSnippet: qSnap.explanationRichText?.trim().slice(0, 320) ?? null,
      });
    }
  }

  return result;
}

/**
 * Links a personal schedule activity inside a learner-owned `PersonalPlanInstance`
 * to a published test/practice snapshot or assignment reference.
 *
 * Enforces ADR-0009 entitlement non-transitivity: when linking a test/snapshot,
 * calls `checkTestAccessWithEntitlement` directly on `resourceType: "test"` so
 * study plan membership NEVER bypasses private or paid test access rules.
 */
export async function linkScheduleItemToAssessment(
  ownerUserId: string,
  input: LinkScheduleItemToAssessmentInput,
  deps?: LearningLoopServiceDependencies,
): Promise<PlanActivityAssessmentLink> {
  const {
    learningLoopRepository,
    plannerRepository,
    assessmentRepository,
    entitlementRepository,
  } = resolveDeps(deps);

  const safeOwnerUserId = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
  const safeInstanceId = assertValidLearningLoopId(
    input.instanceId,
    'instanceId',
  );
  const safeScheduleItemId = assertValidLearningLoopId(
    input.scheduleItemId,
    'scheduleItemId',
  );

  if (!VALID_LINKED_ACTIVITY_KINDS.has(input.kind)) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      `Invalid linked activity kind "${String(input.kind)}".`,
    );
  }

  const instance =
    await plannerRepository.getPersonalPlanInstanceById(safeInstanceId);
  if (!instance || instance.ownerUserId !== safeOwnerUserId) {
    throw new LearningLoopRepositoryError(
      'NOT_FOUND',
      `Personal plan instance "${safeInstanceId}" not found.`,
    );
  }

  const scheduleItem = findScheduleItemInPlan(instance, safeScheduleItemId);
  if (!scheduleItem) {
    throw new LearningLoopRepositoryError(
      'NOT_FOUND',
      `Schedule item "${safeScheduleItemId}" not found in plan instance "${safeInstanceId}".`,
    );
  }

  let resolvedTestId: string | null =
    input.testId && input.testId.trim().length > 0
      ? assertValidLearningLoopId(input.testId, 'testId')
      : null;
  let resolvedSnapshotId: string | null =
    input.publishedSnapshotId && input.publishedSnapshotId.trim().length > 0
      ? assertValidLearningLoopId(
          input.publishedSnapshotId,
          'publishedSnapshotId',
        )
      : null;
  const externalAssignmentRef =
    input.externalAssignmentRef && input.externalAssignmentRef.trim().length > 0
      ? input.externalAssignmentRef.trim().slice(0, 200)
      : null;

  if (
    input.kind !== 'assignment_ref' &&
    resolvedTestId === null &&
    resolvedSnapshotId === null
  ) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      `Linking kind "${input.kind}" requires testId or publishedSnapshotId.`,
    );
  }
  if (
    input.kind === 'assignment_ref' &&
    externalAssignmentRef === null &&
    resolvedTestId === null &&
    resolvedSnapshotId === null
  ) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'Assignment reference links require externalAssignmentRef, testId, or publishedSnapshotId.',
    );
  }

  let resolvedTitle = input.titleSnapshot?.trim() || scheduleItem.title;

  if (resolvedTestId !== null || resolvedSnapshotId !== null) {
    let targetSnapshot: PublishedTestSnapshot | null = null;
    let targetTest: TestDefinitionRecord | null = null;

    if (resolvedSnapshotId !== null) {
      targetSnapshot =
        await assessmentRepository.getPublishedSnapshotById(resolvedSnapshotId);
      if (!targetSnapshot) {
        throw new LearningLoopRepositoryError(
          'NOT_FOUND',
          `Published test snapshot "${resolvedSnapshotId}" not found.`,
        );
      }
      if (resolvedTestId !== null && targetSnapshot.testId !== resolvedTestId) {
        throw new LearningLoopRepositoryError(
          'VALIDATION_ERROR',
          `Published snapshot "${resolvedSnapshotId}" does not belong to test "${resolvedTestId}".`,
        );
      }
      resolvedTestId = targetSnapshot.testId;
      if (!input.titleSnapshot?.trim()) {
        resolvedTitle = targetSnapshot.title;
      }
    } else if (resolvedTestId !== null) {
      targetTest = await assessmentRepository.getTestById(resolvedTestId);
      if (!targetTest) {
        throw new LearningLoopRepositoryError(
          'NOT_FOUND',
          `Assessment test "${resolvedTestId}" not found.`,
        );
      }
      const snapshots =
        await assessmentRepository.listPublishedSnapshotsForTest(resolvedTestId);
      const latestSnapshot = snapshots[snapshots.length - 1] ?? null;
      if (latestSnapshot) {
        resolvedSnapshotId = latestSnapshot.id;
        targetSnapshot = latestSnapshot;
      }
      if (!input.titleSnapshot?.trim()) {
        resolvedTitle = targetTest.title;
      }
    }

    const accessCheck = await checkTestAccessWithEntitlement(
      {
        principalUserId: safeOwnerUserId,
        testId: resolvedTestId!,
        action: 'read',
        tenantId: input.tenantId,
        testOverride: targetSnapshot ?? targetTest ?? undefined,
        now: input.now,
      },
      assessmentRepository,
      entitlementRepository,
    );

    if (!accessCheck.allowed) {
      throw new LearningLoopRepositoryError(
        'FORBIDDEN',
        `Access denied to test "${resolvedTestId}": ${accessCheck.reasonCode}. Linking a study plan item does not grant test entitlement.`,
      );
    }
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const linkId = input.id
    ? assertValidLearningLoopId(input.id, 'linkId')
    : generateLinkId(learningLoopRepository);

  const link: PlanActivityAssessmentLink = {
    id: linkId,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: safeOwnerUserId,
    instanceId: safeInstanceId,
    scheduleItemId: scheduleItem.id,
    kind: input.kind,
    testId: resolvedTestId,
    publishedSnapshotId: resolvedSnapshotId,
    externalAssignmentRef,
    titleSnapshot: resolvedTitle.slice(0, 200),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await learningLoopRepository.saveLink(link);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'learning_loop.activity_linked',
    actorUserId: safeOwnerUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'plan_activity_link',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'LEARNING_LOOP_ACTIVITY_LINKED',
    requestId: `loop-link-${saved.id}`,
    metadata: {
      instanceId: saved.instanceId,
      scheduleItemId: saved.scheduleItemId,
      kind: saved.kind,
      testId: saved.testId,
      publishedSnapshotId: saved.publishedSnapshotId,
    },
  });

  return saved;
}

export async function listLinksForPlanInstance(
  ownerUserId: string,
  instanceId: string,
  deps?: LearningLoopServiceDependencies,
): Promise<PlanActivityAssessmentLink[]> {
  const { learningLoopRepository, plannerRepository } = resolveDeps(deps);
  const safeOwnerUserId = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
  const safeInstanceId = assertValidLearningLoopId(instanceId, 'instanceId');

  const instance =
    await plannerRepository.getPersonalPlanInstanceById(safeInstanceId);
  if (!instance || instance.ownerUserId !== safeOwnerUserId) {
    throw new LearningLoopRepositoryError(
      'NOT_FOUND',
      `Personal plan instance "${safeInstanceId}" not found.`,
    );
  }

  return learningLoopRepository.listLinksByOwner(
    safeOwnerUserId,
    safeInstanceId,
  );
}

async function computeModeAccuracyForTopic(input: {
  readonly ownerUserId: string;
  readonly topicKey: string;
  readonly syncedEvaluationIds: readonly string[];
  readonly targetMode: 'practice' | 'examination';
  readonly evaluationRepository: EvaluationRepository;
  readonly assessmentRepository: AssessmentRepository;
  readonly questionBankRepository: QuestionBankRepository;
}): Promise<number | null> {
  const {
    ownerUserId,
    topicKey,
    syncedEvaluationIds,
    targetMode,
    evaluationRepository,
    assessmentRepository,
    questionBankRepository,
  } = input;

  let assessed = 0;
  let correct = 0;

  for (const evalId of syncedEvaluationIds) {
    const evalRecord = await evaluationRepository.getEvaluationById(evalId);
    if (
      !evalRecord ||
      evalRecord.ownerUserId !== ownerUserId ||
      evalRecord.releaseStatus !== 'released'
    ) {
      continue;
    }
    const isTargetMode =
      targetMode === 'examination'
        ? evalRecord.mode === 'examination'
        : evalRecord.mode === 'practice' || evalRecord.mode === 'revision';
    if (!isTargetMode) {
      continue;
    }

    const snapshot = await assessmentRepository.getPublishedSnapshotById(
      evalRecord.publishedSnapshotId,
    );
    if (!snapshot) {
      continue;
    }
    const topicMap = await resolveQuestionTopicMap(
      snapshot,
      questionBankRepository,
    );

    for (const qEntry of evalRecord.questionEvaluations) {
      const info = topicMap.get(qEntry.questionSnapshotId);
      const resolvedTopic = info?.topicKey ?? qEntry.sectionId;
      if (resolvedTopic !== topicKey) {
        continue;
      }
      assessed += 1;
      if (isQuestionEntryCorrectForMastery(qEntry)) {
        correct += 1;
      }
    }
  }

  if (assessed === 0) {
    return null;
  }
  return roundPercent((correct / assessed) * 100);
}

/**
 * Synchronizes a **released** evaluation owned by `userId` into the learner's
 * personal learning loop:
 * - Rejects unreleased evaluations (`EVALUATION_NOT_RELEASED`) to prevent any pre-release leakage.
 * - Idempotently updates `TopicMasteryRecord` (keeping measured assessment mastery strictly
 *   separate from self-reported schedule coverage).
 * - Creates `ErrorNotebookEntry` records for missed/below-threshold questions.
 * - When `instanceId` is provided & owned, stages approval-gated `"pending"`
 *   `AdaptivePlanningProposal` weak-topic recovery suggestions WITHOUT ever modifying
 *   `PersonalPlanInstance.items` directly.
 */
export async function syncReleasedEvaluationToLearningLoop(
  userId: string,
  input: SyncReleasedEvaluationInput,
  deps?: LearningLoopServiceDependencies,
): Promise<LearningLoopSyncOutcome> {
  const {
    learningLoopRepository,
    plannerRepository,
    adaptiveRepository,
    assessmentRepository,
    attemptRepository,
    evaluationRepository,
    questionBankRepository,
  } = resolveDeps(deps);

  const safeUserId = assertValidLearningLoopId(userId, 'ownerUserId');
  const safeEvaluationId = assertValidLearningLoopId(
    input.evaluationId,
    'evaluationId',
  );
  const safeInstanceId =
    input.instanceId && input.instanceId.trim().length > 0
      ? assertValidLearningLoopId(input.instanceId, 'instanceId')
      : null;

  const evaluation =
    await evaluationRepository.getEvaluationById(safeEvaluationId);
  if (!evaluation || evaluation.ownerUserId !== safeUserId) {
    throw new LearningLoopRepositoryError(
      'NOT_FOUND',
      `Evaluation "${safeEvaluationId}" not found.`,
    );
  }

  if (evaluation.releaseStatus !== 'released') {
    throw new LearningLoopRepositoryError(
      'EVALUATION_NOT_RELEASED',
      `Evaluation "${safeEvaluationId}" is not released and cannot be synchronized into topic mastery, Error Notebook, or planner proposals.`,
    );
  }

  if (safeInstanceId !== null) {
    const ownedInstance =
      await plannerRepository.getPersonalPlanInstanceById(safeInstanceId);
    if (!ownedInstance || ownedInstance.ownerUserId !== safeUserId) {
      throw new LearningLoopRepositoryError(
        'NOT_FOUND',
        `Personal plan instance "${safeInstanceId}" not found.`,
      );
    }
  }

  const snapshot = await assessmentRepository.getPublishedSnapshotById(
    evaluation.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new LearningLoopRepositoryError(
      'NOT_FOUND',
      `Published snapshot "${evaluation.publishedSnapshotId}" not found.`,
    );
  }

  const existingMasteryRecords =
    await learningLoopRepository.listTopicMasteryByOwner(safeUserId);
  const alreadySyncedRecords = existingMasteryRecords.filter((rec) =>
    rec.syncedEvaluationIds.includes(evaluation.id),
  );
  if (alreadySyncedRecords.length > 0) {
    return {
      evaluationId: evaluation.id,
      updatedTopics: alreadySyncedRecords,
      createdErrorEntriesCount: 0,
      createdErrorEntryIds: [],
      stagedProposalIds: [],
      alreadySynced: true,
    };
  }

  const attempt = attemptRepository.isConfigured()
    ? await attemptRepository.getAttemptById(evaluation.attemptId)
    : null;
  const userInstances =
    await plannerRepository.listPersonalPlanInstancesByOwner(safeUserId);
  const topicMap = await resolveQuestionTopicMap(
    snapshot,
    questionBankRepository,
  );

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const nextReviewDate = addDaysIsoDate(now, 2);

  interface TopicDelta {
    topicKey: string;
    syllabusId: string | null;
    subjectId: string | null;
    assessedCount: number;
    correctCount: number;
  }

  const deltasByTopic = new Map<string, TopicDelta>();
  const createdErrorEntryIds: string[] = [];

  for (const qEntry of evaluation.questionEvaluations) {
    const info = topicMap.get(qEntry.questionSnapshotId);
    const topicKey = info?.topicKey ?? qEntry.sectionId;
    const isCorrect = isQuestionEntryCorrectForMastery(qEntry);

    const delta = deltasByTopic.get(topicKey) ?? {
      topicKey,
      syllabusId: info?.syllabusId ?? null,
      subjectId: info?.subjectId ?? null,
      assessedCount: 0,
      correctCount: 0,
    };
    delta.assessedCount += 1;
    if (isCorrect) {
      delta.correctCount += 1;
    }
    if (!delta.syllabusId && info?.syllabusId) {
      delta.syllabusId = info.syllabusId;
    }
    if (!delta.subjectId && info?.subjectId) {
      delta.subjectId = info.subjectId;
    }
    deltasByTopic.set(topicKey, delta);

    if (!isCorrect) {
      const errorEntryId = buildDeterministicId(
        'err-loop',
        evaluation.id,
        qEntry.questionSnapshotId,
      );
      const existingError =
        await adaptiveRepository.getErrorEntryById(errorEntryId);
      if (!existingError) {
        const category = classifyErrorCategoryForQuestion(qEntry, attempt);
        const promptSummary = info?.stemSnippet
          ? `Missed in "${snapshot.title}": ${info.stemSnippet}`
          : `Missed question ${qEntry.questionSnapshotId} in "${snapshot.title}"`;
        const takeaway =
          info?.explanationSnippet ||
          `Review topic "${topicKey}" (scored ${qEntry.effectiveAwardedMarks}/${qEntry.maxMarks}).`;

        const createdError = await recordErrorNotebookEntry(
          safeUserId,
          {
            id: errorEntryId,
            topicTag: topicKey,
            syllabusId: delta.syllabusId,
            category,
            promptSummary: promptSummary.slice(0, 300),
            takeaway: takeaway.slice(0, 500),
            nextReviewDate,
            resolved: false,
          },
          adaptiveRepository,
        );
        createdErrorEntryIds.push(createdError.id);
      }
    }
  }

  const updatedTopics: TopicMasteryRecord[] = [];
  const stagedProposalIds: string[] = [];

  for (const delta of deltasByTopic.values()) {
    const existing =
      await learningLoopRepository.getTopicMasteryByOwnerAndTopic(
        safeUserId,
        delta.topicKey,
      );

    const assessedQuestionCount =
      (existing?.assessedQuestionCount ?? 0) + delta.assessedCount;
    const correctQuestionCount =
      (existing?.correctQuestionCount ?? 0) + delta.correctCount;
    const measuredAssessmentMasteryPercent =
      assessedQuestionCount > 0
        ? roundPercent((correctQuestionCount / assessedQuestionCount) * 100)
        : 0;

    const syncedEvaluationIds = Array.from(
      new Set([...(existing?.syncedEvaluationIds ?? []), evaluation.id]),
    );

    const practiceAccuracyPercent = await computeModeAccuracyForTopic({
      ownerUserId: safeUserId,
      topicKey: delta.topicKey,
      syncedEvaluationIds,
      targetMode: 'practice',
      evaluationRepository,
      assessmentRepository,
      questionBankRepository,
    });
    const examinationAccuracyPercent = await computeModeAccuracyForTopic({
      ownerUserId: safeUserId,
      topicKey: delta.topicKey,
      syncedEvaluationIds,
      targetMode: 'examination',
      evaluationRepository,
      assessmentRepository,
      questionBankRepository,
    });

    const selfReportedCoveragePercent = computeTopicCoverageFromInstances(
      userInstances,
      delta.topicKey,
    );

    const nextRecord: TopicMasteryRecord = {
      id:
        existing?.id ??
        buildTopicMasteryRecordId(safeUserId, delta.topicKey),
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: safeUserId,
      topicKey: delta.topicKey,
      syllabusId: delta.syllabusId ?? existing?.syllabusId ?? null,
      subjectId: delta.subjectId ?? existing?.subjectId ?? null,
      selfReportedCoveragePercent,
      measuredAssessmentMasteryPercent,
      assessedQuestionCount,
      correctQuestionCount,
      practiceAccuracyPercent,
      examinationAccuracyPercent,
      syncedEvaluationIds,
      lastAssessedAt: evaluation.releasedAt ?? nowIso,
      updatedAt: nowIso,
    };

    const savedTopic =
      await learningLoopRepository.upsertTopicMastery(nextRecord);
    updatedTopics.push(savedTopic);

    if (
      safeInstanceId !== null &&
      savedTopic.measuredAssessmentMasteryPercent <
        WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT
    ) {
      const proposalId = buildDeterministicId(
        'prop-loop',
        evaluation.id,
        savedTopic.topicKey,
      );
      const existingProposal =
        await adaptiveRepository.getProposalById(proposalId);
      if (!existingProposal) {
        const proposal = await createAdaptivePlanningProposal(
          safeUserId,
          {
            id: proposalId,
            instanceId: safeInstanceId,
            kind: 'weak_topic_recovery',
            rationale: `Measured mastery for "${savedTopic.topicKey}" is ${savedTopic.measuredAssessmentMasteryPercent}% after released assessment "${snapshot.title}" (threshold: ${WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT}%). Approve to add a focused recovery block to your personal schedule.`,
            suggestedItem: {
              title: `Weak-topic recovery: ${savedTopic.topicKey}`,
              topicId: savedTopic.topicKey,
              scheduledDate: nextReviewDate,
              durationMinutes: 45,
              targetItemId: null,
            },
          },
          adaptiveRepository,
          plannerRepository,
        );
        stagedProposalIds.push(proposal.id);
      }
    }
  }

  await AuditEventLogger.logEventBestEffort({
    eventType: 'learning_loop.evaluation_synced',
    actorUserId: safeUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'attempt_evaluation',
    targetResourceId: evaluation.id,
    outcome: 'success',
    reasonCode: 'LEARNING_LOOP_EVALUATION_SYNCED',
    requestId: `loop-sync-${evaluation.id}`,
    metadata: {
      testId: evaluation.testId,
      updatedTopicCount: updatedTopics.length,
      createdErrorEntriesCount: createdErrorEntryIds.length,
      stagedProposalCount: stagedProposalIds.length,
      instanceId: safeInstanceId,
    },
  });

  return {
    evaluationId: evaluation.id,
    updatedTopics,
    createdErrorEntriesCount: createdErrorEntryIds.length,
    createdErrorEntryIds,
    stagedProposalIds,
    alreadySynced: false,
  };
}

export async function listTopicMasteryForUser(
  userId: string,
  deps?: LearningLoopServiceDependencies,
): Promise<TopicMasteryRecord[]> {
  const { learningLoopRepository } = resolveDeps(deps);
  const safeUserId = assertValidLearningLoopId(userId, 'ownerUserId');
  return learningLoopRepository.listTopicMasteryByOwner(safeUserId);
}

/**
 * Builds the unified personal Planner–Assessment learning-loop summary:
 * - Tracks self-reported schedule coverage strictly separately from measured assessment mastery.
 * - Dynamically re-evaluates `checkTestAccessWithEntitlement` on every linked assessment so
 *   revoked entitlements immediately surface as `entitlementAllowed: false`.
 * - Strictly excludes unreleased evaluations so zero pre-release scores/answers can leak.
 */
export async function buildLearnerLearningLoopSummary(
  userId: string,
  options?: BuildLearnerSummaryOptions,
  deps?: LearningLoopServiceDependencies,
): Promise<LearnerLearningLoopSummary> {
  const {
    learningLoopRepository,
    plannerRepository,
    adaptiveRepository,
    assessmentRepository,
    attemptRepository,
    evaluationRepository,
    entitlementRepository,
  } = resolveDeps(deps);

  const safeUserId = assertValidLearningLoopId(userId, 'ownerUserId');
  const now = options?.now ?? new Date();
  const generatedAt = now.toISOString();

  const instances =
    await plannerRepository.listPersonalPlanInstancesByOwner(safeUserId);
  const activePlanCount = instances.length;

  const averageScheduleCoveragePercent =
    activePlanCount > 0
      ? roundPercent(
          instances.reduce(
            (sum, instance) =>
              sum + computeProgressCoveragePercent(instance.items),
            0,
          ) / activePlanCount,
        )
      : 0;

  const instanceById = new Map<string, PersonalPlanInstance>();
  for (const instance of instances) {
    instanceById.set(instance.id, instance);
  }

  const links = await learningLoopRepository.listLinksByOwner(safeUserId);
  const attempts: TestAttemptRecord[] = attemptRepository.isConfigured()
    ? await attemptRepository.listAttempts({ ownerUserId: safeUserId })
    : [];
  const allEvaluations: AttemptEvaluationRecord[] =
    evaluationRepository.isConfigured()
      ? await evaluationRepository.listEvaluations({ ownerUserId: safeUserId })
      : [];

  // Zero pre-release leakage: strictly filter to released evaluations only.
  const releasedEvaluations = allEvaluations.filter(
    (ev) => ev.releaseStatus === 'released',
  );

  const linkedActivities: LinkedActivityStatusView[] = [];

  for (const link of links) {
    const owningInstance = instanceById.get(link.instanceId);
    const scheduleItem = owningInstance
      ? findScheduleItemInPlan(owningInstance, link.scheduleItemId)
      : undefined;

    let entitlementAllowed = true;
    let entitlementReason = 'ASSIGNMENT_REF_ALLOWED';

    if (link.testId !== null) {
      let targetOverride:
        | PublishedTestSnapshot
        | TestDefinitionRecord
        | undefined;
      if (link.publishedSnapshotId !== null && assessmentRepository.isConfigured()) {
        targetOverride =
          (await assessmentRepository.getPublishedSnapshotById(
            link.publishedSnapshotId,
          )) ?? undefined;
      }
      if (!targetOverride && assessmentRepository.isConfigured()) {
        targetOverride =
          (await assessmentRepository.getTestById(link.testId)) ?? undefined;
      }

      const access = await checkTestAccessWithEntitlement(
        {
          principalUserId: safeUserId,
          testId: link.testId,
          action: 'read',
          tenantId: options?.tenantId,
          testOverride: targetOverride,
          now,
        },
        assessmentRepository,
        entitlementRepository,
      );
      entitlementAllowed = access.allowed;
      entitlementReason = access.reasonCode;
    }

    const matchingAttempts =
      link.testId !== null
        ? attempts
            .filter((att) => att.testId === link.testId)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        : [];
    const latestAttempt = matchingAttempts[0] ?? null;

    const matchingReleased =
      link.testId !== null
        ? releasedEvaluations
            .filter((ev) => ev.testId === link.testId)
            .sort((a, b) =>
              (b.releasedAt ?? b.updatedAt).localeCompare(
                a.releasedAt ?? a.updatedAt,
              ),
            )
        : [];
    const latestReleased = matchingReleased[0] ?? null;

    const latestReleasedScorePercent =
      latestReleased !== null && latestReleased.totalMaxMarks > 0
        ? roundPercent(
            (latestReleased.totalObtainedMarks / latestReleased.totalMaxMarks) *
              100,
          )
        : null;

    linkedActivities.push({
      link,
      scheduleItemTitle: scheduleItem?.title ?? link.titleSnapshot,
      scheduledDate: scheduleItem?.scheduledDate ?? '',
      scheduleStatus: scheduleItem?.status ?? 'not_started',
      entitlementAllowed,
      entitlementReason,
      latestAttemptId: latestAttempt?.id ?? null,
      latestAttemptStatus: latestAttempt?.status ?? null,
      latestReleasedScorePercent,
    });
  }

  const storedMastery =
    await learningLoopRepository.listTopicMasteryByOwner(safeUserId);
  const topicMastery: TopicMasteryRecord[] = storedMastery.map((record) => ({
    ...record,
    selfReportedCoveragePercent: computeTopicCoverageFromInstances(
      instances,
      record.topicKey,
    ),
  }));

  const averageMeasuredMasteryPercent =
    topicMastery.length > 0
      ? roundPercent(
          topicMastery.reduce(
            (sum, rec) => sum + rec.measuredAssessmentMasteryPercent,
            0,
          ) / topicMastery.length,
        )
      : 0;

  const masteryCoverageGapPercent =
    Math.round(
      (averageScheduleCoveragePercent - averageMeasuredMasteryPercent) * 100,
    ) / 100;

  const weakTopics = topicMastery.filter(
    (rec) =>
      rec.assessedQuestionCount > 0 &&
      rec.measuredAssessmentMasteryPercent <
        WEAK_TOPIC_MASTERY_THRESHOLD_PERCENT,
  );

  const errorEntries = adaptiveRepository.isConfigured()
    ? await adaptiveRepository.listErrorEntriesByOwner(safeUserId)
    : [];
  const unresolvedErrors = errorEntries.filter((entry) => !entry.resolved);
  const errorCountsByCategory = createEmptyErrorCategoryCounts();
  for (const entry of unresolvedErrors) {
    errorCountsByCategory[entry.category] += 1;
  }

  const proposals = adaptiveRepository.isConfigured()
    ? await adaptiveRepository.listProposalsByOwner(safeUserId)
    : [];
  const pendingProposalCount = proposals.filter(
    (proposal) => proposal.status === 'pending',
  ).length;

  return {
    userId: safeUserId,
    generatedAt,
    activePlanCount,
    averageScheduleCoveragePercent,
    averageMeasuredMasteryPercent,
    masteryCoverageGapPercent,
    linkedActivities,
    topicMastery,
    weakTopics,
    unresolvedErrorCount: unresolvedErrors.length,
    errorCountsByCategory,
    pendingProposalCount,
    releasedEvaluationCount: releasedEvaluations.length,
  };
}

export const LearningLoopService = {
  linkScheduleItemToAssessment,
  listLinksForPlanInstance,
  syncReleasedEvaluationToLearningLoop,
  listTopicMasteryForUser,
  buildLearnerLearningLoopSummary,
} as const;
