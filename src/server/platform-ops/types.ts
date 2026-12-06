import 'server-only';

export type PlatformSubsystem =
  | 'auth_session'
  | 'study_planner'
  | 'exam_delivery'
  | 'evaluation_engine'
  | 'commerce_ledger'
  | 'developer_api'
  | 'integrations'
  | 'live_learning';

export type DataRegionCode = 'asia-south1' | 'us-central1' | 'europe-west1';

export interface PlatformSloDefinitionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly subsystem: PlatformSubsystem;
  readonly targetAvailabilityPct: number;
  readonly targetP95LatencyMs: number;
  readonly windowDays: number;
  readonly maxErrorBudgetBurnRate: number;
  readonly updatedByUserId: string;
  readonly updatedAt: string;
}

export interface SloMetricSampleInput {
  readonly subsystem: PlatformSubsystem;
  readonly totalRequests: number;
  readonly failedRequests: number;
  readonly observedP95LatencyMs: number;
  readonly windowHours: number;
}

export type SloHealthStatus = 'healthy' | 'warning' | 'breached';

export interface SloEvaluationResult {
  readonly subsystem: PlatformSubsystem;
  readonly targetAvailabilityPct: number;
  readonly observedAvailabilityPct: number;
  readonly targetP95LatencyMs: number;
  readonly observedP95LatencyMs: number;
  readonly errorBudgetConsumedPct: number;
  readonly burnRate: number;
  readonly status: SloHealthStatus;
}

export interface FeatureFlagRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly key: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly killSwitchActive: boolean;
  readonly rolloutPercentage: number;
  readonly allowedTenantIds: string[];
  readonly allowedUserIds: string[];
  readonly updatedByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type FeatureFlagEvaluationReason =
  | 'kill_switch_active'
  | 'flag_disabled'
  | 'not_found'
  | 'allowlist_match'
  | 'percentage_bucket_in'
  | 'percentage_bucket_out';

export interface FeatureFlagEvaluation {
  readonly key: string;
  readonly enabled: boolean;
  readonly reason: FeatureFlagEvaluationReason;
  readonly bucket: number | null;
}

export type DataResidencyPolicyScope = 'platform_default' | 'institution';

export interface DataResidencyPolicyRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly scope: DataResidencyPolicyScope;
  readonly institutionId: string | null;
  readonly primaryRegion: DataRegionCode;
  readonly backupRegion: DataRegionCode;
  readonly crossRegionExportAllowed: boolean;
  readonly auditRetentionDays: number;
  readonly webhookLogRetentionDays: number;
  readonly softDeleteGraceDays: number;
  readonly updatedByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type DataLifecycleJobKind =
  | 'learner_personal_export'
  | 'learner_personal_erasure'
  | 'institution_records_archive';

export type DataLifecycleJobStatus =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface DataLifecycleJobRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly idempotencyKey: string;
  readonly kind: DataLifecycleJobKind;
  readonly requestedByUserId: string;
  readonly subjectUserId: string | null;
  readonly institutionId: string | null;
  readonly status: DataLifecycleJobStatus;
  readonly region: DataRegionCode;
  readonly preserveUniversalPersonalAccount: boolean;
  readonly artifactChecksum: string | null;
  readonly summaryNote: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly completedAt: string | null;
}

export type IncidentSeverity = 'sev1' | 'sev2' | 'sev3' | 'sev4';

export type IncidentStatus =
  | 'open'
  | 'mitigated'
  | 'resolved'
  | 'postmortem_published';

export interface IncidentTimelineEntry {
  readonly status: IncidentStatus;
  readonly actorUserId: string;
  readonly note: string;
  readonly recordedAt: string;
}

export interface PlatformIncidentRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly title: string;
  readonly subsystem: PlatformSubsystem;
  readonly severity: IncidentSeverity;
  readonly status: IncidentStatus;
  readonly openedByUserId: string;
  readonly timeline: IncidentTimelineEntry[];
  readonly openedAt: string;
  readonly resolvedAt: string | null;
  readonly updatedAt: string;
}

export interface DisasterRecoveryDrillRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly region: DataRegionCode;
  readonly targetRpoSeconds: number;
  readonly targetRtoSeconds: number;
  readonly observedRpoSeconds: number;
  readonly observedRtoSeconds: number;
  readonly backupChecksum: string;
  readonly passed: boolean;
  readonly conductedByUserId: string;
  readonly notes: string;
  readonly conductedAt: string;
}

export type ReadinessGateStatus = 'pass' | 'warn' | 'fail';

export type ReleaseReadinessVerdict = 'GO' | 'CONDITIONAL_GO' | 'NO_GO';

export interface ReleaseReadinessGateItem {
  readonly gateId: string;
  readonly label: string;
  readonly requiredForProduction: boolean;
  readonly status: ReadinessGateStatus;
  readonly detail: string;
}

export interface ReleaseReadinessEvaluationRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly evaluatedByUserId: string;
  readonly verdict: ReleaseReadinessVerdict;
  readonly gates: ReleaseReadinessGateItem[];
  readonly blockingGateIds: string[];
  readonly evaluatedAt: string;
}

export interface PlatformHealthProbeReport {
  readonly checkedAt: string;
  readonly overallStatus: 'ready' | 'degraded';
  readonly runtimeMode?:
    | 'demo'
    | 'firebase_emulator'
    | 'firebase_live'
    | 'unconfigured';
  readonly persistenceConfigured: boolean;
  readonly paymentGatewayConfigured: boolean;
  readonly liveProviderConfigured: boolean;
  readonly openCriticalIncidentsCount: number;
  readonly activeKillSwitchesCount: number;
  readonly boundaryNote: string;
}

export interface PlatformAggregateAnalyticsSnapshot {
  readonly generatedAt: string;
  readonly scope: 'platform' | 'institution';
  readonly institutionId: string | null;
  readonly totalActiveFlags: number;
  readonly activeKillSwitches: number;
  readonly openIncidentsBySeverity: Record<IncidentSeverity, number>;
  readonly completedDrDrillsCount: number;
  readonly queuedLifecycleJobsCount: number;
  readonly commerceReconciliationBalanced: boolean;
  readonly zeroPiiBoundaryNote: string;
}

// --- Service Input Contracts ---

export interface UpsertSloDefinitionInput {
  readonly actorUserId: string;
  readonly subsystem: PlatformSubsystem;
  readonly targetAvailabilityPct: number;
  readonly targetP95LatencyMs: number;
  readonly windowDays: number;
  readonly maxErrorBudgetBurnRate: number;
  readonly now?: Date;
}

export interface EvaluateSloSamplesInput {
  readonly actorUserId: string;
  readonly samples: readonly SloMetricSampleInput[];
}

export interface UpsertFeatureFlagInput {
  readonly actorUserId: string;
  readonly key: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly killSwitchActive: boolean;
  readonly rolloutPercentage: number;
  readonly allowedTenantIds?: readonly string[];
  readonly allowedUserIds?: readonly string[];
  readonly now?: Date;
}

export interface EvaluateFeatureFlagInput {
  readonly key: string;
  readonly userId?: string | null;
  readonly tenantId?: string | null;
  readonly subjectKey?: string | null;
}

export interface UpsertDataResidencyPolicyInput {
  readonly actorUserId: string;
  readonly scope: DataResidencyPolicyScope;
  readonly institutionId?: string | null;
  readonly primaryRegion: DataRegionCode;
  readonly backupRegion: DataRegionCode;
  readonly crossRegionExportAllowed: boolean;
  readonly auditRetentionDays: number;
  readonly webhookLogRetentionDays: number;
  readonly softDeleteGraceDays: number;
  readonly now?: Date;
}

