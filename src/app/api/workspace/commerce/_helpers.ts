import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { extractActiveTenantIds } from '@/app/api/workspace/question-bank/_helpers';
import { CommerceRepositoryError } from '@/server/commerce/types';
import { EntitlementRepositoryError } from '@/server/entitlements/types';
import { MarketplaceRepositoryError } from '@/server/marketplace/types';

export {
  extractActiveTenantIds,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export const safeCommerceIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

export const safeIdempotencyKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_\-.:]{1,128}$/, 'Invalid idempotency key format.');

export const commerceItemKindSchema = z.enum([
  'marketplace_listing',
  'bundle',
  'subscription_plan',
]);

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function isCommercePersistenceNotConfiguredError(error: unknown): boolean {
  if (
    error instanceof CommerceRepositoryError ||
    error instanceof MarketplaceRepositoryError ||
    error instanceof EntitlementRepositoryError
  ) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  return false;
}

export function mapCommerceErrorToResponse(error: unknown): NextResponse {
  if (error instanceof CommerceRepositoryError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return noStoreJson(
          {
            error: {
              code: 'PERSISTENCE_NOT_CONFIGURED',
              message: 'Commerce persistence is not configured in this environment.',
            },
          },
          503,
        );
      case 'PAYMENT_GATEWAY_NOT_CONFIGURED':
        return noStoreJson(
          {
            error: {
              code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
              message: error.message,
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
      case 'INVALID_COUPON':
        return noStoreJson(
          {
            error: {
              code: 'INVALID_COUPON',
              message: error.message,
            },
          },
          400,
        );
      case 'PAYMENT_FAILED':
        return noStoreJson(
          {
            error: {
              code: 'PAYMENT_FAILED',
              message: error.message,
            },
          },
          402,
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
              message: 'Requested commerce resource was not found.',
            },
          },
          404,
        );
      case 'INSUFFICIENT_PAYOUT_BALANCE':
        return noStoreJson(
          {
            error: {
              code: 'INSUFFICIENT_PAYOUT_BALANCE',
              message: error.message,
            },
          },
          409,
        );
      case 'USAGE_LIMIT_EXCEEDED':
        return noStoreJson(
          {
            error: {
              code: 'USAGE_LIMIT_EXCEEDED',
              message: error.message,
            },
          },
          409,
        );
      case 'ALREADY_PROCESSED':
        return noStoreJson(
          {
            error: {
              code: 'ALREADY_PROCESSED',
              message: error.message,
            },
          },
          409,
        );
    }
  }

  if (error instanceof MarketplaceRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Marketplace persistence is not configured in this environment.',
          },
        },
        503,
      );
    }
    if (error.code === 'NOT_FOUND') {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Referenced marketplace listing was not found.',
          },
        },
        404,
      );
    }
    if (error.code === 'FORBIDDEN') {
      return noStoreJson(
        {
          error: {
            code: 'FORBIDDEN',
            message: error.message,
          },
        },
        403,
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

  if (error instanceof EntitlementRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Entitlement persistence is not configured in this environment.',
          },
        },
        503,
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

  return noStoreJson(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while processing the Commerce request.',
      },
    },
    500,
  );
}
