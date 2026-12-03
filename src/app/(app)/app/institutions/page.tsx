import { isInstitutionPersistenceNotConfiguredError } from '@/app/api/workspace/institutions/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { InstitutionWorkspaceView } from '@/components/workspace/InstitutionWorkspaceView';
import type {
  InstitutionCohortClient,
  InstitutionMembershipClient,
  InstitutionalDistributionClient,
  PersonalShareConsentClient,
  UserInstitutionSummaryClient,
} from '@/components/workspace/institutionClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActiveInstitutionRepository,
  listCohortsForActor,
  listInstitutionsForUser,
  listMembershipsForInstitution,
  listPersonalShareConsentsForLearner,
  listVisibleDistributionsForLearner,
} from '@/server/institutions/institution-service';

export const dynamic = 'force-dynamic';

export default async function InstitutionsWorkspacePage({
  searchParams,
}: {
  searchParams?: Promise<{ readonly institutionId?: string }>;
}) {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/institutions',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Institutions & Cohorts"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const requestedInstitutionId =
    typeof resolvedParams.institutionId === 'string'
      ? resolvedParams.institutionId.trim()
      : '';

  const repo = getActiveInstitutionRepository();
  const persistenceConfigured = repo.isConfigured();

  let initialInstitutions: UserInstitutionSummaryClient[] = [];
  let initialSelectedInstitutionId: string | null = null;
  let initialMemberships: InstitutionMembershipClient[] = [];
  let initialCohorts: InstitutionCohortClient[] = [];
  let initialDistributions: InstitutionalDistributionClient[] = [];
  let initialConsents: PersonalShareConsentClient[] = [];
  let initialError: string | null = null;

  if (persistenceConfigured) {
    try {
      const institutions = await listInstitutionsForUser(access.session.userId, repo);
      initialInstitutions = institutions as UserInstitutionSummaryClient[];

      const selected =
        (requestedInstitutionId
          ? institutions.find((item) => item.institution.id === requestedInstitutionId)
          : undefined) ?? institutions[0];

      if (selected) {
        initialSelectedInstitutionId = selected.institution.id;
        const isStaff =
          selected.membership.roles.includes('institution_admin') ||
          selected.membership.roles.includes('teacher');

        const [fetchedMemberships, fetchedCohorts, fetchedDistributions, fetchedConsents] =
          await Promise.all([
            isStaff
              ? listMembershipsForInstitution(
                  selected.institution.id,
                  access.session.userId,
                  repo,
                )
              : Promise.resolve([selected.membership]),
            listCohortsForActor(
              selected.institution.id,
              access.session.userId,
              repo,
            ),
            listVisibleDistributionsForLearner(
              selected.institution.id,
              access.session.userId,
              repo,
            ),
            listPersonalShareConsentsForLearner(
              access.session.userId,
              selected.institution.id,
              repo,
            ),
          ]);

        initialMemberships = fetchedMemberships as InstitutionMembershipClient[];
        initialCohorts = fetchedCohorts as InstitutionCohortClient[];
        initialDistributions =
          fetchedDistributions as InstitutionalDistributionClient[];
        initialConsents = fetchedConsents as PersonalShareConsentClient[];
      }
    } catch (error) {
      if (isInstitutionPersistenceNotConfiguredError(error)) {
        initialError = 'Institution persistence is not configured in this environment.';
      } else {
        initialError = 'Unable to load institutional workspace data right now.';
      }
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
      activePath="/app/institutions"
      headerActions={<SignOutButton />}
    >
      <InstitutionWorkspaceView
        userId={access.session.userId}
        initialInstitutions={initialInstitutions}
        initialSelectedInstitutionId={initialSelectedInstitutionId}
        initialMemberships={initialMemberships}
        initialCohorts={initialCohorts}
        initialDistributions={initialDistributions}
        initialConsents={initialConsents}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
