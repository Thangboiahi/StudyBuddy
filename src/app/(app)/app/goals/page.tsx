import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LearnerGoalsView } from '@/components/workspace/LearnerGoalsView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { loadLearnerGoals } from '@/server/learner-workspace/learner-workspace-service';
import {
  LearnerWorkspaceRepositoryError,
  type PersonalGoal,
} from '@/server/learner-workspace/types';

export const dynamic = 'force-dynamic';

export default async function LearnerGoalsPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/goals',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Personal Study Goals"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialGoals: PersonalGoal[] | null = null;
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    initialGoals = await loadLearnerGoals(access.session.userId);
  } catch (error) {
    if (
      error instanceof LearnerWorkspaceRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load your personal goals right now.';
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
      activePath="/app/goals"
      headerActions={<SignOutButton />}
    >
      <LearnerGoalsView
        initialGoals={initialGoals}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
