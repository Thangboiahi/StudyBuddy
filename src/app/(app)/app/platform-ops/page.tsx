import { isPlatformOpsPersistenceNotConfiguredError } from '@/app/api/workspace/platform-ops/_helpers';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { AppShell } from '@/components/layout/AppShell';
import { WorkspaceAccessBoundary } from '@/components/layout/WorkspaceAccessBoundary';
import { PlatformOpsWorkspaceView } from '@/components/workspace/PlatformOpsWorkspaceView';
import type {
  DataLifecycleJobClient,
  DataResidencyPolicyClient,
  DisasterRecoveryDrillClient,
  FeatureFlagClient,
  PlatformAggregateAnalyticsClient,
  PlatformHealthProbeClient,
  PlatformIncidentClient,
  PlatformOpsInstitutionOptionClient,
  PlatformSloDefinitionClient,
  ReleaseReadinessEvaluationClient,
} from '@/components/workspace/platformOpsClientTypes';
import { requireWorkspaceAccess } from '@/server/auth/session-guard';
import {
  getActiveInstitutionRepository,
  listInstitutionsForUser,
} from '@/server/institutions/institution-service';
import { getRuntimePersistenceMode } from '@/server/config/env';
import {
  getActivePlatformOpsRepository,
  getEffectiveDataResidencyPolicy,
  getPlatformAggregateAnalytics,
  getPlatformHealthProbe,
  isPlatformOperator,
  listDataLifecycleJobsForActor,
} from '@/server/platform-ops/platform-ops-service';

export const dynamic = 'force-dynamic';

export default async function PlatformOpsPage() {
  const access = await requireWorkspaceAccess('learner', {
    returnTo: '/app/platform-ops',
  });

  if (!access.allowed) {
    return (
      <WorkspaceAccessBoundary
        workspaceLabel="Platform Operations & Privacy"
        status={access.status}
        reason={access.reason}
        reasonCode={access.reasonCode}
        signInUrl={access.signInUrl}
      />
    );
  }

  const platformRepo = getActivePlatformOpsRepository();
  const institutionRepo = getActiveInstitutionRepository();
  const persistenceConfigured = platformRepo.isConfigured();
  const actorUserId = access.session.userId;
  const operator = isPlatformOperator(actorUserId);

  let institutions: PlatformOpsInstitutionOptionClient[] = [];
  let initialHealthProbe: PlatformHealthProbeClient | null = null;
  let initialResidencyPolicy: DataResidencyPolicyClient | null = null;
  let initialAnalytics: PlatformAggregateAnalyticsClient | null = null;
  let initialReadinessEvaluation: ReleaseReadinessEvaluationClient | null =
    null;
  let initialSlos: PlatformSloDefinitionClient[] = [];
  let initialFlags: FeatureFlagClient[] = [];
  let initialIncidents: PlatformIncidentClient[] = [];
  let initialDrDrills: DisasterRecoveryDrillClient[] = [];
  let initialLifecycleJobs: DataLifecycleJobClient[] = [];
  let initialError: string | null = null;

  if (persistenceConfigured) {
    try {
      if (institutionRepo.isConfigured()) {
        const userInstitutions = await listInstitutionsForUser(
          actorUserId,
          institutionRepo,
        );
        institutions = userInstitutions
          .filter((entry) =>
            entry.membership.roles.includes('institution_admin'),
          )
          .map((entry) => ({
            id: entry.institution.id,
            name: entry.institution.name,
            roles: [...entry.membership.roles],
          }));
      }

      initialHealthProbe =
        (await getPlatformHealthProbe()) as PlatformHealthProbeClient;

      const defaultInstId = institutions[0]?.id ?? null;

      initialLifecycleJobs = (await listDataLifecycleJobsForActor({
        actorUserId,
        institutionId: defaultInstId,
      })) as DataLifecycleJobClient[];

      if (defaultInstId) {
        initialResidencyPolicy = (await getEffectiveDataResidencyPolicy({
          actorUserId,
          institutionId: defaultInstId,
        })) as DataResidencyPolicyClient | null;
        initialAnalytics = (await getPlatformAggregateAnalytics({
          actorUserId,
          scope: 'institution',
          institutionId: defaultInstId,
        })) as PlatformAggregateAnalyticsClient;
      } else if (operator) {
        initialResidencyPolicy = (await getEffectiveDataResidencyPolicy({
          actorUserId,
        })) as DataResidencyPolicyClient | null;
        initialAnalytics = (await getPlatformAggregateAnalytics({
          actorUserId,
          scope: 'platform',
        })) as PlatformAggregateAnalyticsClient;
      }

      if (operator) {
        const [slos, flags, incidents, drDrills, readinessList] =
          await Promise.all([
            platformRepo.listSloDefinitions(),
            platformRepo.listFeatureFlags(),
            platformRepo.listIncidents(),
            platformRepo.listDrDrills(),
            platformRepo.listReleaseReadinessEvaluations(),
          ]);
        initialSlos = slos as PlatformSloDefinitionClient[];
        initialFlags = flags as FeatureFlagClient[];
        initialIncidents = incidents as PlatformIncidentClient[];
        initialDrDrills = drDrills as DisasterRecoveryDrillClient[];
        initialReadinessEvaluation =
          (readinessList[0] as ReleaseReadinessEvaluationClient | undefined) ??
          null;
      }
    } catch (error) {
      if (isPlatformOpsPersistenceNotConfiguredError(error)) {
        initialError =
          'Platform operations persistence is not configured in this environment.';
      } else {
        initialError =
          'Unable to load platform operations and privacy data right now.';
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
      activePath="/app/platform-ops"
      headerActions={<SignOutButton />}
    >
      <PlatformOpsWorkspaceView
        userId={actorUserId}
        isOperator={operator}
        runtimeMode={getRuntimePersistenceMode()}
        institutions={institutions}
        initialHealthProbe={initialHealthProbe}
        initialResidencyPolicy={initialResidencyPolicy}
        initialAnalytics={initialAnalytics}
        initialReadinessEvaluation={initialReadinessEvaluation}
        initialSlos={initialSlos}
        initialFlags={initialFlags}
        initialIncidents={initialIncidents}
        initialDrDrills={initialDrDrills}
        initialLifecycleJobs={initialLifecycleJobs}
        persistenceConfigured={persistenceConfigured}
        initialError={initialError}
      />
    </AppShell>
  );
}
