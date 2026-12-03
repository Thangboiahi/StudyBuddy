import { z } from 'zod';
import {
  addLiveSessionAttachment,
  createLiveSession,
  getActiveLiveLearningRepository,
  getActiveLiveProviderAdapter,
  getLiveSessionAccessView,
  listLiveSessionsForActor,
  transitionLiveSessionStatus,
} from '@/server/live-learning/live-learning-service';
import {
  entitlementResourceTypeSchema,
  invalidJsonBodyResponse,
  liveAccessModelSchema,
  liveAttachmentKindSchema,
  liveProvisioningModeSchema,
  liveSessionKindSchema,
  liveSessionStatusSchema,
  liveWorkspaceScopeSchema,
  mapLiveLearningErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeIsoTimestampSchema,
  safeLiveIdSchema,
  toLiveSessionDirectoryItem,
  validationErrorResponse,
} from '../_helpers';

const createSessionSchema = z
  .object({
    action: z.literal('create_session'),
    workspaceScope: liveWorkspaceScopeSchema,
    institutionId: safeLiveIdSchema.nullable().optional(),
    cohortId: safeLiveIdSchema.nullable().optional(),
    title: z.string().trim().min(1, 'Session title is required.').max(200),
    description: z.string().trim().max(2000).optional(),
    sessionKind: liveSessionKindSchema,
    provisioningMode: liveProvisioningModeSchema,
    externalJoinUrl: z.string().trim().max(2048).nullable().optional(),
    scheduledStartAt: safeIsoTimestampSchema,
    scheduledEndAt: safeIsoTimestampSchema,
    timezone: z.string().trim().min(1, 'Timezone is required.').max(100),
    maxParticipants: z.number().int().min(1).max(10000).nullable().optional(),
    accessModel: liveAccessModelSchema,
    linkedResourceType: entitlementResourceTypeSchema.nullable().optional(),
    linkedResourceId: safeLiveIdSchema.nullable().optional(),
    targetCohortIds: z.array(safeLiveIdSchema).max(100).optional(),
    targetLearnerUserIds: z.array(safeLiveIdSchema).max(500).optional(),
    linkedAssignmentId: safeLiveIdSchema.nullable().optional(),
    linkedStudyPlanId: safeLiveIdSchema.nullable().optional(),
    linkedTopicIds: z.array(safeLiveIdSchema).max(50).optional(),
  })
  .strict();

const transitionStatusSchema = z
  .object({
    action: z.literal('transition_status'),
    sessionId: safeLiveIdSchema,
    nextStatus: z.enum(['live', 'ended', 'cancelled']),
  })
  .strict();

const addAttachmentSchema = z
  .object({
    action: z.literal('add_attachment'),
    sessionId: safeLiveIdSchema,
    kind: liveAttachmentKindSchema,
    title: z.string().trim().min(1, 'Attachment title is required.').max(200),
    referenceId: safeLiveIdSchema.nullable().optional(),
    externalUrl: z.string().trim().max(2048).nullable().optional(),
  })
  .strict();

const liveSessionPostSchema = z.discriminatedUnion('action', [
  createSessionSchema,
  transitionStatusSchema,
  addAttachmentSchema,
]);

const NON_LEAKING_HIDDEN_ACCESS_REASONS = new Set([
  'DENIED_NOT_INSTITUTION_MEMBER',
  'DENIED_INVALID_INSTITUTION',
  'DENIED_INVITE_REQUIRED',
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
  const rawInstitutionId = url.searchParams.get('institutionId');
  const rawStatus = url.searchParams.get('status');
  const providerConfigured = getActiveLiveProviderAdapter().isConfigured();

  try {
    if (rawSessionId !== null && rawSessionId.trim().length > 0) {
      const parsedId = safeLiveIdSchema.safeParse(rawSessionId);
      if (!parsedId.success) {
        return validationErrorResponse(parsedId.error);
      }

      const accessView = await getLiveSessionAccessView({
        sessionId: parsedId.data,
        actorUserId: auth.session.userId,
      });

      // Prevent cross-tenant or uninvited private session ID enumeration.
      if (
        !accessView.canJoin &&
        NON_LEAKING_HIDDEN_ACCESS_REASONS.has(accessView.accessReason)
      ) {
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Requested live learning resource was not found.',
            },
          },
          404,
        );
      }

      return noStoreJson(
        {
          accessView,
          providerConfigured,
        },
        200,
      );
    }

    let institutionId: string | undefined;
    if (rawInstitutionId !== null && rawInstitutionId.trim().length > 0) {
      const parsedInst = safeLiveIdSchema.safeParse(rawInstitutionId);
      if (!parsedInst.success) {
        return validationErrorResponse(parsedInst.error);
      }
      institutionId = parsedInst.data;
    }

    let status: 'scheduled' | 'live' | 'ended' | 'cancelled' | undefined;
    if (rawStatus !== null && rawStatus.trim().length > 0) {
      const parsedStatus = liveSessionStatusSchema.safeParse(rawStatus.trim());
      if (!parsedStatus.success) {
        return validationErrorResponse(parsedStatus.error);
      }
      status = parsedStatus.data;
    }

    const views = await listLiveSessionsForActor({
      actorUserId: auth.session.userId,
      institutionId,
      status,
    });

    return noStoreJson(
      {
        sessions: views.map(toLiveSessionDirectoryItem),
        providerConfigured,
      },
      200,
    );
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

  const parsed = liveSessionPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    switch (parsed.data.action) {
      case 'create_session': {
        const session = await createLiveSession({
          actorUserId: auth.session.userId,
          workspaceScope: parsed.data.workspaceScope,
          institutionId: parsed.data.institutionId ?? null,
          cohortId: parsed.data.cohortId ?? null,
          title: parsed.data.title,
          description: parsed.data.description ?? '',
          sessionKind: parsed.data.sessionKind,
          provisioningMode: parsed.data.provisioningMode,
          joinUrl: parsed.data.externalJoinUrl ?? null,
          scheduledStartAt: parsed.data.scheduledStartAt,
          scheduledEndAt: parsed.data.scheduledEndAt,
          timezone: parsed.data.timezone,
          maxParticipants: parsed.data.maxParticipants ?? null,
          accessModel: parsed.data.accessModel,
          linkedResourceType: parsed.data.linkedResourceType ?? null,
          linkedResourceId: parsed.data.linkedResourceId ?? null,
          targetCohortIds: parsed.data.targetCohortIds ?? [],
          targetLearnerUserIds: parsed.data.targetLearnerUserIds ?? [],
          linkedAssignmentId: parsed.data.linkedAssignmentId ?? null,
          linkedStudyPlanId: parsed.data.linkedStudyPlanId ?? null,
          linkedTopicIds: parsed.data.linkedTopicIds ?? [],
        });

        return noStoreJson({ session }, 201);
      }

      case 'transition_status': {
        const session = await transitionLiveSessionStatus({
          sessionId: parsed.data.sessionId,
          actorUserId: auth.session.userId,
          targetStatus: parsed.data.nextStatus,
        });

        return noStoreJson({ session }, 200);
      }

      case 'add_attachment': {
        const attachment = await addLiveSessionAttachment({
          sessionId: parsed.data.sessionId,
          actorUserId: auth.session.userId,
          kind: parsed.data.kind,
          title: parsed.data.title,
          referenceId: parsed.data.referenceId ?? null,
          externalUrl: parsed.data.externalUrl ?? null,
        });

        return noStoreJson({ attachment }, 201);
      }
    }
  } catch (error) {
    return mapLiveLearningErrorToResponse(error);
  }
}
