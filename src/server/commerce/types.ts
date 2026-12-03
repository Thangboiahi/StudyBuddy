import 'server-only';

export type PaymentGatewayProviderKind =
  | 'unconfigured'
  | 'stripe_adapter'
  | 'razorpay_adapter'
  | 'test_adapter';

export type CommerceOrderItemKind =
  | 'marketplace_listing'
  | 'bundle'
  | 'subscription_plan';

export type PurchaseOrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'disputed_chargeback';

export type FinancialLedgerEntryType =
  | 'purchase_settled'
  | 'refund_issued'
  | 'chargeback_recorded'
  | 'creator_share_accrued'
  | 'creator_share_reversed'
  | 'payout_scheduled'
  | 'payout_settled';

export interface CommerceBundleRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: 'personal' | 'institution';
  readonly ownerUserId: string;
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

export interface CouponRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string;
  readonly code: string;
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

export interface PurchaseOrderRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly idempotencyKey: string;
  readonly buyerUserId: string;
  readonly sellerUserId: string | null;
  readonly itemKind: CommerceOrderItemKind;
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
  readonly status: PurchaseOrderStatus;
  readonly gatewayProvider: PaymentGatewayProviderKind;
  readonly gatewayTransactionId: string | null;
  readonly grantedEntitlementIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FinancialLedgerEntry {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly entryType: FinancialLedgerEntryType;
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

export interface SubscriptionPlanRecord {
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

export interface UserSubscriptionRecord {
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

export interface SubscriptionUsageLedgerRecord {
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

export interface CreatorPayoutRecord {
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

export interface CreatorBalanceSummary {
  readonly creatorUserId: string;
  readonly currencyCode: string;
  readonly totalAccruedMinorUnits: number;
  readonly totalReversedMinorUnits: number;
  readonly totalSettledPayoutsMinorUnits: number;
  readonly availableForPayoutMinorUnits: number;
}

export interface CommerceReconciliationReport {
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

export interface CreateCommerceBundleInput {
  readonly ownerUserId: string;
  readonly workspaceScope?: 'personal' | 'institution';
  readonly tenantId?: string | null;
  readonly creatorProfileId: string;
  readonly title: string;
  readonly description: string;
  readonly listingIds: readonly string[];
  readonly priceMinorUnits: number;
  readonly currencyCode: string;
}

export interface CreateCouponInput {
  readonly ownerUserId: string;
  readonly code: string;
  readonly discountType: 'percentage' | 'fixed_minor_units';
  readonly discountValue: number;
  readonly currencyCode?: string | null;
  readonly applicableListingIds?: readonly string[] | null;
  readonly applicableBundleIds?: readonly string[] | null;
  readonly maxRedemptions?: number | null;
  readonly validFrom?: string;
  readonly validUntil: string;
}

export interface CheckoutOrderInput {
  readonly buyerUserId: string;
  readonly idempotencyKey: string;
  readonly itemKind: CommerceOrderItemKind;
  readonly listingId?: string | null;
  readonly bundleId?: string | null;
  readonly subscriptionPlanId?: string | null;
  readonly couponCode?: string | null;
  readonly paymentMethodNonce?: string | null;
  readonly platformFeeBps?: number;
}

export interface CheckoutOrderResult {
  readonly order: PurchaseOrderRecord;
  readonly alreadyProcessed: boolean;
}

export interface IssueOrderRefundInput {
  readonly orderId: string;
  readonly actorUserId: string;
  readonly refundAmountMinorUnits?: number | null;
  readonly reasonKind: 'refund' | 'chargeback';
  readonly note: string;
  readonly idempotencyKey: string;
}

export interface CreateSubscriptionPlanInput {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly billingInterval: 'monthly' | 'annual';
  readonly priceMinorUnits: number;
  readonly currencyCode: string;
  readonly includedListingIds?: readonly string[];
  readonly aiCreditMonthlyAllowance: number;
  readonly apiRequestMonthlyAllowance: number;
}

export interface ActivateUserSubscriptionInput {
  readonly userId: string;
  readonly planId: string;
  readonly idempotencyKey: string;
  readonly durationDays?: number;
}

export interface RecordSubscriptionUsageInput {
  readonly userId: string;
  readonly subscriptionId: string;
  readonly periodKey: string;
  readonly aiCreditsDelta?: number;
  readonly apiRequestsDelta?: number;
}

export interface SettleCreatorPayoutInput {
  readonly creatorUserId: string;
  readonly currencyCode: string;
  readonly amountMinorUnits: number;
  readonly idempotencyKey: string;
}

export interface CommerceRepository {
  isConfigured(): boolean;

  // Bundles
  saveBundle(bundle: CommerceBundleRecord): Promise<CommerceBundleRecord>;
  getBundleById(id: string): Promise<CommerceBundleRecord | null>;
  listBundlesByOwner(ownerUserId: string): Promise<readonly CommerceBundleRecord[]>;

  // Coupons
  saveCoupon(coupon: CouponRecord): Promise<CouponRecord>;
  getCouponById(id: string): Promise<CouponRecord | null>;
  getCouponByCode(code: string): Promise<CouponRecord | null>;
  listCouponsByOwner(ownerUserId: string): Promise<readonly CouponRecord[]>;

  // Orders
  saveOrder(order: PurchaseOrderRecord): Promise<PurchaseOrderRecord>;
  getOrderById(id: string): Promise<PurchaseOrderRecord | null>;
  getOrderByBuyerAndIdempotencyKey(
    buyerUserId: string,
    idempotencyKey: string,
  ): Promise<PurchaseOrderRecord | null>;
  listOrdersByBuyer(buyerUserId: string): Promise<readonly PurchaseOrderRecord[]>;
  listOrdersBySeller(sellerUserId: string): Promise<readonly PurchaseOrderRecord[]>;
  listAllOrders(currencyCode?: string): Promise<readonly PurchaseOrderRecord[]>;

  // Financial Ledger (Append-only)
  appendLedgerEntry(entry: FinancialLedgerEntry): Promise<FinancialLedgerEntry>;
  listLedgerEntriesByOrder(orderId: string): Promise<readonly FinancialLedgerEntry[]>;
  listLedgerEntriesByActor(actorUserId: string): Promise<readonly FinancialLedgerEntry[]>;
  listAllLedgerEntries(currencyCode?: string): Promise<readonly FinancialLedgerEntry[]>;

  // Subscription Plans & Subscriptions
  saveSubscriptionPlan(plan: SubscriptionPlanRecord): Promise<SubscriptionPlanRecord>;
  getSubscriptionPlanById(id: string): Promise<SubscriptionPlanRecord | null>;
  getSubscriptionPlanBySlug(slug: string): Promise<SubscriptionPlanRecord | null>;
  listActiveSubscriptionPlans(): Promise<readonly SubscriptionPlanRecord[]>;

  saveUserSubscription(sub: UserSubscriptionRecord): Promise<UserSubscriptionRecord>;
  getUserSubscriptionById(id: string): Promise<UserSubscriptionRecord | null>;
  getActiveUserSubscriptionByUserId(userId: string): Promise<UserSubscriptionRecord | null>;
  listUserSubscriptions(userId: string): Promise<readonly UserSubscriptionRecord[]>;

  saveSubscriptionUsageLedger(
    ledger: SubscriptionUsageLedgerRecord,
  ): Promise<SubscriptionUsageLedgerRecord>;
  getSubscriptionUsageLedger(
    userId: string,
    subscriptionId: string,
    periodKey: string,
  ): Promise<SubscriptionUsageLedgerRecord | null>;

  // Payouts
  savePayout(payout: CreatorPayoutRecord): Promise<CreatorPayoutRecord>;
  getPayoutById(id: string): Promise<CreatorPayoutRecord | null>;
  getPayoutByCreatorAndIdempotencyKey(
    creatorUserId: string,
    idempotencyKey: string,
  ): Promise<CreatorPayoutRecord | null>;
  listPayoutsByCreator(creatorUserId: string): Promise<readonly CreatorPayoutRecord[]>;
  listAllPayouts(currencyCode?: string): Promise<readonly CreatorPayoutRecord[]>;
}

export type CommerceErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'INVALID_COUPON'
  | 'PAYMENT_GATEWAY_NOT_CONFIGURED'
  | 'PAYMENT_FAILED'
  | 'ALREADY_PROCESSED'
  | 'INSUFFICIENT_PAYOUT_BALANCE'
  | 'USAGE_LIMIT_EXCEEDED'
  | 'PERSISTENCE_NOT_CONFIGURED';

export class CommerceRepositoryError extends Error {
  readonly code: CommerceErrorCode;

  constructor(code: CommerceErrorCode, message: string) {
    super(message);
    this.name = 'CommerceRepositoryError';
    this.code = code;
  }
}
