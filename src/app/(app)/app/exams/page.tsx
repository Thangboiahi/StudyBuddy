import {
  listAccessiblePublishedSnapshotsForUser,
  type AccessiblePublishedTestSummary,
} from '@/app/api/workspace/exams/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { ExamWorkspaceView } from '@/components/workspace/ExamWorkspaceView';
import { AssessmentRepositoryError } from '@/server/assessments/types';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getCandidateAttemptView,
  listAttemptsForUser,
} from '@/server/exam-delivery/exam-delivery-service';
import {
  ExamDeliveryRepositoryError,
  type CandidateAttemptView,
  type TestAttemptRecord,
} from '@/server/exam-delivery/types';

export const dynamic = 'force-dynamic';

export default async function ExamDeliveryWorkspacePage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/exams',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Examinations, Timed Lobby & Practice Runner"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialPublishedTests: AccessiblePublishedTestSummary[] = [];
  let initialAttempts: TestAttemptRecord[] = [];
  let initialActiveView: CandidateAttemptView | null = null;
  let initialPersistenceAvailable = true;
  let initialError: string | null = null;

  try {
    initialPublishedTests = await listAccessiblePublishedSnapshotsForUser(
      access.session,
    );
    initialAttempts = await listAttemptsForUser(access.session.userId);

    const preferredAttempt =
      initialAttempts.find(
        (att) =>
          att.status === 'in_progress' || att.status === 'waiting_lobby',
      ) ??
      initialAttempts[0] ??
      null;

    if (preferredAttempt) {
      initialActiveView = await getCandidateAttemptView(
        preferredAttempt.id,
        access.session.userId,
      );
    }
  } catch (error) {
    if (
      (error instanceof ExamDeliveryRepositoryError ||
        error instanceof AssessmentRepositoryError) &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      initialPersistenceAvailable = false;
    } else {
      initialError =
        'Unable to load Examination Delivery & Practice workspace right now.';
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
      activePath="/app/exams"
      headerActions={<SignOutButton />}
    >
      <ExamWorkspaceView
        userId={access.session.userId}
        activeTenantId={access.session.activeTenantId}
        initialPublishedTests={initialPublishedTests}
        initialAttempts={initialAttempts}
        initialActiveView={initialActiveView}
        initialPersistenceAvailable={initialPersistenceAvailable}
        initialError={initialError}
      />
    </AppShell>
  );
}
