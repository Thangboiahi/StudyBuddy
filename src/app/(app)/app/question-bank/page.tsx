import {
  buildQuestionBankActorContext,
  listAccessibleQuestionBanksForUser,
} from '@/app/api/workspace/question-bank/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { QuestionBankView } from '@/components/workspace/QuestionBankView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { listQuestionsForBank } from '@/server/question-bank/question-bank-service';
import {
  QuestionBankRepositoryError,
  type QuestionBankRecord,
  type QuestionRecord,
} from '@/server/question-bank/types';

export const dynamic = 'force-dynamic';

export default async function QuestionBankPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/question-bank',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Question Bank & Authoring"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialBanks: QuestionBankRecord[] = [];
  let initialQuestions: QuestionRecord[] = [];
  let initialPersistenceAvailable = true;
  let initialError: string | null = null;

  try {
    initialBanks = await listAccessibleQuestionBanksForUser(access.session);
    const firstBank = initialBanks[0];
    if (firstBank) {
      initialQuestions = await listQuestionsForBank(
        firstBank.id,
        buildQuestionBankActorContext(access.session),
      );
    }
  } catch (error) {
    if (
      error instanceof QuestionBankRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      initialPersistenceAvailable = false;
    } else {
      initialError = 'Unable to load Question Banks right now.';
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
      activePath="/app/question-bank"
      headerActions={<SignOutButton />}
    >
      <QuestionBankView
        userId={access.session.userId}
        activeTenantId={access.session.activeTenantId}
        initialBanks={initialBanks}
        initialQuestions={initialQuestions}
        initialPersistenceAvailable={initialPersistenceAvailable}
        initialError={initialError}
      />
    </AppShell>
  );
}
