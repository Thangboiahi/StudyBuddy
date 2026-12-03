import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createQuestionBank } from '@/server/question-bank/question-bank-service';
import {
  VALID_BANK_SCOPES,
  type QuestionBankScope,
} from '@/server/question-bank/types';
import {
  buildQuestionBankActorContext,
  extractActiveTenantIds,
  listAccessibleQuestionBanksForUser,
  mapQuestionBankErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../_helpers';

const CreateQuestionBankSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  scope: z
    .enum(['personal', 'institution', 'community', 'verified'])
    .optional(),
  tenantId: z.string().trim().min(1).max(128).nullable().optional(),
  visibility: z
    .enum([
      'private',
      'public_free',
      'public_paid',
      'unlisted',
      'invite_only',
      'institution_restricted',
    ])
    .optional(),
  subjectId: z.string().trim().min(1).max(128).nullable().optional(),
  subjectTag: z.string().trim().min(1).max(128).nullable().optional(),
  syllabusId: z.string().trim().min(1).max(128).nullable().optional(),
  licenceNote: z.string().trim().max(500).nullable().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const rawScope = request.nextUrl.searchParams.get('scope')?.trim();
  let scopeFilter: QuestionBankScope | undefined;
  if (rawScope) {
    if (!VALID_BANK_SCOPES.has(rawScope as QuestionBankScope)) {
      return noStoreJson(
        {
          error: {
            code: 'INVALID_PAYLOAD',
            message: 'Invalid question bank scope filter.',
          },
        },
        400,
      );
    }
    scopeFilter = rawScope as QuestionBankScope;
  }

  try {
    const banks = await listAccessibleQuestionBanksForUser(
      auth.session,
      scopeFilter,
    );
    return noStoreJson({ banks }, 200);
  } catch (error) {
    return mapQuestionBankErrorToResponse(error);
  }
}

export async function POST(request: NextRequest) {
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
    return noStoreJson(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
      },
      400,
    );
  }

  const parsed = CreateQuestionBankSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid question bank payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  const scope: QuestionBankScope = parsed.data.scope ?? 'personal';
  const activeTenantIds = extractActiveTenantIds(auth.session);
  const resolvedTenantId =
    scope === 'institution'
      ? parsed.data.tenantId ?? auth.session.activeTenantId ?? null
      : parsed.data.tenantId ?? null;

  if (scope === 'institution') {
    if (!resolvedTenantId || !activeTenantIds.includes(resolvedTenantId)) {
      return noStoreJson(
        {
          error: {
            code: 'FORBIDDEN_INSTITUTION_SCOPE',
            message:
              'Active institutional tenant membership is required to create an institutional question bank.',
          },
        },
        403,
      );
    }
  }

  try {
    const bank = await createQuestionBank(
      {
        scope,
        ownerUserId: auth.session.userId,
        tenantId: resolvedTenantId,
        title: parsed.data.title,
        description: parsed.data.description,
        visibility: parsed.data.visibility,
        subjectId: parsed.data.subjectId ?? parsed.data.subjectTag ?? null,
        syllabusId: parsed.data.syllabusId ?? null,
        licenceNote: parsed.data.licenceNote ?? null,
      },
      undefined,
      buildQuestionBankActorContext(auth.session),
    );
    return noStoreJson({ bank }, 201);
  } catch (error) {
    return mapQuestionBankErrorToResponse(error);
  }
}
