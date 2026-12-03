import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { SyllabusManagerView } from '@/components/workspace/SyllabusManagerView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { listSyllabusesForScope } from '@/server/syllabus-resources/syllabus-resource-service';
import {
  SyllabusResourceRepositoryError,
  type SyllabusRecord,
} from '@/server/syllabus-resources/types';

export const dynamic = 'force-dynamic';

export default async function SyllabusPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/syllabus',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Syllabus Explorer"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialSyllabuses: SyllabusRecord[] | null = null;
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    const all = await listSyllabusesForScope({});
    initialSyllabuses = all.filter(
      (s) => s.workspaceScope === 'public' || s.ownerUserId === access.session.userId,
    );
  } catch (error) {
    if (
      error instanceof SyllabusResourceRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load syllabuses right now.';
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
      activePath="/app/syllabus"
      headerActions={<SignOutButton />}
    >
      <SyllabusManagerView
        initialSyllabuses={initialSyllabuses}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
