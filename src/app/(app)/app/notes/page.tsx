import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LearnerNotesView } from '@/components/workspace/LearnerNotesView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { loadLearnerNotes } from '@/server/learner-workspace/learner-workspace-service';
import {
  LearnerWorkspaceRepositoryError,
  type PersonalNote,
} from '@/server/learner-workspace/types';

export const dynamic = 'force-dynamic';

export default async function LearnerNotesPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/notes',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Personal Study Notes"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialNotes: PersonalNote[] | null = null;
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    initialNotes = await loadLearnerNotes(access.session.userId);
  } catch (error) {
    if (
      error instanceof LearnerWorkspaceRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load your personal study notes right now.';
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
      activePath="/app/notes"
      headerActions={<SignOutButton />}
    >
      <LearnerNotesView
        initialNotes={initialNotes}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
