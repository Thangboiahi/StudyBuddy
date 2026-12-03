import 'server-only';
import { z } from 'zod';
import {
  dataRegionCodeSchema,
  dataResidencyScopeSchema,
  incidentSeveritySchema,
  incidentStatusSchema,
  invalidJsonBodyResponse,
  mapPlatformOpsErrorToResponse,
  noStoreJson,
  persistenceNotConfiguredResponse,
  platformSubsystemSchema,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeFeatureFlagKeySchema,
  safePlatformOpsIdSchema,
  sloMetricSampleSchema,
  validationErrorResponse,
} from '@/app/api/workspace/platform-ops/_helpers';
import {
  evaluateFeatureFlag,
  evaluateReleaseReadiness,
  evaluateSloSamples,
  getActivePlatformOpsRepository,
  isPlatformOperator,
  openPlatformIncident,
  recordDisasterRecoveryDrill,
  transitionPlatformIncident,
  upsertDataResidencyPolicy,
  upsertFeatureFlag,
  upsertSloDefinition,
} from '@/server/platform-ops/platform-ops-service';

export const dynamic = 'force-dynamic';

const governanceActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('upsert_slo'),
      subsystem: platformSubsystemSchema,
      targetAvailabilityPct: z.number().finite().min(90).max(99.999),
      targetP95LatencyMs: z.number().finite().min(20).max(60_000),
      windowDays: z.number().finite().int().min(1).max(365),
      maxErrorBudgetBurnRate: z.number().finite().gt(0).max(100),
    })
    .strict(),
  z
    .object({
      action: z.literal('evaluate_slos'),
      samples: z.array(sloMetricSampleSchema).min(1).max(32),
    })
    .strict(),
  z
    .object({
      action: z.literal('upsert_flag'),
      key: safeFeatureFlagKeySchema,
      description: z.string().trim().min(1).max(300),
      enabled: z.boolean(),
      killSwitchActive: z.boolean(),
      rolloutPercentage: z.number().finite().int().min(0).max(100),
      allowedTenantIds: z
        .array(safePlatformOpsIdSchema)
        .max(200)
        .optional(),
      allowedUserIds: z
        .array(safePlatformOpsIdSchema)
        .max(200)
        .optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('evaluate_flag'),
      key: safeFeatureFlagKeySchema,
      userId: safePlatformOpsIdSchema.nullable().optional(),
      tenantId: safePlatformOpsIdSchema.nullable().optional(),
      subjectKey: safePlatformOpsIdSchema.nullable().optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('upsert_residency_policy'),
      scope: dataResidencyScopeSchema,
      institutionId: safePlatformOpsIdSchema.nullable().optional(),
      primaryRegion: dataRegionCodeSchema,
      backupRegion: dataRegionCodeSchema,
      crossRegionExportAllowed: z.boolean(),
      auditRetentionDays: z.number().finite().int().min(30).max(3650),
      webhookLogRetentionDays: z.number().finite().int().min(7).max(365),
      softDeleteGraceDays: z.number().finite().int().min(7).max(365),
    })
    .strict(),
  z
    .object({
      action: z.literal('open_incident'),
      title: z.string().trim().min(1).max(160),
      subsystem: platformSubsystemSchema,
      severity: incidentSeveritySchema,
      note: z.string().trim().min(1).max(1000),
    })
    .strict(),
  z
    .object({
      action: z.literal('transition_incident'),
      incidentId: safePlatformOpsIdSchema,
      nextStatus: incidentStatusSchema,
      note: z.string().trim().min(1).max(1000),
    })
    .strict(),
  z
    .object({
      action: z.literal('record_dr_drill'),
      region: dataRegionCodeSchema,
      targetRpoSeconds: z.number().finite().int().min(1).max(86_400),
      targetRtoSeconds: z.number().finite().int().min(1).max(86_400),
      observedRpoSeconds: z.number().finite().int().min(0).max(86_400),
      observedRtoSeconds: z.number().finite().int().min(0).max(86_400),
      backupChecksum: z.string().trim().min(4).max(128),
      notes: z.string().trim().max(1000).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('evaluate_release_readiness'),
      stagedRolloutOptionalAdapters: z.boolean().optional(),
      sloSamples: z.array(sloMetricSampleSchema).max(32).optional(),
      currencyCode: z
        .string()
        .trim()
        .min(3)
        .max(3)
        .refine(
          (value) => /^[A-Za-z]{3}$/.test(value),
          'Currency code must be a 3-letter ISO-4217 code.',
        )
        .optional(),
    })
    .strict(),
]);

