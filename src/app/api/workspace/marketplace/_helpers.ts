import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { extractActiveTenantIds } from '@/app/api/workspace/question-bank/_helpers';
import { EntitlementRepositoryError } from '@/server/entitlements/types';
import { MarketplaceRepositoryError } from '@/server/marketplace/types';

export {
  extractActiveTenantIds,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export const safeMarketplaceIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

export const marketplaceContentTypeSchema = z.enum([
  'test',
  'test_series',
  'study_plan',
  'syllabus',
  'question_bank',
  'resource',
  'revision_package',
  'course',
]);

export const marketplaceVisibilitySchema = z.enum([
  'public_discoverable',
  'unlisted',
  'private',
  'invite_only',
]);

export const marketplaceAccessModelSchema = z.enum([
  'free',
  'paid',
  'subscription',
  'institution_included',
]);

export const marketplaceListingStatusSchema = z.enum([
  'draft',
  'published',
  'archived',
]);

export const contentLicenceKindSchema = z.enum([
  'personal_use_only',
  'non_commercial_share',
  'cc_by_4_0',
  'institutional_licence',
  'all_rights_reserved',
]);

export const marketplaceWorkspaceScopeSchema = z.enum([
  'personal',
  'institution',
]);

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function isMarketplacePersistenceNotConfiguredError(
  error: unknown,
): boolean {
  if (
    error instanceof MarketplaceRepositoryError ||
    error instanceof EntitlementRepositoryError
  ) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  return false;
}

export function mapMarketplaceErrorToResponse(error: unknown): NextResponse {
  if (error instanceof MarketplaceRepositoryError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return noStoreJson(
          {
            error: {
              code: 'PERSISTENCE_NOT_CONFIGURED',
              message:
                'Marketplace persistence is not configured in this environment.',
            },
          },
          503,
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
      case 'FORBIDDEN':
      case 'PAYMENT_OR_INVITE_REQUIRED':
      case 'SELF_REVIEW_NOT_ALLOWED':
      case 'REVIEW_NOT_ELIGIBLE':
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
              message: 'Requested marketplace resource was not found.',
            },
          },
          404,
        );
      case 'HANDLE_TAKEN':
        return noStoreJson(
          {
            error: {
              code: 'HANDLE_TAKEN',
              message: error.message,
            },
          },
          409,
        );
      case 'MARKETPLACE_STORAGE_ERROR':
        return noStoreJson(
          {
            error: {
              code: 'MARKETPLACE_STORAGE_ERROR',
              message: 'Unable to process marketplace storage request.',
            },
          },
          500,
        );
    }
  }

  if (error instanceof EntitlementRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Entitlement persistence is not configured in this environment.',
          },
        },
        503,
      );
    }
    if (error.code === 'INVALID_ENTITLEMENT_INPUT') {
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
          code: 'ENTITLEMENT_STORAGE_ERROR',
          message: 'Unable to evaluate or save access entitlements.',
        },
      },
      500,
    );
  }

  return noStoreJson(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message:
          'An unexpected error occurred while processing the Marketplace request.',
      },
    },
    500,
  );
}
