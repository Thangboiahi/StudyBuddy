import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { ImportCentreView } from '@/components/workspace/ImportCentreView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { listImportJobsForOwner } from '@/server/prompt-studio/import-service';
import {
  PromptImportRepositoryError,
  type ImportJobRecord,
} from '@/server/prompt-studio/types';

export const dynamic = 'force-dynamic';

export default async function ImportCentrePage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/imports',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="JSON Import Centre"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialImports: ImportJobRecord[] | null = null;
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    initialImports = await listImportJobsForOwner({
      ownerUserId: access.session.userId,
    });
  } catch (error) {
    if (
      error instanceof PromptImportRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load staged import drafts right now.';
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
      activePath="/app/imports"
      headerActions={<SignOutButton />}
    >
      <ImportCentreView
        initialImports={initialImports}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
