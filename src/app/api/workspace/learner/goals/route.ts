import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createLearnerGoal,
  deleteLearnerGoal,
  loadLearnerGoals,
  updateLearnerGoal,
} from '@/server/learner-workspace/learner-workspace-service';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  workspaceErrorResponse,
} from '../_helpers';

export const dynamic = 'force-dynamic';

const createGoalBodySchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    targetLabel: z.string().trim().min(1).max(120),
  })
  .strict();

const updateGoalBodySchema = z
  .object({
    goalId: z.string().trim().min(1).max(128),
    progressPercent: z.number().finite().min(0).max(100).optional(),
    status: z.enum(['active', 'completed', 'paused']).optional(),
    title: z.string().trim().min(1).max(120).optional(),
    targetLabel: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.progressPercent !== undefined ||
      data.status !== undefined ||
      data.title !== undefined ||
      data.targetLabel !== undefined,
    { message: 'At least one goal field must be provided to update.' },
  );

const deleteGoalBodySchema = z
  .object({
    goalId: z.string().trim().min(1).max(128),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const goals = await loadLearnerGoals(auth.session.userId);
    return NextResponse.json(
      { goals },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return invalidWorkspaceInputResponse('Invalid JSON request body.');
  }

  const parsed = createGoalBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return invalidWorkspaceInputResponse(
      firstIssue?.message ?? 'Invalid personal goal payload.',
    );
  }

  try {
    const goal = await createLearnerGoal(auth.session.userId, parsed.data);

    return NextResponse.json(
      { goal },
      { status: 201, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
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

  const parsed = updateGoalBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return invalidWorkspaceInputResponse(
      firstIssue?.message ?? 'Invalid personal goal update payload.',
    );
  }

  const { goalId, ...patch } = parsed.data;

  try {
    const goal = await updateLearnerGoal(auth.session.userId, goalId, patch);
    if (!goal) {
      return NextResponse.json(
        {
          error: {
            code: 'GOAL_NOT_FOUND',
            message: 'Personal goal not found.',
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { goal },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  const url = new URL(request.url);
  const queryGoalId = url.searchParams.get('goalId')?.trim();
  let goalId = queryGoalId && queryGoalId.length > 0 ? queryGoalId : null;

  if (!goalId) {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return invalidWorkspaceInputResponse(
        'Provide a goalId query parameter or JSON body.',
      );
    }
    const parsed = deleteGoalBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return invalidWorkspaceInputResponse(
        firstIssue?.message ?? 'Invalid goalId payload.',
      );
    }
    goalId = parsed.data.goalId;
  }

  if (goalId.length > 128) {
    return invalidWorkspaceInputResponse('Invalid goalId.');
  }

  try {
    const deleted = await deleteLearnerGoal(auth.session.userId, goalId);
    if (!deleted) {
      return NextResponse.json(
        {
          error: {
            code: 'GOAL_NOT_FOUND',
            message: 'Personal goal not found.',
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { deleted: true },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
