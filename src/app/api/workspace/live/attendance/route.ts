import { z } from 'zod';
import {
  getActiveLiveLearningRepository,
  getLiveSessionAccessView,
  getLiveSessionAttendanceSummary,
  markLiveSessionAttendance,
  recordLearnerSessionJoin,
} from '@/server/live-learning/live-learning-service';
import {
  invalidJsonBodyResponse,
  liveAttendanceStatusSchema,
  mapLiveLearningErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeLiveIdSchema,
  validationErrorResponse,
} from '../_helpers';

const joinSessionSchema = z
  .object({
    action: z.literal('join'),
    sessionId: safeLiveIdSchema,
  })
  .strict();

const markAttendanceSchema = z
  .object({
    action: z.literal('mark_attendance'),
    sessionId: safeLiveIdSchema,
    learnerUserId: safeLiveIdSchema,
    status: liveAttendanceStatusSchema,
    durationSeconds: z
      .number()
      .finite()
      .min(0, 'durationSeconds cannot be negative.')
      .max(86400, 'durationSeconds cannot exceed 86400 seconds.')
      .optional(),
  })
  .strict();

const attendancePostSchema = z.discriminatedUnion('action', [
  joinSessionSchema,
  markAttendanceSchema,
]);

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  if (!getActiveLiveLearningRepository().isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  const url = new URL(request.url);
  const rawSessionId = url.searchParams.get('sessionId');
  const parsedId = safeLiveIdSchema.safeParse(rawSessionId ?? '');
  if (!parsedId.success) {
    return validationErrorResponse(parsedId.error);
  }

  try {
    const summary = await getLiveSessionAttendanceSummary({
      sessionId: parsedId.data,
      actorUserId: auth.session.userId,
    });

    return noStoreJson({ summary }, 200);
  } catch (error) {
    return mapLiveLearningErrorToResponse(error);
  }
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  if (!getActiveLiveLearningRepository().isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return invalidJsonBodyResponse();
  }

  const parsed = attendancePostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    switch (parsed.data.action) {
      case 'join': {
        const attendance = await recordLearnerSessionJoin({
          sessionId: parsed.data.sessionId,
          learnerUserId: auth.session.userId,
        });
        const accessView = await getLiveSessionAccessView({
          sessionId: parsed.data.sessionId,
          actorUserId: auth.session.userId,
        });

        return noStoreJson({ attendance, accessView }, 200);
      }

      case 'mark_attendance': {
        const attendance = await markLiveSessionAttendance({
          sessionId: parsed.data.sessionId,
          actorUserId: auth.session.userId,
          learnerUserId: parsed.data.learnerUserId,
          status: parsed.data.status,
          durationSeconds: parsed.data.durationSeconds,
        });

        return noStoreJson({ attendance }, 200);
      }
    }
  } catch (error) {
    return mapLiveLearningErrorToResponse(error);
  }
}
