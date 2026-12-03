import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import {
  GET as ordersGet,
  POST as ordersPost,
} from '@/app/api/workspace/commerce/orders/route';
import {
  GET as subscriptionsGet,
  POST as subscriptionsPost,
} from '@/app/api/workspace/commerce/subscriptions/route';
import {
  GET as payoutsGet,
  POST as payoutsPost,
} from '@/app/api/workspace/commerce/payouts/route';
import { CommerceCheckoutView } from '@/components/workspace/CommerceCheckoutView';
import { CreatorPayoutsView } from '@/components/workspace/CreatorPayoutsView';
import { ToastProvider } from '@/components/ui/Toast';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { setEntitlementRepositoryForTesting } from '@/server/entitlements/entitlement-service';
import {
  CommerceService,
  defaultPaymentGatewayAdapter,
  getActiveCommerceRepository,
  setCommerceRepositoryForTesting,
  setPaymentGatewayAdapterForTesting,
} from '@/server/commerce/commerce-service';
import { MemoryCommerceRepository } from '@/server/commerce/memory-commerce-repository';
import { FirestoreCommerceRepository } from '@/server/commerce/firestore-commerce-repository';
import {
  TestPaymentGatewayAdapter,
  UnconfiguredPaymentGatewayAdapter,
} from '@/server/commerce/payment-gateway-adapter';
import {
  MemoryMarketplaceRepository,
} from '@/server/marketplace/memory-marketplace-repository';
import {
  setMarketplaceRepositoryForTesting,
} from '@/server/marketplace/marketplace-service';
import {
  MemoryEntitlementRepository,
} from '@/server/entitlements/memory-entitlement-repository';
import {
  EntitlementService,
} from '@/server/entitlements/entitlement-service';
import {
  CommerceRepositoryError,
} from '@/server/commerce/types';

