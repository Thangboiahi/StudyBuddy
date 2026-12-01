import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LearnerHistoryView } from '@/components/workspace/LearnerHistoryView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { loadLearnerPracticeHistory } from '@/server/learner-workspace/learner-workspace-service';
import {
  LearnerWorkspaceRepositoryError,
  type PersonalPracticeSession,
} from '@/server/learner-workspace/types';

export const dynamic = 'force-dynamic';

export default async function LearnerHistoryPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/history',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Personal Practice History"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialSessions: PersonalPracticeSession[] | null = null;
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    initialSessions = await loadLearnerPracticeHistory(access.session.userId);
  } catch (error) {
    if (
      error instanceof LearnerWorkspaceRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load your personal practice history right now.';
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
      activePath="/app/history"
      headerActions={<SignOutButton />}
    >
      <LearnerHistoryView
        initialSessions={initialSessions}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