export interface GetEffectiveDataResidencyPolicyInput {
  readonly actorUserId: string;
  readonly institutionId?: string | null;
}

export interface RequestDataLifecycleJobInput {
  readonly actorUserId: string;
  readonly idempotencyKey: string;
  readonly kind: DataLifecycleJobKind;
  readonly subjectUserId?: string | null;
  readonly institutionId?: string | null;
  readonly region?: DataRegionCode;
  readonly preserveUniversalPersonalAccount?: boolean;
  readonly summaryNote?: string;
  readonly now?: Date;
}

export interface CompleteDataLifecycleJobInput {
  readonly actorUserId: string;
  readonly jobId: string;
  readonly status: 'completed' | 'failed' | 'cancelled';
  readonly artifactChecksum?: string | null;
  readonly summaryNote?: string;
  readonly now?: Date;
}

export interface ListDataLifecycleJobsInput {
  readonly actorUserId: string;
  readonly institutionId?: string | null;
}

export interface OpenPlatformIncidentInput {
  readonly actorUserId: string;
  readonly title: string;
  readonly subsystem: PlatformSubsystem;
  readonly severity: IncidentSeverity;
  readonly note: string;
  readonly now?: Date;
}

export interface TransitionPlatformIncidentInput {
  readonly actorUserId: string;
  readonly incidentId: string;
  readonly nextStatus: IncidentStatus;
  readonly note: string;
  readonly now?: Date;
}

export interface RecordDisasterRecoveryDrillInput {
  readonly actorUserId: string;
  readonly region: DataRegionCode;
  readonly targetRpoSeconds: number;
  readonly targetRtoSeconds: number;
  readonly observedRpoSeconds: number;
  readonly observedRtoSeconds: number;
  readonly backupChecksum: string;
  readonly notes?: string;
  readonly now?: Date;
}

export interface GetPlatformAggregateAnalyticsInput {
  readonly actorUserId: string;
  readonly scope: 'platform' | 'institution';
  readonly institutionId?: string | null;
  readonly currencyCode?: string;
  readonly now?: Date;
}

export interface EvaluateReleaseReadinessInput {
  readonly actorUserId: string;
  readonly stagedRolloutOptionalAdapters?: boolean;
  readonly sloSamples?: readonly SloMetricSampleInput[];
  readonly currencyCode?: string;
  readonly now?: Date;
}

// --- Validation Constants & Error Type ---

export const VALID_PLATFORM_SUBSYSTEMS = new Set<PlatformSubsystem>([
  'auth_session',
  'study_planner',
  'exam_delivery',
  'evaluation_engine',
  'commerce_ledger',
  'developer_api',
  'integrations',
  'live_learning',
]);

export const VALID_DATA_REGION_CODES = new Set<DataRegionCode>([
  'asia-south1',
  'us-central1',
  'europe-west1',
]);

export const VALID_DATA_RESIDENCY_SCOPES = new Set<DataResidencyPolicyScope>([
  'platform_default',
  'institution',
]);

export const VALID_DATA_LIFECYCLE_JOB_KINDS = new Set<DataLifecycleJobKind>([
  'learner_personal_export',
  'learner_personal_erasure',
  'institution_records_archive',
]);

export const VALID_DATA_LIFECYCLE_JOB_STATUSES =
  new Set<DataLifecycleJobStatus>([
    'queued',
    'processing',
    'completed',
    'failed',
    'cancelled',
  ]);

export const VALID_INCIDENT_SEVERITIES = new Set<IncidentSeverity>([
  'sev1',
  'sev2',
  'sev3',
  'sev4',
]);

export const VALID_INCIDENT_STATUSES = new Set<IncidentStatus>([
  'open',
  'mitigated',
  'resolved',
  'postmortem_published',
]);

export const FEATURE_FLAG_KEY_PATTERN = /^[a-z0-9][a-z0-9._-]{1,62}[a-z0-9]$/;

