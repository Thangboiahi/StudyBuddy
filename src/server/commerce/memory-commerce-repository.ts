import 'server-only';
import {
  CommerceBundleRecord,
  CommerceRepository,
  CommerceRepositoryError,
  CouponRecord,
  CreatorPayoutRecord,
  FinancialLedgerEntry,
  PurchaseOrderRecord,
  SubscriptionPlanRecord,
  SubscriptionUsageLedgerRecord,
  UserSubscriptionRecord,
} from './types';

export function deepCloneCommerce<T>(value: T): T {
  return structuredClone(value);
}

export function assertValidCommerceId(id: string, fieldName: string): string {
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      `${fieldName} must be a non-empty string.`,
    );
  }
  const trimmed = id.trim();
  if (!/^[a-zA-Z0-9_\-.:]{1,128}$/.test(trimmed)) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      `${fieldName} contains invalid characters or exceeds 128 characters.`,
    );
  }
  return trimmed;
}

export function validateCommerceBundleRecord(bundle: CommerceBundleRecord): void {
  assertValidCommerceId(bundle.id, 'id');
  assertValidCommerceId(bundle.ownerUserId, 'ownerUserId');
  assertValidCommerceId(bundle.creatorProfileId, 'creatorProfileId');
  if (bundle.tenantId !== null) {
    assertValidCommerceId(bundle.tenantId, 'tenantId');
  }
  if (!bundle.title || bundle.title.trim().length === 0 || bundle.title.length > 200) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle title must be between 1 and 200 characters.',
    );
  }
  if (!Array.isArray(bundle.listingIds) || bundle.listingIds.length === 0) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle must include at least one listingId.',
    );
  }
  if (
    typeof bundle.priceMinorUnits !== 'number' ||
    !Number.isInteger(bundle.priceMinorUnits) ||
    bundle.priceMinorUnits <= 0
  ) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle priceMinorUnits must be a positive integer.',
    );
  }
  if (!/^[A-Z]{3}$/.test(bundle.currencyCode)) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Bundle currencyCode must be a 3-letter uppercase ISO code.',
    );
  }
}

export function validateCouponRecord(coupon: CouponRecord): void {
  assertValidCommerceId(coupon.id, 'id');
  assertValidCommerceId(coupon.ownerUserId, 'ownerUserId');
  if (!coupon.code || !/^[A-Z0-9_\-]{3,32}$/.test(coupon.code)) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Coupon code must be 3-32 uppercase alphanumeric characters (hyphens and underscores allowed).',
    );
  }
  if (coupon.discountType !== 'percentage' && coupon.discountType !== 'fixed_minor_units') {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Invalid coupon discountType.');
  }
  if (
    typeof coupon.discountValue !== 'number' ||
    !Number.isInteger(coupon.discountValue) ||
    coupon.discountValue <= 0
  ) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Coupon discountValue must be a positive integer.',
    );
  }
  if (coupon.discountType === 'percentage' && coupon.discountValue > 100) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Percentage discount cannot exceed 100%.',
    );
  }
  if (coupon.currencyCode !== null && !/^[A-Z]{3}$/.test(coupon.currencyCode)) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Coupon currencyCode must be a 3-letter uppercase ISO code or null.',
    );
  }
}

export function validatePurchaseOrderRecord(order: PurchaseOrderRecord): void {
  assertValidCommerceId(order.id, 'id');
  assertValidCommerceId(order.idempotencyKey, 'idempotencyKey');
  assertValidCommerceId(order.buyerUserId, 'buyerUserId');
  if (order.sellerUserId !== null) {
    assertValidCommerceId(order.sellerUserId, 'sellerUserId');
  }
  if (!/^[A-Z]{3}$/.test(order.currencyCode)) {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Invalid order currencyCode.');
  }
  if (order.netAmountMinorUnits < 0) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'netAmountMinorUnits cannot be negative.',
    );
  }
}

export function validateFinancialLedgerEntry(entry: FinancialLedgerEntry): void {
  assertValidCommerceId(entry.id, 'id');
  assertValidCommerceId(entry.idempotencyKey, 'idempotencyKey');
  assertValidCommerceId(entry.actorUserId, 'actorUserId');
  if (entry.counterpartyUserId !== null) {
    assertValidCommerceId(entry.counterpartyUserId, 'counterpartyUserId');
  }
  if (!/^[A-Z]{3}$/.test(entry.currencyCode)) {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Invalid ledger currencyCode.');
  }
  if (
    typeof entry.amountMinorUnits !== 'number' ||
    !Number.isInteger(entry.amountMinorUnits) ||
    entry.amountMinorUnits < 0
  ) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Ledger amountMinorUnits must be a non-negative integer.',
    );
  }
}

