import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { getActiveAssessmentRepository } from '@/server/assessments/assessment-service';
import type {
  AssessmentRepository,
  PublishedTestSnapshot,
  RankingVisibility,
} from '@/server/assessments/types';
import { AuditEventLogger } from '@/server/audit/audit-service';
import { getActiveAttemptRepository } from '@/server/exam-delivery/exam-delivery-service';
import type {
  AttemptRepository,
  TestAttemptRecord,
} from '@/server/exam-delivery/types';
import type { ImmutableQuestionSnapshot } from '@/server/question-bank/types';
import { FirestoreEvaluationRepository } from './firestore-evaluation-repository';
import {
  MemoryEvaluationRepository,
  deepCloneEvaluation,
} from './memory-evaluation-repository';
import {
  buildAttemptAnalytics,
  computeEvaluationTotals,
  resolveEffectiveQuestionMarks,
  scoreObjectiveQuestion,
} from './scoring-engine';
import {
  AI_CONFIDENCE_REVIEW_THRESHOLD,
  EvaluationRepositoryError,
  VALID_RANKING_SCOPES,
  assertValidEvaluationId,
  type AiQuestionAssessment,
  type AttemptEvaluationRecord,
  type CandidateResultView,
  type ComputeOfficialRankingBoardInput,
  type EvaluateSubmittedAttemptInput,
  type EvaluationActorContext,
  type EvaluationListFilter,
  type EvaluationReleaseStatus,
  type EvaluationRepository,
  type EvaluationStatus,
  type EvaluationWorkspaceScope,
  type GetCandidateResultViewInput,
  type HumanQuestionReview,
  type QuestionEvaluationEntry,
  type RankingBoardView,
  type RankingEntry,
  type RankingScope,
  type RecalculateAttemptEvaluationInput,
  type RecalculationRecord,
  type RecordAiRubricEvaluationInput,
  type RecordHumanEvaluationReviewInput,
  type ReleaseEvaluationResultInput,
  type ReleasedQuestionResultEntry,
} from './types';

export const defaultEvaluationRepository: EvaluationRepository =
  new FirestoreEvaluationRepository();

let testingEvaluationRepository: EvaluationRepository | null = null;

export function getActiveEvaluationRepository(): EvaluationRepository {
  if (testingEvaluationRepository) {
    return testingEvaluationRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().evaluation;
  }
  return defaultEvaluationRepository;
}

export function setEvaluationRepositoryForTesting(
  repository: EvaluationRepository | null,
): void {
  testingEvaluationRepository = repository;
}

function resolveEvaluationActor(
  actor: string | EvaluationActorContext,
): EvaluationActorContext {
  if (typeof actor === 'string') {
    return {
      userId: assertValidEvaluationId(actor, 'actorUserId'),
    };
  }
  return {
    userId: assertValidEvaluationId(actor.userId, 'actorUserId'),
    tenantIds: actor.tenantIds,
    isAuthorizedExaminer: actor.isAuthorizedExaminer,
  };
}

function generateEvaluationId(repository: EvaluationRepository): string {
  if (repository instanceof MemoryEvaluationRepository) {
    return repository.nextEvaluationId();
  }
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  return `eval-${Date.now()}-${randomSuffix}`;
}

function computeAttemptTimeSpentSeconds(attempt: TestAttemptRecord): number {
  if (!attempt.startedAt || !attempt.submittedAt) {
    return 0;
  }
  const startMs = Date.parse(attempt.startedAt);
  const endMs = Date.parse(attempt.submittedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) {
    return 0;
  }
  return Math.round((endMs - startMs) / 1000);
}

function assertExaminerOrOwnerPermission(
  actor: EvaluationActorContext,
  snapshot: PublishedTestSnapshot,
  evaluationTenantId: string | null,
): void {
  if (snapshot.ownerUserId === actor.userId) {
    return;
  }
  if (actor.isAuthorizedExaminer === true) {
    if (
      snapshot.workspaceScope === 'institution' &&
      evaluationTenantId &&
      actor.tenantIds &&
      !actor.tenantIds.includes(evaluationTenantId)
    ) {
      throw new EvaluationRepositoryError(
        'FORBIDDEN',
        `Actor "${actor.userId}" is not authorized for institution tenant "${evaluationTenantId}".`,
      );
    }
    return;
  }
  if (
    snapshot.workspaceScope === 'institution' &&
    evaluationTenantId &&
    actor.tenantIds?.includes(evaluationTenantId)
  ) {
    return;
  }

  throw new EvaluationRepositoryError(
    'FORBIDDEN',
    `Actor "${actor.userId}" is not authorized to review or manage evaluations for test "${snapshot.testId}".`,
  );
}

function extractAcceptedAnswersForReleasedQuestion(
  question: ImmutableQuestionSnapshot,
): string[] {
  const accepted: string[] = [];
  for (const opt of question.options) {
    if (opt.isCorrect) {
      accepted.push(`${opt.label}: ${opt.text}`);
    } else if (typeof opt.orderIndex === 'number') {
      accepted.push(`#${opt.orderIndex}: ${opt.label} (${opt.text})`);
    } else if (opt.matchTarget) {
      accepted.push(`${opt.label} -> ${opt.matchTarget}`);
    }
  }
  if (
    question.answerKeySummary &&
    question.answerKeySummary.trim().length > 0 &&
    !accepted.includes(question.answerKeySummary.trim())
  ) {
    accepted.push(question.answerKeySummary.trim());
  }
  return accepted;
}

