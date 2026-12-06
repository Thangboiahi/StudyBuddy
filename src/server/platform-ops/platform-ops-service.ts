import 'server-only';
import { getRuntimePersistenceMode } from '@/server/config/env';
import { isDemoModeEnabled } from '@/server/demo/config';
import { DEMO_PLATFORM_OPERATOR_USER_ID } from '@/server/demo/personas';
import { getDemoRepositories } from '@/server/demo/store';
import { createHash, randomUUID } from 'node:crypto';
import { AuditEventLogger } from '@/server/audit/audit-service';
import type { AuditEventType } from '@/server/audit/types';
import {
  getActiveCommerceRepository,
  getActivePaymentGatewayAdapter,
  runCommerceReconciliation,
} from '@/server/commerce/commerce-service';
import type { PaymentGatewayAdapter } from '@/server/commerce/payment-gateway-adapter';
import type { CommerceRepository } from '@/server/commerce/types';
import { getActiveInstitutionRepository } from '@/server/institutions/institution-service';
import type { InstitutionRepository } from '@/server/institutions/types';
import { getActiveLiveProviderAdapter } from '@/server/live-learning/live-learning-service';
import type { LiveProviderAdapter } from '@/server/live-learning/live-provider-adapter';
import { FirestorePlatformOpsRepository } from './firestore-platform-ops-repository';
import {
  PlatformOpsError,
  VALID_DATA_LIFECYCLE_JOB_KINDS,
  VALID_DATA_REGION_CODES,
  VALID_DATA_RESIDENCY_SCOPES,
  VALID_INCIDENT_SEVERITIES,
  VALID_INCIDENT_STATUSES,
  VALID_PLATFORM_SUBSYSTEMS,
  assertValidPlatformOpsId,
  normalizeFeatureFlagKey,
  type CompleteDataLifecycleJobInput,
  type DataLifecycleJobRecord,
  type DataRegionCode,
  type DataResidencyPolicyRecord,
  type DisasterRecoveryDrillRecord,
  type EvaluateFeatureFlagInput,
  type EvaluateReleaseReadinessInput,
  type EvaluateSloSamplesInput,
  type FeatureFlagEvaluation,
  type FeatureFlagRecord,
  type GetEffectiveDataResidencyPolicyInput,
  type GetPlatformAggregateAnalyticsInput,
  type IncidentSeverity,
  type IncidentStatus,
  type ListDataLifecycleJobsInput,
  type OpenPlatformIncidentInput,
  type PlatformAggregateAnalyticsSnapshot,
  type PlatformHealthProbeReport,
  type PlatformIncidentRecord,
  type PlatformOpsRepository,
  type PlatformSloDefinitionRecord,
  type ReadinessGateStatus,
  type RecordDisasterRecoveryDrillInput,
  type ReleaseReadinessEvaluationRecord,
  type ReleaseReadinessGateItem,
  type ReleaseReadinessVerdict,
  type RequestDataLifecycleJobInput,
  type SloEvaluationResult,
  type SloHealthStatus,
  type SloMetricSampleInput,
  type TransitionPlatformIncidentInput,
  type UpsertDataResidencyPolicyInput,
  type UpsertFeatureFlagInput,
  type UpsertSloDefinitionInput,
} from './types';

export const defaultPlatformOpsRepository: PlatformOpsRepository =
  new FirestorePlatformOpsRepository();

let testingPlatformOpsRepository: PlatformOpsRepository | null = null;

export function getActivePlatformOpsRepository(): PlatformOpsRepository {
  if (testingPlatformOpsRepository) {
    return testingPlatformOpsRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().platformOps;
  }
  return defaultPlatformOpsRepository;
}

export function setPlatformOpsRepositoryForTesting(
  repository: PlatformOpsRepository | null,
): void {
  testingPlatformOpsRepository = repository;
}

let testingOperatorUserIds: Set<string> | null = null;

export function setPlatformOperatorUserIdsForTesting(
  userIds: readonly string[] | null,
): void {
  if (userIds === null) {
    testingOperatorUserIds = null;
    return;
  }
  const normalized = new Set<string>();
  for (const id of userIds) {
    const trimmed = id.trim();
    if (trimmed.length > 0) {
      normalized.add(trimmed);
    }
  }
  testingOperatorUserIds = normalized;
}

/**
 * Strictly fail-closed platform operator allowlist check.
 * Ordinary learners, creators, and institution_admins are NEVER implicitly
 * platform operators. Reads optional comma-separated PLATFORM_OPERATOR_USER_IDS
 * lazily at call time when no test override is active.
 */
export function isPlatformOperator(userId: string): boolean {
  const trimmed = typeof userId === 'string' ? userId.trim() : '';
  if (!trimmed) {
    return false;
  }
  if (testingOperatorUserIds !== null) {
    return testingOperatorUserIds.has(trimmed);
  }
  if (isDemoModeEnabled() && trimmed === DEMO_PLATFORM_OPERATOR_USER_ID) {
    return true;
  }
  const raw = process.env.PLATFORM_OPERATOR_USER_IDS;
  if (!raw || raw.trim().length === 0) {
    return false;
  }
  const allowed = raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return allowed.includes(trimmed);
}

export interface PlatformOpsServiceDependencies {
  readonly repository?: PlatformOpsRepository;
  readonly institutionRepository?: InstitutionRepository;
  readonly commerceRepository?: CommerceRepository;
  readonly paymentGatewayAdapter?: PaymentGatewayAdapter;
  readonly liveProviderAdapter?: LiveProviderAdapter;
}

const HEALTH_PROBE_BOUNDARY_NOTE =
  'Readiness probe exposes boolean adapter availability and aggregate operational counters only. Zero secrets, tokens, environment values, or learner PII are emitted.';

const AGGREGATE_ANALYTICS_BOUNDARY_NOTE =
  'Operational analytics expose zero-PII aggregate counts only. Private learner study plans, notes, bookmarks, attempts, and contact records remain strictly isolated.';

const DEFAULT_FALLBACK_REGION: DataRegionCode = 'asia-south1';

const VALID_INCIDENT_TRANSITIONS: Record<
  IncidentStatus,
  readonly IncidentStatus[]
> = {
  open: ['mitigated', 'resolved'],
  mitigated: ['resolved'],
  resolved: ['postmortem_published'],
  postmortem_published: [],
};

function generateEntityId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function dedupeIds(values: readonly string[] | undefined, label: string): string[] {
  if (!values || values.length === 0) return [];
  const seen = new Set<string>();
  for (const val of values) {
    seen.add(assertValidPlatformOpsId(val, label));
  }
  return Array.from(seen);
}

