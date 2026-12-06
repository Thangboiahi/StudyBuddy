export type CommerceItemKindClient =
  | 'marketplace_listing'
  | 'bundle'
  | 'subscription_plan';

export type PurchaseOrderStatusClient =
  | 'pending_payment'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'disputed_chargeback';

export type FinancialLedgerEntryTypeClient =
  | 'purchase_settled'
  | 'refund_issued'
  | 'chargeback_recorded'
  | 'creator_share_accrued'
  | 'creator_share_reversed'
  | 'payout_scheduled'
  | 'payout_settled';

export interface PurchaseOrderClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly idempotencyKey: string;
  readonly buyerUserId: string;
  readonly sellerUserId: string | null;
  readonly itemKind: CommerceItemKindClient;
  readonly listingId: string | null;
  readonly bundleId: string | null;
  readonly subscriptionPlanId: string | null;
  readonly currencyCode: string;
  readonly serverListPriceMinorUnits: number;
  readonly couponId: string | null;
  readonly couponCode: string | null;
  readonly discountMinorUnits: number;
  readonly netAmountMinorUnits: number;
  readonly refundedMinorUnits: number;
  readonly platformFeeBps: number;
  readonly platformFeeMinorUnits: number;
  readonly creatorNetShareMinorUnits: number;
  readonly status: PurchaseOrderStatusClient;
  readonly gatewayProvider: string;
  readonly gatewayTransactionId: string | null;
  readonly grantedEntitlementIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FinancialLedgerEntryClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly entryType: FinancialLedgerEntryTypeClient;
  readonly orderId: string | null;
  readonly payoutId: string | null;
  readonly actorUserId: string;
  readonly counterpartyUserId: string | null;
  readonly currencyCode: string;
  readonly amountMinorUnits: number;
  readonly idempotencyKey: string;
  readonly note: string;
  readonly recordedAt: string;
}

export interface CommerceBundleClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string;
  readonly workspaceScope: 'personal' | 'institution';
  readonly tenantId: string | null;
  readonly creatorProfileId: string;
  readonly title: string;
  readonly description: string;
  readonly listingIds: readonly string[];
  readonly priceMinorUnits: number;
  readonly currencyCode: string;
  readonly status: 'draft' | 'published' | 'archived';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CouponClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly code: string;
  readonly ownerUserId: string;
  readonly discountType: 'percentage' | 'fixed_minor_units';
  readonly discountValue: number;
  readonly currencyCode: string | null;
  readonly applicableListingIds: readonly string[] | null;
  readonly applicableBundleIds: readonly string[] | null;
  readonly maxRedemptions: number | null;
  readonly redeemedCount: number;
  readonly validFrom: string;
  readonly validUntil: string;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SubscriptionPlanClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly billingInterval: 'monthly' | 'annual';
  readonly priceMinorUnits: number;
  readonly currencyCode: string;
  readonly includedListingIds: readonly string[];
  readonly aiCreditMonthlyAllowance: number;
  readonly apiRequestMonthlyAllowance: number;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UserSubscriptionClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly userId: string;
  readonly planId: string;
  readonly status: 'active' | 'past_due' | 'cancelled' | 'expired';
  readonly currentPeriodStartAt: string;
  readonly currentPeriodEndAt: string;
  readonly cancelAtPeriodEnd: boolean;
  readonly grantedEntitlementIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SubscriptionUsageLedgerClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly userId: string;
  readonly subscriptionId: string;
  readonly periodKey: string;
  readonly aiCreditsConsumed: number;
  readonly aiCreditsLimit: number;
  readonly apiRequestsConsumed: number;
  readonly apiRequestsLimit: number;
  readonly updatedAt: string;
}

export interface CreatorPayoutClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly idempotencyKey: string;
  readonly creatorUserId: string;
  readonly currencyCode: string;
  readonly grossSalesMinorUnits: number;
  readonly platformFeeMinorUnits: number;
  readonly refundReversalsMinorUnits: number;
  readonly netPayoutMinorUnits: number;
  readonly status: 'scheduled' | 'settled' | 'failed';
  readonly settledAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreatorBalanceSummaryClient {
  readonly creatorUserId: string;
  readonly currencyCode: string;
  readonly totalAccruedMinorUnits: number;
  readonly totalReversedMinorUnits: number;
  readonly totalSettledPayoutsMinorUnits: number;
  readonly availableForPayoutMinorUnits: number;
}

export interface CommerceReconciliationReportClient {
  readonly generatedAt: string;
  readonly currencyCode: string;
  readonly totalPaidOrdersNetMinorUnits: number;
  readonly totalOrdersRefundedMinorUnits: number;
  readonly ledgerPurchaseSettledMinorUnits: number;
  readonly ledgerRefundsAndChargebacksMinorUnits: number;
  readonly ledgerCreatorAccruedMinorUnits: number;
  readonly ledgerCreatorReversedMinorUnits: number;
  readonly ledgerPayoutsSettledMinorUnits: number;
  readonly discrepancyMinorUnits: number;
  readonly balanced: boolean;
}

export function formatMinorUnitsToPrice(
  minorUnits: number,
  currencyCode = 'USD',
): string {
  const amount = (minorUnits / 100).toFixed(2);
  const code = currencyCode.toUpperCase();
  if (code === 'USD') return `$${amount}`;
  if (code === 'INR') return `₹${amount}`;
  if (code === 'EUR') return `€${amount}`;
  if (code === 'GBP') return `£${amount}`;
  return `${code} ${amount}`;
}

export function formatOrderStatusLabel(status: PurchaseOrderStatusClient): string {
  switch (status) {
    case 'paid':
      return 'Paid';
    case 'pending_payment':
      return 'Pending Payment';
    case 'refunded':
      return 'Refunded';
    case 'partially_refunded':
      return 'Partially Refunded';
    case 'disputed_chargeback':
      return 'Disputed / Chargeback';
    case 'failed':
      return 'Failed';
  }
}

export function formatLedgerEntryTypeLabel(
  type: FinancialLedgerEntryTypeClient,
): string {
  switch (type) {
    case 'purchase_settled':
      return 'Purchase Settled';
    case 'refund_issued':
      return 'Refund Issued';
    case 'chargeback_recorded':
      return 'Chargeback Recorded';
    case 'creator_share_accrued':
      return 'Creator Share Accrued';
    case 'creator_share_reversed':
      return 'Creator Share Reversed';
    case 'payout_scheduled':
      return 'Payout Scheduled';
    case 'payout_settled':
      return 'Payout Settled';
  }
}

export function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function formatUtcDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().slice(0, 10);
}
