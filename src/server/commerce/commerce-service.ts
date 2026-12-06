import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import {
  ActivateUserSubscriptionInput,
  CheckoutOrderInput,
  CheckoutOrderResult,
  CommerceBundleRecord,
  CommerceReconciliationReport,
  CommerceRepository,
  CommerceRepositoryError,
  CouponRecord,
  CreateCommerceBundleInput,
  CreateCouponInput,
  CreateSubscriptionPlanInput,
  CreatorBalanceSummary,
  CreatorPayoutRecord,
  FinancialLedgerEntry,
  IssueOrderRefundInput,
  PurchaseOrderRecord,
  RecordSubscriptionUsageInput,
  SettleCreatorPayoutInput,
  SubscriptionPlanRecord,
  SubscriptionUsageLedgerRecord,
  UserSubscriptionRecord,
} from './types';
import {
  assertValidCommerceId,
  MemoryCommerceRepository,
} from './memory-commerce-repository';
import { FirestoreCommerceRepository } from './firestore-commerce-repository';
import {
  PaymentGatewayAdapter,
  TestPaymentGatewayAdapter,
  UnconfiguredPaymentGatewayAdapter,
} from './payment-gateway-adapter';
import { getActiveEntitlementRepository } from '@/server/entitlements/entitlement-service';
import type { EntitlementRepository } from '@/server/entitlements/types';
import { getActiveMarketplaceRepository } from '@/server/marketplace/marketplace-service';
import type { MarketplaceRepository } from '@/server/marketplace/types';
import { AuditEventLogger } from '@/server/audit/audit-service';

// --- Singleton and Repository Wiring ---

const firestoreRepo = new FirestoreCommerceRepository();
const fallbackMemoryRepo = new MemoryCommerceRepository();
let activeRepoOverride: CommerceRepository | null = null;

export const defaultCommerceRepository: CommerceRepository = firestoreRepo;

export function getActiveCommerceRepository(): CommerceRepository {
  if (activeRepoOverride) {
    return activeRepoOverride;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().commerce;
  }
  return firestoreRepo.isConfigured() ? firestoreRepo : fallbackMemoryRepo;
}

export function setCommerceRepositoryForTesting(repo: CommerceRepository | null): void {
  activeRepoOverride = repo;
}

const unconfiguredGateway = new UnconfiguredPaymentGatewayAdapter();
let activeGatewayOverride: PaymentGatewayAdapter | null = null;

export const defaultPaymentGatewayAdapter: PaymentGatewayAdapter = unconfiguredGateway;

export function getActivePaymentGatewayAdapter(): PaymentGatewayAdapter {
  return activeGatewayOverride ?? unconfiguredGateway;
}

export function setPaymentGatewayAdapterForTesting(adapter: PaymentGatewayAdapter | null): void {
  activeGatewayOverride = adapter;
}

function generateCommerceId(prefix: string): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).substring(2, 9);
  return `${prefix}_${ts}_${rand}`;
}

