import type { NextRequest } from 'next/server';
import { buildLearnerLearningLoopSummary } from '@/server/learning-loop/learning-loop-service';
import {
  mapLearningLoopErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
} from '../_helpers';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const summary = await buildLearnerLearningLoopSummary(
      auth.session.userId,
      {
        tenantId: auth.session.activeTenantId,
      },
    );

    return noStoreJson({ summary }, 200);
  } catch (error) {
    return mapLearningLoopErrorToResponse(error);
  }
}
