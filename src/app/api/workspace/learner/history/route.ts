import { NextResponse } from 'next/server';
import { loadLearnerPracticeHistory } from '@/server/learner-workspace/learner-workspace-service';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  workspaceErrorResponse,
} from '../_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const sessions = await loadLearnerPracticeHistory(auth.session.userId);
    return NextResponse.json(
      { sessions },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