async function recordCommerceAuditSafe(input: {
  eventType:
    | 'commerce.order.settled'
    | 'commerce.order.refunded'
    | 'commerce.subscription.activated'
    | 'commerce.subscription.cancelled'
    | 'commerce.payout.settled';
  actorUserId: string;
  targetResourceType: string;
  targetResourceId: string;
  outcome: 'success' | 'denied' | 'failure';
  reasonCode: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AuditEventLogger.logEventBestEffort({
      eventType: input.eventType,
      actorUserId: input.actorUserId,
      actorRoleContext: 'commerce_principal',
      tenantId: null,
      targetResourceType: input.targetResourceType,
      targetResourceId: input.targetResourceId,
      outcome: input.outcome,
      reasonCode: input.reasonCode,
      requestId: `commerce_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      metadata: input.metadata,
    });
  } catch {
    // Non-blocking best effort audit
  }
}

// --- Bundles ---

export async function createCommerceBundle(
  input: CreateCommerceBundleInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
  mktRepo: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<CommerceBundleRecord> {
  const safeOwnerId = assertValidCommerceId(input.ownerUserId, 'ownerUserId');
  const safeProfileId = assertValidCommerceId(input.creatorProfileId, 'creatorProfileId');

  if (!input.title || input.title.trim().length === 0 || input.title.length > 200) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle title must be between 1 and 200 characters.',
    );
  }
  if (!Array.isArray(input.listingIds) || input.listingIds.length === 0) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle must include at least one listingId.',
    );
  }
  if (
    typeof input.priceMinorUnits !== 'number' ||
    !Number.isInteger(input.priceMinorUnits) ||
    input.priceMinorUnits <= 0
  ) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle priceMinorUnits must be a positive integer.',
    );
  }
  const currencyCode = input.currencyCode.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle currencyCode must be a 3-letter uppercase ISO code.',
    );
  }

  // Verify all included listings exist and are owned by the creator
  for (const listingId of input.listingIds) {
    const listing = await mktRepo.getListingById(listingId);
    if (!listing) {
      throw new CommerceRepositoryError(
        'NOT_FOUND',
        `Marketplace listing "${listingId}" not found for bundle.`,
      );
    }
    if (listing.ownerUserId !== safeOwnerId) {
      throw new CommerceRepositoryError(
        'FORBIDDEN',
        `Listing "${listingId}" is not owned by the bundle creator.`,
      );
    }
    if (listing.status !== 'published') {
      throw new CommerceRepositoryError(
        'VALIDATION_ERROR',
        `Listing "${listingId}" must be published to be included in a bundle.`,
      );
    }
  }

  const nowIso = new Date().toISOString();
  const bundle: CommerceBundleRecord = {
    id: generateCommerceId('bundle'),
    schemaVersion: 1,
    workspaceScope: input.workspaceScope ?? 'personal',
    ownerUserId: safeOwnerId,
    tenantId: input.tenantId ?? null,
    creatorProfileId: safeProfileId,
    title: input.title.trim(),
    description: input.description.trim(),
    listingIds: [...input.listingIds],
    priceMinorUnits: input.priceMinorUnits,
    currencyCode,
    status: 'draft',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return repository.saveBundle(bundle);
}

export async function publishCommerceBundle(
  bundleId: string,
  actorUserId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
  mktRepo: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<CommerceBundleRecord> {
  const safeBundleId = assertValidCommerceId(bundleId, 'bundleId');
  const safeActorId = assertValidCommerceId(actorUserId, 'actorUserId');

  const bundle = await repository.getBundleById(safeBundleId);
  if (!bundle) {
    throw new CommerceRepositoryError('NOT_FOUND', 'Commerce bundle not found.');
  }
  if (bundle.ownerUserId !== safeActorId) {
    throw new CommerceRepositoryError('FORBIDDEN', 'Only the bundle owner can publish it.');
  }

  // Re-verify listings are still published
  for (const listingId of bundle.listingIds) {
    const listing = await mktRepo.getListingById(listingId);
    if (!listing || listing.status !== 'published') {
      throw new CommerceRepositoryError(
        'VALIDATION_ERROR',
        `Included listing "${listingId}" is no longer published.`,
      );
    }
  }

  const updated: CommerceBundleRecord = {
    ...bundle,
    status: 'published',
    updatedAt: new Date().toISOString(),
  };

  return repository.saveBundle(updated);
}

// --- Coupons ---

export async function createCoupon(
  input: CreateCouponInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<CouponRecord> {
  const safeOwnerId = assertValidCommerceId(input.ownerUserId, 'ownerUserId');
  const normalizedCode = input.code.trim().toUpperCase();

  if (!/^[A-Z0-9_\-]{3,32}$/.test(normalizedCode)) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Coupon code must be 3-32 uppercase alphanumeric characters.',
    );
  }

  const existing = await repository.getCouponByCode(normalizedCode);
  if (existing) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      `Coupon code "${normalizedCode}" already exists.`,
    );
  }

  if (input.discountType !== 'percentage' && input.discountType !== 'fixed_minor_units') {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Invalid discountType.');
  }
  if (
    typeof input.discountValue !== 'number' ||
    !Number.isInteger(input.discountValue) ||
    input.discountValue <= 0
  ) {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'discountValue must be a positive integer.');
  }
  if (input.discountType === 'percentage' && input.discountValue > 100) {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Percentage discount cannot exceed 100%.');
  }

  const nowIso = new Date().toISOString();
  const validFrom = input.validFrom ?? nowIso;
  const validUntil = input.validUntil;

  if (validUntil <= validFrom) {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'validUntil must be after validFrom.');
  }

  const coupon: CouponRecord = {
    id: generateCommerceId('coupon'),
    schemaVersion: 1,
    ownerUserId: safeOwnerId,
    code: normalizedCode,
    discountType: input.discountType,
    discountValue: input.discountValue,
    currencyCode: input.currencyCode ? input.currencyCode.trim().toUpperCase() : null,
    applicableListingIds: input.applicableListingIds ? [...input.applicableListingIds] : null,
    applicableBundleIds: input.applicableBundleIds ? [...input.applicableBundleIds] : null,
    maxRedemptions: input.maxRedemptions ?? null,
    redeemedCount: 0,
    validFrom,
    validUntil,
    active: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return repository.saveCoupon(coupon);
}

// --- Orders & Checkout ---

export async function checkoutAndSettleOrder(
  input: CheckoutOrderInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
  gateway: PaymentGatewayAdapter = getActivePaymentGatewayAdapter(),
  mktRepo: MarketplaceRepository = getActiveMarketplaceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<CheckoutOrderResult> {
  const safeBuyerId = assertValidCommerceId(input.buyerUserId, 'buyerUserId');
  const safeIdempotencyKey = assertValidCommerceId(input.idempotencyKey, 'idempotencyKey');

  // Idempotency check: if order already processed for this buyer + idempotencyKey, return it
  const existingOrder = await repository.getOrderByBuyerAndIdempotencyKey(
    safeBuyerId,
    safeIdempotencyKey,
  );
  if (existingOrder) {
    return {
      order: existingOrder,
      alreadyProcessed: true,
    };
  }

  const nowIso = new Date().toISOString();
  let serverListPriceMinorUnits: number;
  let currencyCode: string;
  let sellerUserId: string | null = null;
  const resourcesToGrant: Array<{
    resourceType: import('@/server/entitlements/types').EntitlementResourceType;
    resourceId: string;
  }> = [];

  // Server-authoritative price derivation
  if (input.itemKind === 'marketplace_listing') {
    if (!input.listingId) {
      throw new CommerceRepositoryError('VALIDATION_ERROR', 'listingId is required for listing checkout.');
    }
    const listing = await mktRepo.getListingById(input.listingId);
    if (!listing) {
      throw new CommerceRepositoryError('NOT_FOUND', 'Marketplace listing not found.');
    }
    if (listing.status !== 'published') {
      throw new CommerceRepositoryError('VALIDATION_ERROR', 'Marketplace listing is not published.');
    }
    if (listing.accessModel !== 'paid') {
      throw new CommerceRepositoryError(
        'VALIDATION_ERROR',
        'Direct checkout is only supported for paid listings.',
      );
    }
    if (!listing.listPriceMinorUnits || listing.listPriceMinorUnits <= 0 || !listing.currencyCode) {
      throw new CommerceRepositoryError('VALIDATION_ERROR', 'Listing has invalid pricing.');
    }
    serverListPriceMinorUnits = listing.listPriceMinorUnits;
    currencyCode = listing.currencyCode;
    sellerUserId = listing.ownerUserId;
    resourcesToGrant.push({
      resourceType: listing.contentType,
      resourceId: listing.sourceResourceId,
    });
  } else if (input.itemKind === 'bundle') {
    if (!input.bundleId) {
      throw new CommerceRepositoryError('VALIDATION_ERROR', 'bundleId is required for bundle checkout.');
    }
    const bundle = await repository.getBundleById(input.bundleId);
    if (!bundle) {
      throw new CommerceRepositoryError('NOT_FOUND', 'Commerce bundle not found.');
    }
    if (bundle.status !== 'published') {
      throw new CommerceRepositoryError('VALIDATION_ERROR', 'Commerce bundle is not published.');
    }
    serverListPriceMinorUnits = bundle.priceMinorUnits;
    currencyCode = bundle.currencyCode;
    sellerUserId = bundle.ownerUserId;

    for (const listingId of bundle.listingIds) {
      const listing = await mktRepo.getListingById(listingId);
      if (!listing || listing.status !== 'published') {
        throw new CommerceRepositoryError(
          'VALIDATION_ERROR',
          `Bundle listing "${listingId}" is not currently available.`,
        );
      }
      resourcesToGrant.push({
        resourceType: listing.contentType,
        resourceId: listing.sourceResourceId,
      });
    }
  } else if (input.itemKind === 'subscription_plan') {
    if (!input.subscriptionPlanId) {
      throw new CommerceRepositoryError(
        'VALIDATION_ERROR',
        'subscriptionPlanId is required for subscription plan checkout.',
      );
    }
    const plan = await repository.getSubscriptionPlanById(input.subscriptionPlanId);
    if (!plan || !plan.active) {
      throw new CommerceRepositoryError('NOT_FOUND', 'Subscription plan not found or inactive.');
    }
    serverListPriceMinorUnits = plan.priceMinorUnits;
    currencyCode = plan.currencyCode;
    sellerUserId = null;

    for (const listingId of plan.includedListingIds) {
      const listing = await mktRepo.getListingById(listingId);
      if (listing) {
        resourcesToGrant.push({
          resourceType: listing.contentType,
          resourceId: listing.sourceResourceId,
        });
      }
    }
  } else {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Unsupported itemKind.');
  }

  // Coupon evaluation
  let discountMinorUnits = 0;
  let appliedCoupon: CouponRecord | null = null;

  if (input.couponCode && input.couponCode.trim().length > 0) {
    const coupon = await repository.getCouponByCode(input.couponCode);
    if (!coupon || !coupon.active) {
      throw new CommerceRepositoryError('INVALID_COUPON', 'Coupon code is invalid or inactive.');
    }
    if (nowIso < coupon.validFrom || nowIso > coupon.validUntil) {
      throw new CommerceRepositoryError('INVALID_COUPON', 'Coupon is outside its validity window.');
    }
    if (coupon.maxRedemptions !== null && coupon.redeemedCount >= coupon.maxRedemptions) {
      throw new CommerceRepositoryError('INVALID_COUPON', 'Coupon redemption limit has been reached.');
    }
    if (coupon.currencyCode && coupon.currencyCode !== currencyCode) {
      throw new CommerceRepositoryError('INVALID_COUPON', 'Coupon currency does not match order currency.');
    }
    if (coupon.applicableListingIds && input.listingId) {
      if (!coupon.applicableListingIds.includes(input.listingId)) {
        throw new CommerceRepositoryError(
          'INVALID_COUPON',
          'Coupon is not applicable to this listing.',
        );
      }
    }
    if (coupon.applicableBundleIds && input.bundleId) {
      if (!coupon.applicableBundleIds.includes(input.bundleId)) {
        throw new CommerceRepositoryError(
          'INVALID_COUPON',
          'Coupon is not applicable to this bundle.',
        );
      }
    }

    if (coupon.discountType === 'percentage') {
      discountMinorUnits = Math.round((serverListPriceMinorUnits * coupon.discountValue) / 100);
    } else {
      discountMinorUnits = Math.min(serverListPriceMinorUnits, coupon.discountValue);
    }
    appliedCoupon = coupon;
  }

  const netAmountMinorUnits = Math.max(0, serverListPriceMinorUnits - discountMinorUnits);

  // Platform fee calculation (default 15% / 1500 bps)
  const platformFeeBps =
    typeof input.platformFeeBps === 'number' && Number.isInteger(input.platformFeeBps)
      ? Math.max(0, Math.min(5000, input.platformFeeBps))
      : 1500;

  const platformFeeMinorUnits = sellerUserId
    ? Math.round((netAmountMinorUnits * platformFeeBps) / 10000)
    : netAmountMinorUnits;
  const creatorNetShareMinorUnits = sellerUserId
    ? Math.max(0, netAmountMinorUnits - platformFeeMinorUnits)
    : 0;

  const orderId = generateCommerceId('ord');

  // Capture payment via gateway (if netAmount > 0)
  let gatewayTransactionId: string | null = null;
  if (netAmountMinorUnits > 0) {
    const captureResult = await gateway.capturePayment({
      orderId,
      amountMinorUnits: netAmountMinorUnits,
      currencyCode,
      idempotencyKey: safeIdempotencyKey,
      paymentMethodNonce: input.paymentMethodNonce ?? null,
    });
    gatewayTransactionId = captureResult.gatewayTransactionId;
  } else {
    gatewayTransactionId = `free_order_${safeIdempotencyKey}`;
  }

  // Increment coupon redemption
  if (appliedCoupon) {
    await repository.saveCoupon({
      ...appliedCoupon,
      redeemedCount: appliedCoupon.redeemedCount + 1,
      updatedAt: nowIso,
    });
  }

  // Issue ADR-0009 Central Entitlements
  const grantedEntitlementIds: string[] = [];
  const grantSource =
    input.itemKind === 'bundle'
      ? 'bundle'
      : input.itemKind === 'subscription_plan'
        ? 'subscription'
        : 'purchase';

  for (const res of resourcesToGrant) {
    const grant = await entitlementRepo.grantEntitlement({
      principalUserId: safeBuyerId,
      resourceType: res.resourceType,
      resourceId: res.resourceId,
      grantSource,
      grantedBy: sellerUserId ?? 'system_commerce',
      tenantId: null,
      status: 'active',
      startsAt: nowIso,
      endsAt: null,
      usageLimit: null,
      idempotencyKey: `${orderId}_grant_${res.resourceType}_${res.resourceId}`,
    });
    grantedEntitlementIds.push(grant.id);
  }

  // Append immutable financial ledger entries
  await repository.appendLedgerEntry({
    id: generateCommerceId('led'),
    schemaVersion: 1,
    entryType: 'purchase_settled',
    orderId,
    payoutId: null,
    actorUserId: safeBuyerId,
    counterpartyUserId: sellerUserId,
    currencyCode,
    amountMinorUnits: netAmountMinorUnits,
    idempotencyKey: `${orderId}_purchase_settled`,
    note: `Purchase order settled for ${input.itemKind}.`,
    recordedAt: nowIso,
  });

  if (sellerUserId && creatorNetShareMinorUnits > 0) {
    await repository.appendLedgerEntry({
      id: generateCommerceId('led'),
      schemaVersion: 1,
      entryType: 'creator_share_accrued',
      orderId,
      payoutId: null,
      actorUserId: 'platform',
      counterpartyUserId: sellerUserId,
      currencyCode,
      amountMinorUnits: creatorNetShareMinorUnits,
      idempotencyKey: `${orderId}_creator_share_accrued`,
      note: `Creator revenue share accrued for order ${orderId}.`,
      recordedAt: nowIso,
    });
  }

  const orderRecord: PurchaseOrderRecord = {
    id: orderId,
    schemaVersion: 1,
    idempotencyKey: safeIdempotencyKey,
    buyerUserId: safeBuyerId,
    sellerUserId,
    itemKind: input.itemKind,
    listingId: input.listingId ?? null,
    bundleId: input.bundleId ?? null,
    subscriptionPlanId: input.subscriptionPlanId ?? null,
    currencyCode,
    serverListPriceMinorUnits,
    couponId: appliedCoupon ? appliedCoupon.id : null,
    couponCode: appliedCoupon ? appliedCoupon.code : null,
    discountMinorUnits,
    netAmountMinorUnits,
    refundedMinorUnits: 0,
    platformFeeBps,
    platformFeeMinorUnits,
    creatorNetShareMinorUnits,
    status: 'paid',
    gatewayProvider: gateway.providerKind,
    gatewayTransactionId,
    grantedEntitlementIds,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const savedOrder = await repository.saveOrder(orderRecord);

  await recordCommerceAuditSafe({
    eventType: 'commerce.order.settled',
    actorUserId: safeBuyerId,
    targetResourceType: 'purchaseOrder',
    targetResourceId: orderId,
    outcome: 'success',
    reasonCode: 'ORDER_SETTLED',
    metadata: {
      itemKind: input.itemKind,
      netAmountMinorUnits,
      currencyCode,
      sellerUserId,
    },
  });

  return {
    order: savedOrder,
    alreadyProcessed: false,
  };
}

// --- Refunds and Chargebacks ---

export async function issueOrderRefund(
  input: IssueOrderRefundInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
  gateway: PaymentGatewayAdapter = getActivePaymentGatewayAdapter(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<PurchaseOrderRecord> {
  const safeOrderId = assertValidCommerceId(input.orderId, 'orderId');
  const safeIdempotencyKey = assertValidCommerceId(input.idempotencyKey, 'idempotencyKey');

  const order = await repository.getOrderById(safeOrderId);
  if (!order) {
    throw new CommerceRepositoryError('NOT_FOUND', 'Purchase order not found.');
  }

  const existingOrderLedger = await repository.listLedgerEntriesByOrder(order.id);
  if (
    existingOrderLedger.some(
      (entry) => entry.idempotencyKey === `${safeIdempotencyKey}_refund_entry`,
    )
  ) {
    return order;
  }

  if (order.status !== 'paid' && order.status !== 'partially_refunded') {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      `Order status "${order.status}" cannot be refunded.`,
    );
  }

  const refundableRemaining = order.netAmountMinorUnits - order.refundedMinorUnits;
  const requestedRefund =
    typeof input.refundAmountMinorUnits === 'number'
      ? input.refundAmountMinorUnits
      : refundableRemaining;

  if (!Number.isInteger(requestedRefund) || requestedRefund <= 0 || requestedRefund > refundableRemaining) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      `Refund amount ${requestedRefund} exceeds refundable balance ${refundableRemaining}.`,
    );
  }

  // Call payment gateway refund
  if (order.gatewayTransactionId && !order.gatewayTransactionId.startsWith('free_order_')) {
    await gateway.issueRefund({
      orderId: order.id,
      gatewayTransactionId: order.gatewayTransactionId,
      refundAmountMinorUnits: requestedRefund,
      currencyCode: order.currencyCode,
      idempotencyKey: safeIdempotencyKey,
      reason: input.reasonKind,
    });
  }

  const nowIso = new Date().toISOString();
  const newRefundedMinorUnits = order.refundedMinorUnits + requestedRefund;
  const isFullRefund = newRefundedMinorUnits >= order.netAmountMinorUnits;
  const isChargeback = input.reasonKind === 'chargeback';

  const newStatus = isChargeback
    ? 'disputed_chargeback'
    : isFullRefund
      ? 'refunded'
      : 'partially_refunded';

  // Calculate proportional creator reversal
  let creatorReversalMinorUnits = 0;
  if (order.creatorNetShareMinorUnits > 0 && order.netAmountMinorUnits > 0) {
    creatorReversalMinorUnits = Math.round(
      (order.creatorNetShareMinorUnits * requestedRefund) / order.netAmountMinorUnits,
    );
  }

  // Append immutable financial ledger entries
  await repository.appendLedgerEntry({
    id: generateCommerceId('led'),
    schemaVersion: 1,
    entryType: isChargeback ? 'chargeback_recorded' : 'refund_issued',
    orderId: order.id,
    payoutId: null,
    actorUserId: input.actorUserId,
    counterpartyUserId: order.buyerUserId,
    currencyCode: order.currencyCode,
    amountMinorUnits: requestedRefund,
    idempotencyKey: `${safeIdempotencyKey}_refund_entry`,
    note: input.note,
    recordedAt: nowIso,
  });

  if (order.sellerUserId && creatorReversalMinorUnits > 0) {
    await repository.appendLedgerEntry({
      id: generateCommerceId('led'),
      schemaVersion: 1,
      entryType: 'creator_share_reversed',
      orderId: order.id,
      payoutId: null,
      actorUserId: 'platform',
      counterpartyUserId: order.sellerUserId,
      currencyCode: order.currencyCode,
      amountMinorUnits: creatorReversalMinorUnits,
      idempotencyKey: `${safeIdempotencyKey}_creator_reversed`,
      note: `Creator share reversed for refund on order ${order.id}.`,
      recordedAt: nowIso,
    });
  }

  // Revoke granted entitlements on full refund or chargeback
  if (isFullRefund || isChargeback) {
    for (const grantId of order.grantedEntitlementIds) {
      await entitlementRepo.revokeEntitlement(grantId, nowIso);
    }
  }

  const updatedOrder: PurchaseOrderRecord = {
    ...order,
    refundedMinorUnits: newRefundedMinorUnits,
    status: newStatus,
    updatedAt: nowIso,
  };

  const saved = await repository.saveOrder(updatedOrder);

  await recordCommerceAuditSafe({
    eventType: 'commerce.order.refunded',
    actorUserId: input.actorUserId,
    targetResourceType: 'purchaseOrder',
    targetResourceId: order.id,
    outcome: 'success',
    reasonCode: isChargeback ? 'CHARGEBACK_RECORDED' : 'REFUND_ISSUED',
    metadata: {
      refundAmountMinorUnits: requestedRefund,
      isFullRefund,
      reasonKind: input.reasonKind,
    },
  });

  return saved;
}

// --- Subscriptions & Separate Usage Ledgers ---

export async function createSubscriptionPlan(
  input: CreateSubscriptionPlanInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<SubscriptionPlanRecord> {
  const slug = input.slug.trim().toLowerCase();
  if (!/^[a-z0-9_\-]{2,64}$/.test(slug)) {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Invalid subscription plan slug.');
  }

  const existing = await repository.getSubscriptionPlanBySlug(slug);
  if (existing) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      `Subscription plan with slug "${slug}" already exists.`,
    );
  }

  const currencyCode = input.currencyCode.trim().toUpperCase();
  const nowIso = new Date().toISOString();

  const plan: SubscriptionPlanRecord = {
    id: generateCommerceId('plan'),
    schemaVersion: 1,
    slug,
    title: input.title.trim(),
    description: input.description.trim(),
    billingInterval: input.billingInterval,
    priceMinorUnits: input.priceMinorUnits,
    currencyCode,
    includedListingIds: input.includedListingIds ? [...input.includedListingIds] : [],
    aiCreditMonthlyAllowance: Math.max(0, input.aiCreditMonthlyAllowance),
    apiRequestMonthlyAllowance: Math.max(0, input.apiRequestMonthlyAllowance),
    active: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return repository.saveSubscriptionPlan(plan);
}

export async function activateUserSubscription(
  input: ActivateUserSubscriptionInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
  mktRepo: MarketplaceRepository = getActiveMarketplaceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<UserSubscriptionRecord> {
  const safeUserId = assertValidCommerceId(input.userId, 'userId');
  const safePlanId = assertValidCommerceId(input.planId, 'planId');

  const plan = await repository.getSubscriptionPlanById(safePlanId);
  if (!plan || !plan.active) {
    throw new CommerceRepositoryError('NOT_FOUND', 'Subscription plan not found or inactive.');
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const durationDays = input.durationDays ?? (plan.billingInterval === 'annual' ? 365 : 30);
  const end = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
  const endIso = end.toISOString();

  const subId = generateCommerceId('sub');

  // Issue ADR-0009 central entitlements ONLY for plan.includedListingIds
  const grantedEntitlementIds: string[] = [];
  for (const listingId of plan.includedListingIds) {
    const listing = await mktRepo.getListingById(listingId);
    if (listing) {
      const grant = await entitlementRepo.grantEntitlement({
        principalUserId: safeUserId,
        resourceType: listing.contentType,
        resourceId: listing.sourceResourceId,
        grantSource: 'subscription',
        grantedBy: 'system_subscription',
        tenantId: null,
        status: 'active',
        startsAt: nowIso,
        endsAt: endIso,
        usageLimit: null,
        idempotencyKey: `${subId}_grant_${listing.id}`,
      });
      grantedEntitlementIds.push(grant.id);
    }
  }

  const userSub: UserSubscriptionRecord = {
    id: subId,
    schemaVersion: 1,
    userId: safeUserId,
    planId: safePlanId,
    status: 'active',
    currentPeriodStartAt: nowIso,
    currentPeriodEndAt: endIso,
    cancelAtPeriodEnd: false,
    grantedEntitlementIds,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await repository.saveUserSubscription(userSub);

  // Initialize separate usage ledger for this period (UTC month boundary)
  const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  await repository.saveSubscriptionUsageLedger({
    id: generateCommerceId('usage'),
    schemaVersion: 1,
    userId: safeUserId,
    subscriptionId: subId,
    periodKey,
    aiCreditsConsumed: 0,
    aiCreditsLimit: plan.aiCreditMonthlyAllowance,
    apiRequestsConsumed: 0,
    apiRequestsLimit: plan.apiRequestMonthlyAllowance,
    updatedAt: nowIso,
  });

  await recordCommerceAuditSafe({
    eventType: 'commerce.subscription.activated',
    actorUserId: safeUserId,
    targetResourceType: 'userSubscription',
    targetResourceId: subId,
    outcome: 'success',
    reasonCode: 'SUBSCRIPTION_ACTIVATED',
    metadata: {
      planId: plan.id,
      planSlug: plan.slug,
      durationDays,
    },
  });

  return saved;
}

export async function recordSubscriptionUsage(
  input: RecordSubscriptionUsageInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<SubscriptionUsageLedgerRecord> {
  const safeUserId = assertValidCommerceId(input.userId, 'userId');
  const safeSubId = assertValidCommerceId(input.subscriptionId, 'subscriptionId');

  let ledger = await repository.getSubscriptionUsageLedger(
    safeUserId,
    safeSubId,
    input.periodKey,
  );

  if (!ledger) {
    const sub = await repository.getUserSubscriptionById(safeSubId);
    if (!sub || sub.userId !== safeUserId) {
      throw new CommerceRepositoryError('NOT_FOUND', 'Active subscription not found.');
    }
    const plan = await repository.getSubscriptionPlanById(sub.planId);
    ledger = {
      id: generateCommerceId('usage'),
      schemaVersion: 1,
      userId: safeUserId,
      subscriptionId: safeSubId,
      periodKey: input.periodKey,
      aiCreditsConsumed: 0,
      aiCreditsLimit: plan ? plan.aiCreditMonthlyAllowance : 0,
      apiRequestsConsumed: 0,
      apiRequestsLimit: plan ? plan.apiRequestMonthlyAllowance : 0,
      updatedAt: new Date().toISOString(),
    };
  }

  const aiDelta = input.aiCreditsDelta ?? 0;
  const apiDelta = input.apiRequestsDelta ?? 0;

  if (ledger.aiCreditsConsumed + aiDelta > ledger.aiCreditsLimit) {
    throw new CommerceRepositoryError(
      'USAGE_LIMIT_EXCEEDED',
      `AI credits limit exceeded (${ledger.aiCreditsConsumed + aiDelta} / ${ledger.aiCreditsLimit}).`,
    );
  }
  if (ledger.apiRequestsConsumed + apiDelta > ledger.apiRequestsLimit) {
    throw new CommerceRepositoryError(
      'USAGE_LIMIT_EXCEEDED',
      `API request limit exceeded (${ledger.apiRequestsConsumed + apiDelta} / ${ledger.apiRequestsLimit}).`,
    );
  }

  const updatedLedger: SubscriptionUsageLedgerRecord = {
    ...ledger,
    aiCreditsConsumed: ledger.aiCreditsConsumed + aiDelta,
    apiRequestsConsumed: ledger.apiRequestsConsumed + apiDelta,
    updatedAt: new Date().toISOString(),
  };

  return repository.saveSubscriptionUsageLedger(updatedLedger);
}

export async function cancelUserSubscription(
  subscriptionId: string,
  actorUserId: string,
  immediate: boolean = false,
  repository: CommerceRepository = getActiveCommerceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<UserSubscriptionRecord> {
  const safeSubId = assertValidCommerceId(subscriptionId, 'subscriptionId');
  const safeActorId = assertValidCommerceId(actorUserId, 'actorUserId');

  const sub = await repository.getUserSubscriptionById(safeSubId);
  if (!sub) {
    throw new CommerceRepositoryError('NOT_FOUND', 'Subscription not found.');
  }
  if (sub.userId !== safeActorId) {
    throw new CommerceRepositoryError('FORBIDDEN', 'Cannot cancel subscription of another user.');
  }

  const nowIso = new Date().toISOString();
  if (immediate) {
    for (const grantId of sub.grantedEntitlementIds) {
      await entitlementRepo.revokeEntitlement(grantId, nowIso);
    }
  }

  const updated: UserSubscriptionRecord = {
    ...sub,
    status: immediate ? 'cancelled' : sub.status,
    cancelAtPeriodEnd: true,
    updatedAt: nowIso,
  };

  const saved = await repository.saveUserSubscription(updated);

  await recordCommerceAuditSafe({
    eventType: 'commerce.subscription.cancelled',
    actorUserId: safeActorId,
    targetResourceType: 'userSubscription',
    targetResourceId: sub.id,
    outcome: 'success',
    reasonCode: 'SUBSCRIPTION_CANCELLED',
    metadata: {
      immediate,
    },
  });

  return saved;
}

// --- Creator Balance and Payouts ---

export async function getCreatorBalanceSummary(
  creatorUserId: string,
  currencyCode: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<CreatorBalanceSummary> {
  const safeCreatorId = assertValidCommerceId(creatorUserId, 'creatorUserId');
  const normalizedCurrency = currencyCode.trim().toUpperCase();

  const allLedger = await repository.listAllLedgerEntries(normalizedCurrency);
  const allPayouts = await repository.listPayoutsByCreator(safeCreatorId);

  let totalAccruedMinorUnits = 0;
  let totalReversedMinorUnits = 0;

  for (const entry of allLedger) {
    if (entry.counterpartyUserId === safeCreatorId) {
      if (entry.entryType === 'creator_share_accrued') {
        totalAccruedMinorUnits += entry.amountMinorUnits;
      } else if (entry.entryType === 'creator_share_reversed') {
        totalReversedMinorUnits += entry.amountMinorUnits;
      }
    }
  }

  let totalSettledPayoutsMinorUnits = 0;
  for (const payout of allPayouts) {
    if (payout.currencyCode === normalizedCurrency && payout.status === 'settled') {
      totalSettledPayoutsMinorUnits += payout.netPayoutMinorUnits;
    }
  }

  const availableForPayoutMinorUnits = Math.max(
    0,
    totalAccruedMinorUnits - totalReversedMinorUnits - totalSettledPayoutsMinorUnits,
  );

  return {
    creatorUserId: safeCreatorId,
    currencyCode: normalizedCurrency,
    totalAccruedMinorUnits,
    totalReversedMinorUnits,
    totalSettledPayoutsMinorUnits,
    availableForPayoutMinorUnits,
  };
}

export async function settleCreatorPayout(
  input: SettleCreatorPayoutInput,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<CreatorPayoutRecord> {
  const safeCreatorId = assertValidCommerceId(input.creatorUserId, 'creatorUserId');
  const safeIdempotencyKey = assertValidCommerceId(input.idempotencyKey, 'idempotencyKey');
  const currencyCode = input.currencyCode.trim().toUpperCase();

  // Idempotency check
  const existing = await repository.getPayoutByCreatorAndIdempotencyKey(
    safeCreatorId,
    safeIdempotencyKey,
  );
  if (existing) {
    return existing;
  }

  if (
    typeof input.amountMinorUnits !== 'number' ||
    !Number.isInteger(input.amountMinorUnits) ||
    input.amountMinorUnits <= 0
  ) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'amountMinorUnits must be a positive integer.',
    );
  }

  const balance = await getCreatorBalanceSummary(safeCreatorId, currencyCode, repository);
  if (input.amountMinorUnits > balance.availableForPayoutMinorUnits) {
    throw new CommerceRepositoryError(
      'INSUFFICIENT_PAYOUT_BALANCE',
      `Requested payout ${input.amountMinorUnits} exceeds available balance ${balance.availableForPayoutMinorUnits}.`,
    );
  }

  const nowIso = new Date().toISOString();
  const payoutId = generateCommerceId('payout');

  const payoutRecord: CreatorPayoutRecord = {
    id: payoutId,
    schemaVersion: 1,
    idempotencyKey: safeIdempotencyKey,
    creatorUserId: safeCreatorId,
    currencyCode,
    grossSalesMinorUnits: input.amountMinorUnits,
    platformFeeMinorUnits: 0,
    refundReversalsMinorUnits: 0,
    netPayoutMinorUnits: input.amountMinorUnits,
    status: 'settled',
    settledAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const savedPayout = await repository.savePayout(payoutRecord);

  // Append payout ledger entry
  await repository.appendLedgerEntry({
    id: generateCommerceId('led'),
    schemaVersion: 1,
    entryType: 'payout_settled',
    orderId: null,
    payoutId,
    actorUserId: 'platform',
    counterpartyUserId: safeCreatorId,
    currencyCode,
    amountMinorUnits: input.amountMinorUnits,
    idempotencyKey: `${safeIdempotencyKey}_payout_settled`,
    note: `Creator payout settled for ${safeCreatorId}.`,
    recordedAt: nowIso,
  });

  await recordCommerceAuditSafe({
    eventType: 'commerce.payout.settled',
    actorUserId: 'platform',
    targetResourceType: 'creatorPayout',
    targetResourceId: payoutId,
    outcome: 'success',
    reasonCode: 'PAYOUT_SETTLED',
    metadata: {
      creatorUserId: safeCreatorId,
      amountMinorUnits: input.amountMinorUnits,
      currencyCode,
    },
  });

  return savedPayout;
}

// --- Reconciliation ---

export async function runCommerceReconciliation(
  currencyCode: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<CommerceReconciliationReport> {
  const normalizedCurrency = currencyCode.trim().toUpperCase();

  const allOrders = await repository.listAllOrders(normalizedCurrency);
  const allLedger = await repository.listAllLedgerEntries(normalizedCurrency);

  let totalPaidOrdersNetMinorUnits = 0;
  let totalOrdersRefundedMinorUnits = 0;

  for (const o of allOrders) {
    if (
      o.status === 'paid' ||
      o.status === 'partially_refunded' ||
      o.status === 'refunded' ||
      o.status === 'disputed_chargeback'
    ) {
      totalPaidOrdersNetMinorUnits += o.netAmountMinorUnits;
      totalOrdersRefundedMinorUnits += o.refundedMinorUnits;
    }
  }

  let ledgerPurchaseSettledMinorUnits = 0;
  let ledgerRefundsAndChargebacksMinorUnits = 0;
  let ledgerCreatorAccruedMinorUnits = 0;
  let ledgerCreatorReversedMinorUnits = 0;
  let ledgerPayoutsSettledMinorUnits = 0;

  for (const l of allLedger) {
    switch (l.entryType) {
      case 'purchase_settled':
        ledgerPurchaseSettledMinorUnits += l.amountMinorUnits;
        break;
      case 'refund_issued':
      case 'chargeback_recorded':
        ledgerRefundsAndChargebacksMinorUnits += l.amountMinorUnits;
        break;
      case 'creator_share_accrued':
        ledgerCreatorAccruedMinorUnits += l.amountMinorUnits;
        break;
      case 'creator_share_reversed':
        ledgerCreatorReversedMinorUnits += l.amountMinorUnits;
        break;
      case 'payout_settled':
        ledgerPayoutsSettledMinorUnits += l.amountMinorUnits;
        break;
    }
  }

  const discrepancyMinorUnits =
    Math.abs(totalPaidOrdersNetMinorUnits - ledgerPurchaseSettledMinorUnits) +
    Math.abs(totalOrdersRefundedMinorUnits - ledgerRefundsAndChargebacksMinorUnits);

  return {
    generatedAt: new Date().toISOString(),
    currencyCode: normalizedCurrency,
    totalPaidOrdersNetMinorUnits,
    totalOrdersRefundedMinorUnits,
    ledgerPurchaseSettledMinorUnits,
    ledgerRefundsAndChargebacksMinorUnits,
    ledgerCreatorAccruedMinorUnits,
    ledgerCreatorReversedMinorUnits,
    ledgerPayoutsSettledMinorUnits,
    discrepancyMinorUnits,
    balanced: discrepancyMinorUnits === 0,
  };
}

export async function listOrdersForBuyer(
  buyerUserId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<readonly PurchaseOrderRecord[]> {
  const safeId = assertValidCommerceId(buyerUserId, 'buyerUserId');
  return repository.listOrdersByBuyer(safeId);
}

export async function listLedgerEntriesForOrder(
  orderId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<readonly FinancialLedgerEntry[]> {
  const safeId = assertValidCommerceId(orderId, 'orderId');
  return repository.listLedgerEntriesByOrder(safeId);
}

export async function getOrderById(
  orderId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<PurchaseOrderRecord | null> {
  const safeId = assertValidCommerceId(orderId, 'orderId');
  return repository.getOrderById(safeId);
}

export async function listActiveSubscriptionPlans(
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<readonly SubscriptionPlanRecord[]> {
  return repository.listActiveSubscriptionPlans();
}

export async function listSubscriptionsForUser(
  userId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<readonly UserSubscriptionRecord[]> {
  const safeId = assertValidCommerceId(userId, 'userId');
  return repository.listUserSubscriptions(safeId);
}

export async function getSubscriptionUsage(
  userId: string,
  subscriptionId: string,
  periodKey: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<SubscriptionUsageLedgerRecord | null> {
  const safeUserId = assertValidCommerceId(userId, 'userId');
  const safeSubId = assertValidCommerceId(subscriptionId, 'subscriptionId');
  return repository.getSubscriptionUsageLedger(safeUserId, safeSubId, periodKey);
}

export async function listPayoutsForCreator(
  creatorUserId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<readonly CreatorPayoutRecord[]> {
  const safeId = assertValidCommerceId(creatorUserId, 'creatorUserId');
  return repository.listPayoutsByCreator(safeId);
}

export async function listBundlesForOwner(
  ownerUserId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<readonly CommerceBundleRecord[]> {
  const safeId = assertValidCommerceId(ownerUserId, 'ownerUserId');
  return repository.listBundlesByOwner(safeId);
}

export async function listCouponsForOwner(
  ownerUserId: string,
  repository: CommerceRepository = getActiveCommerceRepository(),
): Promise<readonly CouponRecord[]> {
  const safeId = assertValidCommerceId(ownerUserId, 'ownerUserId');
  return repository.listCouponsByOwner(safeId);
}

export const CommerceService = {
  createCommerceBundle,
  publishCommerceBundle,
  createCoupon,
  checkoutAndSettleOrder,
  issueOrderRefund,
  createSubscriptionPlan,
  activateUserSubscription,
  recordSubscriptionUsage,
  cancelUserSubscription,
  getCreatorBalanceSummary,
  settleCreatorPayout,
  runCommerceReconciliation,
  listOrdersForBuyer,
  listLedgerEntriesForOrder,
  getOrderById,
  listActiveSubscriptionPlans,
  listSubscriptionsForUser,
  getSubscriptionUsage,
  listPayoutsForCreator,
  listBundlesForOwner,
  listCouponsForOwner,
} as const;
