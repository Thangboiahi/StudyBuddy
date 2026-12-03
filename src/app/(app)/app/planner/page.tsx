import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LearningPlannerView } from '@/components/workspace/LearningPlannerView';
import { listVisibleSourcePlansForUser } from '@/app/api/workspace/planner/_helpers';
import {
  getActiveAdaptivePlanningRepository,
  listAdaptivePlanningProposals,
  listErrorNotebookEntries,
} from '@/server/adaptive-planning/adaptive-planning-service';
import type {
  AdaptivePlanningProposal,
  ErrorNotebookEntry,
} from '@/server/adaptive-planning/types';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActiveCalendarProviderAdapter,
  getActiveCalendarSyncRepository,
  listCalendarBindingsForUser,
} from '@/server/calendar-sync/calendar-sync-service';
import type { SyncedCalendarBinding } from '@/server/calendar-sync/types';
import { listPersonalPlanInstances } from '@/server/learning-planner/planner-service';
import {
  LearningPlannerRepositoryError,
  type PersonalPlanInstance,
  type StudyPlanSource,
} from '@/server/learning-planner/types';

export const dynamic = 'force-dynamic';

export default async function LearningPlannerPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/planner',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Study Planner"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  let initialPlans: StudyPlanSource[] | null = null;
  let initialInstances: PersonalPlanInstance[] | null = null;
  let initialCalendarBindings: SyncedCalendarBinding[] = [];
  let initialErrorEntries: ErrorNotebookEntry[] = [];
  let initialProposals: AdaptivePlanningProposal[] = [];
  let persistenceConfigured = true;
  let initialError: string | null = null;

  const calendarProviderConfigured =
    getActiveCalendarProviderAdapter().isConfigured();

  try {
    const [plans, instances] = await Promise.all([
      listVisibleSourcePlansForUser(access.session.userId),
      listPersonalPlanInstances(access.session.userId),
    ]);
    initialPlans = plans;
    initialInstances = instances;

    const calendarRepo = getActiveCalendarSyncRepository();
    const adaptiveRepo = getActiveAdaptivePlanningRepository();

    const [bindings, errorEntries, proposals] = await Promise.all([
      calendarRepo.isConfigured()
        ? listCalendarBindingsForUser(access.session.userId)
        : Promise.resolve([]),
      adaptiveRepo.isConfigured()
        ? listErrorNotebookEntries(access.session.userId)
        : Promise.resolve([]),
      adaptiveRepo.isConfigured()
        ? listAdaptivePlanningProposals(access.session.userId)
        : Promise.resolve([]),
    ]);

    initialCalendarBindings = bindings;
    initialErrorEntries = errorEntries;
    initialProposals = proposals;
  } catch (error) {
    if (
      error instanceof LearningPlannerRepositoryError &&
      error.code === 'PERSISTENCE_NOT_CONFIGURED'
    ) {
      persistenceConfigured = false;
    } else {
      initialError = 'Unable to load your study plans and schedule right now.';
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
      activePath="/app/planner"
      headerActions={<SignOutButton />}
    >
      <LearningPlannerView
        initialPlans={initialPlans}
        initialInstances={initialInstances}
        initialCalendarBindings={initialCalendarBindings}
        calendarProviderConfigured={calendarProviderConfigured}
        initialErrorEntries={initialErrorEntries}
        initialProposals={initialProposals}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
        todayDate={new Date().toISOString().slice(0, 10)}
      />
    </AppShell>
  );
}
