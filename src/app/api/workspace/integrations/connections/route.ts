import { z } from 'zod';
import { getActiveDeveloperRepository } from '@/server/developer-platform/developer-platform-service';
import {
  getActiveInstitutionRepository,
  listInstitutionsForUser,
} from '@/server/institutions/institution-service';
import {
  getActiveIntegrationRepository,
  listIntegrationConnectionsForInstitution,
  registerInstitutionIntegrationConnection,
  revokeInstitutionIntegrationConnection,
} from '@/server/integrations/integration-service';
import type { InstitutionIntegrationConnectionRecord } from '@/server/integrations/types';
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

const partnerKindSchema = z.enum([
  'ddoodle',
  'coaching_lms',
  'external_institution_portal',
]);

const integrationModuleSchema = z.enum([
  'syllabuses',
  'assignments',
  'assessments',
  'question_banks',
  'online_examinations',
  'practice',
  'progress_analytics',
  'resources',
  'recommendations',
  'academic_schedules',
]);

const reportingScopeSchema = z.enum([
  'assignment_submissions',
  'assessment_scores',
  'consented_topic_mastery',
  'consented_study_plan_progress',
]);

const registerConnectionActionSchema = z
  .object({
    action: z.literal('register_connection'),
    institutionId: safeIntegrationIdSchema,
    partnerKind: partnerKindSchema,
    partnerName: z.string().trim().min(1).max(120),
    externalTenantId: safeIntegrationIdSchema,
    developerAppId: safeIntegrationIdSchema,
    enabledModules: z.array(integrationModuleSchema).min(1),
    allowedReportingScopes: z.array(reportingScopeSchema).min(1),
    institutionConsentAccepted: z.boolean(),
    pilotConsentPolicyVersion: z.string().trim().max(64),
    pilotMode: z.boolean().optional(),
    webhookEndpointId: safeIntegrationIdSchema.nullable().optional(),
  })
  .strict();

const revokeConnectionActionSchema = z
  .object({
    action: z.literal('revoke_connection'),
    connectionId: safeIntegrationIdSchema,
    revocationReason: z.string().trim().max(240).optional(),
  })
  .strict();

const connectionsPostSchema = z.discriminatedUnion('action', [
  registerConnectionActionSchema,
  revokeConnectionActionSchema,
]);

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
  const rawInstitutionId = url.searchParams.get('institutionId');

  try {
    if (rawInstitutionId !== null) {
      const parsedInstId = safeIntegrationIdSchema.safeParse(rawInstitutionId);
      if (!parsedInstId.success) {
        return validationErrorResponse(parsedInstId.error);
      }

      const connections = await listIntegrationConnectionsForInstitution(
        parsedInstId.data,
        auth.session.userId,
        integrationRepo,
        institutionRepo,
      );
      return noStoreJson({ connections });
    }

    const userInstitutions = await listInstitutionsForUser(
      auth.session.userId,
      institutionRepo,
    );
    const staffInstitutions = userInstitutions.filter(
      (entry) =>
        entry.membership.roles.includes('institution_admin') ||
        entry.membership.roles.includes('teacher'),
    );

    const connectionLists = await Promise.all(
      staffInstitutions.map((entry) =>
        listIntegrationConnectionsForInstitution(
          entry.institution.id,
          auth.session.userId,
          integrationRepo,
          institutionRepo,
        ),
      ),
    );

    const connections: InstitutionIntegrationConnectionRecord[] =
      connectionLists.flat();

    return noStoreJson({ connections });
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
  const developerRepo = getActiveDeveloperRepository();
  if (
    !integrationRepo.isConfigured() ||
    !institutionRepo.isConfigured() ||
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

  const parsed = connectionsPostSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    if (parsed.data.action === 'register_connection') {
      const connection = await registerInstitutionIntegrationConnection(
        {
          institutionId: parsed.data.institutionId,
          actorUserId: auth.session.userId,
          partnerKind: parsed.data.partnerKind,
          partnerDisplayName: parsed.data.partnerName,
          externalTenantId: parsed.data.externalTenantId,
          developerAppId: parsed.data.developerAppId,
          webhookEndpointId: parsed.data.webhookEndpointId ?? null,
          enabledModules: parsed.data.enabledModules,
          allowedReportingScopes: parsed.data.allowedReportingScopes,
          pilotMode: parsed.data.pilotMode ?? true,
          pilotConsentAccepted: parsed.data.institutionConsentAccepted,
          pilotConsentPolicyVersion: parsed.data.pilotConsentPolicyVersion,
        },
        integrationRepo,
        institutionRepo,
        developerRepo,
      );
      return noStoreJson({ connection }, 201);
    }

    const result = await revokeInstitutionIntegrationConnection(
      {
        connectionId: parsed.data.connectionId,
        actorUserId: auth.session.userId,
        revocationReason: parsed.data.revocationReason,
      },
      integrationRepo,
      institutionRepo,
      developerRepo,
    );
    return noStoreJson(result, 200);
  } catch (error) {
    return mapIntegrationErrorToResponse(error);
  }
}
