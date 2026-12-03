import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  listAdaptivePlanningProposals,
  reviewPlanningProposal,
} from '@/server/adaptive-planning/adaptive-planning-service';
import { handlePlannerError } from '../_helpers';

export const dynamic = 'force-dynamic';

const reviewProposalBodySchema = z
  .object({
    action: z.literal('review'),
    proposalId: z.string().trim().min(1).max(128),
    decision: z.enum(['accept', 'reject']),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const url = new URL(request.url);
    const rawInstanceId = url.searchParams.get('instanceId')?.trim();
    const proposals = await listAdaptivePlanningProposals(
      auth.session.userId,
      rawInstanceId || undefined,
    );

    return NextResponse.json(
      { proposals },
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

  const parsed = reviewProposalBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ??
        'Invalid adaptive planning proposal review payload.',
    );
  }

  try {
    const result = await reviewPlanningProposal(
      parsed.data.proposalId,
      auth.session.userId,
      parsed.data.decision,
    );

    return NextResponse.json(
      {
        proposal: result.proposal,
        instance: result.updatedInstance,
      },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePlannerError(error);
  }
}