export async function POST(request: Request) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  const repo = getActivePlatformOpsRepository();
  if (!repo.isConfigured()) {
    return persistenceNotConfiguredResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidJsonBodyResponse();
  }

  const parsed = governanceActionSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const actorUserId = auth.session.userId;

  try {
    switch (parsed.data.action) {
      case 'upsert_slo': {
        const slo = await upsertSloDefinition({
          actorUserId,
          subsystem: parsed.data.subsystem,
          targetAvailabilityPct: parsed.data.targetAvailabilityPct,
          targetP95LatencyMs: parsed.data.targetP95LatencyMs,
          windowDays: parsed.data.windowDays,
          maxErrorBudgetBurnRate: parsed.data.maxErrorBudgetBurnRate,
        });
        return noStoreJson({ slo }, 200);
      }

      case 'evaluate_slos': {
        const evaluations = await evaluateSloSamples({
          actorUserId,
          samples: parsed.data.samples,
        });
        return noStoreJson({ evaluations }, 200);
      }

      case 'upsert_flag': {
        const flag = await upsertFeatureFlag({
          actorUserId,
          key: parsed.data.key,
          description: parsed.data.description,
          enabled: parsed.data.enabled,
          killSwitchActive: parsed.data.killSwitchActive,
          rolloutPercentage: parsed.data.rolloutPercentage,
          allowedTenantIds: parsed.data.allowedTenantIds,
          allowedUserIds: parsed.data.allowedUserIds,
        });
        return noStoreJson({ flag }, 200);
      }

      case 'evaluate_flag': {
        if (!isPlatformOperator(actorUserId)) {
          return noStoreJson(
            {
              error: {
                code: 'FORBIDDEN',
                message:
                  'Platform operator privileges are required for this operation.',
              },
            },
            403,
          );
        }
        const evaluation = await evaluateFeatureFlag({
          key: parsed.data.key,
          userId: parsed.data.userId ?? null,
          tenantId: parsed.data.tenantId ?? null,
          subjectKey: parsed.data.subjectKey ?? null,
        });
        return noStoreJson({ evaluation }, 200);
      }

      case 'upsert_residency_policy': {
        const policy = await upsertDataResidencyPolicy({
          actorUserId,
          scope: parsed.data.scope,
          institutionId: parsed.data.institutionId ?? null,
          primaryRegion: parsed.data.primaryRegion,
          backupRegion: parsed.data.backupRegion,
          crossRegionExportAllowed: parsed.data.crossRegionExportAllowed,
          auditRetentionDays: parsed.data.auditRetentionDays,
          webhookLogRetentionDays: parsed.data.webhookLogRetentionDays,
          softDeleteGraceDays: parsed.data.softDeleteGraceDays,
        });
        return noStoreJson({ policy }, 200);
      }

      case 'open_incident': {
        const incident = await openPlatformIncident({
          actorUserId,
          title: parsed.data.title,
          subsystem: parsed.data.subsystem,
          severity: parsed.data.severity,
          note: parsed.data.note,
        });
        return noStoreJson({ incident }, 201);
      }

      case 'transition_incident': {
        const incident = await transitionPlatformIncident({
          actorUserId,
          incidentId: parsed.data.incidentId,
          nextStatus: parsed.data.nextStatus,
          note: parsed.data.note,
        });
        return noStoreJson({ incident }, 200);
      }

      case 'record_dr_drill': {
        const drDrill = await recordDisasterRecoveryDrill({
          actorUserId,
          region: parsed.data.region,
          targetRpoSeconds: parsed.data.targetRpoSeconds,
          targetRtoSeconds: parsed.data.targetRtoSeconds,
          observedRpoSeconds: parsed.data.observedRpoSeconds,
          observedRtoSeconds: parsed.data.observedRtoSeconds,
          backupChecksum: parsed.data.backupChecksum,
          notes: parsed.data.notes,
        });
        return noStoreJson({ drDrill }, 201);
      }

      case 'evaluate_release_readiness': {
        const evaluation = await evaluateReleaseReadiness({
          actorUserId,
          stagedRolloutOptionalAdapters:
            parsed.data.stagedRolloutOptionalAdapters,
          sloSamples: parsed.data.sloSamples,
          currencyCode: parsed.data.currencyCode?.toUpperCase(),
        });
        return noStoreJson({ evaluation }, 201);
      }
    }
  } catch (error) {
    return mapPlatformOpsErrorToResponse(error);
  }
}
