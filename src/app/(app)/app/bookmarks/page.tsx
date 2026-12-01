import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LearnerBookmarksView } from '@/components/workspace/LearnerBookmarksView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { loadLearnerBookmarks } from '@/server/learner-workspace/learner-workspace-service';
import {
  LearnerWorkspaceRepositoryError,
  type PersonalBookmark,
} from '@/server/learner-workspace/types';

export const dynamic = 'force-dynamic';

export default async function LearnerBookmarksPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/bookmarks',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Personal Bookmarks"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialBookmarks: PersonalBookmark[] | null = null;
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    initialBookmarks = await loadLearnerBookmarks(access.session.userId);
  } catch (error) {
    if (
      error instanceof LearnerWorkspaceRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load your personal bookmarks right now.';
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
      activePath="/app/bookmarks"
      headerActions={<SignOutButton />}
    >
      <LearnerBookmarksView
        initialBookmarks={initialBookmarks}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
