import { z } from 'zod';
import {
  getActiveLiveLearningRepository,
  publishLiveRecording,
  revokeLiveRecording,
} from '@/server/live-learning/live-learning-service';
import {
  invalidJsonBodyResponse,
  liveRecordingPublishVisibilitySchema,
  mapLiveLearningErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeLiveIdSchema,
  validationErrorResponse,
} from '../_helpers';

const publishRecordingSchema = z
  .object({
    action: z.literal('publish_recording'),
    sessionId: safeLiveIdSchema,
    title: z.string().trim().min(1, 'Recording title is required.').max(200),
    recordingUrl: z.string().trim().min(1, 'Recording URL is required.').max(2048),
    durationSeconds: z
      .number()
      .finite()
      .min(0, 'durationSeconds cannot be negative.')
      .max(86400, 'durationSeconds cannot exceed 86400 seconds.')
      .nullable()
      .optional(),
    visibility: liveRecordingPublishVisibilitySchema,
  })
  .strict();

const revokeRecordingSchema = z
  .object({
    action: z.literal('revoke_recording'),
    sessionId: safeLiveIdSchema,
    recordingId: safeLiveIdSchema,
  })
  .strict();

const recordingPostSchema = z.discriminatedUnion('action', [
  publishRecordingSchema,
  revokeRecordingSchema,
]);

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

  const parsed = recordingPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    switch (parsed.data.action) {
      case 'publish_recording': {
        const recording = await publishLiveRecording({
          sessionId: parsed.data.sessionId,
          actorUserId: auth.session.userId,
          title: parsed.data.title,
          recordingUrl: parsed.data.recordingUrl,
          durationSeconds: parsed.data.durationSeconds ?? null,
          visibility: parsed.data.visibility,
        });

        return noStoreJson({ recording }, 201);
      }

      case 'revoke_recording': {
        const recording = await revokeLiveRecording({
          sessionId: parsed.data.sessionId,
          recordingId: parsed.data.recordingId,
          actorUserId: auth.session.userId,
        });

        return noStoreJson({ recording }, 200);
      }
    }
  } catch (error) {
    return mapLiveLearningErrorToResponse(error);
  }
}
