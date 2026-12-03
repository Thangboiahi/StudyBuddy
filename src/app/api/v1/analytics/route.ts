import { NextResponse } from 'next/server';
import { buildLearnerLearningLoopSummary } from '@/server/learning-loop/learning-loop-service';
import {
  authenticateV1Request,
  mapV1ErrorToResponse,
  resolvePrincipalUserId,
  v1Json,
} from '../_helpers';

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['analytics:read']);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const analytics = await buildLearnerLearningLoopSummary(callerUserId, {
      tenantId: auth.principal.tenantId,
    });

    return v1Json({ analytics }, 200, auth.rateLimitHeaders);
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}
