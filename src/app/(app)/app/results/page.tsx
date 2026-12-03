import {
  listCandidateResultViewsForUser,
  listResultsTestSummariesForUser,
  listSubmittedAttemptsForUser,
  type ResultsTestSummary,
  type SubmittedAttemptSummary,
} from '@/app/api/workspace/results/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { ResultsAnalyticsView } from '@/components/workspace/ResultsAnalyticsView';
import { AssessmentRepositoryError } from '@/server/assessments/types';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  EvaluationRepositoryError,
  type CandidateResultView,
} from '@/server/evaluation/types';
import { ExamDeliveryRepositoryError } from '@/server/exam-delivery/types';

export const dynamic = 'force-dynamic';

export default async function ResultsAnalyticsWorkspacePage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/results',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Results, Evaluation & Official Rankings"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialSubmittedAttempts: SubmittedAttemptSummary[] = [];
  let initialResultViews: CandidateResultView[] = [];
  let initialOwnedTests: ResultsTestSummary[] = [];
  let initialRankableTests: ResultsTestSummary[] = [];
  let initialPersistenceAvailable = true;
  let initialError: string | null = null;

  try {
    initialResultViews = await listCandidateResultViewsForUser(
      access.session.userId,
    );
    initialSubmittedAttempts = await listSubmittedAttemptsForUser(
      access.session.userId,
      initialResultViews,
    );
    const testSummaries = await listResultsTestSummariesForUser(access.session);
    initialOwnedTests = testSummaries.ownedTests;
    initialRankableTests = testSummaries.rankableTests;
  } catch (error) {
    if (
      (error instanceof EvaluationRepositoryError ||
        error instanceof ExamDeliveryRepositoryError ||
        error instanceof AssessmentRepositoryError) &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      initialPersistenceAvailable = false;
    } else {
      initialError =
        'Unable to load Evaluation, Results, and Rankings workspace right now.';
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
      activePath="/app/results"
      headerActions={<SignOutButton />}
    >
      <ResultsAnalyticsView
        userId={access.session.userId}
        activeTenantId={access.session.activeTenantId}
        initialSubmittedAttempts={initialSubmittedAttempts}
        initialResultViews={initialResultViews}
        initialOwnedTests={initialOwnedTests}
        initialRankableTests={initialRankableTests}
        initialPersistenceAvailable={initialPersistenceAvailable}
        initialError={initialError}
      />
    </AppShell>
  );
}
