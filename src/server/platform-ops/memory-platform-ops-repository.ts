import 'server-only';
import {
  PlatformOpsError,
  VALID_DATA_LIFECYCLE_JOB_KINDS,
  VALID_DATA_LIFECYCLE_JOB_STATUSES,
  VALID_DATA_REGION_CODES,
  VALID_DATA_RESIDENCY_SCOPES,
  VALID_INCIDENT_SEVERITIES,
  VALID_INCIDENT_STATUSES,
  VALID_PLATFORM_SUBSYSTEMS,
  assertValidPlatformOpsId,
  assertValidPlatformTimestamp,
  normalizeFeatureFlagKey,
  type DataLifecycleJobRecord,
  type DataResidencyPolicyRecord,
  type DataResidencyPolicyScope,
  type DisasterRecoveryDrillRecord,
  type FeatureFlagRecord,
  type PlatformIncidentRecord,
  type PlatformOpsRepository,
  type PlatformSloDefinitionRecord,
  type PlatformSubsystem,
  type ReleaseReadinessEvaluationRecord,
} from './types';

export function deepClonePlatformOps<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function residencyCompositeKey(
  scope: DataResidencyPolicyScope,
  institutionId: string | null,
): string {
  return `${scope}:${institutionId ?? '__platform__'}`;
}

export function lifecycleIdempotencyCompositeKey(
  requestedByUserId: string,
  idempotencyKey: string,
): string {
  return `${requestedByUserId}::${idempotencyKey}`;
}

export function validateSloDefinitionRecord(
  record: PlatformSloDefinitionRecord,
): void {
  assertValidPlatformOpsId(record.id, 'slo.id');
  if (record.schemaVersion !== 1) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Unsupported SLO schemaVersion.');
  }
  if (!VALID_PLATFORM_SUBSYSTEMS.has(record.subsystem)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid SLO subsystem.');
  }
  if (
    !Number.isFinite(record.targetAvailabilityPct) ||
    record.targetAvailabilityPct <= 0 ||
    record.targetAvailabilityPct >= 100
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'targetAvailabilityPct must be strictly between 0 and 100.',
    );
  }
  if (!Number.isFinite(record.targetP95LatencyMs) || record.targetP95LatencyMs <= 0) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'targetP95LatencyMs must be a positive number.',
    );
  }
  if (
    !Number.isInteger(record.windowDays) ||
    record.windowDays < 1 ||
    record.windowDays > 365
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'windowDays must be an integer between 1 and 365.',
    );
  }
  if (
    !Number.isFinite(record.maxErrorBudgetBurnRate) ||
    record.maxErrorBudgetBurnRate <= 0
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'maxErrorBudgetBurnRate must be a positive number.',
    );
  }
  assertValidPlatformOpsId(record.updatedByUserId, 'updatedByUserId');
  assertValidPlatformTimestamp(record.updatedAt, 'updatedAt');
}

export function validateFeatureFlagRecord(record: FeatureFlagRecord): void {
  assertValidPlatformOpsId(record.id, 'flag.id');
  if (record.schemaVersion !== 1) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Unsupported feature flag schemaVersion.',
    );
  }
  normalizeFeatureFlagKey(record.key);
  if (
    !Number.isInteger(record.rolloutPercentage) ||
    record.rolloutPercentage < 0 ||
    record.rolloutPercentage > 100
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'rolloutPercentage must be an integer between 0 and 100.',
    );
  }
  assertValidPlatformOpsId(record.updatedByUserId, 'updatedByUserId');
  assertValidPlatformTimestamp(record.createdAt, 'createdAt');
  assertValidPlatformTimestamp(record.updatedAt, 'updatedAt');
}

export function validateDataResidencyPolicyRecord(
  record: DataResidencyPolicyRecord,
): void {
  assertValidPlatformOpsId(record.id, 'residency.id');
  if (record.schemaVersion !== 1) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Unsupported residency policy schemaVersion.',
    );
  }
  if (!VALID_DATA_RESIDENCY_SCOPES.has(record.scope)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid residency policy scope.');
  }
  if (record.scope === 'platform_default' && record.institutionId !== null) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'platform_default residency policy must not set institutionId.',
    );
  }
  if (record.scope === 'institution') {
    if (!record.institutionId) {
      throw new PlatformOpsError(
        'VALIDATION_ERROR',
        'institution residency policy requires institutionId.',
      );
    }
    assertValidPlatformOpsId(record.institutionId, 'institutionId');
  }
  if (!VALID_DATA_REGION_CODES.has(record.primaryRegion)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid primaryRegion.');
  }
  if (!VALID_DATA_REGION_CODES.has(record.backupRegion)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid backupRegion.');
  }
  if (!Number.isInteger(record.auditRetentionDays) || record.auditRetentionDays < 30) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'auditRetentionDays must be an integer >= 30.',
    );
  }
  if (
    !Number.isInteger(record.webhookLogRetentionDays) ||
    record.webhookLogRetentionDays < 7
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'webhookLogRetentionDays must be an integer >= 7.',
    );
  }
  if (!Number.isInteger(record.softDeleteGraceDays) || record.softDeleteGraceDays < 7) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'softDeleteGraceDays must be an integer >= 7.',
    );
  }
  assertValidPlatformOpsId(record.updatedByUserId, 'updatedByUserId');
  assertValidPlatformTimestamp(record.createdAt, 'createdAt');
  assertValidPlatformTimestamp(record.updatedAt, 'updatedAt');
}