export type PlatformOpsErrorCode =
  | 'VALIDATION_ERROR'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INVALID_STATE_TRANSITION'
  | 'PERSISTENCE_NOT_CONFIGURED';

export class PlatformOpsError extends Error {
  readonly code: PlatformOpsErrorCode;

  constructor(code: PlatformOpsErrorCode, message: string) {
    super(message);
    this.name = 'PlatformOpsError';
    this.code = code;
  }
}

export function assertValidPlatformOpsId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new PlatformOpsError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

export function normalizeFeatureFlagKey(key: string): string {
  const normalized = typeof key === 'string' ? key.trim().toLowerCase() : '';
  if (!FEATURE_FLAG_KEY_PATTERN.test(normalized)) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Feature flag key must be 3-64 lowercase alphanumeric characters (dots, hyphens, or underscores allowed internally).',
    );
  }
  return normalized;
}

export function assertValidPlatformTimestamp(
  value: string,
  label = 'timestamp',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) {
    throw new PlatformOpsError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

// --- Repository Contract ---

export interface PlatformOpsRepository {
  readonly providerName: string;
  isConfigured(): boolean;

  // SLO definitions (`platformSloDefinitions`)
  saveSloDefinition(
    record: PlatformSloDefinitionRecord,
  ): Promise<PlatformSloDefinitionRecord>;
  getSloDefinitionBySubsystem(
    subsystem: PlatformSubsystem,
  ): Promise<PlatformSloDefinitionRecord | null>;
  listSloDefinitions(): Promise<PlatformSloDefinitionRecord[]>;

  // Feature flags (`platformFeatureFlags`)
  saveFeatureFlag(record: FeatureFlagRecord): Promise<FeatureFlagRecord>;
  getFeatureFlagByKey(key: string): Promise<FeatureFlagRecord | null>;
  listFeatureFlags(): Promise<FeatureFlagRecord[]>;

  // Data residency policies (`dataResidencyPolicies`)
  saveDataResidencyPolicy(
    record: DataResidencyPolicyRecord,
  ): Promise<DataResidencyPolicyRecord>;
  getDataResidencyPolicy(
    scope: DataResidencyPolicyScope,
    institutionId: string | null,
  ): Promise<DataResidencyPolicyRecord | null>;
  listDataResidencyPolicies(): Promise<DataResidencyPolicyRecord[]>;

  // Data lifecycle jobs (`dataLifecycleJobs`)
  saveDataLifecycleJob(
    record: DataLifecycleJobRecord,
  ): Promise<DataLifecycleJobRecord>;
  getDataLifecycleJobById(jobId: string): Promise<DataLifecycleJobRecord | null>;
  getDataLifecycleJobByIdempotencyKey(
    requestedByUserId: string,
    idempotencyKey: string,
  ): Promise<DataLifecycleJobRecord | null>;
  listDataLifecycleJobs(): Promise<DataLifecycleJobRecord[]>;

  // Incidents (`platformIncidents`)
  saveIncident(record: PlatformIncidentRecord): Promise<PlatformIncidentRecord>;
  getIncidentById(incidentId: string): Promise<PlatformIncidentRecord | null>;
  listIncidents(): Promise<PlatformIncidentRecord[]>;

  // DR drills (`drDrillRecords`)
  saveDrDrill(
    record: DisasterRecoveryDrillRecord,
  ): Promise<DisasterRecoveryDrillRecord>;
  listDrDrills(): Promise<DisasterRecoveryDrillRecord[]>;

  // Release readiness evaluations (`releaseReadinessEvaluations`)
  saveReleaseReadinessEvaluation(
    record: ReleaseReadinessEvaluationRecord,
  ): Promise<ReleaseReadinessEvaluationRecord>;
  listReleaseReadinessEvaluations(): Promise<ReleaseReadinessEvaluationRecord[]>;
}
