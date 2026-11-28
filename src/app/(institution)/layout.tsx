import type { ReactNode } from 'react';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

export default async function InstitutionWorkspaceLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const access = await requireWorkspaceAccess('institution');

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Institution Workspace"
        status={access.status}
        reason={access.reason}
        signInUrl={access.signInUrl}
      />
    );
  }

  return <>{children}</>;
}