function assertPlatformOperatorActor(actorUserId: string): string {
  const safeActorId = assertValidPlatformOpsId(actorUserId, 'actorUserId');
  if (!isPlatformOperator(safeActorId)) {
    throw new PlatformOpsError(
      'FORBIDDEN',
      'Platform operator privileges are required for this operation.',
    );
  }
  return safeActorId;
}

async function isActiveInstitutionAdmin(
  institutionId: string,
  userId: string,
  institutionRepo: InstitutionRepository,
): Promise<boolean> {
  if (!institutionRepo.isConfigured()) {
    return false;
  }
  const membership = await institutionRepo.getMembershipByInstitutionAndUser(
    institutionId,
    userId,
  );
  return (
    membership !== null &&
    membership.status === 'active' &&
    membership.roles.includes('institution_admin')
  );
}

async function emitPlatformAuditBestEffort(input: {
  eventType: Extract<
    AuditEventType,
    | 'platform.slo.updated'
    | 'platform.flag.updated'
    | 'platform.residency.updated'
    | 'platform.lifecycle_job.requested'
    | 'platform.lifecycle_job.completed'
    | 'platform.incident.updated'
    | 'platform.dr_drill.recorded'
    | 'platform.release_gate.evaluated'
  >;
  actorUserId: string;
  actorRoleContext: string;
  tenantId: string | null;
  targetResourceType: string;
  targetResourceId: string;
  outcome: 'success' | 'denied' | 'failure';
  reasonCode: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  await AuditEventLogger.logEventBestEffort({
    eventType: input.eventType,
    actorUserId: input.actorUserId,
    actorRoleContext: input.actorRoleContext,
    tenantId: input.tenantId,
    targetResourceType: input.targetResourceType,
    targetResourceId: input.targetResourceId,
    outcome: input.outcome,
    reasonCode: input.reasonCode,
    requestId: `platform_ops_${Date.now()}_${randomUUID().slice(0, 8)}`,
    metadata: input.metadata,
  });
}

// --- 1. SLO Definitions & Burn-Rate Evaluation ---

export async function upsertSloDefinition(
  input: UpsertSloDefinitionInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<PlatformSloDefinitionRecord> {
  const safeActorId = assertPlatformOperatorActor(input.actorUserId);
  if (!VALID_PLATFORM_SUBSYSTEMS.has(input.subsystem)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid subsystem.');
  }
  if (
    !Number.isFinite(input.targetAvailabilityPct) ||
    input.targetAvailabilityPct <= 0 ||
    input.targetAvailabilityPct >= 100
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'targetAvailabilityPct must be strictly between 0 and 100.',
    );
  }
  if (!Number.isFinite(input.targetP95LatencyMs) || input.targetP95LatencyMs <= 0) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'targetP95LatencyMs must be a positive number.',
    );
  }
  if (
    !Number.isInteger(input.windowDays) ||
    input.windowDays < 1 ||
    input.windowDays > 365
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'windowDays must be an integer between 1 and 365.',
    );
  }
  if (
    !Number.isFinite(input.maxErrorBudgetBurnRate) ||
    input.maxErrorBudgetBurnRate <= 0
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'maxErrorBudgetBurnRate must be a positive number.',
    );
  }

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const existing = await repo.getSloDefinitionBySubsystem(input.subsystem);
  const nowIso = (input.now ?? new Date()).toISOString();

  const record: PlatformSloDefinitionRecord = {
    id: existing?.id ?? `slo_${input.subsystem}`,
    schemaVersion: 1,
    subsystem: input.subsystem,
    targetAvailabilityPct: input.targetAvailabilityPct,
    targetP95LatencyMs: input.targetP95LatencyMs,
    windowDays: input.windowDays,
    maxErrorBudgetBurnRate: input.maxErrorBudgetBurnRate,
    updatedByUserId: safeActorId,
    updatedAt: nowIso,
  };

  const saved = await repo.saveSloDefinition(record);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.slo.updated',
    actorUserId: safeActorId,
    actorRoleContext: 'platform_operator',
    tenantId: null,
    targetResourceType: 'platformSloDefinition',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'SLO_UPSERTED',
    metadata: {
      subsystem: saved.subsystem,
      targetAvailabilityPct: saved.targetAvailabilityPct,
      targetP95LatencyMs: saved.targetP95LatencyMs,
      windowDays: saved.windowDays,
      maxErrorBudgetBurnRate: saved.maxErrorBudgetBurnRate,
    },
  });

  return saved;
}

function evaluateSingleSloSample(
  def: PlatformSloDefinitionRecord,
  sample: SloMetricSampleInput,
): SloEvaluationResult {
  if (
    !Number.isInteger(sample.totalRequests) ||
    sample.totalRequests < 0 ||
    !Number.isInteger(sample.failedRequests) ||
    sample.failedRequests < 0 ||
    sample.failedRequests > sample.totalRequests
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Sample must satisfy integer 0 <= failedRequests <= totalRequests.',
    );
  }
  if (
    !Number.isFinite(sample.observedP95LatencyMs) ||
    sample.observedP95LatencyMs < 0
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'observedP95LatencyMs must be >= 0.',
    );
  }
  if (!Number.isFinite(sample.windowHours) || sample.windowHours <= 0) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'windowHours must be > 0.',
    );
  }

  const allowedErrorRate = (100 - def.targetAvailabilityPct) / 100;
  const observedErrorRate =
    sample.totalRequests === 0 ? 0 : sample.failedRequests / sample.totalRequests;
  const observedAvailabilityPct = roundTo((1 - observedErrorRate) * 100, 4);
  const burnRate = roundTo(observedErrorRate / allowedErrorRate, 4);
  const errorBudgetConsumedPct = roundTo(burnRate * 100, 2);

  let status: SloHealthStatus = 'healthy';
  if (
    observedAvailabilityPct < def.targetAvailabilityPct ||
    sample.observedP95LatencyMs > def.targetP95LatencyMs ||
    burnRate > def.maxErrorBudgetBurnRate
  ) {
    status = 'breached';
  } else if (
    errorBudgetConsumedPct >= 75 ||
    sample.observedP95LatencyMs >= def.targetP95LatencyMs * 0.9
  ) {
    status = 'warning';
  }

  return {
    subsystem: def.subsystem,
    targetAvailabilityPct: def.targetAvailabilityPct,
    observedAvailabilityPct,
    targetP95LatencyMs: def.targetP95LatencyMs,
    observedP95LatencyMs: sample.observedP95LatencyMs,
    errorBudgetConsumedPct,
    burnRate,
    status,
  };
}

