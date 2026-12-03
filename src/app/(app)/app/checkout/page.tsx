import { isCommercePersistenceNotConfiguredError } from '@/app/api/workspace/commerce/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { CommerceCheckoutView } from '@/components/workspace/CommerceCheckoutView';
import type {
  PurchaseOrderClient,
  SubscriptionPlanClient,
  SubscriptionUsageLedgerClient,
  UserSubscriptionClient,
} from '@/components/workspace/commerceClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActivePaymentGatewayAdapter,
  getSubscriptionUsage,
  listActiveSubscriptionPlans,
  listOrdersForBuyer,
  listSubscriptionsForUser,
} from '@/server/commerce/commerce-service';

export const dynamic = 'force-dynamic';

export default async function CommerceCheckoutPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/checkout',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Checkout & Subscriptions"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialOrders: PurchaseOrderClient[] = [];
  let initialPlans: SubscriptionPlanClient[] = [];
  let initialSubscriptions: UserSubscriptionClient[] = [];
  const initialUsageLedgers: SubscriptionUsageLedgerClient[] = [];
  let initialError: string | null = null;
  const gatewayConfigured = getActivePaymentGatewayAdapter().isConfigured();

  try {
    const [fetchedOrders, fetchedPlans, fetchedSubscriptions] = await Promise.all([
      listOrdersForBuyer(access.session.userId),
      listActiveSubscriptionPlans(),
      listSubscriptionsForUser(access.session.userId),
    ]);

    initialOrders = fetchedOrders as PurchaseOrderClient[];
    initialPlans = fetchedPlans as SubscriptionPlanClient[];
    initialSubscriptions = fetchedSubscriptions as UserSubscriptionClient[];

    const now = new Date();
    const periodKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

    for (const sub of initialSubscriptions) {
      const usage = await getSubscriptionUsage(access.session.userId, sub.id, periodKey);
      if (usage) {
        initialUsageLedgers.push(usage as SubscriptionUsageLedgerClient);
      }
    }
  } catch (error) {
    if (isCommercePersistenceNotConfiguredError(error)) {
      initialError = 'Commerce persistence is not configured in this environment.';
    } else {
      initialError = 'Unable to load orders and subscription plans right now.';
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
      activePath="/app/checkout"
      headerActions={<SignOutButton />}
    >
      <CommerceCheckoutView
        userId={access.session.userId}
        initialOrders={initialOrders}
        initialPlans={initialPlans}
        initialSubscriptions={initialSubscriptions}
        initialUsageLedgers={initialUsageLedgers}
        initialGatewayConfigured={gatewayConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