export function validateDataLifecycleJobRecord(
  record: DataLifecycleJobRecord,
): void {
  assertValidPlatformOpsId(record.id, 'job.id');
  assertValidPlatformOpsId(record.idempotencyKey, 'idempotencyKey');
  assertValidPlatformOpsId(record.requestedByUserId, 'requestedByUserId');
  if (record.schemaVersion !== 1) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Unsupported lifecycle job schemaVersion.',
    );
  }
  if (!VALID_DATA_LIFECYCLE_JOB_KINDS.has(record.kind)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid lifecycle job kind.');
  }
  if (!VALID_DATA_LIFECYCLE_JOB_STATUSES.has(record.status)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid lifecycle job status.');
  }
  if (!VALID_DATA_REGION_CODES.has(record.region)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid region.');
  }
  if (
    record.kind === 'institution_records_archive' &&
    record.preserveUniversalPersonalAccount !== true
  ) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Institutional archive jobs must always preserve learners’ universal personal accounts.',
    );
  }
  assertValidPlatformTimestamp(record.createdAt, 'createdAt');
  assertValidPlatformTimestamp(record.updatedAt, 'updatedAt');
  if (record.completedAt !== null) {
    assertValidPlatformTimestamp(record.completedAt, 'completedAt');
  }
}

export function validatePlatformIncidentRecord(
  record: PlatformIncidentRecord,
): void {
  assertValidPlatformOpsId(record.id, 'incident.id');
  if (record.schemaVersion !== 1) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Unsupported incident schemaVersion.');
  }
  if (!record.title.trim()) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Incident title is required.');
  }
  if (!VALID_PLATFORM_SUBSYSTEMS.has(record.subsystem)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid incident subsystem.');
  }
  if (!VALID_INCIDENT_SEVERITIES.has(record.severity)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid incident severity.');
  }
  if (!VALID_INCIDENT_STATUSES.has(record.status)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid incident status.');
  }
  assertValidPlatformOpsId(record.openedByUserId, 'openedByUserId');
  assertValidPlatformTimestamp(record.openedAt, 'openedAt');
  assertValidPlatformTimestamp(record.updatedAt, 'updatedAt');
  if (record.resolvedAt !== null) {
    assertValidPlatformTimestamp(record.resolvedAt, 'resolvedAt');
  }
}

export function validateDrDrillRecord(record: DisasterRecoveryDrillRecord): void {
  assertValidPlatformOpsId(record.id, 'drDrill.id');
  if (record.schemaVersion !== 1) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Unsupported DR drill schemaVersion.');
  }
  if (!VALID_DATA_REGION_CODES.has(record.region)) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid DR drill region.');
  }
  if (!Number.isFinite(record.targetRpoSeconds) || record.targetRpoSeconds <= 0) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'targetRpoSeconds must be > 0.');
  }
  if (!Number.isFinite(record.targetRtoSeconds) || record.targetRtoSeconds <= 0) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'targetRtoSeconds must be > 0.');
  }
  if (!Number.isFinite(record.observedRpoSeconds) || record.observedRpoSeconds < 0) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'observedRpoSeconds must be >= 0.');
  }
  if (!Number.isFinite(record.observedRtoSeconds) || record.observedRtoSeconds < 0) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'observedRtoSeconds must be >= 0.');
  }
  if (!record.backupChecksum.trim()) {
    throw new PlatformOpsError('VALIDATION_ERROR', 'backupChecksum is required.');
  }
  assertValidPlatformOpsId(record.conductedByUserId, 'conductedByUserId');
  assertValidPlatformTimestamp(record.conductedAt, 'conductedAt');
}

