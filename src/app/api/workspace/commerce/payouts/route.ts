import 'server-only';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  createCommerceBundle,
  createCoupon,
  getCreatorBalanceSummary,
  listBundlesForOwner,
  listCouponsForOwner,
  listPayoutsForCreator,
  publishCommerceBundle,
  runCommerceReconciliation,
  settleCreatorPayout,
} from '@/server/commerce/commerce-service';
import {
  extractActiveTenantIds,
  mapCommerceErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeCommerceIdSchema,
  safeIdempotencyKeySchema,
} from '../_helpers';

const createBundleSchema = z
  .object({
    action: z.literal('create_bundle'),
    workspaceScope: z.enum(['personal', 'institution']).optional(),
    tenantId: safeCommerceIdSchema.nullable().optional(),
    creatorProfileId: safeCommerceIdSchema,
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    listingIds: z.array(safeCommerceIdSchema).min(1).max(50),
    priceMinorUnits: z.number().int().min(0),
    currencyCode: z.string().trim().length(3),
  })
  .strict();

const publishBundleSchema = z
  .object({
    action: z.literal('publish_bundle'),
    bundleId: safeCommerceIdSchema,
  })
  .strict();

const createCouponSchema = z
  .object({
    action: z.literal('create_coupon'),
    code: z.string().trim().min(3).max(32),
    discountType: z.enum(['percentage', 'fixed_minor_units']),
    discountValue: z.number().int().positive(),
    currencyCode: z.string().trim().length(3).optional(),
    applicableListingIds: z.array(safeCommerceIdSchema).optional(),
    applicableBundleIds: z.array(safeCommerceIdSchema).optional(),
    maxRedemptions: z.number().int().positive().optional(),
    validFrom: z.string().trim().optional(),
    validUntil: z.string().trim(),
  })
  .strict();

const settlePayoutSchema = z
  .object({
    action: z.literal('settle_payout'),
    idempotencyKey: safeIdempotencyKeySchema,
    currencyCode: z.string().trim().length(3),
    amountMinorUnits: z.number().int().positive(),
  })
  .strict();

const reconcileSchema = z
  .object({
    action: z.literal('reconcile'),
    currencyCode: z.string().trim().length(3).optional(),
  })
  .strict();

const payoutActionSchema = z.discriminatedUnion('action', [
  createBundleSchema,
  publishBundleSchema,
  createCouponSchema,
  settlePayoutSchema,
  reconcileSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const currencyCode = (searchParams.get('currencyCode') ?? 'USD').toUpperCase();

    const [balanceSummary, payouts, bundles, coupons, reconciliation] =
      await Promise.all([
        getCreatorBalanceSummary(auth.session.userId, currencyCode),
        listPayoutsForCreator(auth.session.userId),
        listBundlesForOwner(auth.session.userId),
        listCouponsForOwner(auth.session.userId),
        runCommerceReconciliation(currencyCode),
      ]);

    return noStoreJson({
      balanceSummary,
      payouts,
      bundles,
      coupons,
      reconciliation,
    });
  } catch (error) {
    return mapCommerceErrorToResponse(error);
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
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

  const parsed = payoutActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid creator payout/bundle/coupon action payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const data = parsed.data;

    if (data.action === 'create_bundle') {
      if (data.workspaceScope === 'institution') {
        const allowedTenants = extractActiveTenantIds(auth.session);
        if (!data.tenantId || !allowedTenants.includes(data.tenantId)) {
          return noStoreJson(
            {
              error: {
                code: 'FORBIDDEN',
                message:
                  'Cannot create an institutional bundle without active membership in that institution.',
              },
            },
            403,
          );
        }
      }

      const bundle = await createCommerceBundle({
        ownerUserId: auth.session.userId,
        workspaceScope: data.workspaceScope ?? 'personal',
        tenantId: data.tenantId ?? null,
        creatorProfileId: data.creatorProfileId,
        title: data.title,
        description: data.description ?? '',
        listingIds: data.listingIds,
        priceMinorUnits: data.priceMinorUnits,
        currencyCode: data.currencyCode,
      });

      return noStoreJson({ bundle }, 201);
    }

    if (data.action === 'publish_bundle') {
      const bundle = await publishCommerceBundle(
        data.bundleId,
        auth.session.userId,
      );
      return noStoreJson({ bundle }, 200);
    }

    if (data.action === 'create_coupon') {
      const coupon = await createCoupon({
        ownerUserId: auth.session.userId,
        code: data.code,
        discountType: data.discountType,
        discountValue: data.discountValue,
        currencyCode: data.currencyCode ?? null,
        applicableListingIds: data.applicableListingIds ?? null,
        applicableBundleIds: data.applicableBundleIds ?? null,
        maxRedemptions: data.maxRedemptions ?? null,
        validFrom: data.validFrom,
        validUntil: data.validUntil,
      });

      return noStoreJson({ coupon }, 201);
    }

    if (data.action === 'settle_payout') {
      const payout = await settleCreatorPayout({
        creatorUserId: auth.session.userId,
        idempotencyKey: data.idempotencyKey,
        currencyCode: data.currencyCode,
        amountMinorUnits: data.amountMinorUnits,
      });

      const balanceSummary = await getCreatorBalanceSummary(
        auth.session.userId,
        data.currencyCode,
      );

      return noStoreJson({ payout, balanceSummary }, 201);
    }

    // reconcile
    const reconciliation = await runCommerceReconciliation(
      data.currencyCode ?? 'USD',
    );
    return noStoreJson({ reconciliation }, 200);
  } catch (error) {
    return mapCommerceErrorToResponse(error);
  }
}
