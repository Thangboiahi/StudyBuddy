import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { DeveloperPlatformError } from '@/server/developer-platform/types';
import { InstitutionRepositoryError } from '@/server/institutions/types';
import { IntegrationRepositoryError } from '@/server/integrations/types';

export {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export const safeIntegrationIdSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

export const safeIntegrationUrlSchema = z
  .string()
  .trim()
  .min(1, 'Redirect URI is required.')
  .max(2048, 'URL exceeds maximum length.')
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Redirect URI must use http:// or https:// protocol.');

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function persistenceNotConfiguredResponse(): NextResponse {
  return noStoreJson(
    {
      error: {
        code: 'PERSISTENCE_NOT_CONFIGURED',
        message:
          'Integration persistence is not configured in this environment.',
      },
    },
    503,
  );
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

export function isIntegrationPersistenceNotConfiguredError(
  error: unknown,
): boolean {
  if (error instanceof IntegrationRepositoryError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  if (error instanceof InstitutionRepositoryError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  if (error instanceof DeveloperPlatformError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  return false;
}

export function mapIntegrationErrorToResponse(error: unknown): NextResponse {
  if (error instanceof IntegrationRepositoryError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return persistenceNotConfiguredResponse();
      case 'PILOT_CONSENT_REQUIRED':
      case 'LEARNER_CONSENT_REQUIRED':
      case 'INTEGRATION_REVOKED':
      case 'FORBIDDEN':
        return noStoreJson(
          {
            error: {
              code: error.code,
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
              message: 'Requested integration resource was not found.',
            },
          },
          404,
        );
      case 'CONFLICT': {
        const isIdentityConflict =
          /already actively linked|already linked to|conflicting.*external partner/i.test(
            error.message,
          );
        return noStoreJson(
          {
            error: {
              code: isIdentityConflict ? 'IDENTITY_CONFLICT' : 'CONFLICT',
              message: error.message,
            },
          },
          409,
        );
      }
      case 'VALIDATION_ERROR':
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

  if (error instanceof InstitutionRepositoryError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return persistenceNotConfiguredResponse();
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
              message: 'Requested integration resource was not found.',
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

  if (error instanceof DeveloperPlatformError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return persistenceNotConfiguredResponse();
      case 'UNAUTHORIZED':
      case 'TOKEN_EXPIRED':
      case 'TOKEN_REVOKED':
      case 'CODE_EXPIRED':
      case 'CODE_ALREADY_USED':
        return noStoreJson(
          {
            error: {
              code: error.code,
              message: error.message,
            },
          },
          401,
        );
      case 'FORBIDDEN':
      case 'INSUFFICIENT_SCOPE':
      case 'APP_SUSPENDED':
        return noStoreJson(
          {
            error: {
              code: error.code,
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
              message: 'Requested integration resource was not found.',
            },
          },
          404,
        );
      case 'CONFLICT':
      case 'IDEMPOTENCY_CONFLICT':
        return noStoreJson(
          {
            error: {
              code: error.code,
              message: error.message,
            },
          },
          409,
        );
      case 'RATE_LIMIT_EXCEEDED':
      case 'QUOTA_EXCEEDED':
        return noStoreJson(
          {
            error: {
              code: error.code,
              message: error.message,
            },
          },
          429,
        );
      case 'VALIDATION_ERROR':
      case 'INVALID_SCOPE':
      case 'INVALID_PKCE':
      case 'WEBHOOK_SIGNATURE_INVALID':
        return noStoreJson(
          {
            error: {
              code: error.code,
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
          'An unexpected error occurred while processing the integration request.',
      },
    },
    500,
  );
}
