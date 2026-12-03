import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  applySourcePlanUpdate,
  listPersonalPlanInstances,
} from '@/server/learning-planner/planner-service';
import { handlePlannerError } from '../_helpers';

export const dynamic = 'force-dynamic';

const resolveUpdateBodySchema = z
  .object({
    action: z.literal('resolve_update'),
    instanceId: z.string().trim().min(1).max(128),
    decision: z.enum(['accept_merge', 'reject']),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const instances = await listPersonalPlanInstances(auth.session.userId);
    return NextResponse.json(
      { instances },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePlannerError(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidWorkspaceInputResponse('Request body must be valid JSON.');
  }

  const parsed = resolveUpdateBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid plan instance update payload.',
    );
  }

  const data = parsed.data;

  try {
    const instance = await applySourcePlanUpdate(
      data.instanceId,
      auth.session.userId,
      data.decision,
    );

    return NextResponse.json(
      { instance },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePlannerError(error);
  }
}
