import { isMarketplacePersistenceNotConfiguredError } from '@/app/api/workspace/marketplace/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { MarketplaceDiscoveryView } from '@/components/workspace/MarketplaceDiscoveryView';
import type { MarketplaceDiscoveryCardClient } from '@/components/workspace/marketplaceClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { discoverPublicListings } from '@/server/marketplace/marketplace-service';

export const dynamic = 'force-dynamic';

export default async function MarketplaceDiscoverPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/discover',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Community Discovery & Marketplace"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialListings: MarketplaceDiscoveryCardClient[] = [];
  let initialPersistenceAvailable = true;
  let initialError: string | null = null;

  try {
    initialListings = await discoverPublicListings(access.session.userId, {});
  } catch (error) {
    if (isMarketplacePersistenceNotConfiguredError(error)) {
      initialPersistenceAvailable = false;
    } else {
      initialError =
        'Unable to load the Community Discovery catalog right now.';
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
      activePath="/app/discover"
      headerActions={<SignOutButton />}
    >
      <MarketplaceDiscoveryView
        userId={access.session.userId}
        initialListings={initialListings}
        initialPersistenceAvailable={initialPersistenceAvailable}
        initialError={initialError}
      />
    </AppShell>
  );
}