export async function evaluateSloSamples(
  input: EvaluateSloSamplesInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<SloEvaluationResult[]> {
  assertPlatformOperatorActor(input.actorUserId);
  if (!Array.isArray(input.samples) || input.samples.length === 0) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'At least one SLO metric sample is required.',
    );
  }
  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const results: SloEvaluationResult[] = [];
  for (const sample of input.samples) {
    if (!VALID_PLATFORM_SUBSYSTEMS.has(sample.subsystem)) {
      throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid sample subsystem.');
    }
    const def = await repo.getSloDefinitionBySubsystem(sample.subsystem);
    if (!def) {
      throw new PlatformOpsError(
        'NOT_FOUND',
        `No SLO definition configured for subsystem "${sample.subsystem}".`,
      );
    }
    results.push(evaluateSingleSloSample(def, sample));
  }
  return results;
}

// --- 2. Deterministic Feature Flags & Fail-Closed Kill Switches ---

export async function upsertFeatureFlag(
  input: UpsertFeatureFlagInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<FeatureFlagRecord> {
  const safeActorId = assertPlatformOperatorActor(input.actorUserId);
  const normalizedKey = normalizeFeatureFlagKey(input.key);
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!description || description.length > 500) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Feature flag description must be 1-500 characters.',
    );
  }
  if (
    !Number.isInteger(input.rolloutPercentage) ||
    input.rolloutPercentage < 0 ||
    input.rolloutPercentage > 100
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'rolloutPercentage must be an integer between 0 and 100.',
    );
  }

  const allowedTenantIds = dedupeIds(input.allowedTenantIds, 'allowedTenantId');
  const allowedUserIds = dedupeIds(input.allowedUserIds, 'allowedUserId');

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const existing = await repo.getFeatureFlagByKey(normalizedKey);
  const nowIso = (input.now ?? new Date()).toISOString();

  const record: FeatureFlagRecord = {
    id: existing?.id ?? generateEntityId('flag'),
    schemaVersion: 1,
    key: normalizedKey,
    description,
    enabled: Boolean(input.enabled),
    killSwitchActive: Boolean(input.killSwitchActive),
    rolloutPercentage: input.rolloutPercentage,
    allowedTenantIds,
    allowedUserIds,
    updatedByUserId: safeActorId,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const saved = await repo.saveFeatureFlag(record);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.flag.updated',
    actorUserId: safeActorId,
    actorRoleContext: 'platform_operator',
    tenantId: null,
    targetResourceType: 'platformFeatureFlag',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: saved.killSwitchActive ? 'KILL_SWITCH_ACTIVE' : 'FLAG_UPSERTED',
    metadata: {
      flagKey: saved.key,
      enabled: saved.enabled,
      killSwitchActive: saved.killSwitchActive,
      rolloutPercentage: saved.rolloutPercentage,
    },
  });

  return saved;
}

export function computeDeterministicFlagBucket(
  normalizedFlagKey: string,
  subjectKey: string,
): number {
  const digest = createHash('sha256')
    .update(`${normalizedFlagKey}:${subjectKey}`)
    .digest();
  return digest.readUInt32BE(0) % 100;
}

export async function evaluateFeatureFlag(
  input: EvaluateFeatureFlagInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<FeatureFlagEvaluation> {
  const normalizedKey = normalizeFeatureFlagKey(input.key);
  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const flag = await repo.getFeatureFlagByKey(normalizedKey);

  if (!flag) {
    return {
      key: normalizedKey,
      enabled: false,
      reason: 'not_found',
      bucket: null,
    };
  }

  // Kill switch ALWAYS wins and fails closed, overriding enabled, allowlists, and rollout %
  if (flag.killSwitchActive) {
    return {
      key: flag.key,
      enabled: false,
      reason: 'kill_switch_active',
      bucket: null,
    };
  }

  if (!flag.enabled) {
    return {
      key: flag.key,
      enabled: false,
      reason: 'flag_disabled',
      bucket: null,
    };
  }

  const userId = input.userId?.trim() || null;
  const tenantId = input.tenantId?.trim() || null;
  if (
    (userId && flag.allowedUserIds.includes(userId)) ||
    (tenantId && flag.allowedTenantIds.includes(tenantId))
  ) {
    return {
      key: flag.key,
      enabled: true,
      reason: 'allowlist_match',
      bucket: null,
    };
  }

  const effectiveSubject =
    input.subjectKey?.trim() || userId || tenantId || 'anonymous';
  const bucket = computeDeterministicFlagBucket(flag.key, effectiveSubject);

  if (bucket < flag.rolloutPercentage) {
    return {
      key: flag.key,
      enabled: true,
      reason: 'percentage_bucket_in',
      bucket,
    };
  }

  return {
    key: flag.key,
    enabled: false,
    reason: 'percentage_bucket_out',
    bucket,
  };
}

// --- 3. Data Residency Policies & Privacy Lifecycle Jobs ---

export async function upsertDataResidencyPolicy(
  input: UpsertDataResidencyPolicyInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<DataResidencyPolicyRecord> {
  const safeActorId = assertValidPlatformOpsId(input.actorUserId, 'actorUserId');
  if (!VALID_DATA_RESIDENCY_SCOPES.has(input.scope)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid residency policy scope.');
  }
  if (!VALID_DATA_REGION_CODES.has(input.primaryRegion)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid primaryRegion.');
  }
  if (!VALID_DATA_REGION_CODES.has(input.backupRegion)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid backupRegion.');
  }
  if (!Number.isInteger(input.auditRetentionDays) || input.auditRetentionDays < 30) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'auditRetentionDays must be an integer >= 30.',
    );
  }
  if (
    !Number.isInteger(input.webhookLogRetentionDays) ||
    input.webhookLogRetentionDays < 7
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'webhookLogRetentionDays must be an integer >= 7.',
    );
  }
  if (!Number.isInteger(input.softDeleteGraceDays) || input.softDeleteGraceDays < 7) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'softDeleteGraceDays must be an integer >= 7.',
    );
  }

  let normalizedInstId: string | null = null;
  let roleContext = 'platform_operator';

  if (input.scope === 'platform_default') {
    if (input.institutionId) {
      throw new PlatformOpsError(
        'VALIDATION_ERROR',
        'platform_default policy must not include institutionId.',
      );
    }
    assertPlatformOperatorActor(safeActorId);
  } else {
    if (!input.institutionId) {
      throw new PlatformOpsError(
        'VALIDATION_ERROR',
        'institution residency policy requires institutionId.',
      );
    }
    normalizedInstId = assertValidPlatformOpsId(
      input.institutionId,
      'institutionId',
    );
    const institutionRepo =
      deps.institutionRepository ?? getActiveInstitutionRepository();
    const isOp = isPlatformOperator(safeActorId);
    const isInstAdmin = isOp
      ? false
      : await isActiveInstitutionAdmin(
          normalizedInstId,
          safeActorId,
          institutionRepo,
        );
    if (!isOp && !isInstAdmin) {
      throw new PlatformOpsError(
        'FORBIDDEN',
        'Only a platform operator or active institution_admin for this institution may update its residency policy.',
      );
    }
    roleContext = isOp ? 'platform_operator' : 'institution_admin';
  }

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const existing = await repo.getDataResidencyPolicy(
    input.scope,
    normalizedInstId,
  );
  const nowIso = (input.now ?? new Date()).toISOString();

  const record: DataResidencyPolicyRecord = {
    id:
      existing?.id ??
      (input.scope === 'platform_default'
        ? 'residency_platform_default'
        : `residency_inst_${normalizedInstId}`),
    schemaVersion: 1,
    scope: input.scope,
    institutionId: normalizedInstId,
    primaryRegion: input.primaryRegion,
    backupRegion: input.backupRegion,
    crossRegionExportAllowed: Boolean(input.crossRegionExportAllowed),
    auditRetentionDays: input.auditRetentionDays,
    webhookLogRetentionDays: input.webhookLogRetentionDays,
    softDeleteGraceDays: input.softDeleteGraceDays,
    updatedByUserId: safeActorId,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const saved = await repo.saveDataResidencyPolicy(record);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.residency.updated',
    actorUserId: safeActorId,
    actorRoleContext: roleContext,
    tenantId: normalizedInstId,
    targetResourceType: 'dataResidencyPolicy',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'RESIDENCY_POLICY_UPDATED',
    metadata: {
      scope: saved.scope,
      primaryRegion: saved.primaryRegion,
      backupRegion: saved.backupRegion,
      crossRegionExportAllowed: saved.crossRegionExportAllowed,
    },
  });

  return saved;
}

