import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { CommerceRepositoryError } from '@/server/commerce/types';
import { InstitutionRepositoryError } from '@/server/institutions/types';
import { PlatformOpsError } from '@/server/platform-ops/types';

export {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export const safePlatformOpsIdSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

export const safeFeatureFlagKeySchema = z
  .string()
  .trim()
  .min(2, 'Feature flag key must be at least 2 characters.')
  .max(80, 'Feature flag key exceeds maximum length.')
  .refine(
    (value) => /^[a-zA-Z0-9._-]+$/.test(value),
    'Feature flag key may only contain letters, digits, dots, underscores, or hyphens.',
  );

export const platformSubsystemSchema = z.enum([
  'auth_session',
  'study_planner',
  'exam_delivery',
  'evaluation_engine',
  'commerce_ledger',
  'developer_api',
  'integrations',
  'live_learning',
]);

export const dataRegionCodeSchema = z.enum([
  'asia-south1',
  'us-central1',
  'europe-west1',
]);

export const dataResidencyScopeSchema = z.enum([
  'platform_default',
  'institution',
]);

export const dataLifecycleJobKindSchema = z.enum([
  'learner_personal_export',
  'learner_personal_erasure',
  'institution_records_archive',
]);

export const dataLifecycleCompletionStatusSchema = z.enum([
  'completed',
  'failed',
  'cancelled',
]);

export const incidentSeveritySchema = z.enum(['sev1', 'sev2', 'sev3', 'sev4']);

export const incidentStatusSchema = z.enum([
  'open',
  'mitigated',
  'resolved',
  'postmortem_published',
]);

export const sloMetricSampleSchema = z
  .object({
    subsystem: platformSubsystemSchema,
    totalRequests: z.number().finite().int().min(1),
    failedRequests: z.number().finite().int().min(0),
    observedP95LatencyMs: z.number().finite().min(0),
    windowHours: z.number().finite().gt(0),
  })
  .strict();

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
          'Platform operations persistence is not configured in this environment.',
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

export function isPlatformOpsPersistenceNotConfiguredError(
  error: unknown,
): boolean {
  if (error instanceof PlatformOpsError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  if (error instanceof InstitutionRepositoryError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  if (error instanceof CommerceRepositoryError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  return false;
}

export function mapPlatformOpsErrorToResponse(error: unknown): NextResponse {
  if (error instanceof PlatformOpsError) {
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
              message: 'Requested platform operations resource was not found.',
            },
          },
          404,
        );
      case 'CONFLICT':
      case 'INVALID_STATE_TRANSITION':
        return noStoreJson(
          {
            error: {
              code: error.code,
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
              message: 'Requested institution resource was not found.',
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

  if (error instanceof CommerceRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return persistenceNotConfiguredResponse();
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

  return noStoreJson(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message:
          'An unexpected error occurred while processing the platform operations request.',
      },
    },
    500,
  );
}
