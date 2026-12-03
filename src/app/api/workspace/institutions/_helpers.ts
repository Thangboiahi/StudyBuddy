import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { InstitutionRepositoryError } from '@/server/institutions/types';

export {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export const safeInstitutionIdSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

export const safeOptionalHttpUrlSchema = z
  .string()
  .trim()
  .max(2048, 'URL exceeds maximum length.')
  .refine((value) => {
    if (!value) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'URL must use http:// or https:// protocol.')
  .nullable()
  .optional();

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function invalidJsonBodyResponse(): NextResponse {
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

export function validationErrorResponse(error: z.ZodError): NextResponse {
  const firstIssue = error.issues[0];
  const pathPrefix =
    firstIssue && firstIssue.path.length > 0
      ? `${firstIssue.path.join('.')}: `
      : '';
  return noStoreJson(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: firstIssue
          ? `${pathPrefix}${firstIssue.message}`
          : 'Invalid request payload.',
      },
    },
    400,
  );
}

export function isInstitutionPersistenceNotConfiguredError(
  error: unknown,
): boolean {
  return (
    error instanceof InstitutionRepositoryError &&
    error.code === 'PERSISTENCE_NOT_CONFIGURED'
  );
}

export function mapInstitutionErrorToResponse(error: unknown): NextResponse {
  if (error instanceof InstitutionRepositoryError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return noStoreJson(
          {
            error: {
              code: 'PERSISTENCE_NOT_CONFIGURED',
              message:
                'Institution persistence is not configured in this environment.',
            },
          },
          503,
        );
      case 'FORBIDDEN':
        return noStoreJson(
          {
            error: {
              code: 'FORBIDDEN',
              message: error.message,
            },
          },
          403,
        );
      case 'NOT_FOUND':
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Requested institutional resource was not found.',
            },
          },
          404,
        );
      case 'CONFLICT':
        return noStoreJson(
          {
            error: {
              code: 'CONFLICT',
              message: error.message,
            },
          },
          409,
        );
      case 'VALIDATION_ERROR':
        if (/past due/i.test(error.message)) {
          return noStoreJson(
            {
              error: {
                code: 'CONFLICT',
                message: error.message,
              },
            },
            409,
          );
        }
        return noStoreJson(
          {
            error: {
              code: 'VALIDATION_ERROR',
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
          'An unexpected error occurred while processing the institution request.',
      },
    },
    500,
  );
}