/**
 * Evaluates a submitted or auto-expired attempt against its immutable PublishedTestSnapshot.
 * Rejects attempts still in `waiting_lobby` or `in_progress` with `ATTEMPT_NOT_SUBMITTED`.
 */
export async function evaluateSubmittedAttempt(
  input: EvaluateSubmittedAttemptInput,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  attemptRepo: AttemptRepository = getActiveAttemptRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<AttemptEvaluationRecord> {
  const safeAttemptId = assertValidEvaluationId(input.attemptId, 'attemptId');
  const safeActorId = assertValidEvaluationId(input.actorUserId, 'actorUserId');
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const attempt = await attemptRepo.getAttemptById(safeAttemptId);
  if (!attempt) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Attempt "${safeAttemptId}" not found.`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    attempt.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${attempt.publishedSnapshotId}" not found.`,
    );
  }

  if (
    attempt.ownerUserId !== safeActorId &&
    snapshot.ownerUserId !== safeActorId
  ) {
    throw new EvaluationRepositoryError(
      'FORBIDDEN',
      `Actor "${safeActorId}" is not authorized to evaluate attempt "${safeAttemptId}".`,
    );
  }

  const existingEvaluation = await repository.getEvaluationByAttemptId(
    safeAttemptId,
  );
  if (existingEvaluation) {
    return existingEvaluation;
  }

  if (
    attempt.status !== 'submitted' &&
    attempt.status !== 'auto_submitted_expired'
  ) {
    throw new EvaluationRepositoryError(
      'ATTEMPT_NOT_SUBMITTED',
      `Attempt "${safeAttemptId}" cannot be evaluated while status is "${attempt.status}".`,
    );
  }

  const mandatoryHumanReview =
    input.mandatoryHumanReview ??
    snapshot.evaluationMode === 'manual_teacher';

  const questionEvaluations: QuestionEvaluationEntry[] = [];
  const sortedSections = [...snapshot.sections].sort(
    (a, b) => a.order - b.order,
  );

  for (const section of sortedSections) {
    for (const item of section.questions) {
      const qSnap = item.snapshot;
      const savedAnswer =
        attempt.answersByQuestionSnapshotId[qSnap.snapshotId]?.value ?? null;
      const originalAnswerSnapshot = savedAnswer
        ? deepCloneEvaluation(savedAnswer)
        : null;

      const deterministicOutcome = scoreObjectiveQuestion(
        qSnap,
        originalAnswerSnapshot,
        {
          numericalTolerance: input.numericalToleranceMap?.[qSnap.snapshotId],
        },
      );

      const resolved = resolveEffectiveQuestionMarks({
        deterministicOutcome,
        aiEvaluation: null,
        humanReviews: [],
        mandatoryHumanReview,
        evaluationMethod: qSnap.evaluationMethod,
      });

      questionEvaluations.push({
        questionSnapshotId: qSnap.snapshotId,
        sectionId: section.id,
        questionType: qSnap.questionType,
        evaluationMethod: qSnap.evaluationMethod,
        maxMarks: qSnap.marks,
        negativeMarks: qSnap.negativeMarks,
        originalAnswerSnapshot,
        deterministicOutcome,
        aiEvaluation: null,
        humanReviews: [],
        effectiveAwardedMarks: resolved.effectiveAwardedMarks,
        finalSource: resolved.finalSource,
        needsHumanReview: resolved.needsHumanReview,
      });
    }
  }

  const totals = computeEvaluationTotals(
    questionEvaluations,
    mandatoryHumanReview,
  );

  const evaluationStatus: EvaluationStatus = totals.hasPendingHumanReview
    ? 'pending_review'
    : 'finalized';

  const autoReleaseEligible =
    !totals.hasPendingHumanReview &&
    (attempt.mode === 'practice' ||
      attempt.mode === 'revision' ||
      snapshot.resultReleasePolicy === 'immediate_after_submission');

  const releaseStatus: EvaluationReleaseStatus = autoReleaseEligible
    ? 'released'
    : 'unreleased';

  const workspaceScope: EvaluationWorkspaceScope =
    attempt.workspaceScope === 'institution' ? 'institution' : 'personal';

  const evaluationId = input.id
    ? assertValidEvaluationId(input.id, 'evaluationId')
    : generateEvaluationId(repository);

  const record: AttemptEvaluationRecord = {
    id: evaluationId,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId: attempt.ownerUserId,
    tenantId: attempt.tenantId,
    attemptId: attempt.id,
    testId: attempt.testId,
    publishedSnapshotId: attempt.publishedSnapshotId,
    snapshotVersionNumber: attempt.snapshotVersionNumber,
    mode: attempt.mode,
    isFirstEligibleRankingAttempt: attempt.isFirstEligibleRankingAttempt,
    mandatoryHumanReview,
    evaluationStatus,
    releaseStatus,
    releasedAt: autoReleaseEligible ? nowIso : null,
    releasedByUserId: autoReleaseEligible ? safeActorId : null,
    totalObtainedMarks: totals.totalObtainedMarks,
    totalMaxMarks: totals.totalMaxMarks,
    totalNegativeMarks: totals.totalNegativeMarks,
    accuracyPercent: totals.accuracyPercent,
    completionPercent: totals.completionPercent,
    timeSpentSeconds: computeAttemptTimeSpentSeconds(attempt),
    questionEvaluations,
    recalculationHistory: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const created = await repository.createEvaluation(record);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.evaluation.completed',
    actorUserId: safeActorId,
    actorRoleContext:
      safeActorId === attempt.ownerUserId ? 'learner' : 'examiner',
    tenantId: created.tenantId,
    targetResourceType: 'attempt_evaluation',
    targetResourceId: created.id,
    outcome: 'success',
    reasonCode: 'EVALUATION_COMPLETED',
    requestId: `eval-complete-${created.id}`,
    metadata: {
      attemptId: created.attemptId,
      testId: created.testId,
      publishedSnapshotId: created.publishedSnapshotId,
      evaluationStatus: created.evaluationStatus,
      releaseStatus: created.releaseStatus,
      totalObtainedMarks: created.totalObtainedMarks,
      totalMaxMarks: created.totalMaxMarks,
    },
  });

  if (created.releaseStatus === 'released') {
    await AuditEventLogger.logEventBestEffort({
      eventType: 'assessment.result.released',
      actorUserId: safeActorId,
      actorRoleContext: 'system',
      tenantId: created.tenantId,
      targetResourceType: 'attempt_evaluation',
      targetResourceId: created.id,
      outcome: 'success',
      reasonCode: 'RESULT_AUTO_RELEASED_ON_SUBMISSION',
      requestId: `eval-autorelease-${created.id}`,
      metadata: {
        attemptId: created.attemptId,
        testId: created.testId,
        resultReleasePolicy: snapshot.resultReleasePolicy,
      },
    });
  }

  return created;
}

