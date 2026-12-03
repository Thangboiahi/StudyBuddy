import { isInstitutionPersistenceNotConfiguredError } from '@/app/api/workspace/institutions/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { AssignmentsWorkspaceView } from '@/components/workspace/AssignmentsWorkspaceView';
import type {
  AcademicAssignmentClient,
  AssignmentSubmissionClient,
  InstitutionCohortClient,
  InstitutionalDistributionClient,
  UserInstitutionSummaryClient,
} from '@/components/workspace/institutionClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActiveInstitutionRepository,
  listCohortsForActor,
  listInstitutionsForUser,
  listVisibleAssignmentsForLearner,
  listVisibleDistributionsForLearner,
} from '@/server/institutions/institution-service';
import type {
  AcademicAssignmentRecord,
  AssignmentSubmissionRecord,
  InstitutionalDistributionRecord,
} from '@/server/institutions/types';

export const dynamic = 'force-dynamic';

export default async function AssignmentsWorkspacePage({
  searchParams,
}: {
  searchParams?: Promise<{ readonly institutionId?: string }>;
}) {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/assignments',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Academic Assignments & Notices"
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
  let initialAssignments: AcademicAssignmentClient[] = [];
  let initialDistributions: InstitutionalDistributionClient[] = [];
  let initialMySubmissions: AssignmentSubmissionClient[] = [];
  let initialCohorts: InstitutionCohortClient[] = [];
  let initialManagedAssignments: AcademicAssignmentClient[] = [];
  let initialManagedSubmissions: AssignmentSubmissionClient[] = [];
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

        const [visibleAsgn, visibleDist, cohorts] = await Promise.all([
          listVisibleAssignmentsForLearner(
            selected.institution.id,
            access.session.userId,
            repo,
          ),
          listVisibleDistributionsForLearner(
            selected.institution.id,
            access.session.userId,
            repo,
          ),
          listCohortsForActor(
            selected.institution.id,
            access.session.userId,
            repo,
          ),
        ]);

        const rawSubs = await Promise.all(
          visibleAsgn.map((a) =>
            repo.getSubmissionByAssignmentAndLearner(a.id, access.session.userId),
          ),
        );
        const mySubs = rawSubs.filter(
          (s): s is AssignmentSubmissionRecord => s !== null,
        );

        initialAssignments = visibleAsgn as AcademicAssignmentClient[];
        initialDistributions = visibleDist as InstitutionalDistributionClient[];
        initialMySubmissions = mySubs as AssignmentSubmissionClient[];
        initialCohorts = cohorts as InstitutionCohortClient[];

        const isAdminOrTeacher =
          selected.membership.roles.includes('institution_admin') ||
          selected.membership.roles.includes('teacher');
        const isEvaluator = selected.membership.roles.includes('evaluator');

        if (isAdminOrTeacher || isEvaluator) {
          const allInstAssignments = await repo.listAssignmentsByInstitution(
            selected.institution.id,
          );
          const managed = isAdminOrTeacher
            ? allInstAssignments
            : allInstAssignments.filter((a: AcademicAssignmentRecord) =>
                a.evaluatorUserIds.includes(access.session.userId),
              );
          const managedSubLists = await Promise.all(
            managed.map((a: AcademicAssignmentRecord) =>
              repo.listSubmissionsByAssignment(a.id),
            ),
          );
          initialManagedAssignments = managed as AcademicAssignmentClient[];
          initialManagedSubmissions =
            managedSubLists.flat() as AssignmentSubmissionClient[];
        }
      }
    } catch (error) {
      if (isInstitutionPersistenceNotConfiguredError(error)) {
        initialError = 'Institution persistence is not configured in this environment.';
      } else {
        initialError = 'Unable to load assignments workspace right now.';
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
      activePath="/app/assignments"
      headerActions={<SignOutButton />}
    >
      <AssignmentsWorkspaceView
        userId={access.session.userId}
        initialInstitutions={initialInstitutions}
        initialSelectedInstitutionId={initialSelectedInstitutionId}
        initialAssignments={initialAssignments}
        initialDistributions={initialDistributions}
        initialMySubmissions={initialMySubmissions}
        initialCohorts={initialCohorts}
        initialManagedAssignments={initialManagedAssignments}
        initialManagedSubmissions={initialManagedSubmissions}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
