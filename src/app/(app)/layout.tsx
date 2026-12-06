import type { ReactNode } from 'react';
import { WorkspaceSessionNavProvider } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

export default async function LearnerWorkspaceLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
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

  return (
    <WorkspaceSessionNavProvider
      roles={access.session.roles}
      memberships={access.session.memberships}
      workspaceMode="learner"
      userDisplayName={
        access.session.displayName ?? access.session.email ?? access.session.userId
      }
    >
      {children}
    </WorkspaceSessionNavProvider>
  );
}
