import 'server-only';
import { z } from 'zod';
import {
  grantPersonalShareConsent,
  listPersonalShareConsentsForLearner,
  revokePersonalShareConsent,
} from '@/server/institutions/institution-service';
import {
  invalidJsonBodyResponse,
  mapInstitutionErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeInstitutionIdSchema,
  validationErrorResponse,
} from '../_helpers';

const consentScopeSchema = z.enum([
  'topic_mastery_summary',
  'study_plan_progress',
  'practice_summary',
]);

const consentActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('grant'),
      institutionId: safeInstitutionIdSchema,
      scope: consentScopeSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal('revoke'),
      institutionId: safeInstitutionIdSchema,
      scope: consentScopeSchema,
    })
    .strict(),
]);

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const url = new URL(request.url);
    const rawInstitutionId = url.searchParams.get('institutionId');
    let institutionId: string | undefined;

    if (rawInstitutionId && rawInstitutionId.trim() !== '') {
      const parsedId = safeInstitutionIdSchema.safeParse(rawInstitutionId);
      if (!parsedId.success) {
        return validationErrorResponse(parsedId.error);
      }
      institutionId = parsedId.data;
    }

    const consents = await listPersonalShareConsentsForLearner(
      auth.session.userId,
      institutionId,
    );
    return noStoreJson({ consents });
  } catch (error) {
    return mapInstitutionErrorToResponse(error);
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidJsonBodyResponse();
  }

  const parsed = consentActionSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const payload = parsed.data;

  try {
    if (payload.action === 'grant') {
      const consent = await grantPersonalShareConsent({
        institutionId: payload.institutionId,
        learnerUserId: auth.session.userId,
        scope: payload.scope,
      });
      return noStoreJson({ consent });
    }

    const consent = await revokePersonalShareConsent({
      institutionId: payload.institutionId,
      learnerUserId: auth.session.userId,
      scope: payload.scope,
    });
    return noStoreJson({ consent });
  } catch (error) {
    return mapInstitutionErrorToResponse(error);
  }
}