/**
 * Records an AI-assisted rubric evaluation for a question.
 * CRITICAL INVARIANT:
 * - Original learner response, AI assessment, and human reviews are stored independently.
 * - If a human review already exists on the question (`humanReviews.length > 0`),
 *   the AI assessment is stored on `aiEvaluation`, but `effectiveAwardedMarks`,
 *   `finalSource` ("human_override"), and `humanReviews` are NEVER overwritten!
 */
export async function recordAiRubricEvaluation(
  input: RecordAiRubricEvaluationInput,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<AttemptEvaluationRecord> {
  const safeEvaluationId = assertValidEvaluationId(
    input.evaluationId,
    'evaluationId',
  );
  const safeQuestionSnapshotId = assertValidEvaluationId(
    input.questionSnapshotId,
    'questionSnapshotId',
  );
  const safeActorId = assertValidEvaluationId(input.actorUserId, 'actorUserId');
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  if (
    typeof input.confidenceScore !== 'number' ||
    !Number.isFinite(input.confidenceScore) ||
    input.confidenceScore < 0 ||
    input.confidenceScore > 1
  ) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      'AI confidenceScore must be a number between 0 and 1.',
    );
  }

  const existing = await repository.getEvaluationById(safeEvaluationId);
  if (!existing) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Evaluation "${safeEvaluationId}" not found.`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    existing.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${existing.publishedSnapshotId}" not found.`,
    );
  }

  assertExaminerOrOwnerPermission(
    {
      userId: safeActorId,
      tenantIds: input.tenantIds,
      isAuthorizedExaminer: input.isAuthorizedExaminer,
    },
    snapshot,
    existing.tenantId,
  );

  const targetEntry = existing.questionEvaluations.find(
    (entry) => entry.questionSnapshotId === safeQuestionSnapshotId,
  );
  if (!targetEntry) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Question snapshot "${safeQuestionSnapshotId}" not found in evaluation "${safeEvaluationId}".`,
    );
  }

  if (
    typeof input.suggestedMarks !== 'number' ||
    !Number.isFinite(input.suggestedMarks) ||
    input.suggestedMarks < 0 ||
    input.suggestedMarks > targetEntry.maxMarks
  ) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `AI suggestedMarks must be between 0 and ${targetEntry.maxMarks}.`,
    );
  }

  const flaggedForHumanReview =
    Boolean(input.flaggedForHumanReview) ||
    input.confidenceScore < AI_CONFIDENCE_REVIEW_THRESHOLD ||
    existing.mandatoryHumanReview ||
    targetEntry.evaluationMethod === 'manual_teacher';

  const aiAssessment: AiQuestionAssessment = {
    suggestedMarks: Number(input.suggestedMarks.toFixed(4)),
    maxMarks: targetEntry.maxMarks,
    confidenceScore: Number(input.confidenceScore.toFixed(4)),
    uncertaintyNote:
      typeof input.uncertaintyNote === 'string' &&
      input.uncertaintyNote.trim().length > 0
        ? input.uncertaintyNote.trim()
        : input.confidenceScore < AI_CONFIDENCE_REVIEW_THRESHOLD
          ? 'Confidence below 0.75 threshold; human review recommended.'
          : null,
    rubricMatches: Array.isArray(input.rubricMatches)
      ? input.rubricMatches
          .filter(
            (item): item is string =>
              typeof item === 'string' && item.trim().length > 0,
          )
          .map((item) => item.trim())
      : [],
    flaggedForHumanReview,
    evaluatedAt: nowIso,
    modelMetadata:
      typeof input.modelMetadata === 'string' &&
      input.modelMetadata.trim().length > 0
        ? input.modelMetadata.trim()
        : 'studybuddy-rubric-evaluator-v1',
  };

  const hadExistingHumanReview = targetEntry.humanReviews.length > 0;

  const updatedQuestions: QuestionEvaluationEntry[] =
    existing.questionEvaluations.map((entry) => {
      if (entry.questionSnapshotId !== safeQuestionSnapshotId) {
        return entry;
      }

      const resolved = resolveEffectiveQuestionMarks({
        deterministicOutcome: entry.deterministicOutcome,
        aiEvaluation: aiAssessment,
        humanReviews: entry.humanReviews,
        mandatoryHumanReview: existing.mandatoryHumanReview,
        evaluationMethod: entry.evaluationMethod,
      });

      return {
        ...entry,
        aiEvaluation: aiAssessment,
        effectiveAwardedMarks: resolved.effectiveAwardedMarks,
        finalSource: resolved.finalSource,
        needsHumanReview: resolved.needsHumanReview,
      };
    });

  const totals = computeEvaluationTotals(
    updatedQuestions,
    existing.mandatoryHumanReview,
  );

  const nextRecalculationHistory: RecalculationRecord[] = [
    ...existing.recalculationHistory,
  ];
  if (!hadExistingHumanReview) {
    nextRecalculationHistory.push({
      revisionNumber: nextRecalculationHistory.length + 1,
      triggeredByUserId: safeActorId,
      reason: `AI rubric evaluation recorded for question ${safeQuestionSnapshotId}`,
      previousTotalScore: existing.totalObtainedMarks,
      newTotalScore: totals.totalObtainedMarks,
      recalculatedAt: nowIso,
    });
  }

  let nextStatus: EvaluationStatus = existing.evaluationStatus;
  if (!hadExistingHumanReview) {
    nextStatus = totals.hasPendingHumanReview
      ? 'ai_evaluated_needs_review'
      : 'finalized';
  }

  const updatedRecord: AttemptEvaluationRecord = {
    ...existing,
    evaluationStatus: nextStatus,
    totalObtainedMarks: totals.totalObtainedMarks,
    totalMaxMarks: totals.totalMaxMarks,
    totalNegativeMarks: totals.totalNegativeMarks,
    accuracyPercent: totals.accuracyPercent,
    completionPercent: totals.completionPercent,
    questionEvaluations: updatedQuestions,
    recalculationHistory: nextRecalculationHistory,
    updatedAt: nowIso,
  };

  const saved = await repository.saveEvaluation(updatedRecord);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.evaluation.ai_recorded',
    actorUserId: safeActorId,
    actorRoleContext: 'ai_evaluator',
    tenantId: saved.tenantId,
    targetResourceType: 'attempt_evaluation',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: hadExistingHumanReview
      ? 'AI_EVALUATION_STORED_PRESERVING_HUMAN_MARKS'
      : 'AI_EVALUATION_RECORDED',
    requestId: `eval-ai-${saved.id}-${safeQuestionSnapshotId}`,
    metadata: {
      questionSnapshotId: safeQuestionSnapshotId,
      suggestedMarks: aiAssessment.suggestedMarks,
      confidenceScore: aiAssessment.confidenceScore,
      flaggedForHumanReview: aiAssessment.flaggedForHumanReview,
      preservedHumanOverride: hadExistingHumanReview,
    },
  });

  return saved;
}

/**
 * Records a manual teacher/examiner review on a question evaluation entry.
 * Supports multiple evaluators and comments; human marks ALWAYS take priority
 * over AI suggestions.
 */
export async function recordHumanEvaluationReview(
  input: RecordHumanEvaluationReviewInput,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<AttemptEvaluationRecord> {
  const safeEvaluationId = assertValidEvaluationId(
    input.evaluationId,
    'evaluationId',
  );
  const safeQuestionSnapshotId = assertValidEvaluationId(
    input.questionSnapshotId,
    'questionSnapshotId',
  );
  const actor = resolveEvaluationActor(input.actor);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const existing = await repository.getEvaluationById(safeEvaluationId);
  if (!existing) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Evaluation "${safeEvaluationId}" not found.`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    existing.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${existing.publishedSnapshotId}" not found.`,
    );
  }

  assertExaminerOrOwnerPermission(actor, snapshot, existing.tenantId);

  const targetEntry = existing.questionEvaluations.find(
    (entry) => entry.questionSnapshotId === safeQuestionSnapshotId,
  );
  if (!targetEntry) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Question snapshot "${safeQuestionSnapshotId}" not found in evaluation "${safeEvaluationId}".`,
    );
  }

  const minAllowedMarks = -Math.max(0, targetEntry.negativeMarks);
  if (
    typeof input.awardedMarks !== 'number' ||
    !Number.isFinite(input.awardedMarks) ||
    input.awardedMarks < minAllowedMarks ||
    input.awardedMarks > targetEntry.maxMarks
  ) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `Human awardedMarks must be between ${minAllowedMarks} and ${targetEntry.maxMarks}.`,
    );
  }

  const approved = input.approved ?? true;
  const comment =
    typeof input.comment === 'string' && input.comment.trim().length > 0
      ? input.comment.trim()
      : 'Reviewed by examiner.';

  const newReview: HumanQuestionReview = {
    evaluatorUserId: actor.userId,
    awardedMarks: Number(input.awardedMarks.toFixed(4)),
    comment,
    approved,
    reviewedAt: nowIso,
  };

  const updatedQuestions: QuestionEvaluationEntry[] =
    existing.questionEvaluations.map((entry) => {
      if (entry.questionSnapshotId !== safeQuestionSnapshotId) {
        return entry;
      }

      const nextReviews = [...entry.humanReviews, newReview];
      const resolved = resolveEffectiveQuestionMarks({
        deterministicOutcome: entry.deterministicOutcome,
        aiEvaluation: entry.aiEvaluation,
        humanReviews: nextReviews,
        mandatoryHumanReview: existing.mandatoryHumanReview,
        evaluationMethod: entry.evaluationMethod,
      });

      return {
        ...entry,
        humanReviews: nextReviews,
        effectiveAwardedMarks: resolved.effectiveAwardedMarks,
        finalSource: resolved.finalSource,
        needsHumanReview: resolved.needsHumanReview,
      };
    });

  const totals = computeEvaluationTotals(
    updatedQuestions,
    existing.mandatoryHumanReview,
  );

  const nextRecalculationHistory: RecalculationRecord[] = [
    ...existing.recalculationHistory,
    {
      revisionNumber: existing.recalculationHistory.length + 1,
      triggeredByUserId: actor.userId,
      reason: `Human review (${approved ? 'approved' : 'pending'}) on question ${safeQuestionSnapshotId}`,
      previousTotalScore: existing.totalObtainedMarks,
      newTotalScore: totals.totalObtainedMarks,
      recalculatedAt: nowIso,
    },
  ];

  const evaluationStatus: EvaluationStatus = totals.hasPendingHumanReview
    ? 'human_reviewed'
    : 'finalized';

  const updatedRecord: AttemptEvaluationRecord = {
    ...existing,
    evaluationStatus,
    totalObtainedMarks: totals.totalObtainedMarks,
    totalMaxMarks: totals.totalMaxMarks,
    totalNegativeMarks: totals.totalNegativeMarks,
    accuracyPercent: totals.accuracyPercent,
    completionPercent: totals.completionPercent,
    questionEvaluations: updatedQuestions,
    recalculationHistory: nextRecalculationHistory,
    updatedAt: nowIso,
  };

  const saved = await repository.saveEvaluation(updatedRecord);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.evaluation.human_reviewed',
    actorUserId: actor.userId,
    actorRoleContext: 'examiner',
    tenantId: saved.tenantId,
    targetResourceType: 'attempt_evaluation',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: approved ? 'HUMAN_REVIEW_APPROVED' : 'HUMAN_REVIEW_RECORDED',
    requestId: `eval-human-${saved.id}-${safeQuestionSnapshotId}`,
    metadata: {
      questionSnapshotId: safeQuestionSnapshotId,
      awardedMarks: newReview.awardedMarks,
      approved: newReview.approved,
      newTotalScore: saved.totalObtainedMarks,
    },
  });

  return saved;
}

/**
 * Releases an evaluation result so the candidate can view their full scorecard,
 * answer keys, explanations, rubrics, and analytics.
 * Rejects release with `REVIEW_REQUIRED` if any question still requires human review.
 */
export async function releaseEvaluationResult(
  input: ReleaseEvaluationResultInput,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<AttemptEvaluationRecord> {
  const safeEvaluationId = assertValidEvaluationId(
    input.evaluationId,
    'evaluationId',
  );
  const actor = resolveEvaluationActor(input.actor);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const existing = await repository.getEvaluationById(safeEvaluationId);
  if (!existing) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Evaluation "${safeEvaluationId}" not found.`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    existing.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${existing.publishedSnapshotId}" not found.`,
    );
  }

  assertExaminerOrOwnerPermission(actor, snapshot, existing.tenantId);

  const totals = computeEvaluationTotals(
    existing.questionEvaluations,
    existing.mandatoryHumanReview,
  );

  if (totals.hasPendingHumanReview) {
    throw new EvaluationRepositoryError(
      'REVIEW_REQUIRED',
      `Cannot release evaluation "${safeEvaluationId}" while human review is still pending on one or more questions.`,
    );
  }

  if (existing.releaseStatus === 'released') {
    return existing;
  }

  const releasedRecord: AttemptEvaluationRecord = {
    ...existing,
    evaluationStatus: 'finalized',
    releaseStatus: 'released',
    releasedAt: nowIso,
    releasedByUserId: actor.userId,
    updatedAt: nowIso,
  };

  const saved = await repository.saveEvaluation(releasedRecord);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.result.released',
    actorUserId: actor.userId,
    actorRoleContext: 'examiner',
    tenantId: saved.tenantId,
    targetResourceType: 'attempt_evaluation',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'EVALUATION_RESULT_RELEASED',
    requestId: `eval-release-${saved.id}`,
    metadata: {
      attemptId: saved.attemptId,
      testId: saved.testId,
      totalObtainedMarks: saved.totalObtainedMarks,
      totalMaxMarks: saved.totalMaxMarks,
    },
  });

  return saved;
}

