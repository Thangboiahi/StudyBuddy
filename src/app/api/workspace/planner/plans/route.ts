import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  adoptStudyPlan,
  createStudyPlanSource,
  listPersonalPlanInstances,
  publishNewSourceVersion,
} from '@/server/learning-planner/planner-service';
import {
  handlePlannerError,
  listVisibleSourcePlansForUser,
} from '../_helpers';

export const dynamic = 'force-dynamic';

const planVisibilitySchema = z.enum([
  'private',
  'public_free',
  'public_paid',
  'unlisted',
  'invite_only',
  'institution_restricted',
]);

const recurrenceSchema = z.enum(['none', 'daily', 'weekly', 'monthly', 'custom']);

const sourceItemInputSchema = z
  .object({
    itemId: z.string().trim().min(1).max(128).optional(),
    title: z.string().trim().min(1).max(160),
    syllabusId: z.string().trim().min(1).max(128).nullable().optional(),
    subjectId: z.string().trim().min(1).max(128).nullable().optional(),
    topicId: z.string().trim().min(1).max(128).nullable().optional(),
    scheduledDate: z.string().trim().min(1).max(64),
    durationMinutes: z.number().int().min(1).max(1440),
    recurrence: recurrenceSchema.optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

const createSourceSchema = z
  .object({
    action: z.literal('create_source').default('create_source'),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(1000).optional(),
    objective: z.string().trim().min(1).max(400),
    syllabusId: z.string().trim().min(1).max(128).nullable().optional(),
    visibility: planVisibilitySchema.optional(),
    changeSummary: z.string().trim().max(400).optional(),
    startDate: z.string().trim().min(1).max(64),
    endDate: z.string().trim().min(1).max(64),
    dailyTargetMinutes: z.number().int().min(1).max(1440),
    sourceItems: z.array(sourceItemInputSchema).max(200).optional(),
  })
  .strict();

const adoptSchema = z
  .object({
    action: z.literal('adopt'),
    planId: z.string().trim().min(1).max(128),
  })
  .strict();

const publishVersionSchema = z
  .object({
    action: z.literal('publish_version'),
    planId: z.string().trim().min(1).max(128),
    changeSummary: z.string().trim().min(1).max(400),
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(1000).optional(),
    objective: z.string().trim().min(1).max(400).optional(),
    startDate: z.string().trim().min(1).max(64).optional(),
    endDate: z.string().trim().min(1).max(64).optional(),
    dailyTargetMinutes: z.number().int().min(1).max(1440).optional(),
    sourceItems: z.array(sourceItemInputSchema).max(200).optional(),
  })
  .strict();

const postPlansBodySchema = z.union([
  adoptSchema,
  publishVersionSchema,
  createSourceSchema,
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const [plans, instances] = await Promise.all([
      listVisibleSourcePlansForUser(auth.session.userId),
      listPersonalPlanInstances(auth.session.userId),
    ]);

    return NextResponse.json(
      { plans, instances },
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

  const parsed = postPlansBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid study plan request payload.',
    );
  }

  const data = parsed.data;

  try {
    if (data.action === 'adopt') {
      const instance = await adoptStudyPlan(data.planId, auth.session.userId);
      return NextResponse.json(
        { instance },
        { status: 201, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (data.action === 'publish_version') {
      const plan = await publishNewSourceVersion(
        data.planId,
        auth.session.userId,
        {
          changeSummary: data.changeSummary,
          title: data.title,
          description: data.description,
          objective: data.objective,
          startDate: data.startDate,
          endDate: data.endDate,
          dailyTargetMinutes: data.dailyTargetMinutes,
          sourceItems: data.sourceItems,
        },
      );

      return NextResponse.json(
        { plan },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    const plan = await createStudyPlanSource({
      workspaceScope: 'personal',
      ownerUserId: auth.session.userId,
      tenantId: null,
      title: data.title,
      description: data.description,
      objective: data.objective,
      syllabusId: data.syllabusId ?? null,
      visibility: data.visibility ?? 'private',
      changeSummary: data.changeSummary,
      startDate: data.startDate,
      endDate: data.endDate,
      dailyTargetMinutes: data.dailyTargetMinutes,
      sourceItems: data.sourceItems,
    });

    return NextResponse.json(
      { plan },
      { status: 201, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePlannerError(error);
  }
}