export function validateSubscriptionPlanRecord(plan: SubscriptionPlanRecord): void {
  assertValidCommerceId(plan.id, 'id');
  if (!plan.slug || !/^[a-z0-9_\-]{2,64}$/.test(plan.slug)) {
    throw new CommerceRepositoryError('VALIDATION_ERROR', 'Invalid subscription plan slug.');
  }
  if (plan.billingInterval !== 'monthly' && plan.billingInterval !== 'annual') {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid subscription billingInterval.',
    );
  }
  if (
    typeof plan.priceMinorUnits !== 'number' ||
    !Number.isInteger(plan.priceMinorUnits) ||
    plan.priceMinorUnits < 0
  ) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Subscription priceMinorUnits must be non-negative integer.',
    );
  }
}

export function validateCreatorPayoutRecord(payout: CreatorPayoutRecord): void {
  assertValidCommerceId(payout.id, 'id');
  assertValidCommerceId(payout.idempotencyKey, 'idempotencyKey');
  assertValidCommerceId(payout.creatorUserId, 'creatorUserId');
  if (
    typeof payout.netPayoutMinorUnits !== 'number' ||
    !Number.isInteger(payout.netPayoutMinorUnits) ||
    payout.netPayoutMinorUnits <= 0
  ) {
    throw new CommerceRepositoryError(
      'VALIDATION_ERROR',
      'Payout netPayoutMinorUnits must be positive integer.',
    );
  }
}

export class MemoryCommerceRepository implements CommerceRepository {
  private bundles = new Map<string, CommerceBundleRecord>();
  private coupons = new Map<string, CouponRecord>();
  private orders = new Map<string, PurchaseOrderRecord>();
  private ledger: FinancialLedgerEntry[] = [];
  private subscriptionPlans = new Map<string, SubscriptionPlanRecord>();
  private userSubscriptions = new Map<string, UserSubscriptionRecord>();
  private usageLedgers = new Map<string, SubscriptionUsageLedgerRecord>();
  private payouts = new Map<string, CreatorPayoutRecord>();

  isConfigured(): boolean {
    return true;
  }

  clearForTesting(): void {
    this.bundles.clear();
    this.coupons.clear();
    this.orders.clear();
    this.ledger = [];
    this.subscriptionPlans.clear();
    this.userSubscriptions.clear();
    this.usageLedgers.clear();
    this.payouts.clear();
  }

  // Bundles
  async saveBundle(bundle: CommerceBundleRecord): Promise<CommerceBundleRecord> {
    validateCommerceBundleRecord(bundle);
    const cloned = deepCloneCommerce(bundle);
    this.bundles.set(cloned.id, cloned);
    return deepCloneCommerce(cloned);
  }

  async getBundleById(id: string): Promise<CommerceBundleRecord | null> {
    const item = this.bundles.get(id);
    return item ? deepCloneCommerce(item) : null;
  }

  async listBundlesByOwner(ownerUserId: string): Promise<readonly CommerceBundleRecord[]> {
    const list: CommerceBundleRecord[] = [];
    for (const b of this.bundles.values()) {
      if (b.ownerUserId === ownerUserId) {
        list.push(deepCloneCommerce(b));
      }
    }
    return list;
  }

  // Coupons
  async saveCoupon(coupon: CouponRecord): Promise<CouponRecord> {
    validateCouponRecord(coupon);
    const cloned = deepCloneCommerce(coupon);
    this.coupons.set(cloned.id, cloned);
    return deepCloneCommerce(cloned);
  }

  async getCouponById(id: string): Promise<CouponRecord | null> {
    const item = this.coupons.get(id);
    return item ? deepCloneCommerce(item) : null;
  }

  async getCouponByCode(code: string): Promise<CouponRecord | null> {
    const normalized = code.trim().toUpperCase();
    for (const c of this.coupons.values()) {
      if (c.code.toUpperCase() === normalized) {
        return deepCloneCommerce(c);
      }
    }
    return null;
  }