/**
 * Deterministically recalculates an attempt evaluation from its frozen snapshot and
 * question evaluation entries while preserving all human review overrides.
 * Appends an immutable `RecalculationRecord` and emits `assessment.evaluation.recalculated`.
 */
export async function recalculateAttemptEvaluation(
  input: RecalculateAttemptEvaluationInput,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<AttemptEvaluationRecord> {
  const safeEvaluationId = assertValidEvaluationId(
    input.evaluationId,
    'evaluationId',
  );
  const actor = resolveEvaluationActor(input.actor);
  const reason =
    typeof input.reason === 'string' && input.reason.trim().length > 0
      ? input.reason.trim()
      : 'Manual recalculation requested';
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const existing = await repository.getEvaluationById(safeEvaluationId);
  if (!existing) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Evaluation "${safeEvaluationId}" not found.`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    existing.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${existing.publishedSnapshotId}" not found.`,
    );
  }

  assertExaminerOrOwnerPermission(actor, snapshot, existing.tenantId);

  const snapshotQuestions = new Map<string, ImmutableQuestionSnapshot>();
  for (const sec of snapshot.sections) {
    for (const item of sec.questions) {
      snapshotQuestions.set(item.snapshot.snapshotId, item.snapshot);
    }
  }

  const recalculatedEntries: QuestionEvaluationEntry[] =
    existing.questionEvaluations.map((entry) => {
      const qSnap = snapshotQuestions.get(entry.questionSnapshotId);
      const deterministicOutcome = qSnap
        ? scoreObjectiveQuestion(qSnap, entry.originalAnswerSnapshot, {
            numericalTolerance:
              input.numericalToleranceMap?.[entry.questionSnapshotId],
          })
        : entry.deterministicOutcome;

      const resolved = resolveEffectiveQuestionMarks({
        deterministicOutcome,
        aiEvaluation: entry.aiEvaluation,
        humanReviews: entry.humanReviews,
        mandatoryHumanReview: existing.mandatoryHumanReview,
        evaluationMethod: entry.evaluationMethod,
      });

      return {
        ...entry,
        deterministicOutcome,
        effectiveAwardedMarks: resolved.effectiveAwardedMarks,
        finalSource: resolved.finalSource,
        needsHumanReview: resolved.needsHumanReview,
      };
    });

  const totals = computeEvaluationTotals(
    recalculatedEntries,
    existing.mandatoryHumanReview,
  );

  const recalculationRecord: RecalculationRecord = {
    revisionNumber: existing.recalculationHistory.length + 1,
    triggeredByUserId: actor.userId,
    reason,
    previousTotalScore: existing.totalObtainedMarks,
    newTotalScore: totals.totalObtainedMarks,
    recalculatedAt: nowIso,
  };

  const nextStatus: EvaluationStatus = totals.hasPendingHumanReview
    ? existing.evaluationStatus === 'finalized'
      ? 'pending_review'
      : existing.evaluationStatus
    : 'finalized';

  const updatedRecord: AttemptEvaluationRecord = {
    ...existing,
    evaluationStatus: nextStatus,
    totalObtainedMarks: totals.totalObtainedMarks,
    totalMaxMarks: totals.totalMaxMarks,
    totalNegativeMarks: totals.totalNegativeMarks,
    accuracyPercent: totals.accuracyPercent,
    completionPercent: totals.completionPercent,
    questionEvaluations: recalculatedEntries,
    recalculationHistory: [
      ...existing.recalculationHistory,
      recalculationRecord,
    ],
    updatedAt: nowIso,
  };

  const saved = await repository.saveEvaluation(updatedRecord);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.evaluation.recalculated',
    actorUserId: actor.userId,
    actorRoleContext: 'examiner',
    tenantId: saved.tenantId,
    targetResourceType: 'attempt_evaluation',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'EVALUATION_RECALCULATED',
    requestId: `eval-recalc-${saved.id}-${recalculationRecord.revisionNumber}`,
    metadata: {
      attemptId: saved.attemptId,
      testId: saved.testId,
      revisionNumber: recalculationRecord.revisionNumber,
      previousTotalScore: recalculationRecord.previousTotalScore,
      newTotalScore: recalculationRecord.newTotalScore,
      reason: recalculationRecord.reason,
    },
  });

  return saved;
}

