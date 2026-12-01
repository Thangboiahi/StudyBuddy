import { NextResponse } from 'next/server';
import { z } from 'zod';
import { toggleLearnerFocusItem } from '@/server/learner-workspace/learner-workspace-service';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  workspaceErrorResponse,
} from '../_helpers';

export const dynamic = 'force-dynamic';

const toggleFocusBodySchema = z
  .object({
    itemId: z.string().trim().min(1).max(120),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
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
    return invalidWorkspaceInputResponse('Invalid JSON request body.');
  }

  const parsed = toggleFocusBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return invalidWorkspaceInputResponse(
      firstIssue?.message ?? 'Invalid focus item toggle payload.',
    );
  }

  try {
    const item = await toggleLearnerFocusItem(
      auth.session.userId,
      parsed.data.itemId,
    );

    if (!item) {
      return NextResponse.json(
        {
          error: {
            code: 'FOCUS_ITEM_NOT_FOUND',
            message: 'Personal focus item was not found.',
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { item },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
