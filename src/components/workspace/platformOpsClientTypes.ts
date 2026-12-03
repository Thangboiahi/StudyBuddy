/**
 * Client-safe types and display labels for the `/app/platform-ops` workspace UI.
 * Strictly isolated from server-only modules.
 */

export type PlatformSubsystemClient =
  | 'auth_session'
  | 'study_planner'
  | 'exam_delivery'
  | 'evaluation_engine'
  | 'commerce_ledger'
  | 'developer_api'
  | 'integrations'
  | 'live_learning';

export type DataRegionCodeClient =
  | 'asia-south1'
  | 'us-central1'
  | 'europe-west1';

export type DataResidencyPolicyScopeClient = 'platform_default' | 'institution';

export type DataLifecycleJobKindClient =
  | 'learner_personal_export'
  | 'learner_personal_erasure'
  | 'institution_records_archive';

export type DataLifecycleJobStatusClient =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type IncidentSeverityClient = 'sev1' | 'sev2' | 'sev3' | 'sev4';

export type IncidentStatusClient =
  | 'open'
  | 'mitigated'
  | 'resolved'
  | 'postmortem_published';

export type ReadinessGateStatusClient = 'pass' | 'warn' | 'fail';

export type ReleaseReadinessVerdictClient = 'GO' | 'CONDITIONAL_GO' | 'NO_GO';

export type SloHealthStatusClient = 'healthy' | 'warning' | 'breached';

export interface PlatformSloDefinitionClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly subsystem: PlatformSubsystemClient;
  readonly targetAvailabilityPct: number;
  readonly targetP95LatencyMs: number;
  readonly windowDays: number;
  readonly maxErrorBudgetBurnRate: number;
  readonly updatedByUserId: string;
  readonly updatedAt: string;
}

export interface SloEvaluationResultClient {
  readonly subsystem: PlatformSubsystemClient;
  readonly targetAvailabilityPct: number;
  readonly observedAvailabilityPct: number;
  readonly targetP95LatencyMs: number;
  readonly observedP95LatencyMs: number;
  readonly errorBudgetConsumedPct: number;
  readonly burnRate: number;
  readonly status: SloHealthStatusClient;
}

export interface FeatureFlagClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly key: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly killSwitchActive: boolean;
  readonly rolloutPercentage: number;
  readonly allowedTenantIds: readonly string[];
  readonly allowedUserIds: readonly string[];
  readonly updatedByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FeatureFlagEvaluationClient {
  readonly key: string;
  readonly enabled: boolean;
  readonly reason:
    | 'kill_switch_active'
    | 'flag_disabled'
    | 'not_found'
    | 'allowlist_match'
    | 'percentage_bucket_in'
    | 'percentage_bucket_out';
  readonly bucket: number | null;
}

export interface DataResidencyPolicyClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly scope: DataResidencyPolicyScopeClient;
  readonly institutionId: string | null;
  readonly primaryRegion: DataRegionCodeClient;
  readonly backupRegion: DataRegionCodeClient;
  readonly crossRegionExportAllowed: boolean;
  readonly auditRetentionDays: number;
  readonly webhookLogRetentionDays: number;
  readonly softDeleteGraceDays: number;
  readonly updatedByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DataLifecycleJobClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly idempotencyKey: string;
  readonly kind: DataLifecycleJobKindClient;
  readonly requestedByUserId: string;
  readonly subjectUserId: string | null;
  readonly institutionId: string | null;
  readonly status: DataLifecycleJobStatusClient;
  readonly region: DataRegionCodeClient;
  readonly preserveUniversalPersonalAccount: boolean;
  readonly artifactChecksum: string | null;
  readonly summaryNote: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly completedAt: string | null;
}

export interface IncidentTimelineEntryClient {
  readonly status: IncidentStatusClient;
  readonly actorUserId: string;
  readonly note: string;
  readonly recordedAt: string;
}

export interface PlatformIncidentClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly title: string;
  readonly subsystem: PlatformSubsystemClient;
  readonly severity: IncidentSeverityClient;
  readonly status: IncidentStatusClient;
  readonly openedByUserId: string;
  readonly timeline: readonly IncidentTimelineEntryClient[];
  readonly openedAt: string;
  readonly resolvedAt: string | null;
  readonly updatedAt: string;
}

export interface DisasterRecoveryDrillClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly region: DataRegionCodeClient;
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

export interface ReleaseReadinessGateItemClient {
  readonly gateId: string;
  readonly label: string;
  readonly requiredForProduction: boolean;
  readonly status: ReadinessGateStatusClient;
  readonly detail: string;
}

export interface ReleaseReadinessEvaluationClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly evaluatedByUserId: string;
  readonly verdict: ReleaseReadinessVerdictClient;
  readonly gates: readonly ReleaseReadinessGateItemClient[];
  readonly blockingGateIds: readonly string[];
  readonly evaluatedAt: string;
}

export interface PlatformHealthProbeClient {
  readonly checkedAt: string;
  readonly overallStatus: 'ready' | 'degraded';
  readonly persistenceConfigured: boolean;
  readonly paymentGatewayConfigured: boolean;
  readonly liveProviderConfigured: boolean;
  readonly openCriticalIncidentsCount: number;
  readonly activeKillSwitchesCount: number;
  readonly boundaryNote: string;
}

export interface PlatformAggregateAnalyticsClient {
  readonly generatedAt: string;
  readonly scope: 'platform' | 'institution';
  readonly institutionId: string | null;
  readonly totalActiveFlags: number;
  readonly activeKillSwitches: number;
  readonly openIncidentsBySeverity: Readonly<
    Record<IncidentSeverityClient, number>
  >;
  readonly completedDrDrillsCount: number;
  readonly queuedLifecycleJobsCount: number;
  readonly commerceReconciliationBalanced: boolean;
  readonly zeroPiiBoundaryNote: string;
}

export interface PlatformOpsInstitutionOptionClient {
  readonly id: string;
  readonly name: string;
  readonly roles: readonly string[];
}

export const PLATFORM_SUBSYSTEM_LABELS: Record<
  PlatformSubsystemClient,
  string
> = {
  auth_session: 'Authentication & Sessions',
  study_planner: 'Study Planner & Calendar',
  exam_delivery: 'Exam Delivery Runner',
  evaluation_engine: 'Evaluation & Grading Engine',
  commerce_ledger: 'Commerce & Settlement Ledger',
  developer_api: 'Public Developer API',
  integrations: 'DD-oodle & Partner Integrations',
  live_learning: 'Live Learning & Recordings',
};

export const DATA_REGION_LABELS: Record<DataRegionCodeClient, string> = {
  'asia-south1': 'Asia South (Mumbai — asia-south1)',
  'us-central1': 'US Central (Iowa — us-central1)',
  'europe-west1': 'Europe West (Belgium — europe-west1)',
};

export const LIFECYCLE_JOB_KIND_LABELS: Record<
  DataLifecycleJobKindClient,
  string
> = {
  learner_personal_export: 'Personal Data Export',
  learner_personal_erasure: 'Personal Data Erasure',
  institution_records_archive: 'Institution Records Archive',
};

export const LIFECYCLE_JOB_STATUS_LABELS: Record<
  DataLifecycleJobStatusClient,
  string
> = {
  queued: 'Queued',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export const INCIDENT_SEVERITY_LABELS: Record<IncidentSeverityClient, string> =
  {
    sev1: 'SEV-1 Critical',
    sev2: 'SEV-2 High',
    sev3: 'SEV-3 Moderate',
    sev4: 'SEV-4 Low',
  };

export const INCIDENT_STATUS_LABELS: Record<IncidentStatusClient, string> = {
  open: 'Open',
  mitigated: 'Mitigated',
  resolved: 'Resolved',
  postmortem_published: 'Postmortem Published',
};

export const READINESS_VERDICT_LABELS: Record<
  ReleaseReadinessVerdictClient,
  string
> = {
  GO: 'GO — Ready for Production',
  CONDITIONAL_GO: 'CONDITIONAL GO — Staged Rollout Only',
  NO_GO: 'NO-GO — Blocked by Required Gates',
};