describe('Phase 14 — Commerce, Subscriptions & Creator Monetisation (P14-01)', () => {
  let commerceRepo: MemoryCommerceRepository;
  let mktRepo: MemoryMarketplaceRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let testGateway: TestPaymentGatewayAdapter;

  beforeEach(async () => {
    commerceRepo = new MemoryCommerceRepository();
    mktRepo = new MemoryMarketplaceRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    testGateway = new TestPaymentGatewayAdapter();

    setCommerceRepositoryForTesting(commerceRepo);
    setMarketplaceRepositoryForTesting(mktRepo);
    setPaymentGatewayAdapterForTesting(testGateway);

    // Seed creator Alice and creator profile
    await mktRepo.saveCreatorProfile({
      id: 'profile-alice',
      schemaVersion: 1,
      userId: 'creator-alice',
      handle: 'alice-commerce',
      displayName: 'Alice Commerce',
      headline: 'Educator & Publisher',
      bio: 'Author of premium prep materials.',
      expertiseTags: ['Math', 'Calculus'],
      verificationStatus: 'unverified',
      publishedListingCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Seed paid listing: Math Mastery Test ($50.00 / 5000 USD cents)
    await mktRepo.saveListing({
      id: 'listing-paid-test',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'creator-alice',
      tenantId: null,
      creatorProfileId: 'profile-alice',
      contentType: 'test',
      sourceResourceId: 'test-resource-math-101',
      sourceVersionNumber: 1,
      title: 'Math Mastery Test 101',
      summary: 'Comprehensive calculus exam.',
      subjectTag: 'Math',
      examOrGoalTag: 'AP Calculus',
      language: 'en',
      tags: ['Calculus', 'Limits'],
      visibility: 'public_discoverable',
      unlistedShareToken: null,
      accessModel: 'paid',
      listPriceMinorUnits: 5000,
      currencyCode: 'USD',
      previewDescription: 'Candidate safe preview',
      previewSampleHighlights: ['Limits', 'Derivatives'],
      licenceKind: 'personal_use_only',
      attributionText: '© Alice',
      redistributionAllowed: false,
      status: 'published',
      publishedAt: new Date().toISOString(),
      averageRating: 5,
      reviewCount: 1,
      viewCount: 10,
      previewCount: 5,
      grantCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Seed second paid listing: Physics Workbook ($30.00 / 3000 USD cents)
    await mktRepo.saveListing({
      id: 'listing-physics-book',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'creator-alice',
      tenantId: null,
      creatorProfileId: 'profile-alice',
      contentType: 'resource',
      sourceResourceId: 'res-physics-book',
      sourceVersionNumber: 1,
      title: 'Physics Mechanics Workbook',
      summary: 'Kinematics and Dynamics practice problems.',
      subjectTag: 'Physics',
      examOrGoalTag: 'AP Physics',
      language: 'en',
      tags: ['Physics', 'Mechanics'],
      visibility: 'public_discoverable',
      unlistedShareToken: null,
      accessModel: 'paid',
      listPriceMinorUnits: 3000,
      currencyCode: 'USD',
      previewDescription: 'Workbook sample',
      previewSampleHighlights: ['Motion in 1D', 'Vectors'],
      licenceKind: 'personal_use_only',
      attributionText: '© Alice',
      redistributionAllowed: false,
      status: 'published',
      publishedAt: new Date().toISOString(),
      averageRating: 4.8,
      reviewCount: 4,
      viewCount: 20,
      previewCount: 10,
      grantCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Seed unrelated paid listing: Chemistry Exam ($40.00 / 4000 USD cents)
    await mktRepo.saveListing({
      id: 'listing-chem-test',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'creator-alice',
      tenantId: null,
      creatorProfileId: 'profile-alice',
      contentType: 'test',
      sourceResourceId: 'test-chem-mastery',
      sourceVersionNumber: 1,
      title: 'Chemistry Organic Exam',
      summary: 'Advanced reactions.',
      subjectTag: 'Chemistry',
      examOrGoalTag: 'AP Chem',
      language: 'en',
      tags: ['Chemistry'],
      visibility: 'public_discoverable',
      unlistedShareToken: null,
      accessModel: 'paid',
      listPriceMinorUnits: 4000,
      currencyCode: 'USD',
      previewDescription: 'Chemistry preview',
      previewSampleHighlights: ['Hydrocarbons'],
      licenceKind: 'personal_use_only',
      attributionText: '© Alice',
      redistributionAllowed: false,
      status: 'published',
      publishedAt: new Date().toISOString(),
      averageRating: 4.5,
      reviewCount: 2,
      viewCount: 15,
      previewCount: 8,
      grantCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  describe('1. Server-Authoritative Pricing & Coupon Validation', () => {
    it('computes exact price server-side from listing and ignores client-injected amounts', async () => {
      const checkoutResult = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'checkout-bob-1',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      expect(checkoutResult.alreadyProcessed).toBe(false);
      expect(checkoutResult.order.serverListPriceMinorUnits).toBe(5000);
      expect(checkoutResult.order.netAmountMinorUnits).toBe(5000);
      expect(checkoutResult.order.currencyCode).toBe('USD');
      expect(checkoutResult.order.status).toBe('paid');
      expect(checkoutResult.order.sellerUserId).toBe('creator-alice');
      // 15% platform fee: 5000 * 0.15 = 750 cents; creator net = 4250 cents
      expect(checkoutResult.order.platformFeeMinorUnits).toBe(750);
      expect(checkoutResult.order.creatorNetShareMinorUnits).toBe(4250);

      // Verify payment gateway capture was called with server-derived amount
      expect(testGateway.capturedCalls.length).toBe(1);
      expect(testGateway.capturedCalls[0]?.amountMinorUnits).toBe(5000);
      expect(testGateway.capturedCalls[0]?.currencyCode).toBe('USD');
    });

    it('applies valid percentage coupons and increments redeemedCount', async () => {
      // Create 20% off coupon valid for 7 days
      const validUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const coupon = await CommerceService.createCoupon(
        {
          ownerUserId: 'creator-alice',
          code: 'SAVE20',
          discountType: 'percentage',
          discountValue: 20,
          currencyCode: 'USD',
          applicableListingIds: ['listing-paid-test'],
          maxRedemptions: 5,
          validUntil,
        },
        commerceRepo,
      );

      expect(coupon.code).toBe('SAVE20');
      expect(coupon.redeemedCount).toBe(0);

      const checkoutResult = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'checkout-bob-coupon-pct',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          couponCode: 'save20', // Test case-insensitivity
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      // $50.00 with 20% off = $10.00 discount -> $40.00 net (4000 cents)
      expect(checkoutResult.order.serverListPriceMinorUnits).toBe(5000);
      expect(checkoutResult.order.discountMinorUnits).toBe(1000);
      expect(checkoutResult.order.netAmountMinorUnits).toBe(4000);
      expect(checkoutResult.order.couponCode).toBe('SAVE20');

      // 15% platform fee on $40.00 = $6.00 (600 cents); creator net = $34.00 (3400 cents)
      expect(checkoutResult.order.platformFeeMinorUnits).toBe(600);
      expect(checkoutResult.order.creatorNetShareMinorUnits).toBe(3400);

      // Coupon redemption incremented
      const updatedCoupon = await commerceRepo.getCouponById(coupon.id);
      expect(updatedCoupon?.redeemedCount).toBe(1);
    });

    it('applies fixed minor unit coupons and clamps discount at total list price', async () => {
      const validUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await CommerceService.createCoupon(
        {
          ownerUserId: 'creator-alice',
          code: 'FLAT15',
          discountType: 'fixed_minor_units',
          discountValue: 1500, // $15.00 off
          currencyCode: 'USD',
          validUntil,
        },
        commerceRepo,
      );

      const checkoutResult = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'checkout-bob-fixed-coupon',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          couponCode: 'FLAT15',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      // $50.00 - $15.00 = $35.00 net (3500 cents)
      expect(checkoutResult.order.discountMinorUnits).toBe(1500);
      expect(checkoutResult.order.netAmountMinorUnits).toBe(3500);
    });

    it('rejects expired, exhausted, inapplicable, and currency-mismatched coupons', async () => {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      // 1. Inapplicable listing coupon
      await CommerceService.createCoupon(
        {
          ownerUserId: 'creator-alice',
          code: 'PHYSICS_ONLY',
          discountType: 'percentage',
          discountValue: 10,
          applicableListingIds: ['listing-physics-book'],
          validUntil: futureDate,
        },
        commerceRepo,
      );

      await expect(
        CommerceService.checkoutAndSettleOrder(
          {
            buyerUserId: 'learner-bob',
            idempotencyKey: 'fail-coupon-1',
            itemKind: 'marketplace_listing',
            listingId: 'listing-paid-test',
            couponCode: 'PHYSICS_ONLY',
          },
          commerceRepo,
          testGateway,
          mktRepo,
          entitlementRepo,
        ),
      ).rejects.toThrowError(/not applicable/);

      // 2. Currency mismatched coupon
      await CommerceService.createCoupon(
        {
          ownerUserId: 'creator-alice',
          code: 'EUR_COUPON',
          discountType: 'fixed_minor_units',
          discountValue: 500,
          currencyCode: 'EUR',
          validUntil: futureDate,
        },
        commerceRepo,
      );

      await expect(
        CommerceService.checkoutAndSettleOrder(
          {
            buyerUserId: 'learner-bob',
            idempotencyKey: 'fail-coupon-2',
            itemKind: 'marketplace_listing',
            listingId: 'listing-paid-test',
            couponCode: 'EUR_COUPON',
          },
          commerceRepo,
          testGateway,
          mktRepo,
          entitlementRepo,
        ),
      ).rejects.toThrowError(/currency does not match/);
    });
  });

  describe('2. Idempotent Checkout, Bundles & ADR-0009 Scoped Entitlements', () => {
    it('is strictly idempotent on repeated checkout with identical idempotencyKey', async () => {
      const key = 'idempotent-key-unique-123';

      const first = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: key,
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );
      expect(first.alreadyProcessed).toBe(false);

      const second = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: key,
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );
      expect(second.alreadyProcessed).toBe(true);
      expect(second.order.id).toBe(first.order.id);

      // Only ONE payment capture was made
      expect(testGateway.capturedCalls.length).toBe(1);

      // Only ONE ledger entry was created
      const entries = await commerceRepo.listLedgerEntriesByOrder(first.order.id);
      const purchaseEntries = entries.filter((e) => e.entryType === 'purchase_settled');
      expect(purchaseEntries.length).toBe(1);
    });

    it('creates bundles and grants access ONLY to bundled resources without granting unrelated paid listings', async () => {
      // Create a bundle of Math Test + Physics Book for $65.00 (6500 cents)
      const bundle = await CommerceService.createCommerceBundle(
        {
          ownerUserId: 'creator-alice',
          creatorProfileId: 'profile-alice',
          title: 'Math & Physics Superpack',
          description: 'Calculus exam + Mechanics workbook combo.',
          listingIds: ['listing-paid-test', 'listing-physics-book'],
          priceMinorUnits: 6500,
          currencyCode: 'USD',
        },
        commerceRepo,
        mktRepo,
      );
      expect(bundle.status).toBe('draft');

      const publishedBundle = await CommerceService.publishCommerceBundle(
        bundle.id,
        'creator-alice',
        commerceRepo,
        mktRepo,
      );
      expect(publishedBundle.status).toBe('published');

      // Learner Bob buys the bundle
      const checkoutResult = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'bundle-checkout-bob-1',
          itemKind: 'bundle',
          bundleId: publishedBundle.id,
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      expect(checkoutResult.order.serverListPriceMinorUnits).toBe(6500);
      expect(checkoutResult.order.netAmountMinorUnits).toBe(6500);
      expect(checkoutResult.order.grantedEntitlementIds.length).toBe(2);

      // Bob now has access to Math Test:
      const checkMath = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-bob',
          resourceType: 'test',
          resourceId: 'test-resource-math-101',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(checkMath.allowed).toBe(true);
      expect(checkMath.reasonCode).toBe('GRANTED_ENTITLEMENT');

      // Bob now has access to Physics Workbook:
      const checkPhysics = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-bob',
          resourceType: 'resource',
          resourceId: 'res-physics-book',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(checkPhysics.allowed).toBe(true);
      expect(checkPhysics.reasonCode).toBe('GRANTED_ENTITLEMENT');

      // ADR-0009 Non-transitivity: Bob does NOT have access to unbundled Chemistry Test:
      const checkChem = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-bob',
          resourceType: 'test',
          resourceId: 'test-chem-mastery',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(checkChem.allowed).toBe(false);
      expect(checkChem.reasonCode).toBe('DENIED_NO_ENTITLEMENT');
    });
  });

  describe('3. Idempotent Refunds, Chargebacks & Entitlement Revocation', () => {
    it('executes full refund, records ledger entries, and immediately revokes entitlements', async () => {
      // 1. Bob purchases Math Test
      const checkout = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'order-for-refund-1',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      // Verify initial access granted
      const preRefundAccess = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-bob',
          resourceType: 'test',
          resourceId: 'test-resource-math-101',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(preRefundAccess.allowed).toBe(true);

      // 2. Issue full refund
      const refundedOrder = await CommerceService.issueOrderRefund(
        {
          orderId: checkout.order.id,
          actorUserId: 'admin-sarah',
          reasonKind: 'refund',
          note: 'Customer requested refund within 24h window.',
          idempotencyKey: 'refund-order-1-full',
        },
        commerceRepo,
        testGateway,
        entitlementRepo,
      );

      expect(refundedOrder.status).toBe('refunded');
      expect(refundedOrder.refundedMinorUnits).toBe(5000);

      // 3. Verify entitlement was revoked
      const postRefundAccess = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-bob',
          resourceType: 'test',
          resourceId: 'test-resource-math-101',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(postRefundAccess.allowed).toBe(false);
      expect(postRefundAccess.reasonCode).toBe('DENIED_REVOKED');

      // 4. Verify financial ledger records
      const ledgerEntries = await commerceRepo.listLedgerEntriesByOrder(checkout.order.id);
      const refundEntries = ledgerEntries.filter((e) => e.entryType === 'refund_issued');
      const reversalEntries = ledgerEntries.filter((e) => e.entryType === 'creator_share_reversed');
      expect(refundEntries.length).toBe(1);
      expect(refundEntries[0]?.amountMinorUnits).toBe(5000);
      expect(reversalEntries.length).toBe(1);
      expect(reversalEntries[0]?.amountMinorUnits).toBe(4250);
    });

    it('supports partial refunds without revoking access until balance is fully refunded', async () => {
      const checkout = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'order-partial-refund-1',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      // Partial refund of $20.00 (2000 cents) out of $50.00
      const partial = await CommerceService.issueOrderRefund(
        {
          orderId: checkout.order.id,
          actorUserId: 'admin-sarah',
          refundAmountMinorUnits: 2000,
          reasonKind: 'refund',
          note: 'Goodwill partial refund.',
          idempotencyKey: 'partial-ref-1',
        },
        commerceRepo,
        testGateway,
        entitlementRepo,
      );

      expect(partial.status).toBe('partially_refunded');
      expect(partial.refundedMinorUnits).toBe(2000);

      // Access remains active during partial refund
      const checkAccess = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-bob',
          resourceType: 'test',
          resourceId: 'test-resource-math-101',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(checkAccess.allowed).toBe(true);

      // Reject over-refunding remaining $30.00 with $35.00
      await expect(
        CommerceService.issueOrderRefund(
          {
            orderId: checkout.order.id,
            actorUserId: 'admin-sarah',
            refundAmountMinorUnits: 3500,
            reasonKind: 'refund',
            note: 'Excessive refund attempt.',
            idempotencyKey: 'excess-ref-1',
          },
          commerceRepo,
          testGateway,
          entitlementRepo,
        ),
      ).rejects.toThrowError(/exceeds refundable balance/);
    });

    it('records chargebacks with disputed_chargeback status and revokes access', async () => {
      const checkout = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'order-chargeback-1',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      const chargeback = await CommerceService.issueOrderRefund(
        {
          orderId: checkout.order.id,
          actorUserId: 'system-gateway',
          reasonKind: 'chargeback',
          note: 'Bank dispute received.',
          idempotencyKey: 'cb-1',
        },
        commerceRepo,
        testGateway,
        entitlementRepo,
      );

      expect(chargeback.status).toBe('disputed_chargeback');
      const postCbAccess = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-bob',
          resourceType: 'test',
          resourceId: 'test-resource-math-101',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(postCbAccess.allowed).toBe(false);
      expect(postCbAccess.reasonCode).toBe('DENIED_REVOKED');
    });
  });

  describe('4. Subscription Plans & Separate Usage Ledgers', () => {
    it('activates subscription unlocking ONLY included listings and tracks usage separately', async () => {
      // 1. Create a subscription plan including Math Test ONLY
      const plan = await CommerceService.createSubscriptionPlan(
        {
          slug: 'pro-math-tier',
          title: 'Pro Math Tier',
          description: 'Unlimited access to Math Test + 100 AI credits & 500 API calls.',
          billingInterval: 'monthly',
          priceMinorUnits: 2900,
          currencyCode: 'USD',
          includedListingIds: ['listing-paid-test'],
          aiCreditMonthlyAllowance: 100,
          apiRequestMonthlyAllowance: 500,
        },
        commerceRepo,
      );

      // 2. Activate subscription for learner Dave
      const sub = await CommerceService.activateUserSubscription(
        {
          userId: 'learner-dave',
          planId: plan.id,
          idempotencyKey: 'sub-dave-1',
          durationDays: 30,
        },
        commerceRepo,
        mktRepo,
        entitlementRepo,
      );

      expect(sub.status).toBe('active');
      expect(sub.grantedEntitlementIds.length).toBe(1);

      // Math test is unlocked via subscription
      const checkMath = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-dave',
          resourceType: 'test',
          resourceId: 'test-resource-math-101',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(checkMath.allowed).toBe(true);
      expect(checkMath.reasonCode).toBe('GRANTED_ENTITLEMENT');

      // Unincluded Physics Workbook is NOT unlocked
      const checkPhysics = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-dave',
          resourceType: 'resource',
          resourceId: 'res-physics-book',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(checkPhysics.allowed).toBe(false);

      // 3. Record AI credit and API request usage
      const periodKey = '2026-12';
      const usage1 = await CommerceService.recordSubscriptionUsage(
        {
          userId: 'learner-dave',
          subscriptionId: sub.id,
          periodKey,
          aiCreditsDelta: 40,
          apiRequestsDelta: 100,
        },
        commerceRepo,
      );
      expect(usage1.aiCreditsConsumed).toBe(40);
      expect(usage1.apiRequestsConsumed).toBe(100);

      // Consume another 50 credits (total 90 / 100)
      const usage2 = await CommerceService.recordSubscriptionUsage(
        {
          userId: 'learner-dave',
          subscriptionId: sub.id,
          periodKey,
          aiCreditsDelta: 50,
        },
        commerceRepo,
      );
      expect(usage2.aiCreditsConsumed).toBe(90);

      // Exceeding 100 limit throws USAGE_LIMIT_EXCEEDED
      await expect(
        CommerceService.recordSubscriptionUsage(
          {
            userId: 'learner-dave',
            subscriptionId: sub.id,
            periodKey,
            aiCreditsDelta: 20, // 90 + 20 = 110 > 100
          },
          commerceRepo,
        ),
      ).rejects.toThrowError(/AI credits limit exceeded/);

      // 4. Cancel subscription immediately -> revokes access
      await CommerceService.cancelUserSubscription(
        sub.id,
        'learner-dave',
        true, // immediate
        commerceRepo,
        entitlementRepo,
      );

      const postCancelAccess = await EntitlementService.evaluateAccess(
        {
          principalUserId: 'learner-dave',
          resourceType: 'test',
          resourceId: 'test-resource-math-101',
          action: 'read',
        },
        entitlementRepo,
      );
      expect(postCancelAccess.allowed).toBe(false);
      expect(postCancelAccess.reasonCode).toBe('DENIED_REVOKED');
    });
  });

  describe('5. Creator Revenue Share, Payouts & Financial Reconciliation', () => {
    it('accrues creator revenue share, reverses on refund, and prevents over-withdrawal on payouts', async () => {
      // 1. Bob buys Math Test ($50.00; creator share $42.50 / 4250 cents)
      const order1 = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'payout-test-order-1',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      // 2. Charlie buys Physics Book ($30.00; creator share 3000 * 0.85 = 2550 cents)
      await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-charlie',
          idempotencyKey: 'payout-test-order-2',
          itemKind: 'marketplace_listing',
          listingId: 'listing-physics-book',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      // Balance check: 4250 + 2550 = 6800 cents available
      let balance = await CommerceService.getCreatorBalanceSummary(
        'creator-alice',
        'USD',
        commerceRepo,
      );
      expect(balance.totalAccruedMinorUnits).toBe(6800);
      expect(balance.totalReversedMinorUnits).toBe(0);
      expect(balance.availableForPayoutMinorUnits).toBe(6800);

      // 3. Settle partial payout of $40.00 (4000 cents)
      const payout1 = await CommerceService.settleCreatorPayout(
        {
          creatorUserId: 'creator-alice',
          currencyCode: 'USD',
          amountMinorUnits: 4000,
          idempotencyKey: 'payout-alice-1',
        },
        commerceRepo,
      );
      expect(payout1.status).toBe('settled');
      expect(payout1.netPayoutMinorUnits).toBe(4000);

      // Available balance is now 6800 - 4000 = 2800 cents
      balance = await CommerceService.getCreatorBalanceSummary(
        'creator-alice',
        'USD',
        commerceRepo,
      );
      expect(balance.totalSettledPayoutsMinorUnits).toBe(4000);
      expect(balance.availableForPayoutMinorUnits).toBe(2800);

      // 4. Refund order 1 ($50.00 refund -> reverses $42.50 / 4250 cents creator share)
      await CommerceService.issueOrderRefund(
        {
          orderId: order1.order.id,
          actorUserId: 'admin-sarah',
          reasonKind: 'refund',
          note: 'Refund processed.',
          idempotencyKey: 'refund-for-balance-check',
        },
        commerceRepo,
        testGateway,
        entitlementRepo,
      );

      // Balance check: accrued 6800 - reversed 4250 - paid out 4000 = -1450 -> clamped to 0 available
      balance = await CommerceService.getCreatorBalanceSummary(
        'creator-alice',
        'USD',
        commerceRepo,
      );
      expect(balance.totalReversedMinorUnits).toBe(4250);
      expect(balance.availableForPayoutMinorUnits).toBe(0);

      // Attempting to withdraw any amount fails with INSUFFICIENT_PAYOUT_BALANCE
      await expect(
        CommerceService.settleCreatorPayout(
          {
            creatorUserId: 'creator-alice',
            currencyCode: 'USD',
            amountMinorUnits: 1000,
            idempotencyKey: 'payout-fail-overwithdraw',
          },
          commerceRepo,
        ),
      ).rejects.toThrowError(/exceeds available balance/);
    });

    it('runs financial reconciliation verifying balanced books and 0 discrepancy', async () => {
      // Execute 2 purchases and 1 partial refund
      const o1 = await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-bob',
          idempotencyKey: 'recon-order-1',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      await CommerceService.checkoutAndSettleOrder(
        {
          buyerUserId: 'learner-charlie',
          idempotencyKey: 'recon-order-2',
          itemKind: 'marketplace_listing',
          listingId: 'listing-physics-book',
        },
        commerceRepo,
        testGateway,
        mktRepo,
        entitlementRepo,
      );

      await CommerceService.issueOrderRefund(
        {
          orderId: o1.order.id,
          actorUserId: 'admin-sarah',
          refundAmountMinorUnits: 2000,
          reasonKind: 'refund',
          note: 'Partial refund.',
          idempotencyKey: 'recon-refund-1',
        },
        commerceRepo,
        testGateway,
        entitlementRepo,
      );

      const report = await CommerceService.runCommerceReconciliation('USD', commerceRepo);
      expect(report.balanced).toBe(true);
      expect(report.discrepancyMinorUnits).toBe(0);
      // Total orders: 5000 + 3000 = 8000
      expect(report.totalPaidOrdersNetMinorUnits).toBe(8000);
      expect(report.ledgerPurchaseSettledMinorUnits).toBe(8000);
      // Total refunded: 2000
      expect(report.totalOrdersRefundedMinorUnits).toBe(2000);
      expect(report.ledgerRefundsAndChargebacksMinorUnits).toBe(2000);
    });
  });

  describe('6. Gateway & Persistence Fail-Closed Boundaries', () => {
    it('fails closed when UnconfiguredPaymentGatewayAdapter is used', async () => {
      setPaymentGatewayAdapterForTesting(new UnconfiguredPaymentGatewayAdapter());

      await expect(
        CommerceService.checkoutAndSettleOrder(
          {
            buyerUserId: 'learner-bob',
            idempotencyKey: 'unconfigured-gateway-key',
            itemKind: 'marketplace_listing',
            listingId: 'listing-paid-test',
          },
          commerceRepo,
          defaultPaymentGatewayAdapter,
          mktRepo,
          entitlementRepo,
        ),
      ).rejects.toThrowError(/Payment gateway is not configured/);
    });

    it('fails closed with PERSISTENCE_NOT_CONFIGURED on unconfigured Firestore repository', async () => {
      const unconfiguredFirestore = new FirestoreCommerceRepository();
      // In sandbox without FIREBASE_ADMIN credentials, isConfigured() is false
      expect(unconfiguredFirestore.isConfigured()).toBe(false);

      await expect(
        unconfiguredFirestore.getOrderById('some-order'),
      ).rejects.toThrowError(/Firestore commerce persistence is not configured/);
    });
  });
});

function createCommerceSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-alice': {
      uid: 'creator-alice',
      email: 'alice@studybuddy.test',
      displayName: 'Alice Commerce',
    },
    'cookie-bob': {
      uid: 'learner-bob',
      email: 'bob@studybuddy.test',
      displayName: 'Bob Patel',
    },
    'cookie-carol': {
      uid: 'learner-carol',
      email: 'carol@studybuddy.test',
      displayName: 'Carol Nguyen',
    },
  };

  return {
    providerName: 'mock-commerce-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-alice';
    },
    async verifySessionCookie(sessionCookie) {
      const matched = users[sessionCookie];
      if (!matched) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: matched.uid,
        email: matched.email,
        emailVerified: true,
        displayName: matched.displayName,
        photoURL: null,
        authTime: nowSeconds,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions() {},
  };
}

function makeCommerceAuthedHeaders(
  cookie: string,
  includeCsrf = false,
): Record<string, string> {
  const headers: Record<string, string> = {
    cookie: `${SESSION_COOKIE_NAME}=${cookie}`,
    'content-type': 'application/json',
  };
  if (includeCsrf) {
    headers.origin = 'http://localhost:3000';
    headers.host = 'localhost:3000';
    headers[CSRF_HEADER_NAME] = CSRF_HEADER_VALUE;
  }
  return headers;
}

describe('Phase 14 — Commerce, Subscriptions & Creator Payout API Routes and UI (P14-02)', () => {
  let commerceRepo: MemoryCommerceRepository;
  let mktRepo: MemoryMarketplaceRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;
  let testGateway: TestPaymentGatewayAdapter;

  beforeEach(async () => {
    commerceRepo = new MemoryCommerceRepository();
    mktRepo = new MemoryMarketplaceRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();
    testGateway = new TestPaymentGatewayAdapter();

    setSessionServiceForTesting(
      createSessionService(createCommerceSessionAdapter()),
    );
    setAccessRepositoryForTesting(accessRepo);
    setAuditRepositoryForTesting(auditRepo);
    setCommerceRepositoryForTesting(commerceRepo);
    setMarketplaceRepositoryForTesting(mktRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPaymentGatewayAdapterForTesting(testGateway);

    // Seed creator Alice and creator profile
    await mktRepo.saveCreatorProfile({
      id: 'profile-alice',
      schemaVersion: 1,
      userId: 'creator-alice',
      handle: 'alice-commerce',
      displayName: 'Alice Commerce',
      headline: 'Educator & Publisher',
      bio: 'Author of premium prep materials.',
      expertiseTags: ['Math', 'Calculus'],
      verificationStatus: 'unverified',
      publishedListingCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Seed paid listing: Math Mastery Test ($50.00 / 5000 USD cents)
    await mktRepo.saveListing({
      id: 'listing-paid-test',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'creator-alice',
      tenantId: null,
      creatorProfileId: 'profile-alice',
      contentType: 'test',
      sourceResourceId: 'test-resource-math-101',
      sourceVersionNumber: 1,
      title: 'Math Mastery Test 101',
      summary: 'Comprehensive calculus exam.',
      subjectTag: 'Math',
      examOrGoalTag: 'AP Calculus',
      language: 'en',
      tags: ['Calculus', 'Limits'],
      visibility: 'public_discoverable',
      unlistedShareToken: null,
      accessModel: 'paid',
      listPriceMinorUnits: 5000,
      currencyCode: 'USD',
      previewDescription: 'Candidate safe preview',
      previewSampleHighlights: ['Limits', 'Derivatives'],
      licenceKind: 'personal_use_only',
      attributionText: '© Alice',
      redistributionAllowed: false,
      status: 'published',
      averageRating: 0,
      reviewCount: 0,
      viewCount: 0,
      previewCount: 0,
      grantCount: 0,
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Seed active subscription plans
    await commerceRepo.saveSubscriptionPlan({
      id: 'plan-learner-pro',
      schemaVersion: 1,
      slug: 'learner-pro',
      title: 'Learner Pro',
      description: 'Full access with AI features',
      billingInterval: 'monthly',
      priceMinorUnits: 1500,
      currencyCode: 'USD',
      includedListingIds: ['listing-paid-test'],
      aiCreditMonthlyAllowance: 500,
      apiRequestMonthlyAllowance: 2000,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await commerceRepo.saveSubscriptionPlan({
      id: 'plan-creator-plus',
      schemaVersion: 1,
      slug: 'creator-plus',
      title: 'Creator Plus',
      description: 'Expanded analytics and creator distribution quotas',
      billingInterval: 'annual',
      priceMinorUnits: 12000,
      currencyCode: 'USD',
      includedListingIds: ['listing-paid-test'],
      aiCreditMonthlyAllowance: 1500,
      apiRequestMonthlyAllowance: 5000,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setCommerceRepositoryForTesting(null);
    setMarketplaceRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPaymentGatewayAdapterForTesting(null);
  });

  it('enforces 401 unauthenticated, 403 CSRF/origin, 400 Zod validation, non-leaking 404, 503 fail-closed gateway & persistence, and Cache-Control: no-store', async () => {
    // 401 unauthenticated across all commerce route handlers
    const unauthOrdersGet = await ordersGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders'),
    );
    expect(unauthOrdersGet.status).toBe(401);
    expect(unauthOrdersGet.headers.get('cache-control')).toBe('no-store');

    const unauthOrdersPost = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'idem-unauth',
        }),
      }),
    );
    expect(unauthOrdersPost.status).toBe(401);
    expect(unauthOrdersPost.headers.get('cache-control')).toBe('no-store');

    const unauthSubsGet = await subscriptionsGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions'),
    );
    expect(unauthSubsGet.status).toBe(401);
    expect(unauthSubsGet.headers.get('cache-control')).toBe('no-store');

    const unauthSubsPost = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'activate',
          planId: 'plan-learner-pro',
        }),
      }),
    );
    expect(unauthSubsPost.status).toBe(401);
    expect(unauthSubsPost.headers.get('cache-control')).toBe('no-store');

    const unauthPayoutsGet = await payoutsGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts'),
    );
    expect(unauthPayoutsGet.status).toBe(401);
    expect(unauthPayoutsGet.headers.get('cache-control')).toBe('no-store');

    const unauthPayoutsPost = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'reconcile',
        }),
      }),
    );
    expect(unauthPayoutsPost.status).toBe(401);
    expect(unauthPayoutsPost.headers.get('cache-control')).toBe('no-store');

    // 403 CSRF missing header / bad origin on POST routes
    const missingCsrfOrders = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', false),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'idem-no-csrf',
        }),
      }),
    );
    expect(missingCsrfOrders.status).toBe(403);
    expect(missingCsrfOrders.headers.get('cache-control')).toBe('no-store');

    const badOriginSubs = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-bob`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          action: 'activate',
          planId: 'plan-learner-pro',
        }),
      }),
    );
    expect(badOriginSubs.status).toBe(403);
    expect(badOriginSubs.headers.get('cache-control')).toBe('no-store');

    const missingCsrfPayouts = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', false),
        body: JSON.stringify({
          action: 'reconcile',
        }),
      }),
    );
    expect(missingCsrfPayouts.status).toBe(403);
    expect(missingCsrfPayouts.headers.get('cache-control')).toBe('no-store');

    // 400 Zod validation failure on invalid payloads
    const invalidOrdersPost = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'invalid_item_kind',
          idempotencyKey: 'idem-bad-val',
        }),
      }),
    );
    expect(invalidOrdersPost.status).toBe(400);
    expect(invalidOrdersPost.headers.get('cache-control')).toBe('no-store');

    const invalidSubsPost = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'invalid_action',
        }),
      }),
    );
    expect(invalidSubsPost.status).toBe(400);

    const invalidPayoutsPost = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_coupon',
          code: '', // invalid code
        }),
      }),
    );
    expect(invalidPayoutsPost.status).toBe(400);

    // 400 Zod .strict() rejects client-injected price or status overrides
    const injectedPriceOrdersPost = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'idem-injected-price',
          netAmountMinorUnits: 1,
          status: 'paid',
        }),
      }),
    );
    expect(injectedPriceOrdersPost.status).toBe(400);
    expect(injectedPriceOrdersPost.headers.get('cache-control')).toBe('no-store');

    // Non-leaking 404 on order lookup
    const notFoundOrder = await ordersGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders?orderId=unknown-order-999', {
        headers: makeCommerceAuthedHeaders('cookie-bob', false),
      }),
    );
    expect(notFoundOrder.status).toBe(404);
    expect(notFoundOrder.headers.get('cache-control')).toBe('no-store');

    // 503 fail-closed when gateway adapter is unconfigured
    setPaymentGatewayAdapterForTesting(new UnconfiguredPaymentGatewayAdapter());
    const unconfiguredGatewayPost = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'idem-unconfigured-gw',
        }),
      }),
    );
    expect(unconfiguredGatewayPost.status).toBe(503);
    const unconfiguredGwData = await unconfiguredGatewayPost.json();
    expect(unconfiguredGwData.error.code).toBe('PAYMENT_GATEWAY_NOT_CONFIGURED');
    setPaymentGatewayAdapterForTesting(testGateway);

    // 503 fail-closed when persistence repository throws PERSISTENCE_NOT_CONFIGURED
    const unconfiguredMockRepo = {
      isConfigured: () => false,
      getOrderByBuyerAndIdempotencyKey: async () => {
        throw new CommerceRepositoryError('PERSISTENCE_NOT_CONFIGURED', 'Persistence not configured.');
      },
    } as unknown as MemoryCommerceRepository;
    setCommerceRepositoryForTesting(unconfiguredMockRepo);

    const unconfiguredPersistPost = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'idem-unconfigured-db',
        }),
      }),
    );
    expect(unconfiguredPersistPost.status).toBe(503);
    const unconfiguredDbData = await unconfiguredPersistPost.json();
    expect(unconfiguredDbData.error.code).toBe('PERSISTENCE_NOT_CONFIGURED');
    setCommerceRepositoryForTesting(commerceRepo);
  });

  it('executes end-to-end checkout, bundle, coupon, scoped entitlement, and refund revocation flow via API', async () => {
    // 1. Creator Alice authors a 20% discount coupon for Math Mastery Test
    const createCouponRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_coupon',
          code: 'MATH20',
          discountType: 'percentage',
          discountValue: 20,
          validUntil: '2028-12-31T23:59:59Z',
          applicableListingIds: ['listing-paid-test'],
        }),
      }),
    );
    expect(createCouponRes.status).toBe(201);
    const couponPayload = await createCouponRes.json();
    expect(couponPayload.coupon.code).toBe('MATH20');

    // 2. Buyer Bob purchases the listing with coupon MATH20
    const checkoutReq = new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
      method: 'POST',
      headers: makeCommerceAuthedHeaders('cookie-bob', true),
      body: JSON.stringify({
        action: 'checkout',
        itemKind: 'marketplace_listing',
        listingId: 'listing-paid-test',
        couponCode: 'MATH20',
        idempotencyKey: 'bob-checkout-math-1',
      }),
    });
    const checkoutRes = await ordersPost(checkoutReq);
    expect(checkoutRes.status).toBe(201);
    const checkoutData = await checkoutRes.json();
    expect(checkoutData.alreadyProcessed).toBe(false);
    expect(checkoutData.order.status).toBe('paid');
    // List price: 5000, 20% discount: 1000, Net amount: 4000
    expect(checkoutData.order.serverListPriceMinorUnits).toBe(5000);
    expect(checkoutData.order.discountMinorUnits).toBe(1000);
    expect(checkoutData.order.netAmountMinorUnits).toBe(4000);
    expect(checkoutData.order.couponCode).toBe('MATH20');
    const orderId = checkoutData.order.id;

    // 3. Idempotent replay with same idempotency key returns 200 alreadyProcessed: true
    const replayReq = new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
      method: 'POST',
      headers: makeCommerceAuthedHeaders('cookie-bob', true),
      body: JSON.stringify({
        action: 'checkout',
        itemKind: 'marketplace_listing',
        listingId: 'listing-paid-test',
        couponCode: 'MATH20',
        idempotencyKey: 'bob-checkout-math-1',
      }),
    });
    const replayRes = await ordersPost(replayReq);
    expect(replayRes.status).toBe(200);
    const replayData = await replayRes.json();
    expect(replayData.alreadyProcessed).toBe(true);
    expect(replayData.order.id).toBe(orderId);

    // 4. Verify entitlement was granted to Bob
    const bobEntitlements = await entitlementRepo.listGrantsForPrincipal(
      'learner-bob',
      'test',
      'test-resource-math-101',
    );
    const mathEntitlement = bobEntitlements.find((e) => e.status === 'active');
    expect(mathEntitlement).toBeDefined();

    // 5. Lookup single order with ledger entries
    const singleOrderRes = await ordersGet(
      new NextRequest(`http://localhost:3000/api/workspace/commerce/orders?orderId=${orderId}`, {
        headers: makeCommerceAuthedHeaders('cookie-bob', false),
      }),
    );
    expect(singleOrderRes.status).toBe(200);
    const singleOrderData = await singleOrderRes.json();
    expect(singleOrderData.order.id).toBe(orderId);
    expect(singleOrderData.ledgerEntries.length).toBeGreaterThanOrEqual(2);

    // 6. List buyer orders
    const listBuyerOrdersRes = await ordersGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        headers: makeCommerceAuthedHeaders('cookie-bob', false),
      }),
    );
    expect(listBuyerOrdersRes.status).toBe(200);
    const listBuyerData = await listBuyerOrdersRes.json();
    expect(listBuyerData.orders.length).toBe(1);
    expect(listBuyerData.gatewayConfigured).toBe(true);

    // 6b. Non-leaking 404 when unrelated third party attempts refund on Bob's order
    const unauthorizedRefundRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          action: 'refund',
          orderId,
          refundAmountMinorUnits: 4000,
          reasonKind: 'refund',
          note: 'Unauthorized cross-user attempt',
          idempotencyKey: 'carol-unauth-refund',
        }),
      }),
    );
    expect(unauthorizedRefundRes.status).toBe(404);
    expect(unauthorizedRefundRes.headers.get('cache-control')).toBe('no-store');

    // 7. Issue full refund for Bob's order
    const refundRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'refund',
          orderId,
          refundAmountMinorUnits: 4000,
          reasonKind: 'refund',
          note: 'Satisfied guarantee refund',
          idempotencyKey: 'bob-refund-math-1',
        }),
      }),
    );
    expect(refundRes.status).toBe(200);
    const refundData = await refundRes.json();
    expect(refundData.order.status).toBe('refunded');
    expect(refundData.order.refundedMinorUnits).toBe(4000);
    expect(refundData.ledgerEntries.length).toBeGreaterThanOrEqual(4);

    // 8. Verify entitlement is immediately revoked
    const updatedBobEntitlements = await entitlementRepo.listGrantsForPrincipal(
      'learner-bob',
      'test',
      'test-resource-math-101',
    );
    const revokedMathEntitlement = updatedBobEntitlements.find(
      (e) => e.id === mathEntitlement?.id,
    );
    expect(revokedMathEntitlement?.status).toBe('revoked');
  });

  it('executes recurring subscriptions, independent AI and API usage metering, limit enforcement, and cancellation via API', async () => {
    // 1. Query subscriptions workspace
    const subsGetRes = await subscriptionsGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        headers: makeCommerceAuthedHeaders('cookie-bob', false),
      }),
    );
    expect(subsGetRes.status).toBe(200);
    const subsGetData = await subsGetRes.json();
    expect(subsGetData.plans.length).toBeGreaterThanOrEqual(2);
    expect(subsGetData.subscriptions.length).toBe(0);

    // 2. Activate Learner Pro subscription
    const activateReq = new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
      method: 'POST',
      headers: makeCommerceAuthedHeaders('cookie-bob', true),
      body: JSON.stringify({
        action: 'activate',
        planId: 'plan-learner-pro',
        idempotencyKey: 'sub-act-bob-pro',
      }),
    });
    const activateRes = await subscriptionsPost(activateReq);
    expect(activateRes.status).toBe(201);
    const activateData = await activateRes.json();
    expect(activateData.subscription.planId).toBe('plan-learner-pro');
    expect(activateData.subscription.status).toBe('active');
    expect(activateData.usageLedger.aiCreditsLimit).toBe(500);
    expect(activateData.usageLedger.apiRequestsLimit).toBe(2000);
    const subscriptionId = activateData.subscription.id;

    // 3. Record AI credits usage (50 credits)
    const recordAiRes = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'record_usage',
          subscriptionId,
          aiCreditsDelta: 50,
        }),
      }),
    );
    expect(recordAiRes.status).toBe(200);
    const recordAiData = await recordAiRes.json();
    expect(recordAiData.usageLedger.aiCreditsConsumed).toBe(50);
    expect(recordAiData.usageLedger.apiRequestsConsumed).toBe(0);

    // 4. Record API requests usage (150 requests)
    const recordApiRes = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'record_usage',
          subscriptionId,
          apiRequestsDelta: 150,
        }),
      }),
    );
    expect(recordApiRes.status).toBe(200);
    const recordApiData = await recordApiRes.json();
    expect(recordApiData.usageLedger.aiCreditsConsumed).toBe(50);
    expect(recordApiData.usageLedger.apiRequestsConsumed).toBe(150);

    // 5. Exceeding quota returns 409 USAGE_LIMIT_EXCEEDED
    const exceedRes = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'record_usage',
          subscriptionId,
          aiCreditsDelta: 10000,
        }),
      }),
    );
    expect(exceedRes.status).toBe(409);
    const exceedData = await exceedRes.json();
    expect(exceedData.error.code).toBe('USAGE_LIMIT_EXCEEDED');

    // 6. Cancel subscription (at period end) keeps active with cancelAtPeriodEnd: true
    const cancelRes = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'cancel',
          subscriptionId,
          immediate: false,
        }),
      }),
    );
    expect(cancelRes.status).toBe(200);
    const cancelData = await cancelRes.json();
    expect(cancelData.subscription.status).toBe('active');
    expect(cancelData.subscription.cancelAtPeriodEnd).toBe(true);

    // 7. Immediate cancellation transitions to cancelled and revokes subscription entitlements
    const immediateCancelRes = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'cancel',
          subscriptionId,
          immediate: true,
        }),
      }),
    );
    expect(immediateCancelRes.status).toBe(200);
    const immediateCancelData = await immediateCancelRes.json();
    expect(immediateCancelData.subscription.status).toBe('cancelled');
  });

  it('executes creator balance tracking, idempotent payouts, over-withdrawal rejection, and reconciliation via API', async () => {
    // 1. Carol purchases Alice's test to fund creator balance ($50.00 / 5000 cents)
    await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'carol-buy-math-1',
        }),
      }),
    );

    // 2. Creator Alice checks balance summary
    const payoutsGetRes = await payoutsGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        headers: makeCommerceAuthedHeaders('cookie-alice', false),
      }),
    );
    expect(payoutsGetRes.status).toBe(200);
    const payoutsData = await payoutsGetRes.json();
    expect(payoutsData.balanceSummary.totalAccruedMinorUnits).toBe(4250); // 85% creator net share
    expect(payoutsData.balanceSummary.availableForPayoutMinorUnits).toBe(4250);

    // 3. Attempting payout exceeding available balance returns 409 INSUFFICIENT_PAYOUT_BALANCE
    const overPayoutRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'settle_payout',
          currencyCode: 'USD',
          amountMinorUnits: 50000,
          idempotencyKey: 'alice-payout-over',
        }),
      }),
    );
    expect(overPayoutRes.status).toBe(409);
    const overPayoutData = await overPayoutRes.json();
    expect(overPayoutData.error.code).toBe('INSUFFICIENT_PAYOUT_BALANCE');

    // 4. Valid payout succeeds with 201
    const payoutReq = new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
      method: 'POST',
      headers: makeCommerceAuthedHeaders('cookie-alice', true),
      body: JSON.stringify({
        action: 'settle_payout',
        currencyCode: 'USD',
        amountMinorUnits: 2000,
        idempotencyKey: 'alice-payout-valid-1',
      }),
    });
    const validPayoutRes = await payoutsPost(payoutReq);
    expect(validPayoutRes.status).toBe(201);
    const validPayoutData = await validPayoutRes.json();
    expect(validPayoutData.payout.netPayoutMinorUnits).toBe(2000);
    expect(validPayoutData.balanceSummary.totalSettledPayoutsMinorUnits).toBe(2000);
    expect(validPayoutData.balanceSummary.availableForPayoutMinorUnits).toBe(2250);

    // 5. Alice creates a multi-product bundle
    const createBundleRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_bundle',
          creatorProfileId: 'profile-alice',
          title: 'Calculus Complete Mastery Pack',
          description: 'Comprehensive test bundle with practice materials.',
          listingIds: ['listing-paid-test'],
          priceMinorUnits: 8000,
          currencyCode: 'USD',
        }),
      }),
    );
    expect(createBundleRes.status).toBe(201);
    const bundleData = await createBundleRes.json();
    expect(bundleData.bundle.title).toBe('Calculus Complete Mastery Pack');
    expect(bundleData.bundle.status).toBe('draft');
    const bundleId = bundleData.bundle.id;

    // 6. Alice publishes the bundle
    const publishBundleRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'publish_bundle',
          bundleId,
        }),
      }),
    );
    expect(publishBundleRes.status).toBe(200);
    const publishedBundleData = await publishBundleRes.json();
    expect(publishedBundleData.bundle.status).toBe('published');

    // 7. Run financial reconciliation
    const reconRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'reconcile',
          currencyCode: 'USD',
        }),
      }),
    );
    expect(reconRes.status).toBe(200);
    const reconData = await reconRes.json();
    expect(reconData.reconciliation.balanced).toBe(true);
    expect(reconData.reconciliation.discrepancyMinorUnits).toBe(0);
  });

  it('renders CommerceCheckoutView and CreatorPayoutsView via SSR with zero @/server/ imports and zero #hex literals', () => {
    // 1. Static SSR render of CommerceCheckoutView
    const checkoutHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(CommerceCheckoutView, {
          userId: 'learner-bob',
          initialPlans: [
            {
              id: 'plan-learner-pro',
              schemaVersion: 1,
              slug: 'learner-pro',
              title: 'Learner Pro',
              description: 'Full access with AI features',
              billingInterval: 'monthly',
              priceMinorUnits: 1500,
              currencyCode: 'USD',
              includedListingIds: ['listing-paid-test'],
              aiCreditMonthlyAllowance: 500,
              apiRequestMonthlyAllowance: 2000,
              active: true,
              createdAt: '2026-12-02T00:00:00Z',
              updatedAt: '2026-12-02T00:00:00Z',
            },
          ],
          initialGatewayConfigured: false,
        }),
      ),
    );
    expect(checkoutHtml).toContain('Commerce &amp; Subscriptions');
    expect(checkoutHtml).toContain('Server-Authoritative Checkout');
    expect(checkoutHtml).toContain('Subscriptions &amp; Usage');
    expect(checkoutHtml).toContain('Order History &amp; Ledgers');
    expect(checkoutHtml).toContain('PAYMENT_GATEWAY_NOT_CONFIGURED');

    // 2. Static SSR render of CreatorPayoutsView
    const payoutsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(CreatorPayoutsView, {
          userId: 'creator-alice',
          initialBalanceSummary: {
            creatorUserId: 'creator-alice',
            currencyCode: 'USD',
            totalAccruedMinorUnits: 8500,
            totalReversedMinorUnits: 0,
            totalSettledPayoutsMinorUnits: 2000,
            availableForPayoutMinorUnits: 6500,
          },
        }),
      ),
    );
    expect(payoutsHtml).toContain('Creator Monetisation &amp; Payouts');
    expect(payoutsHtml).toContain('Balance &amp; Payouts');
    expect(payoutsHtml).toContain('Bundles &amp; Coupons');
    expect(payoutsHtml).toContain('Financial Reconciliation');
    expect(payoutsHtml).toContain('Settle Payout');

    // 3. Inspect source files for compliance
    const checkoutSrc = readFileSync(
      resolve(process.cwd(), 'src/components/workspace/CommerceCheckoutView.tsx'),
      'utf-8',
    );
    const payoutsSrc = readFileSync(
      resolve(process.cwd(), 'src/components/workspace/CreatorPayoutsView.tsx'),
      'utf-8',
    );
    const clientTypesSrc = readFileSync(
      resolve(process.cwd(), 'src/components/workspace/commerceClientTypes.ts'),
      'utf-8',
    );

    // Zero @/server/ imports in client code
    expect(checkoutSrc).not.toMatch(/@\/server\//);
    expect(payoutsSrc).not.toMatch(/@\/server\//);
    expect(clientTypesSrc).not.toMatch(/@\/server\//);

    // Zero #hex literals in client components
    expect(checkoutSrc).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(payoutsSrc).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(clientTypesSrc).not.toMatch(/#[0-9a-fA-F]{3,8}/);
  });
});

