import 'server-only';
import { z } from 'zod';
import {
  dataLifecycleCompletionStatusSchema,
  dataLifecycleJobKindSchema,
  dataRegionCodeSchema,
  invalidJsonBodyResponse,
  mapPlatformOpsErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safePlatformOpsIdSchema,
  validationErrorResponse,
} from '@/app/api/workspace/platform-ops/_helpers';
import {
  completeDataLifecycleJob,
  getActivePlatformOpsRepository,
  listDataLifecycleJobsForActor,
  requestDataLifecycleJob,
} from '@/server/platform-ops/platform-ops-service';

export const dynamic = 'force-dynamic';

const lifecyclePostSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('request_job'),
      idempotencyKey: safePlatformOpsIdSchema,
      kind: dataLifecycleJobKindSchema,
      subjectUserId: safePlatformOpsIdSchema.nullable().optional(),
      institutionId: safePlatformOpsIdSchema.nullable().optional(),
      region: dataRegionCodeSchema.optional(),
      preserveUniversalPersonalAccount: z.boolean().optional(),
      summaryNote: z.string().trim().max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('complete_job'),
      jobId: safePlatformOpsIdSchema,
      status: dataLifecycleCompletionStatusSchema,
      artifactChecksum: z.string().trim().min(4).max(128).nullable().optional(),
      summaryNote: z.string().trim().max(500).optional(),
    })
    .strict(),
]);

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const repo = getActivePlatformOpsRepository();
  if (!repo.isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  const institutionIdParam = new URL(request.url).searchParams.get(
    'institutionId',
  );
  let validatedInstitutionId: string | null = null;
  if (institutionIdParam !== null && institutionIdParam.trim() !== '') {
    const parsedId = safePlatformOpsIdSchema.safeParse(institutionIdParam);
    if (!parsedId.success) {
      return validationErrorResponse(parsedId.error);
    }
    validatedInstitutionId = parsedId.data;
  }

  try {
    const jobs = await listDataLifecycleJobsForActor({
      actorUserId: auth.session.userId,
      institutionId: validatedInstitutionId,
    });
    return noStoreJson({ jobs }, 200);
  } catch (error) {
    return mapPlatformOpsErrorToResponse(error);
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

  const repo = getActivePlatformOpsRepository();
  if (!repo.isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidJsonBodyResponse();
  }

  const parsed = lifecyclePostSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const actorUserId = auth.session.userId;

  try {
    switch (parsed.data.action) {
      case 'request_job': {
        const existingBefore = await repo.getDataLifecycleJobByIdempotencyKey(
          actorUserId,
          parsed.data.idempotencyKey,
        );
        const job = await requestDataLifecycleJob({
          actorUserId,
          idempotencyKey: parsed.data.idempotencyKey,
          kind: parsed.data.kind,
          subjectUserId: parsed.data.subjectUserId ?? null,
          institutionId: parsed.data.institutionId ?? null,
          region: parsed.data.region,
          preserveUniversalPersonalAccount:
            parsed.data.preserveUniversalPersonalAccount,
          summaryNote: parsed.data.summaryNote,
        });
        const alreadyProcessed =
          existingBefore !== null && existingBefore.id === job.id;
        return noStoreJson(
          { job, alreadyProcessed },
          alreadyProcessed ? 200 : 201,
        );
      }

      case 'complete_job': {
        const job = await completeDataLifecycleJob({
          actorUserId,
          jobId: parsed.data.jobId,
          status: parsed.data.status,
          artifactChecksum: parsed.data.artifactChecksum ?? null,
          summaryNote: parsed.data.summaryNote,
        });
        return noStoreJson({ job }, 200);
      }
    }
  } catch (error) {
    return mapPlatformOpsErrorToResponse(error);
  }
}
