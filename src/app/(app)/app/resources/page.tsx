import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import {
  ResourceLibraryView,
  type EvaluatedResourceView,
} from '@/components/workspace/ResourceLibraryView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  checkResourceAccessWithEntitlement,
  listResources,
} from '@/server/syllabus-resources/syllabus-resource-service';
import { SyllabusResourceRepositoryError } from '@/server/syllabus-resources/types';

export const dynamic = 'force-dynamic';

interface PageProps {
  searchParams?: Promise<{ topicId?: string }>;
}

export default async function ResourceLibraryPage({ searchParams }: PageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const topicId = resolvedParams.topicId;

  const access = await requireWorkspaceAccess('learner', {
    returnTo: topicId ? `/app/resources?topicId=${encodeURIComponent(topicId)}` : '/app/resources',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Resource Library"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialResources: EvaluatedResourceView[] | null = null;
  let persistenceConfigured = true;
  let initialError: string | null = null;

  try {
    const raw = await listResources(topicId ? { topicId } : {});
    initialResources = await Promise.all(
      raw.map(async (resource) => {
        const evalResult = await checkResourceAccessWithEntitlement({
          principalUserId: access.session.userId,
          resourceId: resource.id,
          resourceOverride: resource,
        });

        return {
          ...resource,
          access: {
            allowed: evalResult.allowed,
            reasonCode: evalResult.reasonCode,
          },
        };
      }),
    );
  } catch (error) {
    if (
      error instanceof SyllabusResourceRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load resources right now.';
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
      activePath="/app/resources"
      headerActions={<SignOutButton />}
    >
      <ResourceLibraryView
        initialResources={initialResources}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
        preselectedTopicId={topicId}
      />
    </AppShell>
  );
}
