import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  generateRevisionProposalFromError,
  listErrorNotebookEntries,
  recordErrorNotebookEntry,
  toggleErrorEntryResolved,
} from '@/server/adaptive-planning/adaptive-planning-service';
import { handlePlannerError } from '../_helpers';

export const dynamic = 'force-dynamic';

const errorCategorySchema = z.enum([
  'conceptual',
  'factual',
  'recall',
  'application',
  'calculation',
  'carelessness',
  'time_management',
]);

const proposalKindSchema = z.enum([
  'spaced_revision',
  'weak_topic_recovery',
  'workload_balance',
  'reschedule',
]);

const createErrorEntrySchema = z
  .object({
    action: z.literal('create'),
    topicTag: z.string().trim().min(1).max(100),
    syllabusId: z.string().trim().min(1).max(128).nullable().optional(),
    category: errorCategorySchema,
    promptSummary: z.string().trim().min(1).max(500),
    takeaway: z.string().trim().min(1).max(500),
    nextReviewDate: z.string().trim().min(1).max(64),
    resolved: z.boolean().optional(),
  })
  .strict();

const toggleResolvedSchema = z
  .object({
    action: z.literal('toggle_resolved'),
    entryId: z.string().trim().min(1).max(128),
    resolved: z.boolean().optional(),
  })
  .strict();

const proposeRevisionSchema = z
  .object({
    action: z.literal('propose_revision'),
    entryId: z.string().trim().min(1).max(128),
    instanceId: z.string().trim().min(1).max(128),
    kind: proposalKindSchema.optional(),
    durationMinutes: z.number().int().min(1).max(1440).optional(),
    targetItemId: z.string().trim().min(1).max(128).nullable().optional(),
  })
  .strict();

const postErrorNotebookSchema = z.union([
  createErrorEntrySchema,
  toggleResolvedSchema,
  proposeRevisionSchema,
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const entries = await listErrorNotebookEntries(auth.session.userId);
    return NextResponse.json(
      { entries },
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

  const parsed = postErrorNotebookSchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid Error Notebook request payload.',
    );
  }

  const data = parsed.data;

  try {
    if (data.action === 'create') {
      const entry = await recordErrorNotebookEntry(auth.session.userId, {
        topicTag: data.topicTag,
        syllabusId: data.syllabusId ?? null,
        category: data.category,
        promptSummary: data.promptSummary,
        takeaway: data.takeaway,
        nextReviewDate: data.nextReviewDate,
        resolved: data.resolved,
      });

      return NextResponse.json(
        { entry },
        { status: 201, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (data.action === 'toggle_resolved') {
      const entry = await toggleErrorEntryResolved(
        data.entryId,
        auth.session.userId,
        data.resolved,
      );

      return NextResponse.json(
        { entry },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    const proposal = await generateRevisionProposalFromError({
      userId: auth.session.userId,
      entryId: data.entryId,
      instanceId: data.instanceId,
      kind: data.kind,
      durationMinutes: data.durationMinutes,
      targetItemId: data.targetItemId,
    });

    return NextResponse.json(
      { proposal },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePlannerError(error);
  }
}