export async function getEffectiveDataResidencyPolicy(
  input: GetEffectiveDataResidencyPolicyInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<DataResidencyPolicyRecord | null> {
  const safeActorId = assertValidPlatformOpsId(input.actorUserId, 'actorUserId');
  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const institutionRepo =
    deps.institutionRepository ?? getActiveInstitutionRepository();

  if (input.institutionId) {
    const safeInstId = assertValidPlatformOpsId(
      input.institutionId,
      'institutionId',
    );
    const isOp = isPlatformOperator(safeActorId);
    const isInstAdmin = isOp
      ? false
      : await isActiveInstitutionAdmin(safeInstId, safeActorId, institutionRepo);
    if (!isOp && !isInstAdmin) {
      throw new PlatformOpsError(
        'FORBIDDEN',
        'Access to this institution residency policy is restricted to platform operators and active institution_admins.',
      );
    }
    const instPolicy = await repo.getDataResidencyPolicy(
      'institution',
      safeInstId,
    );
    if (instPolicy) {
      return instPolicy;
    }
    return repo.getDataResidencyPolicy('platform_default', null);
  }

  assertPlatformOperatorActor(safeActorId);
  return repo.getDataResidencyPolicy('platform_default', null);
}

export async function requestDataLifecycleJob(
  input: RequestDataLifecycleJobInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<DataLifecycleJobRecord> {
  const safeActorId = assertValidPlatformOpsId(input.actorUserId, 'actorUserId');
  const safeIdemKey = assertValidPlatformOpsId(
    input.idempotencyKey,
    'idempotencyKey',
  );
  if (!VALID_DATA_LIFECYCLE_JOB_KINDS.has(input.kind)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid lifecycle job kind.');
  }

  let subjectUserId: string | null = null;
  let institutionId: string | null = null;
  let preserveUniversalPersonalAccount = true;
  let roleContext = 'learner_self_service';

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const institutionRepo =
    deps.institutionRepository ?? getActiveInstitutionRepository();

  if (
    input.kind === 'learner_personal_export' ||
    input.kind === 'learner_personal_erasure'
  ) {
    const targetSubject = input.subjectUserId
      ? assertValidPlatformOpsId(input.subjectUserId, 'subjectUserId')
      : safeActorId;
    if (targetSubject !== safeActorId) {
      throw new PlatformOpsError(
        'FORBIDDEN',
        'Personal data export and erasure requests are strictly self-service. No institution admin or third party may erase another learner’s universal personal data.',
      );
    }
    if (input.institutionId) {
      throw new PlatformOpsError(
        'VALIDATION_ERROR',
        'Learner self-service privacy jobs must not specify institutionId.',
      );
    }
    subjectUserId = safeActorId;
    institutionId = null;
    preserveUniversalPersonalAccount = input.kind === 'learner_personal_export';
  } else {
    // institution_records_archive
    if (!input.institutionId) {
      throw new PlatformOpsError(
        'VALIDATION_ERROR',
        'institution_records_archive requires institutionId.',
      );
    }
    institutionId = assertValidPlatformOpsId(
      input.institutionId,
      'institutionId',
    );
    const isAdmin = await isActiveInstitutionAdmin(
      institutionId,
      safeActorId,
      institutionRepo,
    );
    if (!isAdmin) {
      throw new PlatformOpsError(
        'FORBIDDEN',
        'Active institution_admin role for the target institution is required to request institutional record archival.',
      );
    }
    subjectUserId = null;
    // Invariant: institutional archival NEVER deletes or mutates universal personal accounts
    preserveUniversalPersonalAccount = true;
    roleContext = 'institution_admin';
  }

  // Idempotency deduplication scoped to (requestedByUserId, idempotencyKey)
  const existing = await repo.getDataLifecycleJobByIdempotencyKey(
    safeActorId,
    safeIdemKey,
  );
  if (existing) {
    if (
      existing.kind !== input.kind ||
      existing.subjectUserId !== subjectUserId ||
      existing.institutionId !== institutionId
    ) {
      throw new PlatformOpsError(
        'CONFLICT',
        'Idempotency key already used with different lifecycle job parameters.',
      );
    }
    return existing;
  }

  let resolvedRegion: DataRegionCode = DEFAULT_FALLBACK_REGION;
  if (input.region) {
    if (!VALID_DATA_REGION_CODES.has(input.region)) {
      throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid region.');
    }
    resolvedRegion = input.region;
  } else {
    const policy = institutionId
      ? (await repo.getDataResidencyPolicy('institution', institutionId)) ??
        (await repo.getDataResidencyPolicy('platform_default', null))
      : await repo.getDataResidencyPolicy('platform_default', null);
    if (policy) {
      resolvedRegion = policy.primaryRegion;
    }
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const summaryNote =
    input.summaryNote?.trim() ||
    (input.kind === 'institution_records_archive'
      ? 'Institutional academic records archive queued; learners’ universal Study Buddy accounts and personal study workspaces remain strictly preserved.'
      : input.kind === 'learner_personal_export'
        ? 'Self-service personal workspace data export queued.'
        : 'Self-service personal workspace erasure queued subject to grace period.');

  const record: DataLifecycleJobRecord = {
    id: generateEntityId('dljob'),
    schemaVersion: 1,
    idempotencyKey: safeIdemKey,
    kind: input.kind,
    requestedByUserId: safeActorId,
    subjectUserId,
    institutionId,
    status: 'queued',
    region: resolvedRegion,
    preserveUniversalPersonalAccount,
    artifactChecksum: null,
    summaryNote,
    createdAt: nowIso,
    updatedAt: nowIso,
    completedAt: null,
  };

  const saved = await repo.saveDataLifecycleJob(record);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.lifecycle_job.requested',
    actorUserId: safeActorId,
    actorRoleContext: roleContext,
    tenantId: institutionId,
    targetResourceType: 'dataLifecycleJob',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'LIFECYCLE_JOB_QUEUED',
    metadata: {
      kind: saved.kind,
      region: saved.region,
      preserveUniversalPersonalAccount: saved.preserveUniversalPersonalAccount,
    },
  });

  return saved;
}

export async function completeDataLifecycleJob(
  input: CompleteDataLifecycleJobInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<DataLifecycleJobRecord> {
  const safeActorId = assertPlatformOperatorActor(input.actorUserId);
  const safeJobId = assertValidPlatformOpsId(input.jobId, 'jobId');
  if (
    input.status !== 'completed' &&
    input.status !== 'failed' &&
    input.status !== 'cancelled'
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Terminal lifecycle job status must be completed, failed, or cancelled.',
    );
  }

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const existing = await repo.getDataLifecycleJobById(safeJobId);
  if (!existing) {
    throw new PlatformOpsError('NOT_FOUND', 'Data lifecycle job not found.');
  }
  if (existing.status !== 'queued' && existing.status !== 'processing') {
    throw new PlatformOpsError(
      'INVALID_STATE_TRANSITION',
      `Cannot transition lifecycle job from "${existing.status}" to "${input.status}".`,
    );
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const artifactChecksum =
    input.status === 'completed'
      ? input.artifactChecksum?.trim() ||
        createHash('sha256')
          .update(`${existing.id}:${existing.kind}:${nowIso}`)
          .digest('hex')
      : null;

  const updated: DataLifecycleJobRecord = {
    ...existing,
    status: input.status,
    artifactChecksum,
    summaryNote: input.summaryNote?.trim() || existing.summaryNote,
    updatedAt: nowIso,
    completedAt: nowIso,
  };

  const saved = await repo.saveDataLifecycleJob(updated);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.lifecycle_job.completed',
    actorUserId: safeActorId,
    actorRoleContext: 'platform_operator',
    tenantId: saved.institutionId,
    targetResourceType: 'dataLifecycleJob',
    targetResourceId: saved.id,
    outcome: saved.status === 'completed' ? 'success' : 'failure',
    reasonCode: `LIFECYCLE_JOB_${saved.status.toUpperCase()}`,
    metadata: {
      kind: saved.kind,
      status: saved.status,
      preserveUniversalPersonalAccount: saved.preserveUniversalPersonalAccount,
    },
  });

  return saved;
}