/**
 * Returns the candidate-safe result projection for an evaluation or attempt.
 * Strictly enforces pre-release zero-leakage: while `releaseStatus === "unreleased"`,
 * omits `totalObtainedMarks`, `totalNegativeMarks`, `accuracyPercent`, `analytics`,
 * `questionEvaluations`, `releasedQuestions`, and `recalculationHistory`.
 */
export async function getCandidateResultView(
  input: GetCandidateResultViewInput,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<CandidateResultView> {
  const safeActorId = assertValidEvaluationId(input.actorUserId, 'actorUserId');

  let evaluation: AttemptEvaluationRecord | null = null;
  if (input.evaluationId) {
    const safeEvalId = assertValidEvaluationId(
      input.evaluationId,
      'evaluationId',
    );
    evaluation = await repository.getEvaluationById(safeEvalId);
  } else if (input.attemptId) {
    const safeAttemptId = assertValidEvaluationId(input.attemptId, 'attemptId');
    evaluation = await repository.getEvaluationByAttemptId(safeAttemptId);
  } else {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      'Either evaluationId or attemptId must be provided.',
    );
  }

  if (!evaluation) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      'Evaluation result not found.',
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    evaluation.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${evaluation.publishedSnapshotId}" not found.`,
    );
  }

  if (
    evaluation.ownerUserId !== safeActorId &&
    snapshot.ownerUserId !== safeActorId
  ) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      'Evaluation result not found.',
    );
  }

  if (evaluation.releaseStatus !== 'released') {
    return {
      evaluationId: evaluation.id,
      attemptId: evaluation.attemptId,
      testId: evaluation.testId,
      publishedSnapshotId: evaluation.publishedSnapshotId,
      snapshotVersionNumber: evaluation.snapshotVersionNumber,
      mode: evaluation.mode,
      isFirstEligibleRankingAttempt: evaluation.isFirstEligibleRankingAttempt,
      evaluationStatus: evaluation.evaluationStatus,
      releaseStatus: 'unreleased',
      resultReleasePolicy: snapshot.resultReleasePolicy,
      releasedAt: null,
      totalMaxMarks: evaluation.totalMaxMarks,
      timeSpentSeconds: evaluation.timeSpentSeconds,
      completionPercent: evaluation.completionPercent,
    };
  }

  const questionMap = new Map<string, ImmutableQuestionSnapshot>();
  for (const section of snapshot.sections) {
    for (const item of section.questions) {
      questionMap.set(item.snapshot.snapshotId, item.snapshot);
    }
  }

  const releasedQuestions: ReleasedQuestionResultEntry[] =
    evaluation.questionEvaluations.map((entry) => {
      const qSnap = questionMap.get(entry.questionSnapshotId);
      return {
        ...deepCloneEvaluation(entry),
        answerKeySummary: qSnap?.answerKeySummary ?? null,
        acceptedAnswers: qSnap
          ? extractAcceptedAnswersForReleasedQuestion(qSnap)
          : [],
        explanationRichText: qSnap?.explanationRichText ?? null,
        rubricText: qSnap?.rubricText ?? null,
        sourceAttribution: qSnap?.sourceAttribution ?? '',
      };
    });

  const analytics = buildAttemptAnalytics(evaluation, snapshot);

  return {
    evaluationId: evaluation.id,
    attemptId: evaluation.attemptId,
    testId: evaluation.testId,
    publishedSnapshotId: evaluation.publishedSnapshotId,
    snapshotVersionNumber: evaluation.snapshotVersionNumber,
    mode: evaluation.mode,
    isFirstEligibleRankingAttempt: evaluation.isFirstEligibleRankingAttempt,
    evaluationStatus: evaluation.evaluationStatus,
    releaseStatus: 'released',
    resultReleasePolicy: snapshot.resultReleasePolicy,
    releasedAt: evaluation.releasedAt,
    totalMaxMarks: evaluation.totalMaxMarks,
    timeSpentSeconds: evaluation.timeSpentSeconds,
    completionPercent: evaluation.completionPercent,
    totalObtainedMarks: evaluation.totalObtainedMarks,
    totalNegativeMarks: evaluation.totalNegativeMarks,
    accuracyPercent: evaluation.accuracyPercent,
    analytics,
    questionEvaluations: deepCloneEvaluation(evaluation.questionEvaluations),
    releasedQuestions,
    recalculationHistory: deepCloneEvaluation(evaluation.recalculationHistory),
  };
}

