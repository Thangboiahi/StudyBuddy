import { NextResponse } from 'next/server';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import type { WorkspaceSession } from '@/server/auth/types';
import {
  checkQuestionBankAccessWithEntitlement,
  listQuestionBanks,
} from '@/server/question-bank/question-bank-service';
import {
  QuestionBankRepositoryError,
  type QuestionBankActorContext,
  type QuestionBankRecord,
  type QuestionBankScope,
} from '@/server/question-bank/types';

export {
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function extractActiveTenantIds(session: WorkspaceSession): string[] {
  const fromMemberships = (session.memberships ?? [])
    .filter((membership) => membership.membershipStatus === 'active')
    .map((membership) => membership.institutionId);
  if (
    session.activeTenantId &&
    !fromMemberships.includes(session.activeTenantId)
  ) {
    // Only include activeTenantId if backed by an active membership or assignment
    const hasActiveAssignment = (session.assignments ?? []).some(
      (a) => a.status === 'active' && a.tenantId === session.activeTenantId,
    );
    if (hasActiveAssignment) {
      fromMemberships.push(session.activeTenantId);
    }
  }
  return fromMemberships;
}

export function buildQuestionBankActorContext(
  session: WorkspaceSession,
): QuestionBankActorContext {
  return {
    userId: session.userId,
    tenantIds: extractActiveTenantIds(session),
    isVerifiedCurator: session.roles.includes('platform_admin'),
  };
}

export async function listAccessibleQuestionBanksForUser(
  session: WorkspaceSession,
  scopeFilter?: QuestionBankScope,
): Promise<QuestionBankRecord[]> {
  const activeTenantIds = extractActiveTenantIds(session);
  const candidateBanks = await listQuestionBanks(
    scopeFilter ? { scope: scopeFilter } : {},
  );

  const accessible: QuestionBankRecord[] = [];
  for (const bank of candidateBanks) {
    if (bank.ownerUserId === session.userId) {
      accessible.push(bank);
      continue;
    }
    if (bank.scope === 'institution') {
      if (bank.tenantId && activeTenantIds.includes(bank.tenantId)) {
        accessible.push(bank);
        continue;
      }
      const ent = await checkQuestionBankAccessWithEntitlement({
        principalUserId: session.userId,
        bankId: bank.id,
        tenantId: bank.tenantId,
        bankOverride: bank,
      });
      if (ent.allowed) {
        accessible.push(bank);
      }
      continue;
    }
    if (bank.visibility === 'public_free') {
      accessible.push(bank);
      continue;
    }
    const ent = await checkQuestionBankAccessWithEntitlement({
      principalUserId: session.userId,
      bankId: bank.id,
      bankOverride: bank,
    });
    if (ent.allowed) {
      accessible.push(bank);
    }
  }

  return accessible;
}

export function mapQuestionBankErrorToResponse(error: unknown): NextResponse {
  if (error instanceof QuestionBankRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Question Bank persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (
      error.code === 'BANK_NOT_FOUND' ||
      error.code === 'QUESTION_NOT_FOUND' ||
      error.code === 'QUESTION_BANK_ACCESS_DENIED'
    ) {
      return noStoreJson(
        {
          error: {
            code: 'RESOURCE_NOT_FOUND',
            message:
              'Requested question bank or question entry was not found.',
          },
        },
        404,
      );
    }

    if (error.code === 'INVALID_QUESTION_BANK_INPUT') {
      return noStoreJson(
        {
          error: {
            code: 'INVALID_QUESTION_BANK_INPUT',
            message: error.message,
          },
        },
        400,
      );
    }
  }

  return noStoreJson(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message:
          'An unexpected error occurred while processing the Question Bank request.',
      },
    },
    500,
  );
}
