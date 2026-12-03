import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  enterWaitingLobby,
  getCandidateAttemptView,
  getPracticeImmediateFeedback,
  listAttemptsForUser,
  saveAttemptAnswer,
  startAttemptFromLobby,
  submitAttemptIdempotent,
  switchAttemptSection,
} from '@/server/exam-delivery/exam-delivery-service';
import {
  extractActiveTenantIds,
  mapExamDeliveryErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../_helpers';

const attemptModeEnum = z.enum(['examination', 'practice', 'revision']);
const workspaceScopeEnum = z.enum(['personal', 'institution']);

const enterLobbyActionSchema = z.object({
  action: z.literal('enter_lobby'),
  snapshotId: z.string().trim().min(1).max(128),
  mode: attemptModeEnum.optional().default('examination'),
  workspaceScope: workspaceScopeEnum.optional(),
  tenantId: z.string().trim().min(1).max(128).nullable().optional(),
});

const startAttemptActionSchema = z.object({
  action: z.literal('start'),
  attemptId: z.string().trim().min(1).max(128),
});

const answerValueSchema = z.object({
  selectedOptionIds: z
    .array(z.string().trim().min(1).max(128))
    .max(50)
    .optional(),
  textAnswer: z.string().max(16000).nullable().optional(),
  numericAnswer: z.number().finite().nullable().optional(),
  orderedIds: z.array(z.string().trim().min(1).max(128)).max(50).optional(),
  matchedPairs: z
    .array(
      z.object({
        leftId: z.string().trim().min(1).max(128),
        rightId: z.string().trim().min(1).max(128),
      }),
    )
    .max(50)
    .optional(),
  flaggedForReview: z.boolean().optional(),
  bookmarked: z.boolean().optional(),
});

const saveAnswerActionSchema = z.object({
  action: z.literal('save_answer'),
  attemptId: z.string().trim().min(1).max(128),
  questionSnapshotId: z.string().trim().min(1).max(128),
  sectionId: z.string().trim().min(1).max(128),
  value: answerValueSchema,
  clientDisconnectedSinceLastSave: z.boolean().optional(),
});

const switchSectionActionSchema = z.object({
  action: z.literal('switch_section'),
  attemptId: z.string().trim().min(1).max(128),
  targetSectionId: z.string().trim().min(1).max(128),
});

const submitAttemptActionSchema = z.object({
  action: z.literal('submit'),
  attemptId: z.string().trim().min(1).max(128),
  idempotencyKey: z.string().trim().min(1).max(128).nullable().optional(),
});

const practiceFeedbackActionSchema = z.object({
  action: z.literal('practice_feedback'),
  attemptId: z.string().trim().min(1).max(128),
  questionSnapshotId: z.string().trim().min(1).max(128),
});

const postAttemptMutationSchema = z.discriminatedUnion('action', [
  enterLobbyActionSchema,
  startAttemptActionSchema,
  saveAnswerActionSchema,
  switchSectionActionSchema,
  submitAttemptActionSchema,
  practiceFeedbackActionSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const attemptIdParam = searchParams.get('attemptId');

    if (attemptIdParam && attemptIdParam.trim().length > 0) {
      const view = await getCandidateAttemptView(
        attemptIdParam.trim(),
        auth.session.userId,
      );
      return noStoreJson({ view }, 200);
    }

    const testIdParam = searchParams.get('testId');
    const attempts = await listAttemptsForUser(
      auth.session.userId,
      testIdParam && testIdParam.trim().length > 0
        ? { testId: testIdParam.trim() }
        : undefined,
    );

    return noStoreJson({ attempts }, 200);
  } catch (error) {
    return mapExamDeliveryErrorToResponse(error);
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

  const parsed = postAttemptMutationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid examination delivery request payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const payload = parsed.data;
    const activeTenantIds = extractActiveTenantIds(auth.session);

    if (payload.action === 'enter_lobby') {
      let resolvedTenantId: string | null | undefined = payload.tenantId;
      if (payload.workspaceScope === 'institution') {
        const requestedTenantId =
          payload.tenantId ?? auth.session.activeTenantId;
        if (!requestedTenantId) {
          return noStoreJson(
            {
              error: {
                code: 'VALIDATION_ERROR',
                message:
                  'An institutional tenantId is required for institution-scoped attempts.',
              },
            },
            400,
          );
        }
        if (!activeTenantIds.includes(requestedTenantId)) {
          return noStoreJson(
            {
              error: {
                code: 'FORBIDDEN_INSTITUTION_SCOPE',
                message:
                  'You do not hold an active membership for the requested institution.',
              },
            },
            403,
          );
        }
        resolvedTenantId = requestedTenantId;
      }

      const attempt = await enterWaitingLobby({
        publishedSnapshotId: payload.snapshotId,
        ownerUserId: auth.session.userId,
        mode: payload.mode,
        workspaceScope: payload.workspaceScope,
        tenantId: resolvedTenantId,
      });
      const view = await getCandidateAttemptView(
        attempt.id,
        auth.session.userId,
      );
      return noStoreJson({ attempt, view }, 201);
    }

    if (payload.action === 'start') {
      const attempt = await startAttemptFromLobby({
        attemptId: payload.attemptId,
        actorUserId: auth.session.userId,
      });
      const view = await getCandidateAttemptView(
        attempt.id,
        auth.session.userId,
      );
      return noStoreJson({ attempt, view }, 200);
    }

    if (payload.action === 'save_answer') {
      const attempt = await saveAttemptAnswer({
        attemptId: payload.attemptId,
        actorUserId: auth.session.userId,
        questionSnapshotId: payload.questionSnapshotId,
        sectionId: payload.sectionId,
        value: payload.value,
        clientDisconnectedSinceLastSave:
          payload.clientDisconnectedSinceLastSave,
      });
      const view = await getCandidateAttemptView(
        attempt.id,
        auth.session.userId,
      );
      return noStoreJson({ attempt, view }, 200);
    }

    if (payload.action === 'switch_section') {
      const attempt = await switchAttemptSection({
        attemptId: payload.attemptId,
        actorUserId: auth.session.userId,
        targetSectionId: payload.targetSectionId,
      });
      const view = await getCandidateAttemptView(
        attempt.id,
        auth.session.userId,
      );
      return noStoreJson({ attempt, view }, 200);
    }

    if (payload.action === 'submit') {
      const result = await submitAttemptIdempotent({
        attemptId: payload.attemptId,
        actorUserId: auth.session.userId,
        idempotencyKey: payload.idempotencyKey ?? null,
      });
      const view = await getCandidateAttemptView(
        result.attempt.id,
        auth.session.userId,
      );
      return noStoreJson(
        {
          attempt: result.attempt,
          view,
          alreadySubmitted: result.alreadySubmitted,
        },
        200,
      );
    }

    const feedback = await getPracticeImmediateFeedback({
      attemptId: payload.attemptId,
      actorUserId: auth.session.userId,
      questionSnapshotId: payload.questionSnapshotId,
    });
    return noStoreJson({ feedback }, 200);
  } catch (error) {
    return mapExamDeliveryErrorToResponse(error);
  }
}
