import {
  isLivePersistenceNotConfiguredError,
  toLiveSessionDirectoryItem,
} from '@/app/api/workspace/live/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { LiveLearningWorkspaceView } from '@/components/workspace/LiveLearningWorkspaceView';
import type {
  LiveInstitutionOptionClient,
  LiveSessionAccessViewClient,
  LiveSessionAttendanceSummaryClient,
  LiveSessionDirectoryItemClient,
} from '@/components/workspace/liveLearningClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActiveInstitutionRepository,
  listInstitutionsForUser,
} from '@/server/institutions/institution-service';
import {
  getActiveLiveLearningRepository,
  getActiveLiveProviderAdapter,
  getLiveSessionAccessView,
  getLiveSessionAttendanceSummary,
  listLiveSessionsForActor,
} from '@/server/live-learning/live-learning-service';

export const dynamic = 'force-dynamic';

export default async function LiveLearningPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/live',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Live Learning"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const liveRepo = getActiveLiveLearningRepository();
  const institutionRepo = getActiveInstitutionRepository();
  const providerConfigured = getActiveLiveProviderAdapter().isConfigured();
  const persistenceConfigured = liveRepo.isConfigured();

  let institutions: LiveInstitutionOptionClient[] = [];
  let initialSessions: LiveSessionDirectoryItemClient[] = [];
  let initialAccessView: LiveSessionAccessViewClient | null = null;
  let initialAttendanceSummary: LiveSessionAttendanceSummaryClient | null =
    null;
  let initialError: string | null = null;

  if (persistenceConfigured) {
    try {
      const views = await listLiveSessionsForActor({
        actorUserId: access.session.userId,
      });
      initialSessions = views.map(
        toLiveSessionDirectoryItem,
      ) as LiveSessionDirectoryItemClient[];

      if (institutionRepo.isConfigured()) {
        const userInstitutions = await listInstitutionsForUser(
          access.session.userId,
          institutionRepo,
        );
        institutions = userInstitutions
          .filter(
            (entry) =>
              entry.membership.roles.includes('institution_admin') ||
              entry.membership.roles.includes('teacher'),
          )
          .map((entry) => ({
            id: entry.institution.id,
            name: entry.institution.name,
            roles: [...entry.membership.roles],
          }));
      }

      const firstSession = initialSessions[0]?.session;
      if (firstSession) {
        const firstAccess = await getLiveSessionAccessView({
          sessionId: firstSession.id,
          actorUserId: access.session.userId,
        });
        initialAccessView = firstAccess as LiveSessionAccessViewClient;

        try {
          const summary = await getLiveSessionAttendanceSummary({
            sessionId: firstSession.id,
            actorUserId: access.session.userId,
          });
          initialAttendanceSummary =
            summary as LiveSessionAttendanceSummaryClient;
        } catch {
          // Learners are intentionally denied host attendance summaries; keep null silently.
          initialAttendanceSummary = null;
        }
      }
    } catch (error) {
      if (isLivePersistenceNotConfiguredError(error)) {
        initialError =
          'Live Learning persistence is not configured in this environment.';
      } else {
        initialError = 'Unable to load live learning sessions right now.';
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
      activePath="/app/live"
      headerActions={<SignOutButton />}
    >
      <LiveLearningWorkspaceView
        userId={access.session.userId}
        institutions={institutions}
        initialSessions={initialSessions}
        initialAccessView={initialAccessView}
        initialAttendanceSummary={initialAttendanceSummary}
        providerConfigured={providerConfigured}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
