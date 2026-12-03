import { z } from 'zod';
import { getActiveDeveloperRepository } from '@/server/developer-platform/developer-platform-service';
import { getActiveInstitutionRepository } from '@/server/institutions/institution-service';
import {
  completePartnerSsoLink,
  getActiveIntegrationRepository,
  initiatePartnerSsoLink,
  listPartnerAccountLinksForUser,
  revokePartnerAccountLink,
} from '@/server/integrations/integration-service';
import {
  invalidJsonBodyResponse,
  mapIntegrationErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeIntegrationIdSchema,
  safeIntegrationUrlSchema,
  validationErrorResponse,
} from '../_helpers';

const initiateSsoSchema = z
  .object({
    action: z.literal('initiate_sso'),
    connectionId: safeIntegrationIdSchema,
    partnerExternalUserId: safeIntegrationIdSchema,
    redirectUri: safeIntegrationUrlSchema,
    ttlSeconds: z.number().int().min(60).max(900).optional(),
  })
  .strict();

const completeSsoSchema = z
  .object({
    action: z.literal('complete_sso'),
    connectionId: safeIntegrationIdSchema,
    state: z.string().trim().min(1).max(256),
    nonce: z.string().trim().min(1).max(256),
    learnerConsentAccepted: z.boolean(),
    learnerConsentPolicyVersion: z.string().trim().max(64),
    linkMethod: z
      .enum(['sso_oauth', 'lti_oidc_bridge', 'signed_partner_assertion'])
      .optional(),
  })
  .strict();

const revokeLinkSchema = z
  .object({
    action: z.literal('revoke_link'),
    linkId: safeIntegrationIdSchema,
  })
  .strict();

const ssoPostSchema = z.discriminatedUnion('action', [
  initiateSsoSchema,
  completeSsoSchema,
  revokeLinkSchema,
]);

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const integrationRepo = getActiveIntegrationRepository();
  if (!integrationRepo.isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  try {
    const links = await listPartnerAccountLinksForUser(
      auth.session.userId,
      integrationRepo,
    );
    return noStoreJson({ links });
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

  const parsed = ssoPostSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    if (parsed.data.action === 'initiate_sso') {
      const connection = await integrationRepo.getConnectionById(
        parsed.data.connectionId,
      );
      if (!connection) {
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Requested integration resource was not found.',
            },
          },
          404,
        );
      }

      const membership =
        await institutionRepo.getMembershipByInstitutionAndUser(
          connection.institutionId,
          auth.session.userId,
        );
      if (!membership || membership.status !== 'active') {
        return noStoreJson(
          {
            error: {
              code: 'FORBIDDEN',
              message:
                'Active institution membership is required to initiate a partner SSO link on this connection.',
            },
          },
          403,
        );
      }

      if (connection.status !== 'active') {
        return noStoreJson(
          {
            error: {
              code: 'INTEGRATION_REVOKED',
              message: `Integration connection status is "${connection.status}".`,
            },
          },
          403,
        );
      }

      const initiated = await initiatePartnerSsoLink(
        {
          connectionId: parsed.data.connectionId,
          partnerExternalUserId: parsed.data.partnerExternalUserId,
          redirectUri: parsed.data.redirectUri,
          ttlSeconds: parsed.data.ttlSeconds,
        },
        integrationRepo,
        developerRepo,
      );

      return noStoreJson(
        {
          ssoStateId: initiated.ssoStateRecord.id,
          connectionId: initiated.ssoStateRecord.connectionId,
          stateOnce: initiated.stateOnce,
          nonceOnce: initiated.nonceOnce,
          expiresAt: initiated.ssoStateRecord.expiresAt,
          redirectUri: initiated.ssoStateRecord.redirectUri,
        },
        201,
      );
    }

    if (parsed.data.action === 'complete_sso') {
      const link = await completePartnerSsoLink(
        {
          connectionId: parsed.data.connectionId,
          userId: auth.session.userId,
          state: parsed.data.state,
          nonce: parsed.data.nonce,
          learnerConsentAccepted: parsed.data.learnerConsentAccepted,
          learnerConsentPolicyVersion: parsed.data.learnerConsentPolicyVersion,
          linkMethod: parsed.data.linkMethod,
        },
        integrationRepo,
        institutionRepo,
      );
      return noStoreJson({ link }, 201);
    }

    const link = await revokePartnerAccountLink(
      {
        linkId: parsed.data.linkId,
        actorUserId: auth.session.userId,
      },
      integrationRepo,
      institutionRepo,
      developerRepo,
    );
    return noStoreJson({ link }, 200);
  } catch (error) {
    return mapIntegrationErrorToResponse(error);
  }
}
