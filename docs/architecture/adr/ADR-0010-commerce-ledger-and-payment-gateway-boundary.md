# ADR-0010 — Commerce Ledger, Payment Gateway Boundary & Subscription Usage Architecture (Appendix B #17)

- **Status:** ACCEPTED
- **Date:** 2026-12-02
- **Approval Date:** 2026-12-02
- **Approver:** Project Owner (`Thangboiahi`)
- **Decision owner:** Project Owner (`Thangboiahi`)
- **Related phase/task:** Phase 14 / `P14-01` (blocks `P14-02`–`P14-03`)
- **Related requirements:** `docs/product/MASTER_BLUEPRINT.md` (§16, §17, §20, §22.5, §23, §42 Phase 14, Appendix B #17); `docs/product/REQUIREMENTS_REGISTER.md` (`REQ-CORE-04`, `REQ-MKT-01`, `REQ-MKT-02`, `REQ-SEC-02`); [`../DATA_MODEL.md`](../DATA_MODEL.md); [`ADR-0009-central-entitlement-evaluation-contract.md`](ADR-0009-central-entitlement-evaluation-contract.md)

## Context

Phase 13 delivered community discovery, creator profiles, unlisted sharing, and access grants without payment processing. Phase 14 introduces monetization, direct purchases, bundle sales, promotional coupons, recurring subscription tiers, creator revenue-share ledgers, refund/chargeback reversal flows, and financial reconciliation.

Without an explicit architecture for commerce ledgers and payment gateways:
1. Client-side tampering could inject discounted or zero prices.
2. Direct coupling to specific payment processors (e.g. Stripe, Razorpay) would prevent offline testing, container builds, and localized currency gateways.
3. Subscription memberships could accidentally grant broad, blanket access to creator-owned products or bleed into AI inference credit budgets.
4. Refunds or chargebacks might leave active access grants intact, creating financial and piracy leaks.

## Decision Drivers

- **Server-Authoritative Pricing (Blueprint §17, §23):** Server-side catalog definitions (`MarketplaceListingRecord`, `CommerceBundleRecord`, `SubscriptionPlanRecord`) govern prices. Client submissions containing prices or payment confirmations are strictly untrusted.
- **Fail-Closed Payment Boundary:** The application must run safely in development, preview, and test environments without live payment gateway credentials. Missing credentials fail closed with `PAYMENT_GATEWAY_NOT_CONFIGURED` (503).
- **Append-Only Immutable Financial Ledger:** Financial events (`purchase_settled`, `refund_issued`, `chargeback_recorded`, `creator_share_accrued`, `creator_share_reversed`, `payout_scheduled`, `payout_settled`) are immutable write-once records with zero `update` or `delete` methods.
- **Idempotency Across Commerce Lifecycle:** Checkouts, refunds, and creator payouts must enforce caller-provided or system-generated `idempotencyKey` deduplication.
- **Decoupled Subscription & Usage Meters:** Subscriptions grant access ONLY to explicit `includedListingIds`. AI inference credits and developer API request quotas reside in dedicated `SubscriptionUsageLedgerRecord` entries, never conflated with content access entitlements.
- **Immediate Entitlement Revocation on Refund/Dispute:** Full refunds or chargebacks immediately revoke buyer entitlements via `EntitlementService.revokeEntitlement()`.

## Options Considered

### Option A — Direct Client-Side Checkout via Payment SDKs
Invoke Stripe Checkout or Razorpay modal directly from the browser and rely on client-side success callbacks to grant entitlements.
- **Disadvantages:** Vulnerable to client-side request interception and payload forgery; lacks server-side financial ledger; impossible to test reliably in sandbox environments without live webhook endpoints.
- **Rejected.**

### Option B — Monolithic Balance Table with In-Place Updates
Store mutable `balanceMinorUnits` directly on the user/creator profile and mutate it with `+` and `-` increments.
- **Disadvantages:** Fails financial audit standards; race conditions cause balance discrepancies; impossible to reconcile historical discrepancies or inspect refund reversals.
- **Rejected.**

### Option C — Server-Authoritative Engine + Adapter Boundary + Append-Only Double-Entry Ledger (Adopted)
1. Server verifies catalog pricing and coupon constraints before initiating payment.
2. `PaymentGatewayAdapter` interface with fail-closed default `UnconfiguredPaymentGatewayAdapter` and deterministic `TestPaymentGatewayAdapter`.
3. Append-only `FinancialLedgerEntry` collection for all monetary movements.
4. Central `EntitlementService` (`ADR-0009`) issuance on purchase and dynamic revocation on refund.
5. Creator balance calculated dynamically (`accrued - reversed - settledPayouts`).
6. Automated reconciliation returning `balanced: true` and `discrepancyMinorUnits: 0`.

## Architecture & Implementation Principles

1. **Payment Gateway Adapter Contract:**
   ```ts
   export interface PaymentGatewayAdapter {
     readonly providerKind: PaymentGatewayProviderKind;
     isConfigured(): boolean;
     capturePayment(input: CapturePaymentInput): Promise<CapturePaymentResult>;
     issueRefund(input: GatewayRefundInput): Promise<GatewayRefundResult>;
   }
   ```
2. **Double-Entry Ledger Integrity:**
   Every settled order creates `purchase_settled` (buyer debit/platform credit) and, if a third-party seller exists, `creator_share_accrued` (platform payable/creator credit). Refunds create `refund_issued` and `creator_share_reversed`.
3. **Coupon Validation:**
   Enforces active date windows (`validFrom <= now <= validUntil`), redemption caps (`redeemedCount < maxRedemptions`), currency alignment, and listing/bundle restrictions before computing net price.
4. **Subscription Scope & Usage Metering:**
   Subscription plans specify `includedListingIds`. Usage ledgers (`subscriptionUsageLedgers`) track `aiCreditsConsumed` and `apiRequestsConsumed` against monthly allowances. Exceeding limits returns `USAGE_LIMIT_EXCEEDED` (403).
5. **Dynamic Entitlement Revocation:**
   On full refund or chargeback, all `order.grantedEntitlementIds` are revoked in `EntitlementRepository`, causing `EntitlementService.evaluateAccess()` to immediately deny access (`DENIED_REVOKED`).

## Consequences

- **Positive:** High auditability, zero client price manipulation, fail-closed security, robust financial reconciliation, deterministic offline testing.
- **Negative:** Requires creating financial ledger entries for every transaction, slightly increasing write volume (well within Cloud Firestore and Cloud SQL free tiers).