export async function listDataLifecycleJobsForActor(
  input: ListDataLifecycleJobsInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<DataLifecycleJobRecord[]> {
  const safeActorId = assertValidPlatformOpsId(input.actorUserId, 'actorUserId');
  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const institutionRepo =
    deps.institutionRepository ?? getActiveInstitutionRepository();
  const allJobs = await repo.listDataLifecycleJobs();

  if (input.institutionId) {
    const safeInstId = assertValidPlatformOpsId(
      input.institutionId,
      'institutionId',
    );
    const isOp = isPlatformOperator(safeActorId);
    const isAdmin = isOp
      ? false
      : await isActiveInstitutionAdmin(safeInstId, safeActorId, institutionRepo);
    if (!isOp && !isAdmin) {
      throw new PlatformOpsError(
        'FORBIDDEN',
        'Access to institutional lifecycle jobs is restricted to platform operators and active institution_admins.',
      );
    }
    return allJobs.filter((job) => job.institutionId === safeInstId);
  }

  if (isPlatformOperator(safeActorId)) {
    return allJobs;
  }

  return allJobs.filter(
    (job) =>
      job.requestedByUserId === safeActorId && job.institutionId === null,
  );
}

// --- 4. Incidents & Immutable Timelines ---

export async function openPlatformIncident(
  input: OpenPlatformIncidentInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<PlatformIncidentRecord> {
  const safeActorId = assertPlatformOperatorActor(input.actorUserId);
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (!title || title.length > 200) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Incident title must be 1-200 characters.',
    );
  }
  if (!note || note.length > 2000) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Incident note must be 1-2000 characters.',
    );
  }
  if (!VALID_PLATFORM_SUBSYSTEMS.has(input.subsystem)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid incident subsystem.');
  }
  if (!VALID_INCIDENT_SEVERITIES.has(input.severity)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid incident severity.');
  }

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const nowIso = (input.now ?? new Date()).toISOString();

  const record: PlatformIncidentRecord = {
    id: generateEntityId('inc'),
    schemaVersion: 1,
    title,
    subsystem: input.subsystem,
    severity: input.severity,
    status: 'open',
    openedByUserId: safeActorId,
    timeline: [
      {
        status: 'open',
        actorUserId: safeActorId,
        note,
        recordedAt: nowIso,
      },
    ],
    openedAt: nowIso,
    resolvedAt: null,
    updatedAt: nowIso,
  };

  const saved = await repo.saveIncident(record);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.incident.updated',
    actorUserId: safeActorId,
    actorRoleContext: 'platform_operator',
    tenantId: null,
    targetResourceType: 'platformIncident',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'INCIDENT_OPENED',
    metadata: {
      subsystem: saved.subsystem,
      severity: saved.severity,
      status: saved.status,
    },
  });

  return saved;
}

