import type { ReactNode } from 'react';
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
        signInUrl={access.signInUrl}
      />
    );
  }

  return <>{children}</>;
}
