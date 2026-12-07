import { SignOutButton } from '@/components/auth/SignOutButton';
import { HelpCenterView, type HelpCenterTabId } from '@/components/help';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

function pickParam(
  value: string | string[] | undefined,
): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    const trimmed = value[0].trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function resolveTabParam(value: string | null): HelpCenterTabId {
  if (value === 'templates' || value === 'shortcuts' || value === 'tutorials') {
    return value;
  }
  return 'tutorials';
}

export default async function HelpCenterPage({
  searchParams,
}: {
  readonly searchParams?: Promise<{
    readonly article?: string | string[];
    readonly tab?: string | string[];
  }>;
}) {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/help',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Help & Tutorials"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const resolvedParams = searchParams ? await searchParams : undefined;
  const initialArticleSlug = pickParam(resolvedParams?.article);
  const initialTab = resolveTabParam(pickParam(resolvedParams?.tab));

  return (
    <AppShell
      contextLabel="Personal Learner"
      navLabel="Learner workspace navigation"
      workspaceMode="learner"
      sessionNav={{
        roles: access.session.roles,
        memberships: access.session.memberships,
      }}
      activePath="/app/help"
      headerActions={<SignOutButton />}
    >
      <HelpCenterView
        key={`${initialArticleSlug ?? 'none'}:${initialTab}`}
        initialArticleSlug={initialArticleSlug}
        initialTab={initialTab}
        userRoles={access.session.roles}
      />
    </AppShell>
  );
}
