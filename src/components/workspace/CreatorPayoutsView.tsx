'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  PackagePlus,
  RefreshCw,
  Scale,
  ShieldCheck,
  Tag,
  Wallet,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import {
  Button,
  Checkbox,
  Input,
  Select,
  Tabs,
  Textarea,
  useToast,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  formatMinorUnitsToPrice,
  type CommerceBundleClient,
  type CommerceReconciliationReportClient,
  type CouponClient,
  type CreatorBalanceSummaryClient,
  type CreatorPayoutClient,
} from './commerceClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

function buildIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

export interface CreatorPayoutsViewProps {
  readonly userId: string;
  readonly initialBalanceSummary?: CreatorBalanceSummaryClient | null;
  readonly initialPayouts?: readonly CreatorPayoutClient[];
  readonly initialBundles?: readonly CommerceBundleClient[];
  readonly initialCoupons?: readonly CouponClient[];
  readonly initialReconciliation?: CommerceReconciliationReportClient | null;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

export function CreatorPayoutsView({
  userId,
  initialBalanceSummary = null,
  initialPayouts = [],
  initialBundles = [],
  initialCoupons = [],
  initialReconciliation = null,
  initialError = null,
}: CreatorPayoutsViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState('payouts');
  const [balanceSummary, setBalanceSummary] =
    useState<CreatorBalanceSummaryClient | null>(initialBalanceSummary);
  const [payouts, setPayouts] = useState<readonly CreatorPayoutClient[]>(initialPayouts);
  const [bundles, setBundles] = useState<readonly CommerceBundleClient[]>(initialBundles);
  const [coupons, setCoupons] = useState<readonly CouponClient[]>(initialCoupons);
  const [reconciliation, setReconciliation] =
    useState<CommerceReconciliationReportClient | null>(initialReconciliation);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);