/**
 * Computes the official competitive-exam ranking board for a test.
 * Enforces:
 * 1. `rankingVisibility` (`disabled`, `private`, `anonymous`, `friends_only`, `public`).
 * 2. First-eligible-attempt rule: ONLY `mode === "examination"`,
 *    `isFirstEligibleRankingAttempt === true`, and `releaseStatus === "released"`
 *    evaluations qualify. Subsequent attempts or practice/revision runs NEVER replace
 *    or duplicate a learner's official ranking entry.
 * 3. `minimumParticipantThreshold` and deterministic tie-breaker
 *    (`obtainedMarks DESC -> accuracyPercent DESC -> timeSpentSeconds ASC -> createdAt ASC`).
 */
export async function computeOfficialRankingBoard(
  input: ComputeOfficialRankingBoardInput,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<RankingBoardView> {
  const safeTestId = assertValidEvaluationId(input.testId, 'testId');
  const safeActorId = assertValidEvaluationId(input.actorUserId, 'actorUserId');
  const scope: RankingScope = input.scope ?? 'overall';

  if (!VALID_RANKING_SCOPES.has(scope)) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid ranking scope "${String(scope)}".`,
    );
  }

  if (scope === 'sectional' && !input.sectionId) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      'sectionId is required when ranking scope is "sectional".',
    );
  }

  const minimumParticipantThreshold =
    typeof input.minimumParticipantThreshold === 'number' &&
    Number.isInteger(input.minimumParticipantThreshold) &&
    input.minimumParticipantThreshold >= 1
      ? input.minimumParticipantThreshold
      : 1;

  const snapshots = await assessmentRepo.listPublishedSnapshotsForTest(
    safeTestId,
  );
  const testDraft = await assessmentRepo.getTestById(safeTestId);
  const latestSnapshot =
    snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;

  if (!latestSnapshot && !testDraft) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Test "${safeTestId}" not found.`,
    );
  }

  const visibility: RankingVisibility =
    latestSnapshot?.rankingVisibility ??
    testDraft?.rankingVisibility ??
    'public';
  const testOwnerUserId =
    latestSnapshot?.ownerUserId ?? testDraft?.ownerUserId ?? '';

  if (visibility === 'disabled') {
    throw new EvaluationRepositoryError(
      'RANKING_VISIBILITY_DENIED',
      `Rankings are disabled for test "${safeTestId}".`,
    );
  }

  if (visibility === 'private' && safeActorId !== testOwnerUserId) {
    throw new EvaluationRepositoryError(
      'RANKING_VISIBILITY_DENIED',
      `Rankings for test "${safeTestId}" are private to the test author.`,
    );
  }

  const allEvaluations = await repository.listEvaluations({
    testId: safeTestId,
    mode: 'examination',
    releaseStatus: 'released',
  });

  const friendSet = new Set<string>(input.friendUserIds ?? []);
  friendSet.add(safeActorId);

  // Deduplicate by learner, strictly selecting only the first eligible ranking attempt
  const firstEligibleByLearner = new Map<string, AttemptEvaluationRecord>();
  for (const evaluation of allEvaluations) {
    if (!evaluation.isFirstEligibleRankingAttempt) {
      continue;
    }
    if (
      scope === 'institution_batch' &&
      input.tenantId &&
      evaluation.tenantId !== input.tenantId
    ) {
      continue;
    }
    if (
      visibility === 'friends_only' &&
      !friendSet.has(evaluation.ownerUserId)
    ) {
      continue;
    }

    const prior = firstEligibleByLearner.get(evaluation.ownerUserId);
    if (!prior || evaluation.createdAt.localeCompare(prior.createdAt) < 0) {
      firstEligibleByLearner.set(evaluation.ownerUserId, evaluation);
    }
  }

  const scoredCandidates = Array.from(firstEligibleByLearner.values()).map(
    (evaluation) => {
      if (scope === 'sectional' && input.sectionId) {
        const sectionEntries = evaluation.questionEvaluations.filter(
          (entry) => entry.sectionId === input.sectionId,
        );
        const sectionTotals = computeEvaluationTotals(
          sectionEntries,
          evaluation.mandatoryHumanReview,
        );
        return {
          evaluation,
          obtainedMarks: sectionTotals.totalObtainedMarks,
          maxMarks: sectionTotals.totalMaxMarks,
          accuracyPercent: sectionTotals.accuracyPercent,
          timeSpentSeconds: evaluation.timeSpentSeconds,
        };
      }

      return {
        evaluation,
        obtainedMarks: evaluation.totalObtainedMarks,
        maxMarks: evaluation.totalMaxMarks,
        accuracyPercent: evaluation.accuracyPercent,
        timeSpentSeconds: evaluation.timeSpentSeconds,
      };
    },
  );

  scoredCandidates.sort((a, b) => {
    if (b.obtainedMarks !== a.obtainedMarks) {
      return b.obtainedMarks - a.obtainedMarks;
    }
    if (b.accuracyPercent !== a.accuracyPercent) {
      return b.accuracyPercent - a.accuracyPercent;
    }
    if (a.timeSpentSeconds !== b.timeSpentSeconds) {
      return a.timeSpentSeconds - b.timeSpentSeconds;
    }
    const createdCmp = a.evaluation.createdAt.localeCompare(
      b.evaluation.createdAt,
    );
    if (createdCmp !== 0) {
      return createdCmp;
    }
    return a.evaluation.attemptId.localeCompare(b.evaluation.attemptId);
  });

  const participantCount = scoredCandidates.length;
  const thresholdMet = participantCount >= minimumParticipantThreshold;

  if (!thresholdMet) {
    return {
      testId: safeTestId,
      scope,
      sectionId: input.sectionId ?? null,
      tenantId: input.tenantId ?? null,
      visibility,
      participantCount,
      minimumParticipantThreshold,
      thresholdMet: false,
      tieBreakerRule:
        'higher_marks_then_higher_accuracy_then_lower_time_then_earlier_submission',
      entries: [],
    };
  }

  const entries: RankingEntry[] = scoredCandidates.map((item, idx) => {
    const rank = idx + 1;
    const isCurrentUser = item.evaluation.ownerUserId === safeActorId;
    const customLabel =
      input.displayNamesByUserId?.[item.evaluation.ownerUserId];

    const displayLabel =
      visibility === 'anonymous'
        ? isCurrentUser
          ? customLabel
            ? `${customLabel} (You)`
            : 'You (Anonymous Leaderboard)'
          : `Anonymous Candidate #${rank}`
        : customLabel ?? `Learner ${item.evaluation.ownerUserId}`;

    const participantUserId =
      visibility === 'anonymous' && !isCurrentUser
        ? null
        : item.evaluation.ownerUserId;

    return {
      rank,
      displayLabel,
      participantUserId,
      attemptId: item.evaluation.attemptId,
      obtainedMarks: item.obtainedMarks,
      maxMarks: item.maxMarks,
      accuracyPercent: item.accuracyPercent,
      timeSpentSeconds: item.timeSpentSeconds,
      isCurrentUser,
    };
  });

  return {
    testId: safeTestId,
    scope,
    sectionId: input.sectionId ?? null,
    tenantId: input.tenantId ?? null,
    visibility,
    participantCount,
    minimumParticipantThreshold,
    thresholdMet: true,
    tieBreakerRule:
      'higher_marks_then_higher_accuracy_then_lower_time_then_earlier_submission',
    entries,
  };
}

export async function listEvaluationsForTest(
  testId: string,
  actor: string | EvaluationActorContext,
  filter?: Omit<EvaluationListFilter, 'testId'>,
  repository: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<AttemptEvaluationRecord[]> {
  const safeTestId = assertValidEvaluationId(testId, 'testId');
  const resolvedActor = resolveEvaluationActor(actor);

  const snapshots = await assessmentRepo.listPublishedSnapshotsForTest(
    safeTestId,
  );
  const latestSnapshot =
    snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
  if (!latestSnapshot) {
    throw new EvaluationRepositoryError(
      'NOT_FOUND',
      `Published test "${safeTestId}" not found.`,
    );
  }

  assertExaminerOrOwnerPermission(
    resolvedActor,
    latestSnapshot,
    latestSnapshot.tenantId,
  );

  return repository.listEvaluations({
    ...filter,
    testId: safeTestId,
  });
}

export const EvaluationService = {
  evaluateSubmittedAttempt,
  recordAiRubricEvaluation,
  recordHumanEvaluationReview,
  releaseEvaluationResult,
  recalculateAttemptEvaluation,
  getCandidateResultView,
  computeOfficialRankingBoard,
  listEvaluationsForTest,
} as const;
