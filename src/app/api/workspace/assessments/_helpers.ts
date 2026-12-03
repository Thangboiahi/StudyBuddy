import { NextResponse } from 'next/server';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  extractActiveTenantIds,
} from '@/app/api/workspace/question-bank/_helpers';
import {
  AssessmentRepositoryError,
  type AssessmentActorContext,
} from '@/server/assessments/types';
import type { WorkspaceSession } from '@/server/auth/types';
import { QuestionBankRepositoryError } from '@/server/question-bank/types';

export {
  extractActiveTenantIds,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function buildAssessmentActorContext(
  session: WorkspaceSession,
): AssessmentActorContext {
  return {
    userId: session.userId,
    tenantIds: extractActiveTenantIds(session),
  };
}

export function mapAssessmentErrorToResponse(error: unknown): NextResponse {
  if (error instanceof AssessmentRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Assessment persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    if (
      error.code === 'TEST_NOT_FOUND' ||
      error.code === 'SNAPSHOT_NOT_FOUND' ||
      error.code === 'ASSESSMENT_ACCESS_DENIED'
    ) {
      return noStoreJson(
        {
          error: {
            code: 'RESOURCE_NOT_FOUND',
            message:
              'Requested test definition or published snapshot was not found.',
          },
        },
        404,
      );
    }

    if (error.code === 'INVALID_ASSESSMENT_INPUT') {
      return noStoreJson(
        {
          error: {
            code: 'INVALID_ASSESSMENT_INPUT',
            message: error.message,
          },
        },
        400,
      );
    }
  }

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
            code: 'INVALID_ASSESSMENT_INPUT',
            message:
              'Referenced Question Bank or question item was not found or is not accessible.',
          },
        },
        400,
      );
    }

    if (error.code === 'INVALID_QUESTION_BANK_INPUT') {
      return noStoreJson(
        {
          error: {
            code: 'INVALID_ASSESSMENT_INPUT',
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
          'An unexpected error occurred while processing the Assessment request.',
      },
    },
    500,
  );
}