export function validateReleaseReadinessRecord(
  record: ReleaseReadinessEvaluationRecord,
): void {
  assertValidPlatformOpsId(record.id, 'releaseReadiness.id');
  if (record.schemaVersion !== 1) {
    throw new PlatformOpsError(
      'VALIDATION_ERROR',
      'Unsupported release readiness schemaVersion.',
    );
  }
  assertValidPlatformOpsId(record.evaluatedByUserId, 'evaluatedByUserId');
  assertValidPlatformTimestamp(record.evaluatedAt, 'evaluatedAt');
}

export class MemoryPlatformOpsRepository implements PlatformOpsRepository {
  readonly providerName = 'memory';

  private sloDefinitions = new Map<PlatformSubsystem, PlatformSloDefinitionRecord>();
  private featureFlagsByKey = new Map<string, FeatureFlagRecord>();
  private residencyPolicies = new Map<string, DataResidencyPolicyRecord>();
  private lifecycleJobsById = new Map<string, DataLifecycleJobRecord>();
  private lifecycleJobIdByIdempotency = new Map<string, string>();
  private incidentsById = new Map<string, PlatformIncidentRecord>();
  private drDrillsById = new Map<string, DisasterRecoveryDrillRecord>();
  private releaseEvaluationsById = new Map<
    string,
    ReleaseReadinessEvaluationRecord
  >();

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.sloDefinitions.clear();
    this.featureFlagsByKey.clear();
    this.residencyPolicies.clear();
    this.lifecycleJobsById.clear();
    this.lifecycleJobIdByIdempotency.clear();
    this.incidentsById.clear();
    this.drDrillsById.clear();
    this.releaseEvaluationsById.clear();
  }

  async saveSloDefinition(
    record: PlatformSloDefinitionRecord,
  ): Promise<PlatformSloDefinitionRecord> {
    validateSloDefinitionRecord(record);
    const cloned = deepClonePlatformOps(record);
    this.sloDefinitions.set(cloned.subsystem, cloned);
    return deepClonePlatformOps(cloned);
  }

  async getSloDefinitionBySubsystem(
    subsystem: PlatformSubsystem,
  ): Promise<PlatformSloDefinitionRecord | null> {
    if (!VALID_PLATFORM_SUBSYSTEMS.has(subsystem)) {
      throw new PlatformOpsError('VALIDATION_ERROR', 'Invalid subsystem.');
    }
    const found = this.sloDefinitions.get(subsystem);
    return found ? deepClonePlatformOps(found) : null;
  }

  async listSloDefinitions(): Promise<PlatformSloDefinitionRecord[]> {
    return Array.from(this.sloDefinitions.values())
      .map((r) => deepClonePlatformOps(r))
      .sort((a, b) => a.subsystem.localeCompare(b.subsystem));
  }

  async saveFeatureFlag(record: FeatureFlagRecord): Promise<FeatureFlagRecord> {
    validateFeatureFlagRecord(record);
    const normalizedKey = normalizeFeatureFlagKey(record.key);
    const existing = this.featureFlagsByKey.get(normalizedKey);
    if (existing && existing.id !== record.id) {
      throw new PlatformOpsError(
        'CONFLICT',
        `Feature flag key "${normalizedKey}" already exists with a different id.`,
      );
    }
    const cloned: FeatureFlagRecord = {
      ...deepClonePlatformOps(record),
      key: normalizedKey,
    };
    this.featureFlagsByKey.set(normalizedKey, cloned);
    return deepClonePlatformOps(cloned);
  }

  async getFeatureFlagByKey(key: string): Promise<FeatureFlagRecord | null> {
    const normalizedKey = normalizeFeatureFlagKey(key);
    const found = this.featureFlagsByKey.get(normalizedKey);
    return found ? deepClonePlatformOps(found) : null;
  }

  async listFeatureFlags(): Promise<FeatureFlagRecord[]> {
    return Array.from(this.featureFlagsByKey.values())
      .map((r) => deepClonePlatformOps(r))
      .sort((a, b) => a.key.localeCompare(b.key));
  }

  async saveDataResidencyPolicy(
    record: DataResidencyPolicyRecord,
  ): Promise<DataResidencyPolicyRecord> {
    validateDataResidencyPolicyRecord(record);
    const composite = residencyCompositeKey(record.scope, record.institutionId);
    const existing = this.residencyPolicies.get(composite);
    if (existing && existing.id !== record.id) {
      throw new PlatformOpsError(
        'CONFLICT',
        `Residency policy already exists for scope "${record.scope}".`,
      );
    }
    const cloned = deepClonePlatformOps(record);
    this.residencyPolicies.set(composite, cloned);
    return deepClonePlatformOps(cloned);
  }

  async getDataResidencyPolicy(
    scope: DataResidencyPolicyScope,
    institutionId: string | null,
  ): Promise<DataResidencyPolicyRecord | null> {
    const composite = residencyCompositeKey(scope, institutionId);
    const found = this.residencyPolicies.get(composite);
    return found ? deepClonePlatformOps(found) : null;
  }

  async listDataResidencyPolicies(): Promise<DataResidencyPolicyRecord[]> {
    return Array.from(this.residencyPolicies.values())
      .map((r) => deepClonePlatformOps(r))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async saveDataLifecycleJob(
    record: DataLifecycleJobRecord,
  ): Promise<DataLifecycleJobRecord> {
    validateDataLifecycleJobRecord(record);
    const idemKey = lifecycleIdempotencyCompositeKey(
      record.requestedByUserId,
      record.idempotencyKey,
    );
    const existingId = this.lifecycleJobIdByIdempotency.get(idemKey);
    if (existingId && existingId !== record.id) {
      throw new PlatformOpsError(
        'CONFLICT',
        'A lifecycle job with this idempotencyKey already exists.',
      );
    }
    const cloned = deepClonePlatformOps(record);
    this.lifecycleJobsById.set(cloned.id, cloned);
    this.lifecycleJobIdByIdempotency.set(idemKey, cloned.id);
    return deepClonePlatformOps(cloned);
  }

  async getDataLifecycleJobById(
    jobId: string,
  ): Promise<DataLifecycleJobRecord | null> {
    const safeId = assertValidPlatformOpsId(jobId, 'jobId');
    const found = this.lifecycleJobsById.get(safeId);
    return found ? deepClonePlatformOps(found) : null;
  }

  async getDataLifecycleJobByIdempotencyKey(
    requestedByUserId: string,
    idempotencyKey: string,
  ): Promise<DataLifecycleJobRecord | null> {
    const safeUserId = assertValidPlatformOpsId(
      requestedByUserId,
      'requestedByUserId',
    );
    const safeIdemKey = assertValidPlatformOpsId(
      idempotencyKey,
      'idempotencyKey',
    );
    const jobId = this.lifecycleJobIdByIdempotency.get(
      lifecycleIdempotencyCompositeKey(safeUserId, safeIdemKey),
    );
    if (!jobId) return null;
    const found = this.lifecycleJobsById.get(jobId);
    return found ? deepClonePlatformOps(found) : null;
  }

  async listDataLifecycleJobs(): Promise<DataLifecycleJobRecord[]> {
    return Array.from(this.lifecycleJobsById.values())
      .reverse()
      .map((r) => deepClonePlatformOps(r))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveIncident(
    record: PlatformIncidentRecord,
  ): Promise<PlatformIncidentRecord> {
    validatePlatformIncidentRecord(record);
    const cloned = deepClonePlatformOps(record);
    this.incidentsById.set(cloned.id, cloned);
    return deepClonePlatformOps(cloned);
  }

  async getIncidentById(
    incidentId: string,
  ): Promise<PlatformIncidentRecord | null> {
    const safeId = assertValidPlatformOpsId(incidentId, 'incidentId');
    const found = this.incidentsById.get(safeId);
    return found ? deepClonePlatformOps(found) : null;
  }

  async listIncidents(): Promise<PlatformIncidentRecord[]> {
    return Array.from(this.incidentsById.values())
      .reverse()
      .map((r) => deepClonePlatformOps(r))
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  }

  async saveDrDrill(
    record: DisasterRecoveryDrillRecord,
  ): Promise<DisasterRecoveryDrillRecord> {
    validateDrDrillRecord(record);
    const cloned = deepClonePlatformOps(record);
    this.drDrillsById.set(cloned.id, cloned);
    return deepClonePlatformOps(cloned);
  }

  async listDrDrills(): Promise<DisasterRecoveryDrillRecord[]> {
    return Array.from(this.drDrillsById.values())
      .reverse()
      .map((r) => deepClonePlatformOps(r))
      .sort((a, b) => b.conductedAt.localeCompare(a.conductedAt));
  }

  async saveReleaseReadinessEvaluation(
    record: ReleaseReadinessEvaluationRecord,
  ): Promise<ReleaseReadinessEvaluationRecord> {
    validateReleaseReadinessRecord(record);
    const cloned = deepClonePlatformOps(record);
    this.releaseEvaluationsById.set(cloned.id, cloned);
    return deepClonePlatformOps(cloned);
  }

  async listReleaseReadinessEvaluations(): Promise<
    ReleaseReadinessEvaluationRecord[]
  > {
    return Array.from(this.releaseEvaluationsById.values())
      .reverse()
      .map((r) => deepClonePlatformOps(r))
      .sort((a, b) => b.evaluatedAt.localeCompare(a.evaluatedAt));
  }
}
