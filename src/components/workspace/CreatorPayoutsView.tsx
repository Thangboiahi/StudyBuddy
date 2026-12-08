'use client';

import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PackagePlus,
  Plus,
  RefreshCw,
  Scale,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Checkbox,
  Input,
  MetricStatTile,
  Select,
  Tabs,
  Textarea,
  useToast,
} from '@/components/ui';
import {
  ActionDrawerForm,
  CardActionMenu,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  formatMinorUnitsToPrice,
  formatUtcDate,
  formatUtcTimestamp,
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
  const [payoutCurrency, setPayoutCurrency] = useState(
    initialBalanceSummary?.currencyCode ?? initialPayouts[0]?.currencyCode ?? 'INR',
  );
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

  // Progressive-disclosure drawers
  const [isPayoutDrawerOpen, setIsPayoutDrawerOpen] = useState(false);
  const [isBundleDrawerOpen, setIsBundleDrawerOpen] = useState(false);
  const [isCouponDrawerOpen, setIsCouponDrawerOpen] = useState(false);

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
      setIsPayoutDrawerOpen(false);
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
      setIsBundleDrawerOpen(false);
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
      setIsCouponDrawerOpen(false);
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

  const activeCurrency = balanceSummary?.currencyCode ?? payoutCurrency;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Marketplace & Creator"
        title="Creator Monetisation & Payouts"
        subtitle="Track your creator earnings, settle payouts safely, bundle study packs with promotional coupons, and reconcile sales records."
        infoPopover={{
          label: 'Earnings & payout schedule',
          title: 'Earnings & payout schedule',
          children:
            'Your creator share accrues automatically after each settled order and adjusts if an order is refunded. Payout requests are protected against duplicate charges and over-withdrawal, and private buyer details are never exposed.',
        }}
        badges={
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-text)]">
            <ShieldCheck
              className="h-3.5 w-3.5 text-[var(--color-brand-primary-ink)]"
              aria-hidden="true"
            />
            <span>Owner-Scoped · Buyer Details Protected</span>
          </span>
        }
        actions={
          <Button
            size="sm"
            variant="primary"
            onClick={() => setIsBundleDrawerOpen(true)}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Create Bundle</span>
          </Button>
        }
        secondaryActions={[
          {
            id: 'request-payout',
            label: 'Request Payout',
            onSelect: () => setIsPayoutDrawerOpen(true),
          },
          {
            id: 'new-coupon',
            label: 'New Coupon',
            onSelect: () => setIsCouponDrawerOpen(true),
          },
          {
            id: 'creator-profile',
            label: 'Creator Profile',
            href: '/app/creator',
          },
          {
            id: 'buyer-checkout',
            label: 'Buyer Checkout',
            href: '/app/checkout',
          },
          {
            id: 'refresh-balance',
            label: loading ? 'Refreshing...' : 'Refresh Balance',
            onSelect: () => void refreshPayoutsData(),
          },
        ]}
      />

      {/* Revenue & Payout KPI Strip */}
      <section
        aria-label="Creator revenue and payout summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricStatTile
          label="Gross Accrued Share"
          value={formatMinorUnitsToPrice(
            balanceSummary?.totalAccruedMinorUnits ?? 0,
            activeCurrency,
          )}
          caption="Net creator revenue after platform split"
          icon={<WorkspaceIcon id="chart" />}
          tone="primary"
        />
        <MetricStatTile
          label="Reversed via Refunds"
          value={formatMinorUnitsToPrice(
            balanceSummary?.totalReversedMinorUnits ?? 0,
            activeCurrency,
          )}
          caption="Refund & chargeback ledger reversals"
          icon={<WorkspaceIcon id="history" />}
          tone="warning"
        />
        <MetricStatTile
          label="Settled Payouts"
          value={formatMinorUnitsToPrice(
            balanceSummary?.totalSettledPayoutsMinorUnits ?? 0,
            activeCurrency,
          )}
          caption={`${payouts.length} historical disbursement(s)`}
          icon={<WorkspaceIcon id="award" />}
          tone="success"
        />
        <MetricStatTile
          label="Pending Balance"
          value={formatMinorUnitsToPrice(
            balanceSummary?.availableForPayoutMinorUnits ?? 0,
            activeCurrency,
          )}
          caption="Available for payout · Over-withdrawal blocked"
          icon={<WorkspaceIcon id="wallet" />}
          tone="secondary"
        />
      </section>

      {/* Error banner */}
      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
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
      ) : null}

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
                <div className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-semibold text-[var(--color-text)]">
                        Historical Payout Records ({payouts.length})
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                        Duplicate-safe payout requests are automatically blocked
                        with{' '}
                        <code className="font-mono text-[var(--color-text)]">
                          INSUFFICIENT_PAYOUT_BALANCE
                        </code>{' '}
                        if the requested amount exceeds your available balance.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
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
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setIsPayoutDrawerOpen(true)}
                      >
                        Request Payout
                      </Button>
                    </div>
                  </div>

                  {payouts.length === 0 ? (
                    <StateSurface
                      title="No Payouts Disbursed Yet"
                      description="When you request payouts from your accumulated creator earnings, permanent settlement records will appear here."
                      variant="empty"
                      actionLabel="Creator Workspace"
                      actionHref="/app/creator"
                      secondaryActionLabel="Buyer Checkout"
                      secondaryActionHref="/app/checkout"
                    />
                  ) : (
                    <>
                      {/* Mobile Stacked Payout Cards (< sm) */}
                      <ul className="space-y-2.5 sm:hidden">
                        {payouts.map((p) => (
                          <li
                            key={`mob-${p.id}`}
                            className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-[var(--color-text)]">
                                {p.id}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono uppercase text-[var(--color-text)]">
                                {p.status === 'settled' ? (
                                  <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3 w-3 text-[var(--color-text-muted)]" aria-hidden="true" />
                                )}
                                {p.status}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-[var(--color-text)] tabular-nums">
                              {formatMinorUnitsToPrice(p.netPayoutMinorUnits, p.currencyCode)}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--color-text-muted)]">
                              Key: {p.idempotencyKey}
                            </p>
                            <p className="text-[11px] text-[var(--color-text-muted)]">
                              {formatUtcTimestamp(p.createdAt)}
                            </p>
                          </li>
                        ))}
                      </ul>

                      {/* Desktop/Tablet Payout Ledger Table (sm+) */}
                      <div className="hidden overflow-x-auto sm:block">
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
                                <td className="px-2 py-2 font-semibold text-[var(--color-text)] tabular-nums">
                                  {formatMinorUnitsToPrice(p.netPayoutMinorUnits, p.currencyCode)}
                                </td>
                                <td className="px-2 py-2">
                                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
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
                                  {formatUtcTimestamp(p.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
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
                {/* Multi-Product Bundles */}
                <div className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                        <PackagePlus
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        <span>Multi-Product Bundles ({bundles.length})</span>
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Combine multiple published marketplace listings into a single discounted bundle. Purchasing grants non-transferable access to all included items.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setIsBundleDrawerOpen(true)}
                    >
                      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>New Bundle</span>
                    </Button>
                  </div>

                  {bundles.length === 0 ? (
                    <StateSurface
                      compact
                      variant="empty"
                      title="No Bundles Created Yet"
                      description="Create a multi-product bundle or manage individual listings in the Creator Workspace."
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
                          className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1">
                              <span className="block truncate text-sm font-semibold text-[var(--color-text)]">
                                {b.title}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
                                {b.status === 'published' ? (
                                  <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3 w-3 text-[var(--color-text-muted)]" aria-hidden="true" />
                                )}
                                {b.status}
                              </span>
                            </div>
                            <CardActionMenu
                              ariaLabel={`Bundle actions for ${b.title}`}
                              items={[
                                ...(b.status === 'draft'
                                  ? [
                                      {
                                        id: `publish-${b.id}`,
                                        label:
                                          publishingBundleId === b.id
                                            ? 'Publishing...'
                                            : 'Publish Bundle',
                                        disabled: publishingBundleId === b.id,
                                        onSelect: () =>
                                          void handlePublishBundle(b.id),
                                      },
                                    ]
                                  : []),
                                {
                                  id: `checkout-${b.id}`,
                                  label: 'Preview in Checkout',
                                  href: '/app/checkout',
                                },
                                {
                                  id: `listings-${b.id}`,
                                  label: 'Manage Listings',
                                  href: '/app/creator',
                                },
                              ]}
                            />
                          </div>
                          <p className="line-clamp-2 text-xs text-[var(--color-text-muted)]">
                            {b.description || 'No description'}
                          </p>
                          <div className="flex items-center justify-between border-t border-[var(--color-divider)] pt-2 text-xs">
                            <span className="font-bold text-[var(--color-text)] tabular-nums">
                              {formatMinorUnitsToPrice(b.priceMinorUnits, b.currencyCode)}
                            </span>
                            <span className="text-[var(--color-text-muted)]">
                              {b.listingIds.length} item(s) included
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Promotional Coupons */}
                <div className="space-y-5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                        <Tag
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        <span>Promotional Coupons ({coupons.length})</span>
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Author discount codes applicable to your products with usage redemption caps and expiry dates.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setIsCouponDrawerOpen(true)}
                    >
                      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>New Coupon</span>
                    </Button>
                  </div>

                  {coupons.length === 0 ? (
                    <StateSurface
                      compact
                      variant="empty"
                      title="No Promotional Coupons Created Yet"
                      description="Author percentage or fixed-amount coupons, or preview buyer checkout."
                      actionLabel="Preview Buyer Checkout"
                      actionHref="/app/checkout"
                      secondaryActionLabel="Creator Workspace"
                      secondaryActionHref="/app/creator"
                    />
                  ) : (
                    <>
                      {/* Mobile Stacked Coupon Cards (< sm) */}
                      <ul className="space-y-2.5 sm:hidden">
                        {coupons.map((c) => (
                          <li
                            key={`mob-${c.id}`}
                            className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-[var(--color-text)]">
                                {c.code}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-mono uppercase text-[var(--color-text)]">
                                {c.active ? (
                                  <CheckCircle2 className="h-3 w-3 text-[var(--color-success-ink)]" aria-hidden="true" />
                                ) : (
                                  <Clock className="h-3 w-3 text-[var(--color-text-muted)]" aria-hidden="true" />
                                )}
                                {c.active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <p className="font-mono text-[var(--color-text-muted)]">
                              Discount:{' '}
                              {c.discountType === 'percentage'
                                ? `${c.discountValue}%`
                                : formatMinorUnitsToPrice(
                                    c.discountValue,
                                    c.currencyCode ?? payoutCurrency,
                                  )}{' '}
                              · Redemptions: {c.redeemedCount} / {c.maxRedemptions ?? 'Unlimited'}
                            </p>
                          </li>
                        ))}
                      </ul>

                      {/* Desktop/Tablet Coupons Table (sm+) */}
                      <div className="hidden overflow-x-auto sm:block">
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
                                <td className="px-2 py-2 text-[var(--color-text-muted)] tabular-nums">
                                  {c.discountType === 'percentage'
                                    ? `${c.discountValue}%`
                                    : formatMinorUnitsToPrice(
                                        c.discountValue,
                                        c.currencyCode ?? payoutCurrency,
                                      )}
                                </td>
                                <td className="px-2 py-2 text-[var(--color-text-muted)] tabular-nums">
                                  {c.redeemedCount} / {c.maxRedemptions ?? 'Unlimited'}
                                </td>
                                <td className="px-2 py-2 text-[var(--color-text-muted)]">
                                  {formatUtcDate(c.validUntil)}
                                </td>
                                <td className="py-2 pl-2">
                                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-mono text-xs uppercase text-[var(--color-text)]">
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
                    </>
                  )}
                </div>
              </div>
            ),
          },
          {
            id: 'reconciliation',
            label: 'Financial Reconciliation',
            content: (
              <div className="space-y-6">
                <div className="space-y-6 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-text)]">
                        <Scale
                          className="h-5 w-5 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        <span>Financial Double-Entry Reconciliation</span>
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        Cross-checks settled orders and refund records against permanent accounting ledger entries to confirm every rupee and cent balances.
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
                      description="Run a reconciliation check to verify zero discrepancy between settled orders, refunds, and accounting ledger records."
                      actionLabel="Run Reconciliation"
                      onAction={() => void handleRunReconciliation()}
                    />
                  ) : (
                    <div className="space-y-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--color-text)]">
                            Reconciliation Status:
                          </span>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1 font-mono text-xs font-bold uppercase',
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
                          Audit timestamp: {formatUtcTimestamp(reconciliation.generatedAt)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">Paid Orders Net</span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)] tabular-nums">
                            {formatMinorUnitsToPrice(
                              reconciliation.totalPaidOrdersNetMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Orders Refunded Total
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)] tabular-nums">
                            {formatMinorUnitsToPrice(
                              reconciliation.totalOrdersRefundedMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Ledger Purchase Settled
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)] tabular-nums">
                            {formatMinorUnitsToPrice(
                              reconciliation.ledgerPurchaseSettledMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Ledger Refunds Recorded
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)] tabular-nums">
                            {formatMinorUnitsToPrice(
                              reconciliation.ledgerRefundsAndChargebacksMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Ledger Creator Accrued
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)] tabular-nums">
                            {formatMinorUnitsToPrice(
                              reconciliation.ledgerCreatorAccruedMinorUnits,
                              reconciliation.currencyCode,
                            )}
                          </span>
                        </div>
                        <div className="space-y-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                          <span className="block text-[var(--color-text-muted)]">
                            Calculated Discrepancy
                          </span>
                          <span className="font-mono text-base font-bold text-[var(--color-text)] tabular-nums">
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

      {/* Drawer 1: Request / Settle Payout */}
      <ActionDrawerForm
        open={isPayoutDrawerOpen}
        onClose={() => setIsPayoutDrawerOpen(false)}
        title="Request Payout Settlement"
        description="Transfer accumulated earnings. Requests above your available balance are blocked automatically with INSUFFICIENT_PAYOUT_BALANCE."
        submitLabel="Settle Payout"
        isSubmitting={payoutSubmitting}
        submitDisabled={
          payoutSubmitting ||
          !confirmPayoutSettlement ||
          !payoutAmountMajor ||
          parseFloat(payoutAmountMajor || '0') <= 0 ||
          (balanceSummary !== null &&
            Math.round(parseFloat(payoutAmountMajor || '0') * 100) >
              balanceSummary.availableForPayoutMinorUnits)
        }
        onSubmit={handleSettlePayoutSubmit}
      >
        <Input
          id="payout-amount"
          label={`Payout Amount (${payoutCurrency})`}
          type="number"
          step="0.01"
          min="1"
          placeholder="e.g. 500.00"
          value={payoutAmountMajor}
          onChange={(e) => setPayoutAmountMajor(e.target.value)}
          required
        />
        <Select
          id="payout-currency"
          label="Currency"
          options={[
            { value: 'INR', label: 'INR (₹)' },
            { value: 'USD', label: 'USD ($)' },
            { value: 'EUR', label: 'EUR (€)' },
            { value: 'GBP', label: 'GBP (£)' },
          ]}
          value={payoutCurrency}
          onChange={(e) => setPayoutCurrency(e.target.value)}
        />
        <Checkbox
          label="Confirm payout settlement amount and currency for irreversible ledger entry."
          checked={confirmPayoutSettlement}
          onChange={(e) => setConfirmPayoutSettlement(e.target.checked)}
        />
      </ActionDrawerForm>

      {/* Drawer 2: Create Bundle */}
      <ActionDrawerForm
        open={isBundleDrawerOpen}
        onClose={() => setIsBundleDrawerOpen(false)}
        title="Create Multi-Product Bundle"
        description="Combine multiple published marketplace listings into a discounted bundle."
        submitLabel="Create Bundle Draft"
        isSubmitting={bundleSubmitting}
        onSubmit={handleCreateBundleSubmit}
      >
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
        <Textarea
          id="bundle-description"
          label="Description"
          placeholder="Describe what learners receive when purchasing this multi-item bundle..."
          value={bundleDescription}
          onChange={(e) => setBundleDescription(e.target.value)}
          rows={2}
        />
        <Input
          id="bundle-listings"
          label="Included Listing IDs (Comma-separated)"
          placeholder="lst_algebra_test, lst_calculus_plan"
          value={bundleListingIdsInput}
          onChange={(e) => setBundleListingIdsInput(e.target.value)}
          required
        />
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
      </ActionDrawerForm>

      {/* Drawer 3: Create Promotional Coupon */}
      <ActionDrawerForm
        open={isCouponDrawerOpen}
        onClose={() => setIsCouponDrawerOpen(false)}
        title="Create Promotional Coupon"
        description="Author discount codes applicable to your products with usage redemption caps and expiry dates."
        submitLabel="Create Promotional Coupon"
        isSubmitting={couponSubmitting}
        onSubmit={handleCreateCouponSubmit}
      >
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
      </ActionDrawerForm>
    </div>
  );
}
