import { isMarketplacePersistenceNotConfiguredError } from '@/app/api/workspace/marketplace/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import {
  CreatorWorkspaceView,
  type CreatorInstitutionOption,
} from '@/components/workspace/CreatorWorkspaceView';
import type {
  CreatorAnalyticsSummaryClient,
  CreatorProfileClient,
  MarketplaceListingClient,
} from '@/components/workspace/marketplaceClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getCreatorAnalyticsSummary,
  getCreatorProfileByUserId,
  listListingsForCreator,
} from '@/server/marketplace/marketplace-service';

export const dynamic = 'force-dynamic';

export default async function CreatorWorkspacePage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/creator',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Creator Workspace"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialProfile: CreatorProfileClient | null = null;
  let initialListings: MarketplaceListingClient[] = [];
  let initialAnalytics: CreatorAnalyticsSummaryClient | null = null;
  let initialPersistenceAvailable = true;
  let initialError: string | null = null;

  try {
    const profile = await getCreatorProfileByUserId(access.session.userId);
    initialProfile = profile;
    if (profile) {
      const [listings, analytics] = await Promise.all([
        listListingsForCreator(access.session.userId),
        getCreatorAnalyticsSummary(profile.id, access.session.userId),
      ]);
      initialListings = listings;
      initialAnalytics = analytics;
    }
  } catch (error) {
    if (isMarketplacePersistenceNotConfiguredError(error)) {
      initialPersistenceAvailable = false;
    } else {
      initialError = 'Unable to load your Creator Workspace right now.';
    }
  }

  const activeInstitutions: CreatorInstitutionOption[] = (
    access.session.memberships ?? []
  )
    .filter((membership) => membership.membershipStatus === 'active')
    .map((membership) => ({
      institutionId: membership.institutionId,
      institutionName: membership.institutionId,
    }));

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      workspaceMode="learner"
      sessionNav={{
        roles: access.session.roles,
        memberships: access.session.memberships,
      }}
      activePath="/app/creator"
      headerActions={<SignOutButton />}
    >
      <CreatorWorkspaceView
        userId={access.session.userId}
        initialProfile={initialProfile}
        initialListings={initialListings}
        initialAnalytics={initialAnalytics}
        activeInstitutions={activeInstitutions}
        initialPersistenceAvailable={initialPersistenceAvailable}
        initialError={initialError}
      />
    </AppShell>
  );
}
