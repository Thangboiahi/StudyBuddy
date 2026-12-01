import { NextResponse } from 'next/server';
import { loadLearnerDashboard } from '@/server/learner-workspace/learner-workspace-service';
import {
  WORKSPACE_NO_STORE_HEADERS,
  buildDashboardContextFromSession,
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
    const context = buildDashboardContextFromSession(auth.session);
    const dashboard = await loadLearnerDashboard(auth.session.userId, context);

    return NextResponse.json(
      { dashboard },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
