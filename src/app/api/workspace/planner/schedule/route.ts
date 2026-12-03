import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  computeProgressCoveragePercent,
  recordScheduleProgress,
  upsertScheduleItem,
} from '@/server/learning-planner/planner-service';
import { handlePlannerError } from '../_helpers';

export const dynamic = 'force-dynamic';

const scheduleItemStatusSchema = z.enum([
  'not_started',
  'in_progress',
  'completed',
  'partially_completed',
  'skipped',
  'rescheduled',
]);

const recurrenceSchema = z.enum(['none', 'daily', 'weekly', 'monthly', 'custom']);

const upsertScheduleItemSchema = z
  .object({
    action: z.literal('upsert_item'),
    instanceId: z.string().trim().min(1).max(128),
    id: z.string().trim().min(1).max(128).optional(),
    itemId: z.string().trim().min(1).max(128),
    title: z.string().trim().min(1).max(160),
    syllabusId: z.string().trim().min(1).max(128).nullable().optional(),
    subjectId: z.string().trim().min(1).max(128).nullable().optional(),
    topicId: z.string().trim().min(1).max(128).nullable().optional(),
    scheduledDate: z.string().trim().min(1).max(64),
    durationMinutes: z.number().int().min(1).max(1440),
    recurrence: recurrenceSchema.optional(),
    status: scheduleItemStatusSchema.optional(),
    completionPercent: z.number().min(0).max(100).optional(),
    actualMinutesSpent: z.number().min(0).max(10_000).optional(),
    confidenceScore: z.number().min(0).max(100).nullable().optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

const recordProgressSchema = z
  .object({
    action: z.literal('record_progress'),
    instanceId: z.string().trim().min(1).max(128),
    itemId: z.string().trim().min(1).max(128),
    status: scheduleItemStatusSchema,
    completionPercent: z.number().min(0).max(100).optional(),
    actualMinutesSpent: z.number().min(0).max(10_000).optional(),
    confidenceScore: z.number().min(0).max(100).nullable().optional(),
    notes: z.string().trim().max(1000).optional(),
    masteryPercent: z.number().min(0).max(100).optional(),
  })
  .strict();

const postScheduleBodySchema = z.union([
  upsertScheduleItemSchema,
  recordProgressSchema,
]);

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

  const parsed = postScheduleBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid schedule request payload.',
    );
  }

  const data = parsed.data;

  try {
    if (data.action === 'upsert_item') {
      const instance = await upsertScheduleItem(
        data.instanceId,
        auth.session.userId,
        {
          id: data.id,
          itemId: data.itemId,
          title: data.title,
          syllabusId: data.syllabusId,
          subjectId: data.subjectId,
          topicId: data.topicId,
          scheduledDate: data.scheduledDate,
          durationMinutes: data.durationMinutes,
          recurrence: data.recurrence,
          status: data.status,
          completionPercent: data.completionPercent,
          actualMinutesSpent: data.actualMinutesSpent,
          confidenceScore: data.confidenceScore,
          notes: data.notes,
        },
      );

      return NextResponse.json(
        {
          instance,
          coveragePercent: computeProgressCoveragePercent(instance.items),
        },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    const result = await recordScheduleProgress(
      data.instanceId,
      auth.session.userId,
      data.itemId,
      {
        status: data.status,
        completionPercent: data.completionPercent,
        actualMinutesSpent: data.actualMinutesSpent,
        confidenceScore: data.confidenceScore,
        notes: data.notes,
        masteryPercent: data.masteryPercent,
      },
    );

    return NextResponse.json(
      {
        instance: result.instance,
        item: result.item,
        coveragePercent: result.progressCoveragePercent,
      },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePlannerError(error);
  }
}
