import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getActiveAssessmentRepository } from '@/server/assessments/assessment-service';
import {
  evaluateSubmittedAttempt,
  getCandidateResultView,
  listEvaluationsForTest,
  recalculateAttemptEvaluation,
  recordAiRubricEvaluation,
  recordHumanEvaluationReview,
  releaseEvaluationResult,
} from '@/server/evaluation/evaluation-service';
import {
  buildEvaluationActorContext,
  extractActiveTenantIds,
  isAuthorizedExaminerForSnapshot,
  listCandidateResultViewsForUser,
  mapEvaluationErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  sanitizeEvaluationForCaller,
} from '../_helpers';

const evaluateActionSchema = z.object({
  action: z.literal('evaluate'),
  attemptId: z.string().trim().min(1).max(128),
  mandatoryHumanReview: z.boolean().optional(),
});

const recordAiActionSchema = z.object({
  action: z.literal('record_ai'),
  evaluationId: z.string().trim().min(1).max(128),
  questionSnapshotId: z.string().trim().min(1).max(128),
  suggestedMarks: z.number().finite().min(0),
  maxMarks: z.number().finite().min(0).optional(),
  confidenceScore: z.number().finite().min(0).max(1),
  uncertaintyNote: z.string().max(1000).nullable().optional(),
  rubricMatches: z.array(z.string().trim().min(1).max(240)).max(30).optional(),
  flaggedForHumanReview: z.boolean().optional(),
  modelMetadata: z.string().trim().min(1).max(160).optional(),
});

const recordHumanActionSchema = z.object({
  action: z.literal('record_human'),
  evaluationId: z.string().trim().min(1).max(128),
  questionSnapshotId: z.string().trim().min(1).max(128),
  awardedMarks: z.number().finite(),
  comment: z.string().trim().min(1).max(2000),
  approved: z.boolean().optional().default(true),
});

const releaseActionSchema = z.object({
  action: z.literal('release'),
  evaluationId: z.string().trim().min(1).max(128),
});

const recalculateActionSchema = z.object({
  action: z.literal('recalculate'),
  evaluationId: z.string().trim().min(1).max(128),
  reason: z.string().trim().min(1).max(500),
  numericalToleranceMap: z
    .record(z.string().trim().min(1).max(128), z.number().finite().min(0))
    .optional(),
});

const postEvaluationMutationSchema = z.discriminatedUnion('action', [
  evaluateActionSchema,
  recordAiActionSchema,
  recordHumanActionSchema,
  releaseActionSchema,
  recalculateActionSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const attemptIdParam = searchParams.get('attemptId');
    const testIdParam = searchParams.get('testId');

    if (attemptIdParam && attemptIdParam.trim().length > 0) {
      const resultView = await getCandidateResultView({
        attemptId: attemptIdParam.trim(),
        actorUserId: auth.session.userId,
      });
      return noStoreJson({ resultView }, 200);
    }

    if (testIdParam && testIdParam.trim().length > 0) {
      const evaluations = await listEvaluationsForTest(
        testIdParam.trim(),
        buildEvaluationActorContext(auth.session),
      );
      return noStoreJson({ evaluations }, 200);
    }

    const resultViews = await listCandidateResultViewsForUser(
      auth.session.userId,
    );
    return noStoreJson({ resultViews }, 200);
  } catch (error) {
    return mapEvaluationErrorToResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
      },
      400,
    );
  }

  const parsed = postEvaluationMutationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid evaluation request payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const payload = parsed.data;
    const actorContext = buildEvaluationActorContext(auth.session);
    const activeTenantIds = extractActiveTenantIds(auth.session);

    if (payload.action === 'evaluate') {
      const evaluation = await evaluateSubmittedAttempt({
        attemptId: payload.attemptId,
        actorUserId: auth.session.userId,
        mandatoryHumanReview: payload.mandatoryHumanReview,
      });

      const resultView = await getCandidateResultView({
        evaluationId: evaluation.id,
        actorUserId: auth.session.userId,
      });

      const snapshot = await getActiveAssessmentRepository().getPublishedSnapshotById(
        evaluation.publishedSnapshotId,
      );
      const isExaminer = isAuthorizedExaminerForSnapshot(
        auth.session,
        snapshot,
      );

      return noStoreJson(
        {
          evaluation: sanitizeEvaluationForCaller(evaluation, isExaminer),
          resultView,
        },
        201,
      );
    }

    if (payload.action === 'record_ai') {
      const evaluation = await recordAiRubricEvaluation({
        evaluationId: payload.evaluationId,
        questionSnapshotId: payload.questionSnapshotId,
        actorUserId: auth.session.userId,
        tenantIds: activeTenantIds,
        suggestedMarks: payload.suggestedMarks,
        confidenceScore: payload.confidenceScore,
        uncertaintyNote: payload.uncertaintyNote,
        rubricMatches: payload.rubricMatches,
        flaggedForHumanReview: payload.flaggedForHumanReview,
        modelMetadata: payload.modelMetadata,
      });
      return noStoreJson({ evaluation }, 200);
    }

    if (payload.action === 'record_human') {
      const evaluation = await recordHumanEvaluationReview({
        evaluationId: payload.evaluationId,
        questionSnapshotId: payload.questionSnapshotId,
        actor: actorContext,
        awardedMarks: payload.awardedMarks,
        comment: payload.comment,
        approved: payload.approved,
      });
      return noStoreJson({ evaluation }, 200);
    }

    if (payload.action === 'release') {
      const evaluation = await releaseEvaluationResult({
        evaluationId: payload.evaluationId,
        actor: actorContext,
      });
      return noStoreJson({ evaluation }, 200);
    }

    const evaluation = await recalculateAttemptEvaluation({
      evaluationId: payload.evaluationId,
      actor: actorContext,
      reason: payload.reason,
      numericalToleranceMap: payload.numericalToleranceMap,
    });
    return noStoreJson({ evaluation }, 200);
  } catch (error) {
    return mapEvaluationErrorToResponse(error);
  }
}
