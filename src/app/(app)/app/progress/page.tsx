import {
  isPersistenceNotConfiguredError,
  loadLearningLoopPickerData,
  type LearningLoopAccessibleTestPicker,
  type LearningLoopPlanInstancePicker,
  type LearningLoopReleasedEvaluationPicker,
} from '@/app/api/workspace/learning-loop/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LearningProgressView } from '@/components/workspace/LearningProgressView';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import { buildLearnerLearningLoopSummary } from '@/server/learning-loop/learning-loop-service';
import type { LearnerLearningLoopSummary } from '@/server/learning-loop/types';

export const dynamic = 'force-dynamic';

export default async function LearningProgressWorkspacePage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/progress',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Unified Progress & Learning Loop"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialSummary: LearnerLearningLoopSummary | null = null;
  let initialPlanInstances: LearningLoopPlanInstancePicker[] = [];
  let initialAccessibleTests: LearningLoopAccessibleTestPicker[] = [];
  let initialReleasedEvaluations: LearningLoopReleasedEvaluationPicker[] = [];
  let initialPersistenceAvailable = true;
  let initialError: string | null = null;

  try {
    initialSummary = await buildLearnerLearningLoopSummary(
      access.session.userId,
      {
        tenantId: access.session.activeTenantId,
      },
    );
    const pickerData = await loadLearningLoopPickerData(access.session);
    initialPlanInstances = pickerData.planInstances;
    initialAccessibleTests = pickerData.accessibleTests;
    initialReleasedEvaluations = pickerData.releasedEvaluations;
  } catch (error) {
    if (isPersistenceNotConfiguredError(error)) {
      initialPersistenceAvailable = false;
    } else {
      initialError =
        'Unable to load your Unified Progress & Learning Loop workspace right now.';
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
      activePath="/app/progress"
      headerActions={<SignOutButton />}
    >
      <LearningProgressView
        userId={access.session.userId}
        initialSummary={initialSummary}
        initialPlanInstances={initialPlanInstances}
        initialAccessibleTests={initialAccessibleTests}
        initialReleasedEvaluations={initialReleasedEvaluations}
        initialPersistenceAvailable={initialPersistenceAvailable}
        initialError={initialError}
      />
    </AppShell>
  );
}
