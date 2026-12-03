import { NextResponse } from 'next/server';
import { getCandidateResultView } from '@/server/evaluation/evaluation-service';
import {
  authenticateV1Request,
  mapV1ErrorToResponse,
  resolvePrincipalUserId,
  v1Json,
} from '../_helpers';

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['results:read']);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const url = new URL(request.url);
    const attemptId = url.searchParams.get('attemptId')?.trim();
    const evaluationId = url.searchParams.get('evaluationId')?.trim();

    if (!attemptId && !evaluationId) {
      return v1Json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message:
              'Query parameter "attemptId" (or "evaluationId") is required.',
          },
        },
        400,
        auth.rateLimitHeaders,
      );
    }

    const result = await getCandidateResultView({
      actorUserId: callerUserId,
      attemptId: attemptId || undefined,
      evaluationId: evaluationId || undefined,
    });

    return v1Json({ result }, 200, auth.rateLimitHeaders);
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}