export async function transitionPlatformIncident(
  input: TransitionPlatformIncidentInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<PlatformIncidentRecord> {
  const safeActorId = assertPlatformOperatorActor(input.actorUserId);
  const safeIncidentId = assertValidPlatformOpsId(
    input.incidentId,
    'incidentId',
  );
  if (!VALID_INCIDENT_STATUSES.has(input.nextStatus)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid nextStatus.');
  }
  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (!note || note.length > 2000) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Incident transition note must be 1-2000 characters.',
    );
  }

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const existing = await repo.getIncidentById(safeIncidentId);
  if (!existing) {
    throw new PlatformOpsError('NOT_FOUND', 'Platform incident not found.');
  }

  const allowedNext = VALID_INCIDENT_TRANSITIONS[existing.status];
  if (!allowedNext.includes(input.nextStatus)) {
    throw new PlatformOpsError(
      'INVALID_STATE_TRANSITION',
      `Cannot transition incident from "${existing.status}" to "${input.nextStatus}".`,
    );
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const updated: PlatformIncidentRecord = {
    ...existing,
    status: input.nextStatus,
    timeline: [
      ...existing.timeline,
      {
        status: input.nextStatus,
        actorUserId: safeActorId,
        note,
        recordedAt: nowIso,
      },
    ],
    resolvedAt:
      input.nextStatus === 'resolved'
        ? existing.resolvedAt ?? nowIso
        : existing.resolvedAt,
    updatedAt: nowIso,
  };

  const saved = await repo.saveIncident(updated);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.incident.updated',
    actorUserId: safeActorId,
    actorRoleContext: 'platform_operator',
    tenantId: null,
    targetResourceType: 'platformIncident',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: `INCIDENT_${saved.status.toUpperCase()}`,
    metadata: {
      subsystem: saved.subsystem,
      severity: saved.severity,
      status: saved.status,
      timelineLength: saved.timeline.length,
    },
  });

  return saved;
}

// --- 5. Disaster Recovery (DR) Drills ---

export async function recordDisasterRecoveryDrill(
  input: RecordDisasterRecoveryDrillInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<DisasterRecoveryDrillRecord> {
  const safeActorId = assertPlatformOperatorActor(input.actorUserId);
  if (!VALID_DATA_REGION_CODES.has(input.region)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid DR drill region.');
  }
  if (!Number.isFinite(input.targetRpoSeconds) || input.targetRpoSeconds <= 0) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'targetRpoSeconds must be > 0.');
  }
  if (!Number.isFinite(input.targetRtoSeconds) || input.targetRtoSeconds <= 0) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'targetRtoSeconds must be > 0.');
  }
  if (
    !Number.isFinite(input.observedRpoSeconds) ||
    input.observedRpoSeconds < 0
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'observedRpoSeconds must be >= 0.',
    );
  }
  if (
    !Number.isFinite(input.observedRtoSeconds) ||
    input.observedRtoSeconds < 0
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'observedRtoSeconds must be >= 0.',
    );
  }
  const backupChecksum =
    typeof input.backupChecksum === 'string' ? input.backupChecksum.trim() : '';
  if (!backupChecksum || backupChecksum.length > 256) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'backupChecksum must be 1-256 characters.',
    );
  }

  const passed =
    input.observedRpoSeconds <= input.targetRpoSeconds &&
    input.observedRtoSeconds <= input.targetRtoSeconds;

  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const nowIso = (input.now ?? new Date()).toISOString();

  const record: DisasterRecoveryDrillRecord = {
    id: generateEntityId('drdrill'),
    schemaVersion: 1,
    region: input.region,
    targetRpoSeconds: input.targetRpoSeconds,
    targetRtoSeconds: input.targetRtoSeconds,
    observedRpoSeconds: input.observedRpoSeconds,
    observedRtoSeconds: input.observedRtoSeconds,
    backupChecksum,
    passed,
    conductedByUserId: safeActorId,
    notes: input.notes?.trim() ?? '',
    conductedAt: nowIso,
  };

  const saved = await repo.saveDrDrill(record);
  await emitPlatformAuditBestEffort({
    eventType: 'platform.dr_drill.recorded',
    actorUserId: safeActorId,
    actorRoleContext: 'platform_operator',
    tenantId: null,
    targetResourceType: 'drDrillRecord',
    targetResourceId: saved.id,
    outcome: saved.passed ? 'success' : 'failure',
    reasonCode: saved.passed ? 'DR_DRILL_PASSED' : 'DR_DRILL_FAILED',
    metadata: {
      region: saved.region,
      observedRpoSeconds: saved.observedRpoSeconds,
      observedRtoSeconds: saved.observedRtoSeconds,
      passed: saved.passed,
    },
  });

  return saved;
}

// --- 6. Non-Leaking Health Probe, Zero-PII Analytics & Fail-Closed Release Readiness ---

export async function getPlatformHealthProbe(
  deps: PlatformOpsServiceDependencies = {},
): Promise<PlatformHealthProbeReport> {
  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const paymentGateway =
    deps.paymentGatewayAdapter ?? getActivePaymentGatewayAdapter();
  const liveProvider =
    deps.liveProviderAdapter ?? getActiveLiveProviderAdapter();

  const persistenceConfigured = repo.isConfigured();
  const paymentGatewayConfigured = paymentGateway.isConfigured();
  const liveProviderConfigured = liveProvider.isConfigured();

  let openCriticalIncidentsCount = 0;
  let activeKillSwitchesCount = 0;

  if (persistenceConfigured) {
    const [incidents, flags] = await Promise.all([
      repo.listIncidents(),
      repo.listFeatureFlags(),
    ]);
    openCriticalIncidentsCount = incidents.filter(
      (inc) =>
        (inc.severity === 'sev1' || inc.severity === 'sev2') &&
        (inc.status === 'open' || inc.status === 'mitigated'),
    ).length;
    activeKillSwitchesCount = flags.filter((f) => f.killSwitchActive).length;
  }

  return {
    checkedAt: new Date().toISOString(),
    overallStatus:
      persistenceConfigured && openCriticalIncidentsCount === 0
        ? 'ready'
        : 'degraded',
    runtimeMode: getRuntimePersistenceMode(),
    persistenceConfigured,
    paymentGatewayConfigured,
    liveProviderConfigured,
    openCriticalIncidentsCount,
    activeKillSwitchesCount,
    boundaryNote: HEALTH_PROBE_BOUNDARY_NOTE,
  };
}

