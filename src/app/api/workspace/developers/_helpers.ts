import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  DeveloperPlatformError,
  type DeveloperCredentialRecord,
  type DeveloperWebhookEndpointRecord,
} from '@/server/developer-platform/types';

export {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export const safeDeveloperIdSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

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

export function isDeveloperPersistenceNotConfiguredError(
  error: unknown,
): boolean {
  return (
    error instanceof DeveloperPlatformError &&
    error.code === 'PERSISTENCE_NOT_CONFIGURED'
  );
}

export function sanitizePortalCredential(
  record: DeveloperCredentialRecord,
): Omit<DeveloperCredentialRecord, 'secretHash'> {
  const { secretHash: _omitted, ...safe } = record;
  void _omitted;
  return safe;
}

export function sanitizePortalWebhookEndpoint(
  record: DeveloperWebhookEndpointRecord,
): Omit<DeveloperWebhookEndpointRecord, 'signingSecretHash'> {
  const { signingSecretHash: _omitted, ...safe } = record;
  void _omitted;
  return safe;
}

export function mapDeveloperPortalErrorToResponse(
  error: unknown,
): NextResponse {
  if (error instanceof DeveloperPlatformError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return noStoreJson(
          {
            error: {
              code: 'PERSISTENCE_NOT_CONFIGURED',
              message:
                'Developer platform persistence is not configured in this environment.',
            },
          },
          503,
        );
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
              message: error.message,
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
          'An unexpected error occurred while processing the developer portal request.',
      },
    },
    500,
  );
}
