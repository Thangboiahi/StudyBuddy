'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Layers,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Tag,
  Zap,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import {
  Button,
  Checkbox,
  Input,
  Select,
  Tabs,
  useToast,
  type SelectOption,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  formatLedgerEntryTypeLabel,
  formatMinorUnitsToPrice,
  formatOrderStatusLabel,
  type CommerceItemKindClient,
  type FinancialLedgerEntryClient,
  type PurchaseOrderClient,
  type SubscriptionPlanClient,
  type SubscriptionUsageLedgerClient,
  type UserSubscriptionClient,
} from './commerceClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

function buildIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export interface CommerceCheckoutViewProps {
  readonly userId: string;
  readonly initialOrders?: readonly PurchaseOrderClient[];
  readonly initialPlans?: readonly SubscriptionPlanClient[];
  readonly initialSubscriptions?: readonly UserSubscriptionClient[];
  readonly initialUsageLedgers?: readonly SubscriptionUsageLedgerClient[];
  readonly initialGatewayConfigured?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const ITEM_KIND_OPTIONS: readonly SelectOption[] = [
  { value: 'marketplace_listing', label: 'Marketplace Listing (Single Item)' },
  { value: 'bundle', label: 'Multi-Product Bundle' },
  { value: 'subscription_plan', label: 'Recurring Subscription Plan' },
];

export function CommerceCheckoutView({
  userId,
  initialOrders = [],
  initialPlans = [],
  initialSubscriptions = [],
  initialUsageLedgers = [],
  initialGatewayConfigured = false,
  initialError = null,
}: CommerceCheckoutViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState('checkout');
  const [orders, setOrders] = useState<readonly PurchaseOrderClient[]>(initialOrders);
  const [plans, setPlans] = useState<readonly SubscriptionPlanClient[]>(initialPlans);
  const [subscriptions, setSubscriptions] =
    useState<readonly UserSubscriptionClient[]>(initialSubscriptions);
  const [usageLedgers, setUsageLedgers] =
    useState<readonly SubscriptionUsageLedgerClient[]>(initialUsageLedgers);
  const [gatewayConfigured, setGatewayConfigured] = useState<boolean>(initialGatewayConfigured);

  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingSubscriptions, setLoadingSubscriptions] = useState(false);
  const [orderActionError, setOrderActionError] = useState<string | null>(initialError);
  const [subscriptionActionError, setSubscriptionActionError] = useState<string | null>(null);

  // Checkout form state (preserved on error)
  const [checkoutItemKind, setCheckoutItemKind] =
    useState<CommerceItemKindClient>('marketplace_listing');
  const [checkoutItemId, setCheckoutItemId] = useState('');
  const [checkoutCouponCode, setCheckoutCouponCode] = useState('');
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [lastCheckoutResult, setLastCheckoutResult] = useState<{
    readonly order: PurchaseOrderClient;
    readonly alreadyProcessed: boolean;
  } | null>(null);

  // Order details / ledger entries state
  const [selectedOrderIdForLedger, setSelectedOrderIdForLedger] = useState<string | null>(null);
  const [ledgerEntriesMap, setLedgerEntriesMap] = useState<
    Record<string, readonly FinancialLedgerEntryClient[]>
  >({});
  const [loadingLedgerOrderId, setLoadingLedgerOrderId] = useState<string | null>(null);

  // Refund confirmation state
  const [refundOrderId, setRefundOrderId] = useState<string | null>(null);
  const [refundReasonKind, setRefundReasonKind] = useState<'refund' | 'chargeback'>('refund');
  const [refundNote, setRefundNote] = useState('');
  const [confirmRefundRevocation, setConfirmRefundRevocation] = useState(false);
  const [refundSubmitting, setRefundSubmitting] = useState(false);

  // Subscription action & confirmation state
  const [activatingPlanId, setActivatingPlanId] = useState<string | null>(null);
  const [cancelDraftSubId, setCancelDraftSubId] = useState<string | null>(null);
  const [cancellingSubId, setCancellingSubId] = useState<string | null>(null);
  const [confirmCancelImmediate, setConfirmCancelImmediate] = useState(false);
  const [recordingUsageSubId, setRecordingUsageSubId] = useState<string | null>(null);

  // Last failed operation trackers for non-destructive inline Retry controls
  const [failedOrderOp, setFailedOrderOp] = useState<
    | { readonly type: 'refresh' }
    | { readonly type: 'checkout' }
    | { readonly type: 'refund' }
    | { readonly type: 'ledger'; readonly orderId: string }
    | null
  >(initialError ? { type: 'refresh' } : null);
  const [failedSubOp, setFailedSubOp] = useState<
    | { readonly type: 'refresh' }
    | { readonly type: 'activate'; readonly planId: string }
    | { readonly type: 'cancel'; readonly subscriptionId: string }
    | {
        readonly type: 'usage';
        readonly subscriptionId: string;
        readonly aiDelta: number;
        readonly apiDelta: number;
      }
    | null
  >(null);

  const refreshOrders = async () => {
    setLoadingOrders(true);
    setOrderActionError(null);
    setFailedOrderOp(null);
    try {
      const res = await fetch('/api/workspace/commerce/orders', {
        headers: { 'Cache-Control': 'no-store' },
      });
      if (!res.ok) {
        const body = (await res.json()) as ApiErrorPayload;
        throw new Error(body.error?.message ?? 'Failed to load orders.');
      }
      const data = (await res.json()) as {
        orders: readonly PurchaseOrderClient[];
        gatewayConfigured: boolean;
      };
      setOrders(data.orders);
      setGatewayConfigured(data.gatewayConfigured);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to refresh orders.';
      setOrderActionError(msg);
      setFailedOrderOp({ type: 'refresh' });
    } finally {
      setLoadingOrders(false);
    }
  };

  const refreshSubscriptions = async () => {
    setLoadingSubscriptions(true);
    setSubscriptionActionError(null);
    setFailedSubOp(null);
    try {
      const res = await fetch('/api/workspace/commerce/subscriptions', {
        headers: { 'Cache-Control': 'no-store' },
      });
      if (!res.ok) {
        const body = (await res.json()) as ApiErrorPayload;
        throw new Error(body.error?.message ?? 'Failed to load subscriptions.');
      }
      const data = (await res.json()) as {
        plans: readonly SubscriptionPlanClient[];
        subscriptions: readonly UserSubscriptionClient[];
        usageLedgers: readonly SubscriptionUsageLedgerClient[];
      };
      setPlans(data.plans);
      setSubscriptions(data.subscriptions);
      setUsageLedgers(data.usageLedgers);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to refresh subscriptions.';
      setSubscriptionActionError(msg);
      setFailedSubOp({ type: 'refresh' });
    } finally {
      setLoadingSubscriptions(false);
    }
  };

  const executeCheckout = async () => {
    if (!checkoutItemId.trim()) {
      pushToast({
        title: 'Item ID required',
        description: 'Please enter a target ID to purchase.',
        variant: 'danger',
      });
      return;
    }

    setCheckoutSubmitting(true);
    setOrderActionError(null);
    setFailedOrderOp(null);
    setLastCheckoutResult(null);

    const idempotencyKey = buildIdempotencyKey('chk');
    const payload: Record<string, unknown> = {
      action: 'checkout',
      idempotencyKey,
      itemKind: checkoutItemKind,
    };
    if (checkoutItemKind === 'marketplace_listing') payload.listingId = checkoutItemId.trim();
    if (checkoutItemKind === 'bundle') payload.bundleId = checkoutItemId.trim();
    if (checkoutItemKind === 'subscription_plan') payload.subscriptionPlanId = checkoutItemId.trim();
    if (checkoutCouponCode.trim()) payload.couponCode = checkoutCouponCode.trim();

    try {
      const res = await fetch('/api/workspace/commerce/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        order?: PurchaseOrderClient;
        alreadyProcessed?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error?.message ?? 'Checkout failed.');
      }

      setLastCheckoutResult({
        order: data.order,
        alreadyProcessed: Boolean(data.alreadyProcessed),
      });
      pushToast({
        title: data.alreadyProcessed ? 'Order already settled' : 'Order settled successfully',
        description: `Order #${data.order.id} for ${formatMinorUnitsToPrice(data.order.netAmountMinorUnits, data.order.currencyCode)}. Entitlements issued.`,
        variant: 'success',
      });
      void refreshOrders();
      if (checkoutItemKind === 'subscription_plan') {
        void refreshSubscriptions();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Checkout encountered an error.';
      setOrderActionError(msg);
      setFailedOrderOp({ type: 'checkout' });
      pushToast({ title: 'Checkout declined', description: msg, variant: 'danger' });
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeCheckout();
  };

  const handleFetchLedgerEntries = async (orderId: string) => {
    if (ledgerEntriesMap[orderId]) {
      setSelectedOrderIdForLedger(selectedOrderIdForLedger === orderId ? null : orderId);
      return;
    }

    setLoadingLedgerOrderId(orderId);
    setOrderActionError(null);
    setFailedOrderOp(null);
    try {
      const res = await fetch(`/api/workspace/commerce/orders?orderId=${encodeURIComponent(orderId)}`, {
        headers: { 'Cache-Control': 'no-store' },
      });
      if (!res.ok) {
        const body = (await res.json()) as ApiErrorPayload;
        throw new Error(body.error?.message ?? 'Failed to load ledger trail.');
      }
      const data = (await res.json()) as {
        order: PurchaseOrderClient;
        ledgerEntries: readonly FinancialLedgerEntryClient[];
      };
      setLedgerEntriesMap((prev) => ({ ...prev, [orderId]: data.ledgerEntries }));
      setSelectedOrderIdForLedger(orderId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load ledger entries.';
      setOrderActionError(msg);
      setFailedOrderOp({ type: 'ledger', orderId });
      pushToast({
        title: 'Ledger fetch failed',
        description: msg,
        variant: 'danger',
      });
    } finally {
      setLoadingLedgerOrderId(null);
    }
  };

  const executeRefund = async () => {
    if (!refundOrderId) return;
    if (!confirmRefundRevocation) {
      pushToast({
        title: 'Confirmation required',
        description: 'Confirm that issuing a full refund revokes linked access entitlements.',
        variant: 'warning',
      });
      return;
    }

    setRefundSubmitting(true);
    setOrderActionError(null);
    setFailedOrderOp(null);

    const idempotencyKey = buildIdempotencyKey('ref');
    try {
      const res = await fetch('/api/workspace/commerce/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'refund',
          orderId: refundOrderId,
          idempotencyKey,
          reasonKind: refundReasonKind,
          note: refundNote.trim() || 'Refund requested via buyer portal',
        }),
      });

      const data = (await res.json()) as {
        order?: PurchaseOrderClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error?.message ?? 'Refund request failed.');
      }

      pushToast({
        title: 'Refund processed',
        description: `Order #${refundOrderId} updated. Scoped entitlements revoked immediately per ADR-0010.`,
        variant: 'success',
      });
      setRefundOrderId(null);
      setRefundNote('');
      setConfirmRefundRevocation(false);
      void refreshOrders();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Refund failed.';
      setOrderActionError(msg);
      setFailedOrderOp({ type: 'refund' });
      pushToast({ title: 'Refund failed', description: msg, variant: 'danger' });
    } finally {
      setRefundSubmitting(false);
    }
  };

  const handleRefundSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeRefund();
  };

  const handleActivatePlan = async (planId: string) => {
    setActivatingPlanId(planId);
    setSubscriptionActionError(null);
    setFailedSubOp(null);
    try {
      const res = await fetch('/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'activate',
          planId,
          idempotencyKey: buildIdempotencyKey('sub'),
        }),
      });

      const data = (await res.json()) as {
        subscription?: UserSubscriptionClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.subscription) {
        throw new Error(data.error?.message ?? 'Subscription activation failed.');
      }

      pushToast({
        title: 'Subscription activated',
        description: 'Plan activated with included listing entitlements and dedicated usage meters.',
        variant: 'success',
      });
      void refreshSubscriptions();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Activation encountered an error.';
      setSubscriptionActionError(msg);
      setFailedSubOp({ type: 'activate', planId });
      pushToast({ title: 'Activation failed', description: msg, variant: 'danger' });
    } finally {
      setActivatingPlanId(null);
    }
  };

  const handleCancelSubscription = async (subscriptionId: string) => {
    setCancellingSubId(subscriptionId);
    setSubscriptionActionError(null);
    setFailedSubOp(null);
    try {
      const res = await fetch('/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'cancel',
          subscriptionId,
          immediate: confirmCancelImmediate,
        }),
      });

      const data = (await res.json()) as {
        subscription?: UserSubscriptionClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.subscription) {
        throw new Error(data.error?.message ?? 'Cancellation failed.');
      }

      pushToast({
        title: 'Subscription updated',
        description: confirmCancelImmediate
          ? 'Subscription cancelled immediately; entitlements revoked.'
          : 'Subscription will remain active until period end and will not renew.',
        variant: 'info',
      });
      setCancelDraftSubId(null);
      setConfirmCancelImmediate(false);
      void refreshSubscriptions();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cancellation encountered an error.';
      setSubscriptionActionError(msg);
      setFailedSubOp({ type: 'cancel', subscriptionId });
      pushToast({ title: 'Cancellation failed', description: msg, variant: 'danger' });
    } finally {
      setCancellingSubId(null);
    }
  };

  const handleRecordUsageTest = async (subscriptionId: string, aiDelta = 10, apiDelta = 5) => {
    setRecordingUsageSubId(subscriptionId);
    setSubscriptionActionError(null);
    setFailedSubOp(null);
    try {
      const res = await fetch('/api/workspace/commerce/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'record_usage',
          subscriptionId,
          aiCreditsDelta: aiDelta,
          apiRequestsDelta: apiDelta,
        }),
      });

      const data = (await res.json()) as {
        usageLedger?: SubscriptionUsageLedgerClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.usageLedger) {
        throw new Error(data.error?.message ?? 'Usage consumption failed.');
      }

      pushToast({
        title: 'Usage recorded',
        description: `+${aiDelta} AI credits, +${apiDelta} API requests recorded in separate usage ledger.`,
        variant: 'success',
      });
      void refreshSubscriptions();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Usage update rejected.';
      setSubscriptionActionError(msg);
      setFailedSubOp({ type: 'usage', subscriptionId, aiDelta, apiDelta });
      pushToast({ title: 'Usage limit reached', description: msg, variant: 'warning' });
    } finally {
      setRecordingUsageSubId(null);
    }
  };

  const handleRetryOrderAction = () => {
    if (!failedOrderOp || failedOrderOp.type === 'refresh') {
      void refreshOrders();
      return;
    }
    if (failedOrderOp.type === 'checkout') {
      void executeCheckout();
      return;
    }
    if (failedOrderOp.type === 'refund') {
      void executeRefund();
      return;
    }
    if (failedOrderOp.type === 'ledger') {
      void handleFetchLedgerEntries(failedOrderOp.orderId);
    }
  };

  const handleRetrySubAction = () => {
    if (!failedSubOp || failedSubOp.type === 'refresh') {
      void refreshSubscriptions();
      return;
    }
    if (failedSubOp.type === 'activate') {
      void handleActivatePlan(failedSubOp.planId);
      return;
    }
    if (failedSubOp.type === 'cancel') {
      void handleCancelSubscription(failedSubOp.subscriptionId);
      return;
    }
    if (failedSubOp.type === 'usage') {
      void handleRecordUsageTest(
        failedSubOp.subscriptionId,
        failedSubOp.aiDelta,
        failedSubOp.apiDelta,
      );
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Title & Navigation Header */}
      <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
            <Link
              href="/app"
              className="transition-colors hover:text-[var(--color-brand-primary-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              Learner Workspace
            </Link>
            <span>/</span>
            <span className="font-medium text-[var(--color-text)]">Checkout &amp; Subscriptions</span>
          </div>
          <h1 className="flex items-center gap-3 text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
            <CreditCard className="h-7 w-7 text-[var(--color-brand-primary-ink)]" aria-hidden="true" />
            Commerce &amp; Subscriptions
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-text-muted)]">
            Server-authoritative checkout, promotional coupon evaluation, non-transferable access
            licensing per ADR-0009/0010, and scoped recurring subscriptions with separate usage
            ledgers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app/discover"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            Discover Content
          </Link>
          <Link
            href="/app/creator/payouts"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            Creator Payouts
          </Link>
        </div>
      </div>

      {/* Payment Gateway Readiness Notice (ADR-0010) */}
      {!gatewayConfigured && (
        <div
          role="region"
          aria-label="Payment Gateway Readiness Review"
          className="flex items-start gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 sm:p-5"
        >
          <div className="shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text-muted)]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Payment Gateway Not Configured
              </h2>
              <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text-muted)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Fail-Closed Active
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
              Live payment processing fails closed with{' '}
              <code className="font-mono text-[var(--color-text)]">PAYMENT_GATEWAY_NOT_CONFIGURED</code>{' '}
              until gateway credentials (e.g. Stripe/Razorpay) and jurisdictional readiness reviews
              are completed per ADR-0010. Automated tests and simulated environments operate via
              deterministic test adapters without real credit card capture.
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs
        ariaLabel="Commerce checkout workspace sections"
        value={activeTab}
        onValueChange={setActiveTab}
        items={[
          {
            id: 'checkout',
            label: 'Server-Authoritative Checkout',
            content: (
              <div className="space-y-6">
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                      <Tag className="h-5 w-5 text-[var(--color-brand-primary-ink)]" aria-hidden="true" />
                      Server-Authoritative Checkout
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Prices and discounts are evaluated authoritatively on the server.
                      Client-submitted prices and payment status are rejected.
                    </p>
                  </div>

                  {orderActionError && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                        <div>
                          <span className="font-semibold">Checkout Notice: </span>
                          <span>{orderActionError}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleRetryOrderAction}
                          disabled={checkoutSubmitting || loadingOrders || refundSubmitting}
                          aria-label="Retry checkout action"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Retry</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setOrderActionError(null);
                            setFailedOrderOp(null);
                          }}
                          aria-label="Dismiss checkout error"
                        >
                          Dismiss
                        </Button>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleCheckoutSubmit} className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Select
                        id="checkout-item-kind"
                        label="Purchase Item Kind"
                        options={ITEM_KIND_OPTIONS}
                        value={checkoutItemKind}
                        onChange={(e) =>
                          setCheckoutItemKind(e.target.value as CommerceItemKindClient)
                        }
                      />

                      <Input
                        id="checkout-item-id"
                        label={`Target Resource ID (${checkoutItemKind})`}
                        placeholder={
                          checkoutItemKind === 'marketplace_listing'
                            ? 'e.g. lst_maths_revision'
                            : checkoutItemKind === 'bundle'
                              ? 'e.g. bnd_stem_mastery'
                              : 'e.g. sub_pro_monthly'
                        }
                        value={checkoutItemId}
                        onChange={(e) => setCheckoutItemId(e.target.value)}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <Input
                        id="checkout-coupon"
                        label="Promotional Coupon Code (Optional)"
                        placeholder="e.g. WELCOME20 or SCHOLAR50"
                        value={checkoutCouponCode}
                        onChange={(e) => setCheckoutCouponCode(e.target.value.toUpperCase())}
                      />

                      <div className="min-w-0">
                        <span className="mb-1.5 block text-sm font-medium text-[var(--color-text)]">
                          List Price &amp; Currency
                        </span>
                        <div className="flex min-h-11 items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-sm text-[var(--color-text-muted)]">
                          <span>Server-authoritative lookup</span>
                          <span className="font-mono text-xs text-[var(--color-text)]">
                            Read-only at checkout
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* ADR-0009 & ADR-0010 Scoped Licence Notice */}
                    <div className="space-y-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-xs text-[var(--color-text-muted)]">
                      <div className="flex items-center gap-2 font-semibold text-[var(--color-text)]">
                        <ShieldCheck
                          className="h-4 w-4 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        <span>ADR-0009 Non-Transferable Access Licensing</span>
                      </div>
                      <p>
                        Purchasing unlocks access strictly for the authenticated universal learner
                        account (<code className="font-mono text-[var(--color-text)]">{userId}</code>
                        ). Access grants never transfer creator copyright, intellectual property, or
                        unrestricted redistribution rights.
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={checkoutSubmitting || !checkoutItemId.trim()}
                        isLoading={checkoutSubmitting}
                        loadingLabel="Settling Order..."
                        className="min-w-40"
                      >
                        <span>Complete Checkout</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </form>

                  {/* Recent Checkout Result Display */}
                  {lastCheckoutResult && (
                    <div
                      role="region"
                      aria-label="Recent Checkout Confirmation"
                      className="mt-6 space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-[var(--color-text)]">
                          <CheckCircle2
                            className="h-5 w-5 text-[var(--color-success-ink)]"
                            aria-hidden="true"
                          />
                          <span>Order Confirmation</span>
                        </div>
                        <span className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                          {lastCheckoutResult.alreadyProcessed
                            ? 'Idempotent Replay'
                            : 'Newly Settled'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pt-1 text-xs sm:grid-cols-4">
                        <div>
                          <span className="block text-[var(--color-text-muted)]">Order ID</span>
                          <span className="font-mono font-medium text-[var(--color-text)]">
                            {lastCheckoutResult.order.id}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[var(--color-text-muted)]">Net Amount</span>
                          <span className="font-medium text-[var(--color-text)]">
                            {formatMinorUnitsToPrice(
                              lastCheckoutResult.order.netAmountMinorUnits,
                              lastCheckoutResult.order.currencyCode,
                            )}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[var(--color-text-muted)]">Status</span>
                          <span className="font-medium text-[var(--color-text)]">
                            {formatOrderStatusLabel(lastCheckoutResult.order.status)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[var(--color-text-muted)]">
                            Entitlements Granted
                          </span>
                          <span className="font-mono text-[var(--color-text)]">
                            {lastCheckoutResult.order.grantedEntitlementIds.length} grant(s)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: 'subscriptions',
            label: `Subscriptions & Usage (${subscriptions.length})`,
            content: (
              <div className="space-y-6">
                {subscriptionActionError && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      <div>
                        <span className="font-semibold">Subscription Notice: </span>
                        <span>{subscriptionActionError}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleRetrySubAction}
                        disabled={loadingSubscriptions || Boolean(activatingPlanId) || Boolean(cancellingSubId)}
                        aria-label="Retry subscription action"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Retry</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSubscriptionActionError(null);
                          setFailedSubOp(null);
                        }}
                        aria-label="Dismiss subscription error"
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                )}

                {/* Active User Subscriptions & Usage Meters */}
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                        <Zap
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        My Subscriptions &amp; Independent Usage Ledgers
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Subscriptions unlock only configured content items. AI inference credits and
                        API units operate on separate, independent usage meters.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void refreshSubscriptions()}
                      disabled={loadingSubscriptions}
                      isLoading={loadingSubscriptions}
                      loadingLabel="Refreshing..."
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Refresh</span>
                    </Button>
                  </div>

                  {subscriptions.length === 0 ? (
                    <StateSurface
                      title="No Active Subscriptions"
                      description="You are currently not enrolled in any recurring subscription tier. Explore available plans below or browse paid listings in the community marketplace."
                      variant="empty"
                      actionLabel="Explore Marketplace"
                      actionHref="/app/discover"
                      secondaryActionLabel="Creator Payouts"
                      secondaryActionHref="/app/creator/payouts"
                    />
                  ) : (
                    <div className="space-y-6">
                      {subscriptions.map((sub) => {
                        const matchingPlan = plans.find((p) => p.id === sub.planId);
                        const matchingUsage = usageLedgers.find(
                          (u) => u.subscriptionId === sub.id,
                        );

                        const aiCreditsUsed = matchingUsage?.aiCreditsConsumed ?? 0;
                        const aiCreditsLimit =
                          matchingUsage?.aiCreditsLimit ??
                          matchingPlan?.aiCreditMonthlyAllowance ??
                          1000;
                        const aiCreditsPct = Math.min(
                          100,
                          Math.round((aiCreditsUsed / Math.max(1, aiCreditsLimit)) * 100),
                        );

                        const apiReqsUsed = matchingUsage?.apiRequestsConsumed ?? 0;
                        const apiReqsLimit =
                          matchingUsage?.apiRequestsLimit ??
                          matchingPlan?.apiRequestMonthlyAllowance ??
                          500;
                        const apiReqsPct = Math.min(
                          100,
                          Math.round((apiReqsUsed / Math.max(1, apiReqsLimit)) * 100),
                        );

                        const isCancelPanelOpen = cancelDraftSubId === sub.id;

                        return (
                          <div
                            key={sub.id}
                            className="space-y-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-5"
                          >
                            <div className="flex flex-col gap-3 border-b border-[var(--color-divider)] pb-4 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-base font-semibold text-[var(--color-text)]">
                                    {matchingPlan?.title ?? `Plan #${sub.planId}`}
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                                    {sub.status === 'active' ? (
                                      <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                    ) : (
                                      <Clock className="h-3 w-3 text-[var(--color-text-muted)]" aria-hidden="true" />
                                    )}
                                    {sub.status}
                                  </span>
                                  {sub.cancelAtPeriodEnd && sub.status === 'active' && (
                                    <span className="inline-flex items-center gap-1 rounded border border-[var(--color-warning)] bg-[var(--color-warning-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--color-warning-ink)]">
                                      <Clock className="h-3 w-3" aria-hidden="true" />
                                      Cancels at period end
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                                  Subscription #{sub.id} · Current billing period ends{' '}
                                  <span className="font-medium text-[var(--color-text)]">
                                    {new Date(sub.currentPeriodEndAt).toLocaleDateString()}
                                  </span>
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={sub.status !== 'active' || cancellingSubId === sub.id}
                                  onClick={() => {
                                    setCancelDraftSubId(isCancelPanelOpen ? null : sub.id);
                                    setConfirmCancelImmediate(false);
                                  }}
                                >
                                  {isCancelPanelOpen ? 'Close Cancel Options' : 'Cancel Subscription'}
                                </Button>
                              </div>
                            </div>

                            {isCancelPanelOpen && (
                              <div
                                role="region"
                                aria-label="Subscription Cancellation Confirmation"
                                className="space-y-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                              >
                                <p className="text-xs font-medium text-[var(--color-text)]">
                                  Choose how to cancel subscription #{sub.id}:
                                </p>
                                <Checkbox
                                  label="Immediate cancellation (revokes included entitlements immediately)"
                                  hint="Leave unchecked to keep access until the end of the current billing period."
                                  checked={confirmCancelImmediate}
                                  onChange={(e) => setConfirmCancelImmediate(e.target.checked)}
                                />
                                <div className="flex flex-wrap justify-end gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setCancelDraftSubId(null);
                                      setConfirmCancelImmediate(false);
                                    }}
                                  >
                                    Keep Active
                                  </Button>
                                  <Button
                                    variant={confirmCancelImmediate ? 'danger' : 'primary'}
                                    size="sm"
                                    isLoading={cancellingSubId === sub.id}
                                    loadingLabel="Cancelling..."
                                    onClick={() => void handleCancelSubscription(sub.id)}
                                  >
                                    {confirmCancelImmediate
                                      ? 'Confirm Immediate Cancellation'
                                      : 'Confirm Period-End Cancellation'}
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Usage Meters */}
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                              {/* AI Credits Meter */}
                              <div className="space-y-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
                                    <Sparkles
                                      className="h-3.5 w-3.5 text-[var(--color-brand-primary-ink)]"
                                      aria-hidden="true"
                                    />
                                    AI Credits (Monthly Allowance)
                                  </span>
                                  <span className="font-mono text-[var(--color-text-muted)]">
                                    {aiCreditsUsed} / {aiCreditsLimit} ({aiCreditsPct}%)
                                  </span>
                                </div>
                                <div
                                  role="progressbar"
                                  aria-valuenow={aiCreditsPct}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label="AI Credits consumed"
                                  className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]"
                                >
                                  <div
                                    className="h-full bg-[var(--color-brand-primary)] transition-all duration-300"
                                    style={{ width: `${aiCreditsPct}%` }}
                                  />
                                </div>
                                <p className="text-xs text-[var(--color-text-muted)]">
                                  Dedicated AI credit usage ledger. Consumption does not affect
                                  content access permissions.
                                </p>
                              </div>

                              {/* API Requests Meter */}
                              <div className="space-y-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
                                    <Zap
                                      className="h-3.5 w-3.5 text-[var(--color-brand-primary-ink)]"
                                      aria-hidden="true"
                                    />
                                    API Requests (Monthly Allowance)
                                  </span>
                                  <span className="font-mono text-[var(--color-text-muted)]">
                                    {apiReqsUsed} / {apiReqsLimit} ({apiReqsPct}%)
                                  </span>
                                </div>
                                <div
                                  role="progressbar"
                                  aria-valuenow={apiReqsPct}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label="API Requests consumed"
                                  className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-raised)]"
                                >
                                  <div
                                    className="h-full bg-[var(--color-brand-secondary)] transition-all duration-300"
                                    style={{ width: `${apiReqsPct}%` }}
                                  />
                                </div>
                                <p className="text-xs text-[var(--color-text-muted)]">
                                  Dedicated API volume ledger. Independent of AI credits and library
                                  access grants.
                                </p>
                              </div>
                            </div>

                            {/* Usage simulation buttons */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-divider)] pt-3 text-xs">
                              <span className="text-[var(--color-text-muted)]">
                                Record discrete consumption units into separate usage ledger:
                              </span>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={sub.status !== 'active' || recordingUsageSubId === sub.id}
                                isLoading={recordingUsageSubId === sub.id}
                                loadingLabel="Recording..."
                                onClick={() => void handleRecordUsageTest(sub.id, 10, 5)}
                              >
                                +10 AI Credits &amp; +5 API Calls
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Available Subscription Plans */}
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                      <Layers
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      Available Subscription Plans
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Enrolling grants non-transferable access strictly to the included listings
                      without blanket access to all platform content.
                    </p>
                  </div>

                  {plans.length === 0 ? (
                    <StateSurface
                      title="No Subscription Plans Configured"
                      description="No public subscription tiers are currently active. Discover individual listings or manage creator bundles and payouts."
                      variant="empty"
                      actionLabel="Browse Marketplace"
                      actionHref="/app/discover"
                      secondaryActionLabel="Creator Payouts"
                      secondaryActionHref="/app/creator/payouts"
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                      {plans.map((plan) => (
                        <div
                          key={plan.id}
                          className="flex flex-col justify-between space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-5"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-semibold text-[var(--color-text)]">{plan.title}</h3>
                              <span className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                                {plan.billingInterval}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                              {plan.description}
                            </p>
                            <div className="pt-2">
                              <span className="text-2xl font-bold text-[var(--color-text)]">
                                {formatMinorUnitsToPrice(plan.priceMinorUnits, plan.currencyCode)}
                              </span>
                              <span className="font-mono text-xs text-[var(--color-text-muted)]">
                                {' '}
                                / {plan.billingInterval}
                              </span>
                            </div>

                            <div className="space-y-1 border-t border-[var(--color-divider)] pt-2 text-xs text-[var(--color-text-muted)]">
                              <div>
                                Included Listings:{' '}
                                <span className="font-mono text-[var(--color-text)]">
                                  {plan.includedListingIds.length} item(s)
                                </span>
                              </div>
                              <div>
                                Monthly AI Credits:{' '}
                                <span className="font-mono text-[var(--color-text)]">
                                  {plan.aiCreditMonthlyAllowance}
                                </span>
                              </div>
                              <div>
                                Monthly API Calls:{' '}
                                <span className="font-mono text-[var(--color-text)]">
                                  {plan.apiRequestMonthlyAllowance}
                                </span>
                              </div>
                            </div>
                          </div>

                          <Button
                            variant="primary"
                            fullWidth
                            onClick={() => void handleActivatePlan(plan.id)}
                            disabled={activatingPlanId === plan.id}
                            isLoading={activatingPlanId === plan.id}
                            loadingLabel="Activating..."
                          >
                            Activate Plan
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: 'orders',
            label: `Order History & Ledgers (${orders.length})`,
            content: (
              <div className="space-y-6">
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                        <FileText
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        Order History &amp; Append-Only Financial Ledgers
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Every transaction records immutable entries into Study Buddy&apos;s
                        double-entry financial ledger. Full refunds trigger immediate dynamic
                        entitlement revocation.
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void refreshOrders()}
                      disabled={loadingOrders}
                      isLoading={loadingOrders}
                      loadingLabel="Refreshing..."
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Refresh</span>
                    </Button>
                  </div>

                  {orderActionError && (
                    <div
                      role="alert"
                      className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                        <div>
                          <span className="font-semibold">Notice: </span>
                          <span>{orderActionError}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleRetryOrderAction}
                          disabled={loadingOrders || refundSubmitting || checkoutSubmitting}
                          aria-label="Retry order action"
                        >
                          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Retry</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setOrderActionError(null);
                            setFailedOrderOp(null);
                          }}
                          aria-label="Dismiss order error"
                        >
                          Dismiss
                        </Button>
                      </div>
                    </div>
                  )}

                  {orders.length === 0 ? (
                    <StateSurface
                      title="No Purchase Orders Found"
                      description="You have not completed any orders yet. Select a listing or bundle in Checkout or browse paid resources in the Marketplace."
                      variant="empty"
                      actionLabel="Discover Paid Listings"
                      actionHref="/app/discover"
                      secondaryActionLabel="Creator Payouts"
                      secondaryActionHref="/app/creator/payouts"
                    />
                  ) : (
                    <div className="space-y-4">
                      {orders.map((ord) => {
                        const isLedgerOpen = selectedOrderIdForLedger === ord.id;
                        const entries = ledgerEntriesMap[ord.id] ?? [];
                        const isLoadingEntries = loadingLedgerOrderId === ord.id;
                        const targetId =
                          ord.listingId ?? ord.bundleId ?? ord.subscriptionPlanId ?? '—';

                        return (
                          <div
                            key={ord.id}
                            className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-5"
                          >
                            <div className="flex flex-col gap-3 border-b border-[var(--color-divider)] pb-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-sm font-semibold text-[var(--color-text)]">
                                    #{ord.id}
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                                    {ord.status === 'paid' ? (
                                      <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                    ) : ord.status === 'disputed_chargeback' ? (
                                      <AlertTriangle className="h-3 w-3 text-[var(--color-danger-ink)]" aria-hidden="true" />
                                    ) : (
                                      <RotateCcw className="h-3 w-3 text-[var(--color-warning-ink)]" aria-hidden="true" />
                                    )}
                                    {formatOrderStatusLabel(ord.status)}
                                  </span>
                                  {ord.couponCode && (
                                    <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-brand-primary-ink)]">
                                      <Tag className="h-3 w-3" aria-hidden="true" />
                                      Coupon: {ord.couponCode}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[var(--color-text-muted)]">
                                  Ordered on {new Date(ord.createdAt).toLocaleString()} · Gateway:{' '}
                                  {ord.gatewayProvider}
                                </p>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-[var(--color-text)]">
                                  {formatMinorUnitsToPrice(
                                    ord.netAmountMinorUnits,
                                    ord.currencyCode,
                                  )}
                                </span>
                                {ord.status === 'paid' && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => {
                                      setRefundOrderId(ord.id);
                                      setRefundReasonKind('refund');
                                      setConfirmRefundRevocation(false);
                                    }}
                                  >
                                    Request Refund
                                  </Button>
                                )}
                              </div>
                            </div>

                            {/* Order Item Summary */}
                            <div className="grid grid-cols-2 gap-3 text-xs text-[var(--color-text-muted)] sm:grid-cols-4">
                              <div>
                                <span className="block font-semibold text-[var(--color-text)]">
                                  Item Type
                                </span>
                                <span className="font-mono">{ord.itemKind}</span>
                              </div>
                              <div>
                                <span className="block font-semibold text-[var(--color-text)]">
                                  Resource ID
                                </span>
                                <span className="font-mono">{targetId}</span>
                              </div>
                              <div>
                                <span className="block font-semibold text-[var(--color-text)]">
                                  List / Discount
                                </span>
                                <span className="font-mono">
                                  {formatMinorUnitsToPrice(
                                    ord.serverListPriceMinorUnits,
                                    ord.currencyCode,
                                  )}{' '}
                                  / -
                                  {formatMinorUnitsToPrice(
                                    ord.discountMinorUnits,
                                    ord.currencyCode,
                                  )}
                                </span>
                              </div>
                              <div>
                                <span className="block font-semibold text-[var(--color-text)]">
                                  Refunded / Grants
                                </span>
                                <span className="font-mono">
                                  {formatMinorUnitsToPrice(
                                    ord.refundedMinorUnits,
                                    ord.currencyCode,
                                  )}{' '}
                                  / {ord.grantedEntitlementIds.length}
                                </span>
                              </div>
                            </div>

                            {/* Ledger Trail Toggle */}
                            <div className="border-t border-[var(--color-divider)] pt-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => void handleFetchLedgerEntries(ord.id)}
                                disabled={isLoadingEntries}
                                className="text-xs text-[var(--color-brand-primary-ink)]"
                              >
                                {isLoadingEntries
                                  ? 'Loading ledger...'
                                  : isLedgerOpen
                                    ? 'Hide Financial Ledger Trail'
                                    : 'View Append-Only Ledger Trail'}
                              </Button>

                              {isLedgerOpen && (
                                <div className="mt-3 space-y-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text)]">
                                    Immutable Ledger Audit Records
                                  </h4>
                                  {entries.length === 0 ? (
                                    <p className="text-xs text-[var(--color-text-muted)]">
                                      No ledger entries recorded for this order.
                                    </p>
                                  ) : (
                                    <div className="overflow-x-auto">
                                      <table className="w-full text-left text-xs">
                                        <thead>
                                          <tr className="border-b border-[var(--color-border)] font-medium text-[var(--color-text-muted)]">
                                            <th className="py-1.5 pr-2">Entry ID</th>
                                            <th className="px-2 py-1.5">Type</th>
                                            <th className="px-2 py-1.5">Amount</th>
                                            <th className="px-2 py-1.5">Note</th>
                                            <th className="py-1.5 pl-2">Recorded At</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {entries.map((le) => (
                                            <tr
                                              key={le.id}
                                              className="border-b border-[var(--color-divider)] font-mono"
                                            >
                                              <td className="py-1.5 pr-2 text-[var(--color-text)]">
                                                {le.id}
                                              </td>
                                              <td className="px-2 py-1.5 text-[var(--color-text-muted)]">
                                                {formatLedgerEntryTypeLabel(le.entryType)}
                                              </td>
                                              <td className="px-2 py-1.5 font-medium text-[var(--color-text)]">
                                                {formatMinorUnitsToPrice(
                                                  le.amountMinorUnits,
                                                  le.currencyCode,
                                                )}
                                              </td>
                                              <td className="px-2 py-1.5 font-sans text-[var(--color-text-muted)]">
                                                {le.note}
                                              </td>
                                              <td className="py-1.5 pl-2 text-[var(--color-text-muted)]">
                                                {new Date(le.recordedAt).toLocaleString()}
                                              </td>
                                            </tr>
                                          ))}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Refund Confirmation Form */}
                {refundOrderId && (
                  <div
                    role="region"
                    aria-label="Confirm Order Refund"
                    className="space-y-4 rounded-lg border border-[var(--color-danger)] bg-[var(--color-surface)] p-6"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
                        <RotateCcw
                          className="h-5 w-5 text-[var(--color-danger-ink)]"
                          aria-hidden="true"
                        />
                        Process Refund / Chargeback for #{refundOrderId}
                      </h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setRefundOrderId(null);
                          setConfirmRefundRevocation(false);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>

                    <p className="text-xs text-[var(--color-text-muted)]">
                      Issuing a full refund reverses creator accrued revenue in the append-only
                      ledger and immediately revokes associated ADR-0009 access entitlements.
                    </p>

                    <form onSubmit={handleRefundSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Select
                          id="refund-reason-kind"
                          label="Reason Kind"
                          options={[
                            { value: 'refund', label: 'Buyer Refund' },
                            { value: 'chargeback', label: 'Disputed Chargeback' },
                          ]}
                          value={refundReasonKind}
                          onChange={(e) =>
                            setRefundReasonKind(e.target.value as 'refund' | 'chargeback')
                          }
                        />
                        <Input
                          id="refund-note"
                          label="Note / Audit Reason"
                          placeholder="e.g. Requested cancellation within window"
                          value={refundNote}
                          onChange={(e) => setRefundNote(e.target.value)}
                        />
                      </div>

                      <Checkbox
                        label="I understand a full refund immediately revokes access entitlements for this order."
                        checked={confirmRefundRevocation}
                        onChange={(e) => setConfirmRefundRevocation(e.target.checked)}
                      />

                      <div className="flex justify-end gap-2">
                        <Button
                          type="submit"
                          variant="danger"
                          disabled={refundSubmitting || !confirmRefundRevocation}
                          isLoading={refundSubmitting}
                          loadingLabel="Processing..."
                        >
                          Confirm Full Refund
                        </Button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