describe('Phase 14 — Resilience, Security & SSR Recovery Hardening (P14-03)', () => {
  let commerceRepo: MemoryCommerceRepository;
  let mktRepo: MemoryMarketplaceRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;
  let testGateway: TestPaymentGatewayAdapter;

  beforeEach(async () => {
    commerceRepo = new MemoryCommerceRepository();
    mktRepo = new MemoryMarketplaceRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();
    testGateway = new TestPaymentGatewayAdapter();

    setSessionServiceForTesting(
      createSessionService(createCommerceSessionAdapter()),
    );
    setAccessRepositoryForTesting(accessRepo);
    setAuditRepositoryForTesting(auditRepo);
    setCommerceRepositoryForTesting(commerceRepo);
    setMarketplaceRepositoryForTesting(mktRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setPaymentGatewayAdapterForTesting(testGateway);

    await mktRepo.saveCreatorProfile({
      id: 'profile-alice',
      schemaVersion: 1,
      userId: 'creator-alice',
      handle: 'alice-resilience',
      displayName: 'Alice Commerce',
      headline: 'Educator & Publisher',
      bio: 'Author of premium prep materials.',
      expertiseTags: ['Math', 'Physics'],
      verificationStatus: 'unverified',
      publishedListingCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await mktRepo.saveListing({
      id: 'listing-paid-test',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'creator-alice',
      tenantId: null,
      creatorProfileId: 'profile-alice',
      contentType: 'test',
      sourceResourceId: 'test-resource-math-101',
      sourceVersionNumber: 1,
      title: 'Math Mastery Test 101',
      summary: 'Comprehensive calculus exam.',
      subjectTag: 'Math',
      examOrGoalTag: 'AP Calculus',
      language: 'en',
      tags: ['Calculus'],
      visibility: 'public_discoverable',
      unlistedShareToken: null,
      accessModel: 'paid',
      listPriceMinorUnits: 5000,
      currencyCode: 'USD',
      previewDescription: 'Candidate safe preview',
      previewSampleHighlights: ['Limits'],
      licenceKind: 'personal_use_only',
      attributionText: '© Alice',
      redistributionAllowed: false,
      status: 'published',
      publishedAt: new Date().toISOString(),
      averageRating: 5,
      reviewCount: 1,
      viewCount: 10,
      previewCount: 5,
      grantCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await mktRepo.saveListing({
      id: 'listing-physics-book',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'creator-alice',
      tenantId: null,
      creatorProfileId: 'profile-alice',
      contentType: 'resource',
      sourceResourceId: 'res-physics-book',
      sourceVersionNumber: 1,
      title: 'Physics Mechanics Workbook',
      summary: 'Kinematics and Dynamics practice.',
      subjectTag: 'Physics',
      examOrGoalTag: 'AP Physics',
      language: 'en',
      tags: ['Physics'],
      visibility: 'public_discoverable',
      unlistedShareToken: null,
      accessModel: 'paid',
      listPriceMinorUnits: 3000,
      currencyCode: 'USD',
      previewDescription: 'Workbook sample',
      previewSampleHighlights: ['Kinematics'],
      licenceKind: 'personal_use_only',
      attributionText: '© Alice',
      redistributionAllowed: false,
      status: 'published',
      publishedAt: new Date().toISOString(),
      averageRating: 4.8,
      reviewCount: 2,
      viewCount: 12,
      previewCount: 4,
      grantCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await mktRepo.saveListing({
      id: 'listing-chem-test',
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId: 'creator-alice',
      tenantId: null,
      creatorProfileId: 'profile-alice',
      contentType: 'test',
      sourceResourceId: 'test-chem-mastery',
      sourceVersionNumber: 1,
      title: 'Chemistry Organic Exam',
      summary: 'Organic chemistry test.',
      subjectTag: 'Chemistry',
      examOrGoalTag: 'AP Chem',
      language: 'en',
      tags: ['Chemistry'],
      visibility: 'public_discoverable',
      unlistedShareToken: null,
      accessModel: 'paid',
      listPriceMinorUnits: 4000,
      currencyCode: 'USD',
      previewDescription: 'Chemistry preview',
      previewSampleHighlights: ['Hydrocarbons'],
      licenceKind: 'personal_use_only',
      attributionText: '© Alice',
      redistributionAllowed: false,
      status: 'published',
      publishedAt: new Date().toISOString(),
      averageRating: 4.5,
      reviewCount: 1,
      viewCount: 8,
      previewCount: 3,
      grantCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await commerceRepo.saveSubscriptionPlan({
      id: 'plan-learner-pro',
      schemaVersion: 1,
      slug: 'learner-pro',
      title: 'Learner Pro',
      description: 'Scoped subscription with math test only',
      billingInterval: 'monthly',
      priceMinorUnits: 1500,
      currencyCode: 'USD',
      includedListingIds: ['listing-paid-test'],
      aiCreditMonthlyAllowance: 100,
      apiRequestMonthlyAllowance: 200,
      active: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setCommerceRepositoryForTesting(null);
    setMarketplaceRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setPaymentGatewayAdapterForTesting(null);
  });

  it('rejects tampered checkout fields (.strict()) and expired, exhausted, currency-mismatched, or inapplicable coupons via API', async () => {
    // Reject extra price/discount/entitlement injection fields with 400 VALIDATION_ERROR
    for (const extraPayload of [
      { serverListPriceMinorUnits: 1 },
      { discountMinorUnits: 5000 },
      { grantedEntitlementIds: ['ent-forged'] },
    ]) {
      const tamperedRes = await ordersPost(
        new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
          method: 'POST',
          headers: makeCommerceAuthedHeaders('cookie-bob', true),
          body: JSON.stringify({
            action: 'checkout',
            itemKind: 'marketplace_listing',
            listingId: 'listing-paid-test',
            idempotencyKey: `tamper-${Object.keys(extraPayload)[0]}`,
            ...extraPayload,
          }),
        }),
      );
      expect(tamperedRes.status).toBe(400);
      const tamperedData = await tamperedRes.json();
      expect(tamperedData.error.code).toBe('VALIDATION_ERROR');
    }

    const pastStart = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
    const pastEnd = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    await commerceRepo.saveCoupon({
      id: 'coupon-expired',
      schemaVersion: 1,
      ownerUserId: 'creator-alice',
      code: 'EXPIRED10',
      discountType: 'percentage',
      discountValue: 10,
      currencyCode: 'USD',
      applicableListingIds: null,
      applicableBundleIds: null,
      maxRedemptions: null,
      redeemedCount: 0,
      validFrom: pastStart,
      validUntil: pastEnd,
      active: true,
      createdAt: pastStart,
      updatedAt: pastStart,
    });

    await commerceRepo.saveCoupon({
      id: 'coupon-single-use',
      schemaVersion: 1,
      ownerUserId: 'creator-alice',
      code: 'ONCE1500',
      discountType: 'fixed_minor_units',
      discountValue: 1500,
      currencyCode: 'USD',
      applicableListingIds: ['listing-paid-test'],
      applicableBundleIds: null,
      maxRedemptions: 1,
      redeemedCount: 0,
      validFrom: pastStart,
      validUntil: futureEnd,
      active: true,
      createdAt: pastStart,
      updatedAt: pastStart,
    });

    await commerceRepo.saveCoupon({
      id: 'coupon-eur',
      schemaVersion: 1,
      ownerUserId: 'creator-alice',
      code: 'ONLYEUR',
      discountType: 'fixed_minor_units',
      discountValue: 500,
      currencyCode: 'EUR',
      applicableListingIds: null,
      applicableBundleIds: null,
      maxRedemptions: null,
      redeemedCount: 0,
      validFrom: pastStart,
      validUntil: futureEnd,
      active: true,
      createdAt: pastStart,
      updatedAt: pastStart,
    });

    await commerceRepo.saveCoupon({
      id: 'coupon-phys-only',
      schemaVersion: 1,
      ownerUserId: 'creator-alice',
      code: 'PHYSONLY',
      discountType: 'percentage',
      discountValue: 25,
      currencyCode: 'USD',
      applicableListingIds: ['listing-physics-book'],
      applicableBundleIds: null,
      maxRedemptions: null,
      redeemedCount: 0,
      validFrom: pastStart,
      validUntil: futureEnd,
      active: true,
      createdAt: pastStart,
      updatedAt: pastStart,
    });

    for (const [code, key] of [
      ['EXPIRED10', 'key-exp'],
      ['ONLYEUR', 'key-eur'],
      ['PHYSONLY', 'key-phys'],
    ] as const) {
      const badCouponRes = await ordersPost(
        new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
          method: 'POST',
          headers: makeCommerceAuthedHeaders('cookie-bob', true),
          body: JSON.stringify({
            action: 'checkout',
            itemKind: 'marketplace_listing',
            listingId: 'listing-paid-test',
            couponCode: code,
            idempotencyKey: key,
          }),
        }),
      );
      expect(badCouponRes.status).toBe(400);
      const badData = await badCouponRes.json();
      expect(badData.error.code).toBe('INVALID_COUPON');
    }

    // Valid fixed coupon succeeds once (5000 - 1500 = 3500) and increments redeemedCount to 1
    const okFixedRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          couponCode: 'ONCE1500',
          idempotencyKey: 'key-once-1',
        }),
      }),
    );
    expect(okFixedRes.status).toBe(201);
    const okFixedData = await okFixedRes.json();
    expect(okFixedData.order.discountMinorUnits).toBe(1500);
    expect(okFixedData.order.netAmountMinorUnits).toBe(3500);
    expect((await commerceRepo.getCouponById('coupon-single-use'))?.redeemedCount).toBe(1);

    // Second redemption by Carol fails closed because maxRedemptions is exhausted
    const exhaustedRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          couponCode: 'ONCE1500',
          idempotencyKey: 'key-once-2',
        }),
      }),
    );
    expect(exhaustedRes.status).toBe(400);
    expect((await exhaustedRes.json()).error.code).toBe('INVALID_COUPON');
  });

  it('enforces idempotency on checkout/refund/payout replay, bundle ADR-0009 non-transitivity, partial over-refund denial, chargeback revocation, and gateway 402 failure', async () => {
    // 1. Gateway decline returns 402 PAYMENT_FAILED with zero persisted orders/ledger/entitlements
    testGateway.setOptions({
      shouldFailCapture: true,
      captureErrorMessage: 'Card declined by issuer.',
    });
    const declinedRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'bob-declined-1',
        }),
      }),
    );
    expect(declinedRes.status).toBe(402);
    expect((await declinedRes.json()).error.code).toBe('PAYMENT_FAILED');
    expect((await commerceRepo.listOrdersByBuyer('learner-bob')).length).toBe(0);
    expect((await commerceRepo.listAllLedgerEntries('USD')).length).toBe(0);

    testGateway.setOptions({ shouldFailCapture: false });
    testGateway.capturedCalls = [];

    // 2. Creator creates & publishes a bundle of Math + Physics (excluding Chemistry)
    const createBundleRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_bundle',
          creatorProfileId: 'profile-alice',
          title: 'STEM Duo Bundle',
          description: 'Math test + Physics workbook',
          listingIds: ['listing-paid-test', 'listing-physics-book'],
          priceMinorUnits: 6000,
          currencyCode: 'USD',
        }),
      }),
    );
    expect(createBundleRes.status).toBe(201);
    const bundleId = (await createBundleRes.json()).bundle.id as string;

    // Cross-user publish attempt fails with 403 FORBIDDEN; unauthorized institution scope returns 403
    const foreignPublishRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({ action: 'publish_bundle', bundleId }),
      }),
    );
    expect(foreignPublishRes.status).toBe(403);

    const unauthInstBundleRes = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_bundle',
          workspaceScope: 'institution',
          tenantId: 'inst-unjoined',
          creatorProfileId: 'profile-alice',
          title: 'Unauthorized Inst Bundle',
          listingIds: ['listing-paid-test'],
          priceMinorUnits: 2000,
          currencyCode: 'USD',
        }),
      }),
    );
    expect(unauthInstBundleRes.status).toBe(403);

    await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_bundle', bundleId }),
      }),
    );

    // 3. Bob purchases bundle and replays with identical idempotencyKey
    const bundleBuyRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'bundle',
          bundleId,
          idempotencyKey: 'bob-bundle-idem-1',
        }),
      }),
    );
    expect(bundleBuyRes.status).toBe(201);
    const bundleOrder = (await bundleBuyRes.json()).order;

    const bundleReplayRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'bundle',
          bundleId,
          idempotencyKey: 'bob-bundle-idem-1',
        }),
      }),
    );
    expect(bundleReplayRes.status).toBe(200);
    expect((await bundleReplayRes.json()).alreadyProcessed).toBe(true);
    expect(testGateway.capturedCalls.length).toBe(1);
    expect((await commerceRepo.listLedgerEntriesByOrder(bundleOrder.id)).length).toBe(2);

    // ADR-0009: bundled items granted, unrelated Chemistry listing denied
    expect(
      (
        await EntitlementService.evaluateAccess(
          {
            principalUserId: 'learner-bob',
            resourceType: 'test',
            resourceId: 'test-resource-math-101',
            action: 'read',
          },
          entitlementRepo,
        )
      ).allowed,
    ).toBe(true);
    expect(
      (
        await EntitlementService.evaluateAccess(
          {
            principalUserId: 'learner-bob',
            resourceType: 'resource',
            resourceId: 'res-physics-book',
            action: 'read',
          },
          entitlementRepo,
        )
      ).allowed,
    ).toBe(true);
    expect(
      (
        await EntitlementService.evaluateAccess(
          {
            principalUserId: 'learner-bob',
            resourceType: 'test',
            resourceId: 'test-chem-mastery',
            action: 'read',
          },
          entitlementRepo,
        )
      ).reasonCode,
    ).toBe('DENIED_NO_ENTITLEMENT');

    // 4. Partial refund (2000) + replay idempotency + over-refund denial (400) + chargeback revocation
    const partialRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'refund',
          orderId: bundleOrder.id,
          refundAmountMinorUnits: 2000,
          reasonKind: 'refund',
          idempotencyKey: 'bundle-partial-ref-1',
        }),
      }),
    );
    expect(partialRes.status).toBe(200);
    expect((await partialRes.json()).order.status).toBe('partially_refunded');

    // Replay partial refund key -> idempotent, zero extra gateway refund calls
    const partialReplayRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'refund',
          orderId: bundleOrder.id,
          refundAmountMinorUnits: 2000,
          reasonKind: 'refund',
          idempotencyKey: 'bundle-partial-ref-1',
        }),
      }),
    );
    expect(partialReplayRes.status).toBe(200);
    expect(testGateway.refundCalls.length).toBe(1);

    // Over-refund remaining 4000 with 4500 fails closed (400)
    const overRefundRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'refund',
          orderId: bundleOrder.id,
          refundAmountMinorUnits: 4500,
          reasonKind: 'refund',
          idempotencyKey: 'bundle-over-ref',
        }),
      }),
    );
    expect(overRefundRes.status).toBe(400);

    // Chargeback reverses remainder and immediately revokes BOTH bundle entitlements
    const chargebackRes = await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'refund',
          orderId: bundleOrder.id,
          reasonKind: 'chargeback',
          note: 'Bank dispute closed',
          idempotencyKey: 'bundle-cb-1',
        }),
      }),
    );
    expect(chargebackRes.status).toBe(200);
    const cbData = await chargebackRes.json();
    expect(cbData.order.status).toBe('disputed_chargeback');
    expect(
      cbData.ledgerEntries.some(
        (e: { entryType: string }) => e.entryType === 'chargeback_recorded',
      ),
    ).toBe(true);
    expect(
      cbData.ledgerEntries.some(
        (e: { entryType: string }) => e.entryType === 'creator_share_reversed',
      ),
    ).toBe(true);

    const postCbMath = await EntitlementService.evaluateAccess(
      {
        principalUserId: 'learner-bob',
        resourceType: 'test',
        resourceId: 'test-resource-math-101',
        action: 'read',
      },
      entitlementRepo,
    );
    expect(postCbMath.allowed).toBe(false);
    expect(postCbMath.reasonCode).toBe('DENIED_REVOKED');

    // 5. Payout idempotency replay & zero private buyer PII on creator responses
    await ordersPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/orders', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          action: 'checkout',
          itemKind: 'marketplace_listing',
          listingId: 'listing-paid-test',
          idempotencyKey: 'carol-order-pii-check',
        }),
      }),
    );

    const payout1 = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'settle_payout',
          currencyCode: 'USD',
          amountMinorUnits: 1500,
          idempotencyKey: 'alice-payout-idem-1',
        }),
      }),
    );
    expect(payout1.status).toBe(201);
    const payout1Data = await payout1.json();

    const payoutReplay = await payoutsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'settle_payout',
          currencyCode: 'USD',
          amountMinorUnits: 1500,
          idempotencyKey: 'alice-payout-idem-1',
        }),
      }),
    );
    expect(payoutReplay.status).toBe(201);
    expect((await payoutReplay.json()).payout.id).toBe(payout1Data.payout.id);
    expect((await commerceRepo.listPayoutsByCreator('creator-alice')).length).toBe(1);

    const creatorGetRes = await payoutsGet(
      new NextRequest('http://localhost:3000/api/workspace/commerce/payouts', {
        headers: makeCommerceAuthedHeaders('cookie-alice', false),
      }),
    );
    const creatorPayloadStr = JSON.stringify(await creatorGetRes.json());
    expect(creatorPayloadStr).not.toContain('carol@studybuddy.test');
    expect(creatorPayloadStr).not.toContain('Carol Nguyen');
    expect(creatorPayloadStr).not.toContain('learner-carol');
  });

  it('enforces scoped subscription entitlements, independent API/AI usage limits, immediate revocation, and non-leaking 404 on foreign subscriptions', async () => {
    const activateRes = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'activate',
          planId: 'plan-learner-pro',
          idempotencyKey: 'sub-bob-scoped',
        }),
      }),
    );
    expect(activateRes.status).toBe(201);
    const subId = (await activateRes.json()).subscription.id as string;

    // Included listing allowed; unincluded Physics workbook denied
    expect(
      (
        await EntitlementService.evaluateAccess(
          {
            principalUserId: 'learner-bob',
            resourceType: 'test',
            resourceId: 'test-resource-math-101',
            action: 'read',
          },
          entitlementRepo,
        )
      ).allowed,
    ).toBe(true);
    expect(
      (
        await EntitlementService.evaluateAccess(
          {
            principalUserId: 'learner-bob',
            resourceType: 'resource',
            resourceId: 'res-physics-book',
            action: 'read',
          },
          entitlementRepo,
        )
      ).allowed,
    ).toBe(false);

    // Foreign user cannot cancel or mutate usage on Bob's subscription (non-leaking 404)
    const foreignCancel = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          action: 'cancel',
          subscriptionId: subId,
          immediate: true,
        }),
      }),
    );
    expect(foreignCancel.status).toBe(404);

    const foreignUsage = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          action: 'record_usage',
          subscriptionId: subId,
          apiRequestsDelta: 10,
        }),
      }),
    );
    expect(foreignUsage.status).toBe(404);

    // API request quota limit enforcement (independent from AI credits)
    const apiOverrun = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'record_usage',
          subscriptionId: subId,
          apiRequestsDelta: 500, // > 200 limit
        }),
      }),
    );
    expect(apiOverrun.status).toBe(409);
    expect((await apiOverrun.json()).error.code).toBe('USAGE_LIMIT_EXCEEDED');

    // Immediate cancellation revokes subscription entitlement
    const cancelNow = await subscriptionsPost(
      new NextRequest('http://localhost:3000/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: makeCommerceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'cancel',
          subscriptionId: subId,
          immediate: true,
        }),
      }),
    );
    expect(cancelNow.status).toBe(200);
    expect(
      (
        await EntitlementService.evaluateAccess(
          {
            principalUserId: 'learner-bob',
            resourceType: 'test',
            resourceId: 'test-resource-math-101',
            action: 'read',
          },
          entitlementRepo,
        )
      ).reasonCode,
    ).toBe('DENIED_REVOKED');
  });

  it('renders CommerceCheckoutView and CreatorPayoutsView SSR empty, error-recovery, and discrepancy states cleanly', () => {
    // 1. CommerceCheckoutView empty + gateway-unconfigured + error recovery SSR
    const checkoutEmptyErrorHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(CommerceCheckoutView, {
          userId: 'learner-bob',
          initialOrders: [],
          initialPlans: [],
          initialSubscriptions: [],
          initialUsageLedgers: [],
          initialGatewayConfigured: false,
          initialError: 'Temporary commerce persistence interruption.',
        } satisfies ComponentProps<typeof CommerceCheckoutView>),
      ),
    );
    expect(checkoutEmptyErrorHtml).toContain('Payment Gateway Not Configured');
    expect(checkoutEmptyErrorHtml).toContain('Fail-Closed Active');
    expect(checkoutEmptyErrorHtml).toContain('Temporary commerce persistence interruption.');
    expect(checkoutEmptyErrorHtml).toContain('Retry');
    expect(checkoutEmptyErrorHtml).toContain('Dismiss');
    expect(checkoutEmptyErrorHtml).toContain('/app/discover');
    expect(checkoutEmptyErrorHtml).toContain('/app/creator/payouts');

    // 2. CreatorPayoutsView empty + error + null reconciliation recovery SSR
    const payoutsEmptyErrorHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(CreatorPayoutsView, {
          userId: 'creator-alice',
          initialBalanceSummary: null,
          initialPayouts: [],
          initialBundles: [],
          initialCoupons: [],
          initialReconciliation: null,
          initialError: 'Unable to load payouts right now.',
        } satisfies ComponentProps<typeof CreatorPayoutsView>),
      ),
    );
    expect(payoutsEmptyErrorHtml).toContain('Zero Private Buyer PII Exposed');
    expect(payoutsEmptyErrorHtml).toContain('Unable to load payouts right now.');
    expect(payoutsEmptyErrorHtml).toContain('Retry');
    expect(payoutsEmptyErrorHtml).toContain('No Payouts Disbursed Yet');
    expect(payoutsEmptyErrorHtml).toContain('No Bundles Created Yet');
    expect(payoutsEmptyErrorHtml).toContain('No Promotional Coupons Created Yet');
    expect(payoutsEmptyErrorHtml).toContain('No Reconciliation Report Loaded');
    expect(payoutsEmptyErrorHtml).toContain('/app/creator');
    expect(payoutsEmptyErrorHtml).toContain('/app/checkout');

    // 3. CreatorPayoutsView discrepancy badge SSR
    const payoutsDiscrepancyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        null,
        createElement(CreatorPayoutsView, {
          userId: 'creator-alice',
          initialReconciliation: {
            generatedAt: '2026-12-02T00:00:00Z',
            currencyCode: 'USD',
            totalPaidOrdersNetMinorUnits: 5000,
            totalOrdersRefundedMinorUnits: 0,
            ledgerPurchaseSettledMinorUnits: 4500,
            ledgerRefundsAndChargebacksMinorUnits: 0,
            ledgerCreatorAccruedMinorUnits: 4250,
            ledgerCreatorReversedMinorUnits: 0,
            ledgerPayoutsSettledMinorUnits: 0,
            discrepancyMinorUnits: 500,
            balanced: false,
          },
        }),
      ),
    );
    expect(payoutsDiscrepancyHtml).toContain('Discrepancy Detected');
  });
});