  // Payout submission form (preserved on error)
  const [payoutAmountMajor, setPayoutAmountMajor] = useState('');
  const [payoutCurrency, setPayoutCurrency] = useState('USD');
  const [confirmPayoutSettlement, setConfirmPayoutSettlement] = useState(false);
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);

  // Bundle creation form (preserved on error)
  const [bundleTitle, setBundleTitle] = useState('');
  const [bundleDescription, setBundleDescription] = useState('');
  const [bundleCreatorProfileId, setBundleCreatorProfileId] = useState('');
  const [bundleListingIdsInput, setBundleListingIdsInput] = useState('');
  const [bundlePriceMajor, setBundlePriceMajor] = useState('');
  const [bundleSubmitting, setBundleSubmitting] = useState(false);
  const [publishingBundleId, setPublishingBundleId] = useState<string | null>(null);

  // Coupon creation form (preserved on error)
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscountType, setCouponDiscountType] = useState<'percentage' | 'fixed_minor_units'>(
    'percentage',
  );
  const [couponDiscountValue, setCouponDiscountValue] = useState('');
  const [couponValidUntil, setCouponValidUntil] = useState('');
  const [couponSubmitting, setCouponSubmitting] = useState(false);

  // Reconciliation state
  const [reconciling, setReconciling] = useState(false);

  // Last failed operation tracker for non-destructive Retry recovery
  const [failedOp, setFailedOp] = useState<
    | { readonly type: 'refresh' }
    | { readonly type: 'settle_payout' }
    | { readonly type: 'create_bundle' }
    | { readonly type: 'publish_bundle'; readonly bundleId: string }
    | { readonly type: 'create_coupon' }
    | { readonly type: 'reconcile' }
    | null
  >(initialError ? { type: 'refresh' } : null);

  const refreshPayoutsData = async () => {
    setLoading(true);
    setErrorMessage(null);
    setFailedOp(null);
    try {
      const res = await fetch(
        `/api/workspace/commerce/payouts?currencyCode=${encodeURIComponent(payoutCurrency)}`,
        {
          headers: { 'Cache-Control': 'no-store' },
        },
      );
      if (!res.ok) {
        const body = (await res.json()) as ApiErrorPayload;
        throw new Error(body.error?.message ?? 'Failed to load creator payout data.');
      }
      const data = (await res.json()) as {
        balanceSummary: CreatorBalanceSummaryClient;
        payouts: readonly CreatorPayoutClient[];
        bundles: readonly CommerceBundleClient[];
        coupons: readonly CouponClient[];
        reconciliation: CommerceReconciliationReportClient;
      };
      setBalanceSummary(data.balanceSummary);
      setPayouts(data.payouts);
      setBundles(data.bundles);
      setCoupons(data.coupons);
      setReconciliation(data.reconciliation);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to refresh creator commerce records.';
      setErrorMessage(msg);
      setFailedOp({ type: 'refresh' });
    } finally {
      setLoading(false);
    }
  };

  const executeSettlePayout = async () => {
    const amountVal = parseFloat(payoutAmountMajor);
    if (isNaN(amountVal) || amountVal <= 0) {
      pushToast({
        title: 'Invalid amount',
        description: 'Please enter a positive payout amount.',
        variant: 'danger',
      });
      return;
    }
    if (!confirmPayoutSettlement) {
      pushToast({
        title: 'Confirmation required',
        description: 'Confirm payout disbursement details before settling.',
        variant: 'warning',
      });
      return;
    }

    const amountMinorUnits = Math.round(amountVal * 100);
    if (balanceSummary && amountMinorUnits > balanceSummary.availableForPayoutMinorUnits) {
      pushToast({
        title: 'Insufficient balance',
        description: `Requested payout exceeds available balance of ${formatMinorUnitsToPrice(
          balanceSummary.availableForPayoutMinorUnits,
          balanceSummary.currencyCode,
        )}.`,
        variant: 'danger',
      });
      return;
    }

    setPayoutSubmitting(true);
    setErrorMessage(null);
    setFailedOp(null);
    const idempotencyKey = buildIdempotencyKey('pay');

    try {
      const res = await fetch('/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'settle_payout',
          idempotencyKey,
          currencyCode: payoutCurrency,
          amountMinorUnits,
        }),
      });

      const data = (await res.json()) as {
        balanceSummary?: CreatorBalanceSummaryClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.balanceSummary) {
        throw new Error(data.error?.message ?? 'Payout settlement failed.');
      }

      pushToast({
        title: 'Payout settled',
        description: `Settled ${formatMinorUnitsToPrice(amountMinorUnits, payoutCurrency)} for account ${userId}.`,
        variant: 'success',
      });
      setPayoutAmountMajor('');
      setConfirmPayoutSettlement(false);
      setBalanceSummary(data.balanceSummary);
      void refreshPayoutsData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payout settlement encountered an error.';
      setErrorMessage(msg);
      setFailedOp({ type: 'settle_payout' });
      pushToast({ title: 'Payout failed', description: msg, variant: 'danger' });
    } finally {
      setPayoutSubmitting(false);
    }
  };

  const handleSettlePayoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeSettlePayout();
  };

  const executeCreateBundle = async () => {
    if (!bundleTitle.trim() || !bundleCreatorProfileId.trim()) {
      pushToast({
        title: 'Missing fields',
        description: 'Please provide bundle title and creator profile ID.',
        variant: 'danger',
      });
      return;
    }
    const listingIds = bundleListingIdsInput
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (listingIds.length === 0) {
      pushToast({
        title: 'No listings',
        description: 'Please enter at least one listing ID for the bundle.',
        variant: 'danger',
      });
      return;
    }

    const priceVal = parseFloat(bundlePriceMajor || '0');
    const priceMinorUnits = Math.max(0, Math.round(priceVal * 100));

    setBundleSubmitting(true);
    setErrorMessage(null);
    setFailedOp(null);

    try {
      const res = await fetch('/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create_bundle',
          creatorProfileId: bundleCreatorProfileId.trim(),
          workspaceScope: 'personal',
          tenantId: null,
          title: bundleTitle.trim(),
          description: bundleDescription.trim(),
          listingIds,
          priceMinorUnits,
          currencyCode: payoutCurrency,
        }),
      });

      const data = (await res.json()) as {
        bundle?: CommerceBundleClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.bundle) {
        throw new Error(data.error?.message ?? 'Bundle creation failed.');
      }

      pushToast({
        title: 'Bundle created',
        description: `Created bundle "${data.bundle.title}" with ${listingIds.length} listings.`,
        variant: 'success',
      });
      setBundleTitle('');
      setBundleDescription('');
      setBundleListingIdsInput('');
      setBundlePriceMajor('');
      void refreshPayoutsData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bundle creation encountered an error.';
      setErrorMessage(msg);
      setFailedOp({ type: 'create_bundle' });
      pushToast({ title: 'Bundle creation failed', description: msg, variant: 'danger' });
    } finally {
      setBundleSubmitting(false);
    }
  };

  const handleCreateBundleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeCreateBundle();
  };

  const handlePublishBundle = async (bundleId: string) => {
    setPublishingBundleId(bundleId);
    setErrorMessage(null);
    setFailedOp(null);
    try {
      const res = await fetch('/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'publish_bundle',
          bundleId,
        }),
      });

      const data = (await res.json()) as {
        bundle?: CommerceBundleClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.bundle) {
        throw new Error(data.error?.message ?? 'Publishing bundle failed.');
      }

      pushToast({
        title: 'Bundle published',
        description: 'Bundle is now published and available for buyer checkout.',
        variant: 'success',
      });
      void refreshPayoutsData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Publishing bundle failed.';
      setErrorMessage(msg);
      setFailedOp({ type: 'publish_bundle', bundleId });
      pushToast({ title: 'Publish failed', description: msg, variant: 'danger' });
    } finally {
      setPublishingBundleId(null);
    }
  };

  const executeCreateCoupon = async () => {
    if (!couponCode.trim() || !couponValidUntil.trim()) {
      pushToast({
        title: 'Missing fields',
        description: 'Coupon code and validity date are required.',
        variant: 'danger',
      });
      return;
    }
    const val = parseInt(couponDiscountValue, 10);
    if (isNaN(val) || val <= 0) {
      pushToast({
        title: 'Invalid discount',
        description: 'Please enter a positive discount value.',
        variant: 'danger',
      });
      return;
    }

    setCouponSubmitting(true);
    setErrorMessage(null);
    setFailedOp(null);

    try {
      const res = await fetch('/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'create_coupon',
          code: couponCode.trim().toUpperCase(),
          discountType: couponDiscountType,
          discountValue: val,
          currencyCode: couponDiscountType === 'fixed_minor_units' ? payoutCurrency : undefined,
          validUntil: new Date(couponValidUntil).toISOString(),
        }),
      });

      const data = (await res.json()) as {
        coupon?: CouponClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.coupon) {
        throw new Error(data.error?.message ?? 'Coupon creation failed.');
      }

      pushToast({
        title: 'Coupon created',
        description: `Promotional coupon "${data.coupon.code}" is now active.`,
        variant: 'success',
      });
      setCouponCode('');
      setCouponDiscountValue('');
      setCouponValidUntil('');
      void refreshPayoutsData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Coupon creation encountered an error.';
      setErrorMessage(msg);
      setFailedOp({ type: 'create_coupon' });
      pushToast({ title: 'Coupon failed', description: msg, variant: 'danger' });
    } finally {
      setCouponSubmitting(false);
    }
  };

  const handleCreateCouponSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await executeCreateCoupon();
  };

  const handleRunReconciliation = async () => {
    setReconciling(true);
    setErrorMessage(null);
    setFailedOp(null);
    try {
      const res = await fetch('/api/workspace/commerce/payouts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'reconcile',
          currencyCode: payoutCurrency,
        }),
      });

      const data = (await res.json()) as {
        reconciliation?: CommerceReconciliationReportClient;
        error?: { message?: string };
      };
      if (!res.ok || !data.reconciliation) {
        throw new Error(data.error?.message ?? 'Reconciliation failed.');
      }

      setReconciliation(data.reconciliation);
      pushToast({
        title: data.reconciliation.balanced
          ? 'Reconciliation balanced'
          : 'Discrepancy detected',
        description: data.reconciliation.balanced
          ? 'Zero discrepancy between purchase orders and append-only ledger entries.'
          : `Discrepancy of ${formatMinorUnitsToPrice(
              data.reconciliation.discrepancyMinorUnits,
              data.reconciliation.currencyCode,
            )} detected.`,
        variant: data.reconciliation.balanced ? 'success' : 'warning',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reconciliation encountered an error.';
      setErrorMessage(msg);
      setFailedOp({ type: 'reconcile' });
      pushToast({ title: 'Reconciliation failed', description: msg, variant: 'danger' });
    } finally {
      setReconciling(false);
    }
  };

  const handleRetryOp = () => {
    if (!failedOp || failedOp.type === 'refresh') {
      void refreshPayoutsData();
      return;
    }
    if (failedOp.type === 'settle_payout') {
      void executeSettlePayout();
      return;
    }
    if (failedOp.type === 'create_bundle') {
      void executeCreateBundle();
      return;
    }
    if (failedOp.type === 'publish_bundle') {
      void handlePublishBundle(failedOp.bundleId);
      return;
    }
    if (failedOp.type === 'create_coupon') {
      void executeCreateCoupon();
      return;
    }
    if (failedOp.type === 'reconcile') {
      void handleRunReconciliation();
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Title & Navigation Header */}
      <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
            <Link
              href="/app/creator"
              className="transition-colors hover:text-[var(--color-brand-primary-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              Creator Workspace
            </Link>
            <span>/</span>
            <span className="font-medium text-[var(--color-text)]">Payouts &amp; Monetisation</span>
          </div>
          <h1 className="flex items-center gap-3 text-2xl font-bold text-[var(--color-text)] sm:text-3xl">
            <Wallet
              className="h-7 w-7 text-[var(--color-brand-primary-ink)]"
              aria-hidden="true"
            />
            Creator Monetisation &amp; Payouts
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-text-muted)]">
            Revenue share accounting with platform fee splits, idempotent creator payouts,
            promotional bundle &amp; coupon authoring, and zero-PII double-entry reconciliation.
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1 text-xs font-medium text-[var(--color-text)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-brand-primary-ink)]" aria-hidden="true" />
            <span>Owner-Scoped · Zero Private Buyer PII Exposed</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/app/creator"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            Creator Profile
          </Link>
          <Link
            href="/app/checkout"
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            Buyer Checkout
          </Link>
        </div>
      </div>

      {/* Error banner */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <span className="font-semibold">Notice: </span>
              <span>{errorMessage}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRetryOp}
              disabled={loading || payoutSubmitting || bundleSubmitting || couponSubmitting || reconciling}
              aria-label="Retry failed creator commerce action"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setErrorMessage(null);
                setFailedOp(null);
              }}
              aria-label="Dismiss error"
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs
        ariaLabel="Creator payouts workspace sections"
        value={activeTab}
        onValueChange={setActiveTab}
        items={[
          {
            id: 'payouts',
            label: 'Balance & Payouts',
            content: (
              <div className="space-y-6">
                {/* Balance Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Total Accrued Share
                    </span>
                    <span className="text-2xl font-bold text-[var(--color-text)]">
                      {formatMinorUnitsToPrice(
                        balanceSummary?.totalAccruedMinorUnits ?? 0,
                        balanceSummary?.currencyCode ?? payoutCurrency,
                      )}
                    </span>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Net creator revenue accrued from paid sales after platform fee.
                    </p>
                  </div>

                  <div className="space-y-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Reversed via Refunds
                    </span>
                    <span className="text-2xl font-bold text-[var(--color-text)]">
                      {formatMinorUnitsToPrice(
                        balanceSummary?.totalReversedMinorUnits ?? 0,
                        balanceSummary?.currencyCode ?? payoutCurrency,
                      )}
                    </span>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Revenue share reversed on buyer refunds and chargebacks.
                    </p>
                  </div>

                  <div className="space-y-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                      Settled Payouts
                    </span>
                    <span className="text-2xl font-bold text-[var(--color-text)]">
                      {formatMinorUnitsToPrice(
                        balanceSummary?.totalSettledPayoutsMinorUnits ?? 0,
                        balanceSummary?.currencyCode ?? payoutCurrency,
                      )}
                    </span>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Cumulative historical payouts disbursed to creator.
                    </p>
                  </div>

                  <div className="space-y-1 rounded-lg border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] p-5">
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-brand-primary-ink)]">
                      Available For Payout
                    </span>
                    <span className="text-2xl font-bold text-[var(--color-brand-primary-ink)]">
                      {formatMinorUnitsToPrice(
                        balanceSummary?.availableForPayoutMinorUnits ?? 0,
                        balanceSummary?.currencyCode ?? payoutCurrency,
                      )}
                    </span>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Accrued minus Reversed minus Settled. Protected against over-withdrawal.
                    </p>
                  </div>
                </div>

                {/* Settle Payout Form */}
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                        <Coins
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        Idempotent Payout Settlement
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Disburse accumulated earnings. Payout requests exceeding available balance
                        fail closed with{' '}
                        <code className="font-mono text-[var(--color-text)]">
                          INSUFFICIENT_PAYOUT_BALANCE
                        </code>
                        .
                      </p>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void refreshPayoutsData()}
                      disabled={loading}
                      isLoading={loading}
                      loadingLabel="Refreshing..."
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Refresh Balance</span>
                    </Button>
                  </div>

                  <form onSubmit={handleSettlePayoutSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        id="payout-amount"
                        label={`Payout Amount (${payoutCurrency})`}
                        type="number"
                        step="0.01"
                        min="1"
                        placeholder="e.g. 50.00"
                        value={payoutAmountMajor}
                        onChange={(e) => setPayoutAmountMajor(e.target.value)}
                        required
                      />

                      <Select
                        id="payout-currency"
                        label="Currency"
                        options={[
                          { value: 'USD', label: 'USD ($)' },
                          { value: 'INR', label: 'INR (₹)' },
                          { value: 'EUR', label: 'EUR (€)' },
                          { value: 'GBP', label: 'GBP (£)' },
                        ]}
                        value={payoutCurrency}
                        onChange={(e) => setPayoutCurrency(e.target.value)}
                      />
                    </div>

                    <Checkbox
                      label="Confirm payout settlement amount and currency for irreversible ledger entry."
                      checked={confirmPayoutSettlement}
                      onChange={(e) => setConfirmPayoutSettlement(e.target.checked)}
                    />

                    <div className="flex justify-end gap-3 pt-2">
                      <Button
                        type="submit"
                        variant="primary"
                        isLoading={payoutSubmitting}
                        loadingLabel="Settling Payout..."
                        disabled={
                          payoutSubmitting ||
                          !confirmPayoutSettlement ||
                          !payoutAmountMajor ||
                          parseFloat(payoutAmountMajor || '0') <= 0 ||
                          (balanceSummary !== null &&
                            Math.round(parseFloat(payoutAmountMajor || '0') * 100) >
                              balanceSummary.availableForPayoutMinorUnits)
                        }
                      >
                        Settle Payout
                      </Button>
                    </div>
                  </form>
                </div>

                {/* Historical Payouts List */}
                <div className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h3 className="text-base font-semibold text-[var(--color-text)]">
                    Historical Payout Records
                  </h3>
                  {payouts.length === 0 ? (
                    <StateSurface
                      title="No Payouts Disbursed Yet"
                      description="When you initiate payouts from your accumulated creator earnings, immutable disbursement records will be logged here."
                      variant="empty"
                      actionLabel="Creator Workspace"
                      actionHref="/app/creator"
                      secondaryActionLabel="Buyer Checkout"
                      secondaryActionHref="/app/checkout"
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--color-border)] font-medium text-[var(--color-text-muted)]">
                            <th className="py-2 pr-2">Payout ID</th>
                            <th className="px-2 py-2">Net Amount</th>
                            <th className="px-2 py-2">Status</th>
                            <th className="px-2 py-2">Idempotency Key</th>
                            <th className="py-2 pl-2">Created At</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payouts.map((p) => (
                            <tr
                              key={p.id}
                              className="border-b border-[var(--color-divider)] font-mono"
                            >
                              <td className="py-2 pr-2 font-medium text-[var(--color-text)]">
                                {p.id}
                              </td>
                              <td className="px-2 py-2 font-semibold text-[var(--color-text)]">
                                {formatMinorUnitsToPrice(p.netPayoutMinorUnits, p.currencyCode)}
                              </td>
                              <td className="px-2 py-2">
                                <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                                  {p.status === 'settled' ? (
                                    <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                  ) : (
                                    <Clock className="h-3 w-3 text-[var(--color-text-muted)]" aria-hidden="true" />
                                  )}
                                  {p.status}
                                </span>
                              </td>
                              <td className="px-2 py-2 text-[var(--color-text-muted)]">
                                {p.idempotencyKey}
                              </td>
                              <td className="py-2 pl-2 font-sans text-[var(--color-text-muted)]">
                                {new Date(p.createdAt).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: 'bundles',
            label: `Bundles & Coupons (${bundles.length + coupons.length})`,
            content: (
              <div className="space-y-6">
                {/* Bundle Creator */}
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                      <PackagePlus
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      Multi-Product Bundles
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Combine multiple published marketplace listings into a single discounted
                      bundle. Purchasing grants non-transferable access to all included items.
                    </p>
                  </div>

                  <form onSubmit={handleCreateBundleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Input
                        id="bundle-title"
                        label="Bundle Title"
                        placeholder="e.g. Complete Secondary Maths Suite"
                        value={bundleTitle}
                        onChange={(e) => setBundleTitle(e.target.value)}
                        required
                      />
                      <Input
                        id="bundle-creator-profile"
                        label="Creator Profile ID"
                        placeholder="e.g. cp_12345"
                        value={bundleCreatorProfileId}
                        onChange={(e) => setBundleCreatorProfileId(e.target.value)}
                        required
                      />
                    </div>

                    <Textarea
                      id="bundle-description"
                      label="Description"
                      placeholder="Describe what learners receive when purchasing this multi-item bundle..."
                      value={bundleDescription}
                      onChange={(e) => setBundleDescription(e.target.value)}
                      rows={2}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <Input
                          id="bundle-listings"
                          label="Included Listing IDs (Comma-separated)"
                          placeholder="lst_algebra_test, lst_calculus_plan, lst_notes_pack"
                          value={bundleListingIdsInput}
                          onChange={(e) => setBundleListingIdsInput(e.target.value)}
                          required
                        />
                      </div>
                      <Input
                        id="bundle-price"
                        label={`Bundle Price (${payoutCurrency})`}
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="e.g. 29.99"
                        value={bundlePriceMajor}
                        onChange={(e) => setBundlePriceMajor(e.target.value)}
                        required
                      />
                    </div>

                    <div className="flex justify-end gap-3 pt-2">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={bundleSubmitting}
                        isLoading={bundleSubmitting}
                        loadingLabel="Creating Bundle..."
                      >
                        Create Bundle Draft
                      </Button>
                    </div>
                  </form>

                  {/* Existing Bundles List */}
                  <div className="space-y-4 border-t border-[var(--color-divider)] pt-5">
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      My Bundles ({bundles.length})
                    </h3>
                    {bundles.length === 0 ? (
                      <StateSurface
                        compact
                        variant="empty"
                        title="No Bundles Created Yet"
                        description="Create a multi-product bundle above or manage individual listings in the Creator Workspace."
                        actionLabel="Manage Listings"
                        actionHref="/app/creator"
                        secondaryActionLabel="Discover Catalog"
                        secondaryActionHref="/app/discover"
                      />
                    ) : (
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {bundles.map((b) => (
                          <div
                            key={b.id}
                            className="space-y-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[var(--color-text)]">
                                {b.title}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                                {b.status === 'published' ? (
                                  <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3 w-3 text-[var(--color-text-muted)]" aria-hidden="true" />
                                )}
                                {b.status}
                              </span>
                            </div>
                            <p className="line-clamp-2 text-xs text-[var(--color-text-muted)]">
                              {b.description || 'No description'}
                            </p>
                            <div className="flex items-center justify-between border-t border-[var(--color-divider)] pt-2 text-xs">
                              <span className="font-bold text-[var(--color-text)]">
                                {formatMinorUnitsToPrice(b.priceMinorUnits, b.currencyCode)}
                              </span>
                              <span className="text-[var(--color-text-muted)]">
                                {b.listingIds.length} item(s) included
                              </span>
                            </div>
                            {b.status === 'draft' && (
                              <Button
                                variant="secondary"
                                size="sm"
                                fullWidth
                                disabled={publishingBundleId === b.id}
                                isLoading={publishingBundleId === b.id}
                                loadingLabel="Publishing..."
                                onClick={() => void handlePublishBundle(b.id)}
                              >
                                Publish Bundle
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Promotional Coupons */}
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                      <Tag
                        className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                        aria-hidden="true"
                      />
                      Promotional Coupons
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Author discount codes applicable to your products with usage redemption caps
                      and expiry dates.
                    </p>
                  </div>

                  <form onSubmit={handleCreateCouponSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <Input
                        id="coupon-code"
                        label="Coupon Code"
                        placeholder="e.g. FLASH30"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        required
                      />
                      <Select
                        id="coupon-type"
                        label="Discount Type"
                        options={[
                          { value: 'percentage', label: 'Percentage (%)' },
                          { value: 'fixed_minor_units', label: `Fixed Amount (${payoutCurrency})` },
                        ]}
                        value={couponDiscountType}
                        onChange={(e) =>
                          setCouponDiscountType(
                            e.target.value as 'percentage' | 'fixed_minor_units',
                          )
                        }
                      />
                      <Input
                        id="coupon-value"
                        label={`Value ${couponDiscountType === 'percentage' ? '(%)' : '(Minor Units)'}`}
                        type="number"
                        min="1"
                        placeholder={couponDiscountType === 'percentage' ? 'e.g. 20' : 'e.g. 500'}
                        value={couponDiscountValue}
                        onChange={(e) => setCouponDiscountValue(e.target.value)}
                        required
                      />
                      <Input
                        id="coupon-expiry"
                        label="Valid Until (Date)"
                        type="date"
                        value={couponValidUntil}
                        onChange={(e) => setCouponValidUntil(e.target.value)}
                        required
                      />
                    </div>

                    <div className="flex justify-end gap-3 pt-2">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={couponSubmitting}
                        isLoading={couponSubmitting}
                        loadingLabel="Creating Coupon..."
                      >
                        Create Promotional Coupon
                      </Button>
                    </div>
                  </form>

                  {/* Coupons List */}
                  <div className="space-y-4 border-t border-[var(--color-divider)] pt-5">
                    <h3 className="text-sm font-semibold text-[var(--color-text)]">
                      Active Coupons ({coupons.length})
                    </h3>
                    {coupons.length === 0 ? (
                      <StateSurface
                        compact
                        variant="empty"
                        title="No Promotional Coupons Created Yet"
                        description="Author percentage or fixed-amount coupons above, or preview buyer checkout."
                        actionLabel="Preview Buyer Checkout"
                        actionHref="/app/checkout"
                        secondaryActionLabel="Creator Workspace"
                        secondaryActionHref="/app/creator"
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-[var(--color-border)] font-medium text-[var(--color-text-muted)]">
                              <th className="py-2 pr-2">Code</th>
                              <th className="px-2 py-2">Discount</th>
                              <th className="px-2 py-2">Redemptions</th>
                              <th className="px-2 py-2">Valid Until</th>
                              <th className="py-2 pl-2">Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {coupons.map((c) => (
                              <tr
                                key={c.id}
                                className="border-b border-[var(--color-divider)] font-mono"
                              >
                                <td className="py-2 pr-2 font-bold text-[var(--color-text)]">
                                  {c.code}
                                </td>
                                <td className="px-2 py-2 text-[var(--color-text-muted)]">
                                  {c.discountType === 'percentage'
                                    ? `${c.discountValue}%`
                                    : formatMinorUnitsToPrice(
                                        c.discountValue,
                                        c.currencyCode ?? payoutCurrency,
                                      )}
                                </td>
                                <td className="px-2 py-2 text-[var(--color-text-muted)]">
                                  {c.redeemedCount} / {c.maxRedemptions ?? 'Unlimited'}
                                </td>
                                <td className="px-2 py-2 text-[var(--color-text-muted)]">
                                  {new Date(c.validUntil).toLocaleDateString()}
                                </td>
                                <td className="py-2 pl-2">
                                  <span className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                                    {c.active ? (
                                      <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                    ) : (
                                      <Clock className="h-3 w-3 text-[var(--color-text-muted)]" aria-hidden="true" />
                                    )}
                                    {c.active ? 'Active' : 'Inactive'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ),
          },
          {
            id: 'reconciliation',
            label: 'Financial Reconciliation',
            content: (
              <div className="space-y-6">
                <div className="space-y-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                        <Scale
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        Financial Double-Entry Reconciliation
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Cross-validates settled orders and refund records against immutable
                        append-only ledger entries per ADR-0010.
                      </p>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleRunReconciliation()}
                      disabled={reconciling}
                      isLoading={reconciling}
                      loadingLabel="Reconciling..."
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Run Reconciliation</span>
                    </Button>
                  </div>

                  {!reconciliation ? (
                    <StateSurface
                      compact
                      variant="empty"
                      title="No Reconciliation Report Loaded"
                      description="Run a double-entry reconciliation check to verify zero discrepancy between settled purchase orders, refunds, and immutable ledger entries."
                      actionLabel="Run Reconciliation"
                      onAction={() => void handleRunReconciliation()}
                    />
                  ) : (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--color-text)]">
                            Reconciliation Status:
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-xs font-bold uppercase',
                              reconciliation.balanced
                                ? 'border-[var(--color-success)] bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]'
                                : 'border-[var(--color-warning)] bg-[var(--color-warning-subtle)] text-[var(--color-warning-ink)]',
                            )}
                          >
                            {reconciliation.balanced ? (
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {reconciliation.balanced
                              ? 'Balanced (Zero Discrepancy)'
                              : 'Discrepancy Detected'}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-[var(--color-text-muted)]">
                          Audit timestamp: {new Date(reconciliation.generatedAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">Paid Orders Net</span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)]">
                            {formatMinorUnitsToPrice(
                              reconciliation.totalPaidOrdersNetMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Orders Refunded Total
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)]">
                            {formatMinorUnitsToPrice(
                              reconciliation.totalOrdersRefundedMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Ledger Purchase Settled
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)]">
                            {formatMinorUnitsToPrice(
                              reconciliation.ledgerPurchaseSettledMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Ledger Refunds Recorded
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)]">
                            {formatMinorUnitsToPrice(
                              reconciliation.ledgerRefundsAndChargebacksMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Ledger Creator Accrued
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)]">
                            {formatMinorUnitsToPrice(
                              reconciliation.ledgerCreatorAccruedMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Calculated Discrepancy
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)]">
                            {formatMinorUnitsToPrice(
                              reconciliation.discrepancyMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
