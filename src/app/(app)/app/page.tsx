import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LearnerDashboardView } from '@/components/workspace/LearnerDashboardView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  loadLearnerBookmarks,
  loadLearnerDashboard,
  loadLearnerNotes,
} from '@/server/learner-workspace/learner-workspace-service';
import {
  LearnerWorkspaceError,
  type LearnerDashboardData,
  type PersonalBookmark,
  type PersonalNote,
} from '@/server/learner-workspace/types';

export const dynamic = 'force-dynamic';

export default async function LearnerWorkspacePage() {
  const access = await requireWorkspaceAccess('learner');

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Learner Workspace"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const { session } = access;
  const accountLabel = session.displayName ?? session.email ?? session.userId;
  const activeMemberships = session.memberships.filter(
    (item) => item.membershipStatus === 'active',
  );
  const institutionsById = new Map(
    session.institutions.map((item) => [item.id, item]),
  );

  let initialDashboard: LearnerDashboardData | null = null;
  let initialNotes: PersonalNote[] = [];
  let initialBookmarks: PersonalBookmark[] = [];
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    const [dashboard, notes, bookmarks] = await Promise.all([
      loadLearnerDashboard(session.userId, {
        displayName: accountLabel,
        roles: [...session.roles],
        activeTenantId: session.activeTenantId,
        activeMembershipCount: activeMemberships.length,
      }),
      loadLearnerNotes(session.userId),
      loadLearnerBookmarks(session.userId),
    ]);
    initialDashboard = dashboard;
    initialNotes = notes;
    initialBookmarks = bookmarks;
  } catch (error) {
    if (
      error instanceof LearnerWorkspaceError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load your personal learner dashboard right now.';
    }
  }

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      sessionNav={{ roles: session.roles, memberships: session.memberships }}
      activePath="/app"
      headerActions={<SignOutButton />}
    >
      <LearnerDashboardView
        initialDashboard={initialDashboard}
        initialNotes={initialNotes}
        initialBookmarks={initialBookmarks}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
        accountMeta={{
          userId: session.userId,
          email: session.email ?? null,
          emailVerified: Boolean(session.emailVerified),
          allowedWorkspaces: session.allowedWorkspaces,
          activeInstitutions: activeMemberships.map((membership) => ({
            institutionId: membership.institutionId,
            institutionName:
              institutionsById.get(membership.institutionId)?.name ??
              membership.institutionId,
          })),
        }}
      />
    </AppShell>
  );
}
