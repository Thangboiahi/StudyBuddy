import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  executeIdempotentApiOperation,
  recordDeveloperUsage,
} from '@/server/developer-platform/developer-platform-service';
import { evaluateSubmittedAttempt } from '@/server/evaluation/evaluation-service';
import {
  enterWaitingLobby,
  getCandidateAttemptView,
  listAttemptsForUser,
  saveAttemptAnswer,
  startAttemptFromLobby,
  submitAttemptIdempotent,
} from '@/server/exam-delivery/exam-delivery-service';
import {
  authenticateV1Request,
  mapV1ErrorToResponse,
  resolvePrincipalUserId,
  safeV1IdSchema,
  v1InvalidJsonResponse,
  v1Json,
  v1ValidationErrorResponse,
} from '../_helpers';

const startAttemptSchema = z
  .object({
    action: z.literal('start').optional(),
    publishedSnapshotId: safeV1IdSchema,
    mode: z.enum(['examination', 'practice', 'revision']).optional(),
    autoStartFromLobby: z.boolean().optional(),
  })
  .strict();

const saveAnswerSchema = z
  .object({
    action: z.literal('save_answer'),
    attemptId: safeV1IdSchema,
    sectionId: safeV1IdSchema,
    questionSnapshotId: safeV1IdSchema,
    value: z
      .object({
        selectedOptionIds: z.array(safeV1IdSchema).optional(),
        textAnswer: z.string().max(10000).nullable().optional(),
        numericAnswer: z.number().nullable().optional(),
        orderedIds: z.array(safeV1IdSchema).optional(),
        matchedPairs: z
          .array(
            z
              .object({
                leftId: safeV1IdSchema,
                rightId: safeV1IdSchema,
              })
              .strict(),
          )
          .optional(),
        flaggedForReview: z.boolean().optional(),
        bookmarked: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();

const submitAttemptSchema = z
  .object({
    action: z.literal('submit'),
    attemptId: safeV1IdSchema,
    idempotencyKey: z.string().trim().min(1).max(256).optional(),
  })
  .strict();

const attemptPostSchema = z.union([
  saveAnswerSchema,
  submitAttemptSchema,
  startAttemptSchema,
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['attempts:read']);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const url = new URL(request.url);
    const attemptId = url.searchParams.get('attemptId')?.trim();
    const testId = url.searchParams.get('testId')?.trim();

    if (attemptId) {
      const attemptView = await getCandidateAttemptView(
        attemptId,
        callerUserId,
      );
      return v1Json({ attemptView }, 200, auth.rateLimitHeaders);
    }

    const attempts = await listAttemptsForUser(
      callerUserId,
      testId ? { testId } : undefined,
    );
    return v1Json(
      {
        attempts,
        count: attempts.length,
      },
      200,
      auth.rateLimitHeaders,
    );
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['attempts:create']);
  if (!auth.ok) {
    return auth.response;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return v1InvalidJsonResponse(auth.rateLimitHeaders);
  }

  const parsed = attemptPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return v1ValidationErrorResponse(parsed.error, auth.rateLimitHeaders);
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const headerIdempotencyKey = request.headers.get('idempotency-key')?.trim();

    const executeAction = async (): Promise<{
      statusCode: number;
      body: Record<string, unknown>;
    }> => {
      if (parsed.data.action === 'save_answer') {
        await saveAttemptAnswer({
          attemptId: parsed.data.attemptId,
          actorUserId: callerUserId,
          sectionId: parsed.data.sectionId,
          questionSnapshotId: parsed.data.questionSnapshotId,
          value: parsed.data.value,
        });
        const attemptView = await getCandidateAttemptView(
          parsed.data.attemptId,
          callerUserId,
        );
        return {
          statusCode: 200,
          body: { attemptView },
        };
      }

      if (parsed.data.action === 'submit') {
        const submitResult = await submitAttemptIdempotent({
          attemptId: parsed.data.attemptId,
          actorUserId: callerUserId,
          idempotencyKey:
            headerIdempotencyKey ?? parsed.data.idempotencyKey ?? undefined,
        });

        const evaluation = await evaluateSubmittedAttempt({
          attemptId: submitResult.attempt.id,
          actorUserId: callerUserId,
        });

        if (!submitResult.alreadySubmitted) {
          await recordDeveloperUsage({
            appId: auth.principal.appId,
            unit: 'completed_attempts',
            quantity: 1,
          });
        }

        const attemptView = await getCandidateAttemptView(
          submitResult.attempt.id,
          callerUserId,
        );
        return {
          statusCode: 200,
          body: {
            attempt: submitResult.attempt,
            evaluationId: evaluation.id,
            timer: submitResult.timer,
            alreadySubmitted: submitResult.alreadySubmitted,
            resultReleaseAllowed: submitResult.resultReleaseAllowed,
            attemptView,
          },
        };
      }

      const lobbyAttempt = await enterWaitingLobby({
        ownerUserId: callerUserId,
        publishedSnapshotId: parsed.data.publishedSnapshotId,
        mode: parsed.data.mode ?? 'examination',
        workspaceScope: auth.principal.tenantId ? 'institution' : 'personal',
        tenantId: auth.principal.tenantId,
      });

      let currentAttempt = lobbyAttempt;
      const shouldStart = parsed.data.autoStartFromLobby ?? true;
      if (shouldStart) {
        try {
          currentAttempt = await startAttemptFromLobby(
            lobbyAttempt.id,
            callerUserId,
          );
        } catch {
          // If preTestCountdownSeconds > 0, remain in waiting_lobby safely
          currentAttempt = lobbyAttempt;
        }
      }

      const attemptView = await getCandidateAttemptView(
        currentAttempt.id,
        callerUserId,
      );
      return {
        statusCode: 201,
        body: {
          attempt: currentAttempt,
          attemptView,
        },
      };
    };

    if (headerIdempotencyKey) {
      const outcome = await executeIdempotentApiOperation({
        appId: auth.principal.appId,
        routeKey: 'POST /api/v1/test-attempts',
        idempotencyKey: headerIdempotencyKey,
        requestPayload: parsed.data,
        execute: executeAction,
      });

      return v1Json(
        {
          ...outcome.body,
          idempotentReplay: outcome.replayed,
        },
        outcome.statusCode,
        auth.rateLimitHeaders,
      );
    }

    const result = await executeAction();
    return v1Json(result.body, result.statusCode, auth.rateLimitHeaders);
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}
