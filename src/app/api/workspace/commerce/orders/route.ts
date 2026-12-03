import 'server-only';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  checkoutAndSettleOrder,
  getActivePaymentGatewayAdapter,
  getOrderById,
  issueOrderRefund,
  listLedgerEntriesForOrder,
  listOrdersForBuyer,
} from '@/server/commerce/commerce-service';
import {
  commerceItemKindSchema,
  mapCommerceErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeCommerceIdSchema,
  safeIdempotencyKeySchema,
} from '../_helpers';

const checkoutSchema = z
  .object({
    action: z.literal('checkout'),
    idempotencyKey: safeIdempotencyKeySchema,
    itemKind: commerceItemKindSchema,
    listingId: safeCommerceIdSchema.optional(),
    bundleId: safeCommerceIdSchema.optional(),
    subscriptionPlanId: safeCommerceIdSchema.optional(),
    couponCode: z.string().trim().min(1).max(64).optional(),
    paymentMethodNonce: z.string().trim().min(1).max(256).optional(),
  })
  .strict();

const refundSchema = z
  .object({
    action: z.literal('refund'),
    orderId: safeCommerceIdSchema,
    idempotencyKey: safeIdempotencyKeySchema,
    refundAmountMinorUnits: z.number().int().positive().optional(),
    reasonKind: z.enum(['refund', 'chargeback']),
    note: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

const orderActionSchema = z.discriminatedUnion('action', [
  checkoutSchema,
  refundSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('orderId');

    if (orderId) {
      const order = await getOrderById(orderId);
      if (
        !order ||
        (order.buyerUserId !== auth.session.userId &&
          order.sellerUserId !== auth.session.userId)
      ) {
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Requested order was not found.',
            },
          },
          404,
        );
      }
      const ledgerEntries = await listLedgerEntriesForOrder(order.id);
      return noStoreJson({ order, ledgerEntries });
    }

    const orders = await listOrdersForBuyer(auth.session.userId);
    const gatewayConfigured = getActivePaymentGatewayAdapter().isConfigured();
    return noStoreJson({ orders, gatewayConfigured });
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

  const parsed = orderActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid commerce order action payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const data = parsed.data;

    if (data.action === 'checkout') {
      const result = await checkoutAndSettleOrder({
        buyerUserId: auth.session.userId,
        idempotencyKey: data.idempotencyKey,
        itemKind: data.itemKind,
        listingId: data.listingId,
        bundleId: data.bundleId,
        subscriptionPlanId: data.subscriptionPlanId,
        couponCode: data.couponCode,
        paymentMethodNonce: data.paymentMethodNonce,
      });

      return noStoreJson(
        {
          order: result.order,
          alreadyProcessed: result.alreadyProcessed,
        },
        result.alreadyProcessed ? 200 : 201,
      );
    }

    // refund — enforce non-leaking ownership boundary (only buyer or seller on the order)
    const existingOrder = await getOrderById(data.orderId);
    if (
      !existingOrder ||
      (existingOrder.buyerUserId !== auth.session.userId &&
        existingOrder.sellerUserId !== auth.session.userId)
    ) {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Requested order was not found.',
          },
        },
        404,
      );
    }

    const order = await issueOrderRefund({
      orderId: data.orderId,
      actorUserId: auth.session.userId,
      refundAmountMinorUnits: data.refundAmountMinorUnits,
      reasonKind: data.reasonKind,
      note: data.note ?? 'Refund requested via commerce API',
      idempotencyKey: data.idempotencyKey,
    });
    const ledgerEntries = await listLedgerEntriesForOrder(order.id);
    return noStoreJson({ order, ledgerEntries }, 200);
  } catch (error) {
    return mapCommerceErrorToResponse(error);
  }
}
