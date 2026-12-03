import 'server-only';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  activateUserSubscription,
  cancelUserSubscription,
  getActiveCommerceRepository,
  getSubscriptionUsage,
  listActiveSubscriptionPlans,
  listSubscriptionsForUser,
  recordSubscriptionUsage,
} from '@/server/commerce/commerce-service';
import type { SubscriptionUsageLedgerRecord } from '@/server/commerce/types';
import {
  mapCommerceErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeCommerceIdSchema,
  safeIdempotencyKeySchema,
} from '../_helpers';

const activateSubscriptionSchema = z
  .object({
    action: z.literal('activate'),
    planId: safeCommerceIdSchema,
    idempotencyKey: safeIdempotencyKeySchema.optional(),
    couponCode: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

const cancelSubscriptionSchema = z
  .object({
    action: z.literal('cancel'),
    subscriptionId: safeCommerceIdSchema,
    immediate: z.boolean().optional(),
  })
  .strict();

const recordUsageSchema = z
  .object({
    action: z.literal('record_usage'),
    subscriptionId: safeCommerceIdSchema,
    aiCreditsDelta: z.number().int().min(0).optional(),
    apiRequestsDelta: z.number().int().min(0).optional(),
  })
  .strict();

const subscriptionActionSchema = z.discriminatedUnion('action', [
  activateSubscriptionSchema,
  cancelSubscriptionSchema,
  recordUsageSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const plans = await listActiveSubscriptionPlans();
    const subscriptions = await listSubscriptionsForUser(auth.session.userId);

    const now = new Date();
    const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const usageLedgers: SubscriptionUsageLedgerRecord[] = [];

    for (const sub of subscriptions) {
      const usage = await getSubscriptionUsage(
        auth.session.userId,
        sub.id,
        periodKey,
      );
      if (usage) {
        usageLedgers.push(usage);
      }
    }

    return noStoreJson({
      plans,
      subscriptions,
      usageLedgers,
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

  const parsed = subscriptionActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid subscription action payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const data = parsed.data;

    const now = new Date();
    const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

    if (data.action === 'activate') {
      const idempotencyKey =
        data.idempotencyKey ??
        `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const subscription = await activateUserSubscription({
        userId: auth.session.userId,
        planId: data.planId,
        idempotencyKey,
      });

      const usageLedger = await getSubscriptionUsage(
        auth.session.userId,
        subscription.id,
        periodKey,
      );

      return noStoreJson(
        {
          subscription,
          usageLedger,
        },
        201,
      );
    }

    if (data.action === 'cancel') {
      const repo = getActiveCommerceRepository();
      const existing = await repo.getUserSubscriptionById(data.subscriptionId);
      if (!existing || existing.userId !== auth.session.userId) {
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Subscription not found.',
            },
          },
          404,
        );
      }

      const subscription = await cancelUserSubscription(
        data.subscriptionId,
        auth.session.userId,
        data.immediate ?? false,
      );
      return noStoreJson({ subscription }, 200);
    }

    // record_usage
    const repo = getActiveCommerceRepository();
    const existing = await repo.getUserSubscriptionById(data.subscriptionId);
    if (!existing || existing.userId !== auth.session.userId) {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Subscription not found.',
          },
        },
        404,
      );
    }

    const usageLedger = await recordSubscriptionUsage({
      userId: auth.session.userId,
      subscriptionId: data.subscriptionId,
      periodKey,
      aiCreditsDelta: data.aiCreditsDelta,
      apiRequestsDelta: data.apiRequestsDelta,
    });

    return noStoreJson({ usageLedger }, 200);
  } catch (error) {
    return mapCommerceErrorToResponse(error);
  }
}