export async function getPlatformAggregateAnalytics(
  input: GetPlatformAggregateAnalyticsInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<PlatformAggregateAnalyticsSnapshot> {
  const safeActorId = assertValidPlatformOpsId(input.actorUserId, 'actorUserId');
  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const institutionRepo =
    deps.institutionRepository ?? getActiveInstitutionRepository();
  const commerceRepo = deps.commerceRepository ?? getActiveCommerceRepository();

  let normalizedInstId: string | null = null;
  if (input.scope === 'platform') {
    assertPlatformOperatorActor(safeActorId);
  } else if (input.scope === 'institution') {
    if (!input.institutionId) {
      throw new PlatformOpsError(
        'VALIDATION_ERROR',
        'institution scope analytics require institutionId.',
      );
    }
    normalizedInstId = assertValidPlatformOpsId(
      input.institutionId,
      'institutionId',
    );
    const isOp = isPlatformOperator(safeActorId);
    const isAdmin = isOp
      ? false
      : await isActiveInstitutionAdmin(
          normalizedInstId,
          safeActorId,
          institutionRepo,
        );
    if (!isOp && !isAdmin) {
      throw new PlatformOpsError(
        'FORBIDDEN',
        'Institutional operational analytics are restricted to platform operators and active institution_admins for that institution.',
      );
    }
  } else {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid analytics scope.');
  }

  const [flags, incidents, drDrills, lifecycleJobs] = await Promise.all([
    repo.listFeatureFlags(),
    repo.listIncidents(),
    repo.listDrDrills(),
    repo.listDataLifecycleJobs(),
  ]);

  const scopedFlags =
    normalizedInstId === null
      ? flags
      : flags.filter(
          (f) =>
            f.allowedTenantIds.length === 0 ||
            f.allowedTenantIds.includes(normalizedInstId),
        );

  const openIncidentsBySeverity: Record<IncidentSeverity, number> = {
    sev1: 0,
    sev2: 0,
    sev3: 0,
    sev4: 0,
  };
  for (const inc of incidents) {
    if (inc.status === 'open' || inc.status === 'mitigated') {
      openIncidentsBySeverity[inc.severity] += 1;
    }
  }

  const scopedJobs =
    normalizedInstId === null
      ? lifecycleJobs
      : lifecycleJobs.filter((j) => j.institutionId === normalizedInstId);

  let commerceReconciliationBalanced = false;
  try {
    if (commerceRepo.isConfigured()) {
      const recon = await runCommerceReconciliation(
        input.currencyCode ?? 'INR',
        commerceRepo,
      );
      commerceReconciliationBalanced = recon.balanced;
    }
  } catch {
    commerceReconciliationBalanced = false;
  }

  return {
    generatedAt: (input.now ?? new Date()).toISOString(),
    scope: input.scope,
    institutionId: normalizedInstId,
    totalActiveFlags: scopedFlags.filter((f) => f.enabled && !f.killSwitchActive)
      .length,
    activeKillSwitches: scopedFlags.filter((f) => f.killSwitchActive).length,
    openIncidentsBySeverity,
    completedDrDrillsCount: drDrills.filter((d) => d.passed).length,
    queuedLifecycleJobsCount: scopedJobs.filter(
      (j) => j.status === 'queued' || j.status === 'processing',
    ).length,
    commerceReconciliationBalanced,
    zeroPiiBoundaryNote: AGGREGATE_ANALYTICS_BOUNDARY_NOTE,
  };
}

export async function evaluateReleaseReadiness(
  input: EvaluateReleaseReadinessInput,
  deps: PlatformOpsServiceDependencies = {},
): Promise<ReleaseReadinessEvaluationRecord> {
  const safeActorId = assertPlatformOperatorActor(input.actorUserId);
  const repo = deps.repository ?? getActivePlatformOpsRepository();
  const commerceRepo = deps.commerceRepository ?? getActiveCommerceRepository();
  const paymentGateway =
    deps.paymentGatewayAdapter ?? getActivePaymentGatewayAdapter();
  const liveProvider =
    deps.liveProviderAdapter ?? getActiveLiveProviderAdapter();

  const stagedOptional = Boolean(input.stagedRolloutOptionalAdapters);
  const persistenceConfigured = repo.isConfigured();
  const paymentConfigured = paymentGateway.isConfigured();
  const liveConfigured = liveProvider.isConfigured();

  const gates: ReleaseReadinessGateItem[] = [];

  // Gate 1: Firestore / runtime persistence
  gates.push({
    gateId: 'firestore_persistence',
    label: 'Runtime Persistence Configured',
    requiredForProduction: true,
    status: persistenceConfigured ? 'pass' : 'fail',
    detail: persistenceConfigured
      ? 'Platform operations repository is configured and reachable.'
      : 'Runtime persistence is unconfigured (fail-closed).',
  });

  // Gate 2: Payment gateway readiness
  gates.push({
    gateId: 'payment_gateway_readiness',
    label: 'Payment Gateway Readiness (ADR-0010)',
    requiredForProduction: !stagedOptional,
    status: paymentConfigured ? 'pass' : stagedOptional ? 'warn' : 'fail',
    detail: paymentConfigured
      ? 'Payment gateway adapter is configured.'
      : stagedOptional
        ? 'Payment gateway remains fail-closed under staged rollout approval.'
        : 'Payment gateway adapter is unconfigured (fail-closed).',
  });

  // Gate 3: Live video provider readiness
  gates.push({
    gateId: 'live_provider_readiness',
    label: 'Live Video Provider Readiness (ADR-0012)',
    requiredForProduction: !stagedOptional,
    status: liveConfigured ? 'pass' : stagedOptional ? 'warn' : 'fail',
    detail: liveConfigured
      ? 'Live learning provider adapter is configured.'
      : stagedOptional
        ? 'Live provider remains fail-closed under staged rollout approval.'
        : 'Live learning provider adapter is unconfigured (fail-closed).',
  });

  // Gate 4: Commerce ledger double-entry reconciliation
  let ledgerBalanced = false;
  let ledgerDetail = 'Commerce persistence unconfigured; ledger balance unverified.';
  try {
    if (commerceRepo.isConfigured()) {
      const recon = await runCommerceReconciliation(
        input.currencyCode ?? 'INR',
        commerceRepo,
      );
      ledgerBalanced = recon.balanced;
      ledgerDetail = recon.balanced
        ? `Commerce double-entry ledger balanced (discrepancy: ${recon.discrepancyMinorUnits}).`
        : `Commerce ledger discrepancy detected (${recon.discrepancyMinorUnits} minor units).`;
    }
  } catch {
    ledgerBalanced = false;
    ledgerDetail = 'Commerce reconciliation failed closed.';
  }
  gates.push({
    gateId: 'commerce_ledger_balanced',
    label: 'Commerce Ledger Reconciliation',
    requiredForProduction: true,
    status: ledgerBalanced ? 'pass' : 'fail',
    detail: ledgerDetail,
  });

  // Gates 5–8 require persistence data (fail closed if unconfigured)
  let openSev1Count = 0;
  let drPassed = false;
  let drDetail = 'No completed Disaster Recovery drill recorded.';
  let sloStatus: ReadinessGateStatus = 'fail';
  let sloDetail = 'No SLO definitions configured.';
  let hasPlatformResidency = false;

  if (persistenceConfigured) {
    const [incidents, drills, slos, defaultResidency] = await Promise.all([
      repo.listIncidents(),
      repo.listDrDrills(),
      repo.listSloDefinitions(),
      repo.getDataResidencyPolicy('platform_default', null),
    ]);

    openSev1Count = incidents.filter(
      (inc) =>
        inc.severity === 'sev1' &&
        (inc.status === 'open' || inc.status === 'mitigated'),
    ).length;

    const latestDrill = drills[0];
    if (latestDrill && latestDrill.passed) {
      drPassed = true;
      drDetail = `Latest DR drill (${latestDrill.region}) passed within RPO/RTO targets.`;
    } else if (latestDrill) {
      drPassed = false;
      drDetail = `Latest DR drill (${latestDrill.region}) exceeded RPO/RTO targets.`;
    }

    if (slos.length === 0) {
      sloStatus = 'fail';
      sloDetail = 'At least one subsystem SLO definition is required.';
    } else if (input.sloSamples && input.sloSamples.length > 0) {
      const evaluations: SloEvaluationResult[] = [];
      for (const sample of input.sloSamples) {
        const def = slos.find((s) => s.subsystem === sample.subsystem);
        if (!def) {
          throw new PlatformOpsError(
            'NOT_FOUND',
            `No SLO definition configured for subsystem "${sample.subsystem}".`,
          );
        }
        evaluations.push(evaluateSingleSloSample(def, sample));
      }
      const breached = evaluations.filter((e) => e.status === 'breached');
      const warned = evaluations.filter((e) => e.status === 'warning');
      if (breached.length > 0) {
        sloStatus = 'fail';
        sloDetail = `Breached SLOs: ${breached.map((b) => b.subsystem).join(', ')}.`;
      } else if (warned.length > 0) {
        sloStatus = 'warn';
        sloDetail = `Warning SLOs: ${warned.map((w) => w.subsystem).join(', ')}.`;
      } else {
        sloStatus = 'pass';
        sloDetail = `All ${evaluations.length} evaluated SLO sample(s) healthy.`;
      }
    } else {
      sloStatus = 'pass';
      sloDetail = `${slos.length} subsystem SLO definition(s) configured with no breached samples.`;
    }

    hasPlatformResidency = defaultResidency !== null;
  } else {
    drDetail = 'Cannot verify DR drill records while persistence is unconfigured.';
    sloDetail = 'Cannot verify SLO definitions while persistence is unconfigured.';
  }

  gates.push({
    gateId: 'no_open_sev1_incidents',
    label: 'Zero Open SEV1 Incidents',
    requiredForProduction: true,
    status: persistenceConfigured && openSev1Count === 0 ? 'pass' : 'fail',
    detail: !persistenceConfigured
      ? 'Incident state unverified while persistence is unconfigured.'
      : openSev1Count === 0
        ? 'No open or unmitigated SEV1 incidents.'
        : `${openSev1Count} active SEV1 incident(s) block release.`,
  });

  gates.push({
    gateId: 'dr_drill_passed',
    label: 'Disaster Recovery Drill Verified',
    requiredForProduction: true,
    status: drPassed ? 'pass' : 'fail',
    detail: drDetail,
  });

  gates.push({
    gateId: 'slo_targets_healthy',
    label: 'SLO Targets & Error Budgets Healthy',
    requiredForProduction: true,
    status: sloStatus,
    detail: sloDetail,
  });

  gates.push({
    gateId: 'platform_residency_policy',
    label: 'Platform Default Data Residency Policy',
    requiredForProduction: true,
    status: hasPlatformResidency ? 'pass' : 'fail',
    detail: hasPlatformResidency
      ? 'Platform default regional residency and retention policy is active.'
      : 'Platform default data residency policy is missing.',
  });

  const blockingGateIds = gates
    .filter((g) => g.requiredForProduction && g.status === 'fail')
    .map((g) => g.gateId);
  const anyFail = gates.some((g) => g.status === 'fail');
  const anyWarn = gates.some((g) => g.status === 'warn');

  let verdict: ReleaseReadinessVerdict;
  if (blockingGateIds.length > 0 || anyFail) {
    verdict = 'NO_GO';
  } else if (anyWarn) {
    verdict = 'CONDITIONAL_GO';
  } else {
    verdict = 'GO';
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const record: ReleaseReadinessEvaluationRecord = {
    id: generateEntityId('relgate'),
    schemaVersion: 1,
    evaluatedByUserId: safeActorId,
    verdict,
    gates,
    blockingGateIds,
    evaluatedAt: nowIso,
  };

  const saved = persistenceConfigured
    ? await repo.saveReleaseReadinessEvaluation(record)
    : record;

  await emitPlatformAuditBestEffort({
    eventType: 'platform.release_gate.evaluated',
    actorUserId: safeActorId,
    actorRoleContext: 'platform_operator',
    tenantId: null,
    targetResourceType: 'releaseReadinessEvaluation',
    targetResourceId: saved.id,
    outcome: saved.verdict === 'NO_GO' ? 'denied' : 'success',
    reasonCode: `RELEASE_VERDICT_${saved.verdict}`,
    metadata: {
      verdict: saved.verdict,
      blockingGatesCount: saved.blockingGateIds.length,
    },
  });

  return saved;
}
