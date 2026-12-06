import { isCommercePersistenceNotConfiguredError } from '@/app/api/workspace/commerce/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { CreatorPayoutsView } from '@/components/workspace/CreatorPayoutsView';
import type {
  CommerceBundleClient,
  CommerceReconciliationReportClient,
  CouponClient,
  CreatorBalanceSummaryClient,
  CreatorPayoutClient,
} from '@/components/workspace/commerceClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getCreatorBalanceSummary,
  listBundlesForOwner,
  listCouponsForOwner,
  listPayoutsForCreator,
  runCommerceReconciliation,
} from '@/server/commerce/commerce-service';

export const dynamic = 'force-dynamic';

export default async function CreatorPayoutsPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/creator/payouts',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Creator Monetisation & Payouts"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialBalanceSummary: CreatorBalanceSummaryClient | null = null;
  let initialPayouts: CreatorPayoutClient[] = [];
  let initialBundles: CommerceBundleClient[] = [];
  let initialCoupons: CouponClient[] = [];
  let initialReconciliation: CommerceReconciliationReportClient | null = null;
  let initialError: string | null = null;

  try {
    const [payouts, bundles, coupons] = await Promise.all([
      listPayoutsForCreator(access.session.userId),
      listBundlesForOwner(access.session.userId),
      listCouponsForOwner(access.session.userId),
    ]);
    const defaultCurrency = payouts[0]?.currencyCode ?? 'USD';
    const [balance, reconciliation] = await Promise.all([
      getCreatorBalanceSummary(access.session.userId, defaultCurrency),
      runCommerceReconciliation(defaultCurrency),
    ]);

    initialBalanceSummary = balance as CreatorBalanceSummaryClient;
    initialPayouts = payouts as CreatorPayoutClient[];
    initialBundles = bundles as CommerceBundleClient[];
    initialCoupons = coupons as CouponClient[];
    initialReconciliation = reconciliation as CommerceReconciliationReportClient;
  } catch (error) {
    if (isCommercePersistenceNotConfiguredError(error)) {
      initialError = 'Commerce persistence is not configured in this environment.';
    } else {
      initialError = 'Unable to load creator payouts and monetisation records right now.';
    }
  }

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      workspaceMode="learner"
      sessionNav={{
        roles: access.session.roles,
        memberships: access.session.memberships,
      }}
      activePath="/app/creator/payouts"
      headerActions={<SignOutButton />}
    >
      <CreatorPayoutsView
        userId={access.session.userId}
        initialBalanceSummary={initialBalanceSummary}
        initialPayouts={initialPayouts}
        initialBundles={initialBundles}
        initialCoupons={initialCoupons}
        initialReconciliation={initialReconciliation}
        initialError={initialError}
      />
    </AppShell>
  );
}
