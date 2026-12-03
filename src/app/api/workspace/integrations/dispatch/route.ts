import { z } from 'zod';
import { getActiveAssessmentRepository } from '@/server/assessments/assessment-service';
import { getActiveDeveloperRepository } from '@/server/developer-platform/developer-platform-service';
import { getActiveInstitutionRepository } from '@/server/institutions/institution-service';
import {
  dispatchPartnerAssignmentOrAssessment,
  getActiveIntegrationRepository,
  listDispatchesForConnection,
} from '@/server/integrations/integration-service';
import {
  invalidJsonBodyResponse,
  mapIntegrationErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeIntegrationIdSchema,
  validationErrorResponse,
} from '../_helpers';

const dispatchPostSchema = z
  .object({
    connectionId: safeIntegrationIdSchema,
    kind: z.enum(['assignment', 'assessment']),
    sourceAssignmentId: safeIntegrationIdSchema.nullable().optional(),
    sourceTestId: safeIntegrationIdSchema.nullable().optional(),
    publishedSnapshotId: safeIntegrationIdSchema.nullable().optional(),
    externalCourseRef: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(500).optional(),
    targetCohortIds: z.array(safeIntegrationIdSchema).max(50).optional(),
    targetLearnerUserIds: z.array(safeIntegrationIdSchema).max(200).optional(),
  })
  .strict();

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const integrationRepo = getActiveIntegrationRepository();
  const institutionRepo = getActiveInstitutionRepository();
  if (!integrationRepo.isConfigured() || !institutionRepo.isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  const url = new URL(request.url);
  const parsedConnectionId = safeIntegrationIdSchema.safeParse(
    url.searchParams.get('connectionId') ?? '',
  );
  if (!parsedConnectionId.success) {
    return validationErrorResponse(parsedConnectionId.error);
  }

  try {
    const dispatches = await listDispatchesForConnection(
      parsedConnectionId.data,
      auth.session.userId,
      integrationRepo,
      institutionRepo,
    );
    return noStoreJson({ dispatches });
  } catch (error) {
    return mapIntegrationErrorToResponse(error);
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

  const integrationRepo = getActiveIntegrationRepository();
  const institutionRepo = getActiveInstitutionRepository();
  const assessmentRepo = getActiveAssessmentRepository();
  const developerRepo = getActiveDeveloperRepository();
  if (
    !integrationRepo.isConfigured() ||
    !institutionRepo.isConfigured() ||
    !assessmentRepo.isConfigured() ||
    !developerRepo.isConfigured()
  ) {
    return persistenceNotConfiguredResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidJsonBodyResponse();
  }

  const parsed = dispatchPostSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const trimmedNotes = parsed.data.notes?.trim() ?? '';
  const trimmedRef = parsed.data.externalCourseRef?.trim() ?? '';
  const resolvedNotes =
    trimmedNotes || (trimmedRef ? `Partner course ref: ${trimmedRef}` : '');

  try {
    const dispatch = await dispatchPartnerAssignmentOrAssessment(
      {
        connectionId: parsed.data.connectionId,
        actorUserId: auth.session.userId,
        kind: parsed.data.kind,
        sourceAssignmentId: parsed.data.sourceAssignmentId ?? null,
        sourceTestId: parsed.data.sourceTestId ?? null,
        publishedSnapshotId: parsed.data.publishedSnapshotId ?? null,
        targetCohortIds: parsed.data.targetCohortIds ?? [],
        targetLearnerUserIds: parsed.data.targetLearnerUserIds ?? [],
        notes: resolvedNotes,
      },
      integrationRepo,
      institutionRepo,
      assessmentRepo,
      developerRepo,
    );
    return noStoreJson({ dispatch }, 201);
  } catch (error) {
    return mapIntegrationErrorToResponse(error);
  }
}
