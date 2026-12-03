import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
import {
  deepCloneCommerce,
  validateCommerceBundleRecord,
  validateCouponRecord,
  validateCreatorPayoutRecord,
  validateFinancialLedgerEntry,
  validatePurchaseOrderRecord,
  validateSubscriptionPlanRecord,
} from './memory-commerce-repository';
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

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function getOrInitAdminApp(): App | null {
  const config = getFirebaseAdminConfig();
  if (!config) {
    return null;
  }
  const existing = getApps().find((a) => a.name === FIREBASE_ADMIN_APP_NAME);
  if (existing) {
    return existing;
  }
  return initializeApp(
    {
      credential: cert({
        projectId: config.projectId,
        clientEmail: config.clientEmail,
        privateKey: config.privateKey,
      }),
    },
    FIREBASE_ADMIN_APP_NAME,
  );
}

function getFirestoreDb(): Firestore | null {
  const app = getOrInitAdminApp();
  if (!app) {
    return null;
  }
  return getFirestore(app);
}

export class FirestoreCommerceRepository implements CommerceRepository {
  private db: Firestore | null = null;

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private assertDb(): Firestore {
    if (!this.db) {
      this.db = getFirestoreDb();
    }
    if (!this.db) {
      throw new CommerceRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore commerce persistence is not configured.',
      );
    }
    return this.db;
  }

  // Bundles
  async saveBundle(bundle: CommerceBundleRecord): Promise<CommerceBundleRecord> {
    const db = this.assertDb();
    validateCommerceBundleRecord(bundle);
    const cloned = deepCloneCommerce(bundle);
    await db.collection('commerceBundles').doc(cloned.id).set(cloned, { merge: true });
    return deepCloneCommerce(cloned);
  }

  async getBundleById(id: string): Promise<CommerceBundleRecord | null> {
    const db = this.assertDb();
    const snap = await db.collection('commerceBundles').doc(id).get();
    if (!snap.exists) return null;
    return snap.data() as CommerceBundleRecord;
  }

  async listBundlesByOwner(ownerUserId: string): Promise<readonly CommerceBundleRecord[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('commerceBundles')
      .where('ownerUserId', '==', ownerUserId)
      .get();
    return snap.docs.map((d) => d.data() as CommerceBundleRecord);
  }

  // Coupons
  async saveCoupon(coupon: CouponRecord): Promise<CouponRecord> {
    const db = this.assertDb();
    validateCouponRecord(coupon);
    const cloned = deepCloneCommerce(coupon);
    await db.collection('commerceCoupons').doc(cloned.id).set(cloned, { merge: true });
    return deepCloneCommerce(cloned);
  }

  async getCouponById(id: string): Promise<CouponRecord | null> {
    const db = this.assertDb();
    const snap = await db.collection('commerceCoupons').doc(id).get();
    if (!snap.exists) return null;
    return snap.data() as CouponRecord;
  }

  async getCouponByCode(code: string): Promise<CouponRecord | null> {
    const db = this.assertDb();
    const normalized = code.trim().toUpperCase();
    const snap = await db
      .collection('commerceCoupons')
      .where('code', '==', normalized)
      .limit(1)
      .get();
    if (snap.empty || !snap.docs[0]) return null;
    return snap.docs[0].data() as CouponRecord;
  }

  async listCouponsByOwner(ownerUserId: string): Promise<readonly CouponRecord[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('commerceCoupons')
      .where('ownerUserId', '==', ownerUserId)
      .get();
    return snap.docs.map((d) => d.data() as CouponRecord);
  }

  // Orders
  async saveOrder(order: PurchaseOrderRecord): Promise<PurchaseOrderRecord> {
    const db = this.assertDb();
    validatePurchaseOrderRecord(order);
    const cloned = deepCloneCommerce(order);
    await db.collection('purchaseOrders').doc(cloned.id).set(cloned, { merge: true });
    return deepCloneCommerce(cloned);
  }

  async getOrderById(id: string): Promise<PurchaseOrderRecord | null> {
    const db = this.assertDb();
    const snap = await db.collection('purchaseOrders').doc(id).get();
    if (!snap.exists) return null;
    return snap.data() as PurchaseOrderRecord;
  }

  async getOrderByBuyerAndIdempotencyKey(
    buyerUserId: string,
    idempotencyKey: string,
  ): Promise<PurchaseOrderRecord | null> {
    const db = this.assertDb();
    const snap = await db
      .collection('purchaseOrders')
      .where('buyerUserId', '==', buyerUserId)
      .where('idempotencyKey', '==', idempotencyKey)
      .limit(1)
      .get();
    if (snap.empty || !snap.docs[0]) return null;
    return snap.docs[0].data() as PurchaseOrderRecord;
  }

  async listOrdersByBuyer(buyerUserId: string): Promise<readonly PurchaseOrderRecord[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('purchaseOrders')
      .where('buyerUserId', '==', buyerUserId)
      .get();
    const orders = snap.docs.map((d) => d.data() as PurchaseOrderRecord);
    return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listOrdersBySeller(sellerUserId: string): Promise<readonly PurchaseOrderRecord[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('purchaseOrders')
      .where('sellerUserId', '==', sellerUserId)
      .get();
    const orders = snap.docs.map((d) => d.data() as PurchaseOrderRecord);
    return orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listAllOrders(currencyCode?: string): Promise<readonly PurchaseOrderRecord[]> {
    const db = this.assertDb();
    let query = db.collection('purchaseOrders') as FirebaseFirestore.Query;
    if (currencyCode) {
      query = query.where('currencyCode', '==', currencyCode);
    }
    const snap = await query.get();
    return snap.docs.map((d) => d.data() as PurchaseOrderRecord);
  }

  // Financial Ledger (Append-only)
  async appendLedgerEntry(entry: FinancialLedgerEntry): Promise<FinancialLedgerEntry> {
    const db = this.assertDb();
    validateFinancialLedgerEntry(entry);
    const existing = await db
      .collection('financialLedgerEntries')
      .where('idempotencyKey', '==', entry.idempotencyKey)
      .where('entryType', '==', entry.entryType)
      .limit(1)
      .get();
    if (!existing.empty && existing.docs[0]) {
      return existing.docs[0].data() as FinancialLedgerEntry;
    }
    const cloned = deepCloneCommerce(entry);
    await db.collection('financialLedgerEntries').doc(cloned.id).set(cloned);
    return deepCloneCommerce(cloned);
  }

  async listLedgerEntriesByOrder(orderId: string): Promise<readonly FinancialLedgerEntry[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('financialLedgerEntries')
      .where('orderId', '==', orderId)
      .get();
    return snap.docs.map((d) => d.data() as FinancialLedgerEntry);
  }

  async listLedgerEntriesByActor(actorUserId: string): Promise<readonly FinancialLedgerEntry[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('financialLedgerEntries')
      .where('actorUserId', '==', actorUserId)
      .get();
    return snap.docs.map((d) => d.data() as FinancialLedgerEntry);
  }

  async listAllLedgerEntries(currencyCode?: string): Promise<readonly FinancialLedgerEntry[]> {
    const db = this.assertDb();
    let query = db.collection('financialLedgerEntries') as FirebaseFirestore.Query;
    if (currencyCode) {
      query = query.where('currencyCode', '==', currencyCode);
    }
    const snap = await query.get();
    return snap.docs.map((d) => d.data() as FinancialLedgerEntry);
  }

  // Subscription Plans & Subscriptions
  async saveSubscriptionPlan(plan: SubscriptionPlanRecord): Promise<SubscriptionPlanRecord> {
    const db = this.assertDb();
    validateSubscriptionPlanRecord(plan);
    const cloned = deepCloneCommerce(plan);
    await db.collection('subscriptionPlans').doc(cloned.id).set(cloned, { merge: true });
    return deepCloneCommerce(cloned);
  }

  async getSubscriptionPlanById(id: string): Promise<SubscriptionPlanRecord | null> {
    const db = this.assertDb();
    const snap = await db.collection('subscriptionPlans').doc(id).get();
    if (!snap.exists) return null;
    return snap.data() as SubscriptionPlanRecord;
  }

  async getSubscriptionPlanBySlug(slug: string): Promise<SubscriptionPlanRecord | null> {
    const db = this.assertDb();
    const snap = await db
      .collection('subscriptionPlans')
      .where('slug', '==', slug)
      .limit(1)
      .get();
    if (snap.empty || !snap.docs[0]) return null;
    return snap.docs[0].data() as SubscriptionPlanRecord;
  }

  async listActiveSubscriptionPlans(): Promise<readonly SubscriptionPlanRecord[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('subscriptionPlans')
      .where('active', '==', true)
      .get();
    return snap.docs.map((d) => d.data() as SubscriptionPlanRecord);
  }

  async saveUserSubscription(sub: UserSubscriptionRecord): Promise<UserSubscriptionRecord> {
    const db = this.assertDb();
    const cloned = deepCloneCommerce(sub);
    await db.collection('userSubscriptions').doc(cloned.id).set(cloned, { merge: true });
    return deepCloneCommerce(cloned);
  }

  async getUserSubscriptionById(id: string): Promise<UserSubscriptionRecord | null> {
    const db = this.assertDb();
    const snap = await db.collection('userSubscriptions').doc(id).get();
    if (!snap.exists) return null;
    return snap.data() as UserSubscriptionRecord;
  }

  async getActiveUserSubscriptionByUserId(userId: string): Promise<UserSubscriptionRecord | null> {
    const db = this.assertDb();
    const snap = await db
      .collection('userSubscriptions')
      .where('userId', '==', userId)
      .where('status', '==', 'active')
      .get();
    const now = new Date().toISOString();
    const active = snap.docs
      .map((d) => d.data() as UserSubscriptionRecord)
      .find((s) => s.currentPeriodEndAt > now);
    return active ?? null;
  }

  async listUserSubscriptions(userId: string): Promise<readonly UserSubscriptionRecord[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('userSubscriptions')
      .where('userId', '==', userId)
      .get();
    return snap.docs
      .map((d) => d.data() as UserSubscriptionRecord)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveSubscriptionUsageLedger(
    ledger: SubscriptionUsageLedgerRecord,
  ): Promise<SubscriptionUsageLedgerRecord> {
    const db = this.assertDb();
    const key = `${ledger.userId}__${ledger.subscriptionId}__${ledger.periodKey}`;
    const cloned = deepCloneCommerce(ledger);
    await db.collection('subscriptionUsageLedgers').doc(key).set(cloned, { merge: true });
    return deepCloneCommerce(cloned);
  }

  async getSubscriptionUsageLedger(
    userId: string,
    subscriptionId: string,
    periodKey: string,
  ): Promise<SubscriptionUsageLedgerRecord | null> {
    const db = this.assertDb();
    const key = `${userId}__${subscriptionId}__${periodKey}`;
    const snap = await db.collection('subscriptionUsageLedgers').doc(key).get();
    if (!snap.exists) return null;
    return snap.data() as SubscriptionUsageLedgerRecord;
  }

  // Payouts
  async savePayout(payout: CreatorPayoutRecord): Promise<CreatorPayoutRecord> {
    const db = this.assertDb();
    validateCreatorPayoutRecord(payout);
    const cloned = deepCloneCommerce(payout);
    await db.collection('creatorPayouts').doc(cloned.id).set(cloned, { merge: true });
    return deepCloneCommerce(cloned);
  }

  async getPayoutById(id: string): Promise<CreatorPayoutRecord | null> {
    const db = this.assertDb();
    const snap = await db.collection('creatorPayouts').doc(id).get();
    if (!snap.exists) return null;
    return snap.data() as CreatorPayoutRecord;
  }

  async getPayoutByCreatorAndIdempotencyKey(
    creatorUserId: string,
    idempotencyKey: string,
  ): Promise<CreatorPayoutRecord | null> {
    const db = this.assertDb();
    const snap = await db
      .collection('creatorPayouts')
      .where('creatorUserId', '==', creatorUserId)
      .where('idempotencyKey', '==', idempotencyKey)
      .limit(1)
      .get();
    if (snap.empty || !snap.docs[0]) return null;
    return snap.docs[0].data() as CreatorPayoutRecord;
  }

  async listPayoutsByCreator(creatorUserId: string): Promise<readonly CreatorPayoutRecord[]> {
    const db = this.assertDb();
    const snap = await db
      .collection('creatorPayouts')
      .where('creatorUserId', '==', creatorUserId)
      .get();
    const payouts = snap.docs.map((d) => d.data() as CreatorPayoutRecord);
    return payouts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listAllPayouts(currencyCode?: string): Promise<readonly CreatorPayoutRecord[]> {
    const db = this.assertDb();
    let query = db.collection('creatorPayouts') as FirebaseFirestore.Query;
    if (currencyCode) {
      query = query.where('currencyCode', '==', currencyCode);
    }
    const snap = await query.get();
    return snap.docs.map((d) => d.data() as CreatorPayoutRecord);
  }
}
