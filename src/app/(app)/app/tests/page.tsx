import { buildAssessmentActorContext } from '@/app/api/workspace/assessments/_helpers';
import {
  buildQuestionBankActorContext,
  listAccessibleQuestionBanksForUser,
} from '@/app/api/workspace/question-bank/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { TestBuilderView } from '@/components/workspace/TestBuilderView';
import {
  buildCandidateSafePreview,
  listPublishedSnapshotsForTest,
  listTestsForOwner,
} from '@/server/assessments/assessment-service';
import {
  AssessmentRepositoryError,
  type CandidateSafeTestPreview,
  type PublishedTestSnapshot,
  type TestDefinitionRecord,
} from '@/server/assessments/types';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { listQuestionsForBank } from '@/server/question-bank/question-bank-service';
import {
  QuestionBankRepositoryError,
  type QuestionBankRecord,
  type QuestionRecord,
} from '@/server/question-bank/types';

export const dynamic = 'force-dynamic';

export default async function TestBuilderPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/tests',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Test Builder & Assessment Configuration"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialTests: TestDefinitionRecord[] = [];
  const initialSnapshotsByTestId: Record<string, PublishedTestSnapshot[]> = {};
  let initialBanks: QuestionBankRecord[] = [];
  const initialQuestionsByBankId: Record<string, QuestionRecord[]> = {};
  let initialPreview: CandidateSafeTestPreview | null = null;
  let initialPersistenceAvailable = true;
  let initialError: string | null = null;

  try {
    const assessmentActor = buildAssessmentActorContext(access.session);
    initialTests = await listTestsForOwner(access.session.userId);

    for (const test of initialTests) {
      const snaps = await listPublishedSnapshotsForTest(
        test.id,
        assessmentActor,
      );
      initialSnapshotsByTestId[test.id] = snaps;
      if (!initialPreview && snaps[0]) {
        initialPreview = buildCandidateSafePreview(snaps[0]);
      }
    }

    initialBanks = await listAccessibleQuestionBanksForUser(access.session);
    const qbActor = buildQuestionBankActorContext(access.session);
    for (const bank of initialBanks.slice(0, 5)) {
      initialQuestionsByBankId[bank.id] = await listQuestionsForBank(
        bank.id,
        qbActor,
      );
    }
  } catch (error) {
    if (
      (error instanceof AssessmentRepositoryError ||
        error instanceof QuestionBankRepositoryError) &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      initialPersistenceAvailable = false;
    } else {
      initialError = 'Unable to load Test Builder workspace right now.';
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
      activePath="/app/tests"
      headerActions={<SignOutButton />}
    >
      <TestBuilderView
        userId={access.session.userId}
        activeTenantId={access.session.activeTenantId}
        initialTests={initialTests}
        initialSnapshotsByTestId={initialSnapshotsByTestId}
        initialBanks={initialBanks}
        initialQuestionsByBankId={initialQuestionsByBankId}
        initialPreview={initialPreview}
        initialPersistenceAvailable={initialPersistenceAvailable}
        initialError={initialError}
      />
    </AppShell>
  );
}
