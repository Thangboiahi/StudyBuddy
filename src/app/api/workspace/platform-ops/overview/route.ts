import 'server-only';
import {
  mapPlatformOpsErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  requireAuthenticatedLearnerWorkspace,
  safePlatformOpsIdSchema,
  validationErrorResponse,
} from '@/app/api/workspace/platform-ops/_helpers';
import {
  getActivePlatformOpsRepository,
  getEffectiveDataResidencyPolicy,
  getPlatformAggregateAnalytics,
  getPlatformHealthProbe,
  isPlatformOperator,
} from '@/server/platform-ops/platform-ops-service';
import type {
  DataResidencyPolicyRecord,
  DisasterRecoveryDrillRecord,
  FeatureFlagRecord,
  PlatformAggregateAnalyticsSnapshot,
  PlatformIncidentRecord,
  PlatformSloDefinitionRecord,
  ReleaseReadinessEvaluationRecord,
} from '@/server/platform-ops/types';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const repo = getActivePlatformOpsRepository();
  if (!repo.isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  const institutionIdParam = new URL(request.url).searchParams.get(
    'institutionId',
  );
  let validatedInstitutionId: string | null = null;
  if (institutionIdParam !== null && institutionIdParam.trim() !== '') {
    const parsedId = safePlatformOpsIdSchema.safeParse(institutionIdParam);
    if (!parsedId.success) {
      return validationErrorResponse(parsedId.error);
    }
    validatedInstitutionId = parsedId.data;
  }

  const actorUserId = auth.session.userId;
  const operator = isPlatformOperator(actorUserId);

  try {
    const healthProbe = await getPlatformHealthProbe();

    let effectiveResidencyPolicy: DataResidencyPolicyRecord | null = null;
    let analytics: PlatformAggregateAnalyticsSnapshot | null = null;
    let latestReadinessEvaluation: ReleaseReadinessEvaluationRecord | null =
      null;
    let slos: PlatformSloDefinitionRecord[] = [];
    let flags: FeatureFlagRecord[] = [];
    let incidents: PlatformIncidentRecord[] = [];
    let drDrills: DisasterRecoveryDrillRecord[] = [];

    if (validatedInstitutionId) {
      effectiveResidencyPolicy = await getEffectiveDataResidencyPolicy({
        actorUserId,
        institutionId: validatedInstitutionId,
      });
      analytics = await getPlatformAggregateAnalytics({
        actorUserId,
        scope: 'institution',
        institutionId: validatedInstitutionId,
      });
    } else if (operator) {
      effectiveResidencyPolicy = await getEffectiveDataResidencyPolicy({
        actorUserId,
      });
      analytics = await getPlatformAggregateAnalytics({
        actorUserId,
        scope: 'platform',
      });
    }

    if (operator) {
      const [sloList, flagList, incidentList, drillList, readinessList] =
        await Promise.all([
          repo.listSloDefinitions(),
          repo.listFeatureFlags(),
          repo.listIncidents(),
          repo.listDrDrills(),
          repo.listReleaseReadinessEvaluations(),
        ]);
      slos = sloList;
      flags = flagList;
      incidents = incidentList;
      drDrills = drillList;
      latestReadinessEvaluation = readinessList[0] ?? null;
    }

    return noStoreJson(
      {
        isOperator: operator,
        healthProbe,
        effectiveResidencyPolicy,
        analytics,
        latestReadinessEvaluation,
        slos,
        flags,
        incidents,
        drDrills,
      },
      200,
    );
  } catch (error) {
    return mapPlatformOpsErrorToResponse(error);
  }
}
