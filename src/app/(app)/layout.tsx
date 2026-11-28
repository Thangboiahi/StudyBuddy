import type { ReactNode } from 'react';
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
        signInUrl={access.signInUrl}
      />
    );
  }

  return <>{children}</>;
}
