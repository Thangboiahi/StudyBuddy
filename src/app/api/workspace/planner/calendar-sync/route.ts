import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  getActiveCalendarProviderAdapter,
  listCalendarBindingsForUser,
  syncPlanInstanceToCalendar,
} from '@/server/calendar-sync/calendar-sync-service';
import { getPersonalPlanInstance } from '@/server/learning-planner/planner-service';
import { handlePlannerError } from '../_helpers';

export const dynamic = 'force-dynamic';

const syncInstanceBodySchema = z
  .object({
    action: z.literal('sync_instance'),
    instanceId: z.string().trim().min(1).max(128),
    calendarId: z.string().trim().min(1).max(128).optional(),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const adapter = getActiveCalendarProviderAdapter();
    const configured = adapter.isConfigured();
    const bindings = await listCalendarBindingsForUser(auth.session.userId);

    return NextResponse.json(
      { bindings, configured },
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

  const parsed = syncInstanceBodySchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid calendar sync request payload.',
    );
  }

  try {
    const instance = await getPersonalPlanInstance(
      parsed.data.instanceId,
      auth.session.userId,
    );

    const results = await syncPlanInstanceToCalendar({
      userId: auth.session.userId,
      instance,
      calendarId: parsed.data.calendarId ?? 'primary',
    });

    const bindings = await listCalendarBindingsForUser(auth.session.userId);

    return NextResponse.json(
      { results, bindings },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return handlePlannerError(error);
  }
}