  async listCouponsByOwner(ownerUserId: string): Promise<readonly CouponRecord[]> {
    const list: CouponRecord[] = [];
    for (const c of this.coupons.values()) {
      if (c.ownerUserId === ownerUserId) {
        list.push(deepCloneCommerce(c));
      }
    }
    return list;
  }

  // Orders
  async saveOrder(order: PurchaseOrderRecord): Promise<PurchaseOrderRecord> {
    validatePurchaseOrderRecord(order);
    const cloned = deepCloneCommerce(order);
    this.orders.set(cloned.id, cloned);
    return deepCloneCommerce(cloned);
  }

  async getOrderById(id: string): Promise<PurchaseOrderRecord | null> {
    const item = this.orders.get(id);
    return item ? deepCloneCommerce(item) : null;
  }

  async getOrderByBuyerAndIdempotencyKey(
    buyerUserId: string,
    idempotencyKey: string,
  ): Promise<PurchaseOrderRecord | null> {
    for (const o of this.orders.values()) {
      if (o.buyerUserId === buyerUserId && o.idempotencyKey === idempotencyKey) {
        return deepCloneCommerce(o);
      }
    }
    return null;
  }

  async listOrdersByBuyer(buyerUserId: string): Promise<readonly PurchaseOrderRecord[]> {
    const list: PurchaseOrderRecord[] = [];
    for (const o of this.orders.values()) {
      if (o.buyerUserId === buyerUserId) {
        list.push(deepCloneCommerce(o));
      }
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listOrdersBySeller(sellerUserId: string): Promise<readonly PurchaseOrderRecord[]> {
    const list: PurchaseOrderRecord[] = [];
    for (const o of this.orders.values()) {
      if (o.sellerUserId === sellerUserId) {
        list.push(deepCloneCommerce(o));
      }
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listAllOrders(currencyCode?: string): Promise<readonly PurchaseOrderRecord[]> {
    const list: PurchaseOrderRecord[] = [];
    for (const o of this.orders.values()) {
      if (!currencyCode || o.currencyCode === currencyCode) {
        list.push(deepCloneCommerce(o));
      }
    }
    return list;
  }

  // Financial Ledger (Append-only)
  async appendLedgerEntry(entry: FinancialLedgerEntry): Promise<FinancialLedgerEntry> {
    validateFinancialLedgerEntry(entry);
    // Enforce idempotency on ledger entries
    const existing = this.ledger.find(
      (e) => e.idempotencyKey === entry.idempotencyKey && e.entryType === entry.entryType,
    );
    if (existing) {
      return deepCloneCommerce(existing);
    }
    const cloned = deepCloneCommerce(entry);
    this.ledger.push(cloned);
    return deepCloneCommerce(cloned);
  }

  async listLedgerEntriesByOrder(orderId: string): Promise<readonly FinancialLedgerEntry[]> {
    return this.ledger
      .filter((e) => e.orderId === orderId)
      .map((e) => deepCloneCommerce(e));
  }

  async listLedgerEntriesByActor(actorUserId: string): Promise<readonly FinancialLedgerEntry[]> {
    return this.ledger
      .filter((e) => e.actorUserId === actorUserId || e.counterpartyUserId === actorUserId)
      .map((e) => deepCloneCommerce(e));
  }

  async listAllLedgerEntries(currencyCode?: string): Promise<readonly FinancialLedgerEntry[]> {
    return this.ledger
      .filter((e) => !currencyCode || e.currencyCode === currencyCode)
      .map((e) => deepCloneCommerce(e));
  }

  // Subscription Plans & Subscriptions
  async saveSubscriptionPlan(plan: SubscriptionPlanRecord): Promise<SubscriptionPlanRecord> {
    validateSubscriptionPlanRecord(plan);
    const cloned = deepCloneCommerce(plan);
    this.subscriptionPlans.set(cloned.id, cloned);
    return deepCloneCommerce(cloned);
  }

  async getSubscriptionPlanById(id: string): Promise<SubscriptionPlanRecord | null> {
    const item = this.subscriptionPlans.get(id);
    return item ? deepCloneCommerce(item) : null;
  }

  async getSubscriptionPlanBySlug(slug: string): Promise<SubscriptionPlanRecord | null> {
    for (const p of this.subscriptionPlans.values()) {
      if (p.slug === slug) {
        return deepCloneCommerce(p);
      }
    }
    return null;
  }

  async listActiveSubscriptionPlans(): Promise<readonly SubscriptionPlanRecord[]> {
    const list: SubscriptionPlanRecord[] = [];
    for (const p of this.subscriptionPlans.values()) {
      if (p.active) {
        list.push(deepCloneCommerce(p));
      }
    }
    return list;
  }

  async saveUserSubscription(sub: UserSubscriptionRecord): Promise<UserSubscriptionRecord> {
    assertValidCommerceId(sub.id, 'id');
    assertValidCommerceId(sub.userId, 'userId');
    assertValidCommerceId(sub.planId, 'planId');
    const cloned = deepCloneCommerce(sub);
    this.userSubscriptions.set(cloned.id, cloned);
    return deepCloneCommerce(cloned);
  }

  async getUserSubscriptionById(id: string): Promise<UserSubscriptionRecord | null> {
    const item = this.userSubscriptions.get(id);
    return item ? deepCloneCommerce(item) : null;
  }

  async getActiveUserSubscriptionByUserId(userId: string): Promise<UserSubscriptionRecord | null> {
    const now = new Date().toISOString();
    for (const s of this.userSubscriptions.values()) {
      if (s.userId === userId && s.status === 'active' && s.currentPeriodEndAt > now) {
        return deepCloneCommerce(s);
      }
    }
    return null;
  }

  async listUserSubscriptions(userId: string): Promise<readonly UserSubscriptionRecord[]> {
    const list: UserSubscriptionRecord[] = [];
    for (const s of this.userSubscriptions.values()) {
      if (s.userId === userId) {
        list.push(deepCloneCommerce(s));
      }
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveSubscriptionUsageLedger(
    ledger: SubscriptionUsageLedgerRecord,
  ): Promise<SubscriptionUsageLedgerRecord> {
    assertValidCommerceId(ledger.id, 'id');
    assertValidCommerceId(ledger.userId, 'userId');
    assertValidCommerceId(ledger.subscriptionId, 'subscriptionId');
    const key = `${ledger.userId}::${ledger.subscriptionId}::${ledger.periodKey}`;
    const cloned = deepCloneCommerce(ledger);
    this.usageLedgers.set(key, cloned);
    return deepCloneCommerce(cloned);
  }

  async getSubscriptionUsageLedger(
    userId: string,
    subscriptionId: string,
    periodKey: string,
  ): Promise<SubscriptionUsageLedgerRecord | null> {
    const key = `${userId}::${subscriptionId}::${periodKey}`;
    const item = this.usageLedgers.get(key);
    return item ? deepCloneCommerce(item) : null;
  }

  // Payouts
  async savePayout(payout: CreatorPayoutRecord): Promise<CreatorPayoutRecord> {
    validateCreatorPayoutRecord(payout);
    const cloned = deepCloneCommerce(payout);
    this.payouts.set(cloned.id, cloned);
    return deepCloneCommerce(cloned);
  }

  async getPayoutById(id: string): Promise<CreatorPayoutRecord | null> {
    const item = this.payouts.get(id);
    return item ? deepCloneCommerce(item) : null;
  }

  async getPayoutByCreatorAndIdempotencyKey(
    creatorUserId: string,
    idempotencyKey: string,
  ): Promise<CreatorPayoutRecord | null> {
    for (const p of this.payouts.values()) {
      if (p.creatorUserId === creatorUserId && p.idempotencyKey === idempotencyKey) {
        return deepCloneCommerce(p);
      }
    }
    return null;
  }

  async listPayoutsByCreator(creatorUserId: string): Promise<readonly CreatorPayoutRecord[]> {
    const list: CreatorPayoutRecord[] = [];
    for (const p of this.payouts.values()) {
      if (p.creatorUserId === creatorUserId) {
        list.push(deepCloneCommerce(p));
      }
    }
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listAllPayouts(currencyCode?: string): Promise<readonly CreatorPayoutRecord[]> {
    const list: CreatorPayoutRecord[] = [];
    for (const p of this.payouts.values()) {
      if (!currencyCode || p.currencyCode === currencyCode) {
        list.push(deepCloneCommerce(p));
      }
    }
    return list;
  }
}
