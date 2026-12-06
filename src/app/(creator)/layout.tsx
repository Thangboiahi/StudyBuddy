import type { ReactNode } from 'react';
import { WorkspaceSessionNavProvider } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

export default async function CreatorWorkspaceLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const access = await requireWorkspaceAccess('creator');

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

  return (
    <WorkspaceSessionNavProvider
      roles={access.session.roles}
      memberships={access.session.memberships}
      userDisplayName={
        access.session.displayName ?? access.session.email ?? access.session.userId
      }
    >
      {children}
    </WorkspaceSessionNavProvider>
  );
}
