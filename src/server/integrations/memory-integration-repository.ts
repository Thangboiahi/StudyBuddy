import 'server-only';
import {
  IntegrationRepositoryError,
  VALID_CONNECTION_STATUSES,
  VALID_INTEGRATION_MODULES,
  VALID_MONITORING_EVENT_KINDS,
  VALID_MONITORING_SEVERITIES,
  VALID_PARTNER_KINDS,
  VALID_PARTNER_LINK_METHODS,
  VALID_TEACHER_REPORTING_SCOPES,
  assertValidIntegrationId,
  type InstitutionIntegrationConnectionRecord,
  type IntegrationDistributionDispatchRecord,
  type IntegrationMonitoringEventRecord,
  type IntegrationRepository,
  type PartnerAccountLinkRecord,
  type PartnerSsoStateRecord,
} from './types';

export function deepCloneIntegration<T>(value: T): T {
  return structuredClone(value);
}

export function validateConnectionRecord(
  record: InstitutionIntegrationConnectionRecord,
): void {
  assertValidIntegrationId(record.id, 'connectionId');
  assertValidIntegrationId(record.institutionId, 'institutionId');
  assertValidIntegrationId(record.externalTenantId, 'externalTenantId');
  assertValidIntegrationId(record.developerAppId, 'developerAppId');
  assertValidIntegrationId(
    record.pilotConsentAcceptedByUserId,
    'pilotConsentAcceptedByUserId',
  );
  assertValidIntegrationId(record.createdByUserId, 'createdByUserId');
  if (!VALID_PARTNER_KINDS.has(record.partnerKind)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid partnerKind "${String(record.partnerKind)}".`,
    );
  }
  if (!VALID_CONNECTION_STATUSES.has(record.status)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid connection status "${String(record.status)}".`,
    );
  }
  if (!Array.isArray(record.enabledModules) || record.enabledModules.length === 0) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'At least one enabled module is required.',
    );
  }
  for (const mod of record.enabledModules) {
    if (!VALID_INTEGRATION_MODULES.has(mod)) {
      throw new IntegrationRepositoryError(
        'VALIDATION_ERROR',
        `Unsupported integration module "${String(mod)}".`,
      );
    }
  }
  if (!Array.isArray(record.allowedReportingScopes)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'allowedReportingScopes must be an array.',
    );
  }
  for (const scope of record.allowedReportingScopes) {
    if (!VALID_TEACHER_REPORTING_SCOPES.has(scope)) {
      throw new IntegrationRepositoryError(
        'VALIDATION_ERROR',
        `Unsupported teacher reporting scope "${String(scope)}".`,
      );
    }
  }
}

export function validateSsoStateRecord(record: PartnerSsoStateRecord): void {
  assertValidIntegrationId(record.id, 'ssoStateId');
  assertValidIntegrationId(record.connectionId, 'connectionId');
  assertValidIntegrationId(record.institutionId, 'institutionId');
  assertValidIntegrationId(
    record.partnerExternalUserId,
    'partnerExternalUserId',
  );
  if (!record.stateHash || !record.nonceHash) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'SSO stateHash and nonceHash are required.',
    );
  }
}

export function validateAccountLinkRecord(
  record: PartnerAccountLinkRecord,
): void {
  assertValidIntegrationId(record.id, 'linkId');
  assertValidIntegrationId(record.connectionId, 'connectionId');
  assertValidIntegrationId(record.institutionId, 'institutionId');
  assertValidIntegrationId(record.userId, 'userId');
  assertValidIntegrationId(record.externalTenantId, 'externalTenantId');
  assertValidIntegrationId(
    record.partnerExternalUserId,
    'partnerExternalUserId',
  );
  if (!VALID_PARTNER_KINDS.has(record.partnerKind)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid partnerKind "${String(record.partnerKind)}".`,
    );
  }
  if (!VALID_PARTNER_LINK_METHODS.has(record.linkMethod)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid linkMethod "${String(record.linkMethod)}".`,
    );
  }
  if (record.status !== 'active' && record.status !== 'revoked') {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid link status "${String(record.status)}".`,
    );
  }
}

export function validateDispatchRecord(
  record: IntegrationDistributionDispatchRecord,
): void {
  assertValidIntegrationId(record.id, 'dispatchId');
  assertValidIntegrationId(record.connectionId, 'connectionId');
  assertValidIntegrationId(record.institutionId, 'institutionId');
  assertValidIntegrationId(record.dispatchedByUserId, 'dispatchedByUserId');
  if (record.kind !== 'assignment' && record.kind !== 'assessment') {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid dispatch kind "${String(record.kind)}".`,
    );
  }
}

export function validateMonitoringEventRecord(
  record: IntegrationMonitoringEventRecord,
): void {
  assertValidIntegrationId(record.id, 'monitoringEventId');
  assertValidIntegrationId(record.connectionId, 'connectionId');
  assertValidIntegrationId(record.institutionId, 'institutionId');
  if (!VALID_MONITORING_EVENT_KINDS.has(record.kind)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid monitoring event kind "${String(record.kind)}".`,
    );
  }
  if (!VALID_MONITORING_SEVERITIES.has(record.severity)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid monitoring severity "${String(record.severity)}".`,
    );
  }
}

export class MemoryIntegrationRepository implements IntegrationRepository {
  readonly providerName = 'memory';

  private readonly connections = new Map<
    string,
    InstitutionIntegrationConnectionRecord
  >();
  private readonly ssoStates = new Map<string, PartnerSsoStateRecord>();
  private readonly accountLinks = new Map<string, PartnerAccountLinkRecord>();
  private readonly dispatches = new Map<
    string,
    IntegrationDistributionDispatchRecord
  >();
  private readonly monitoringEvents = new Map<
    string,
    IntegrationMonitoringEventRecord
  >();

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.connections.clear();
    this.ssoStates.clear();
    this.accountLinks.clear();
    this.dispatches.clear();
    this.monitoringEvents.clear();
  }

  async saveConnection(
    record: InstitutionIntegrationConnectionRecord,
  ): Promise<InstitutionIntegrationConnectionRecord> {
    validateConnectionRecord(record);
    if (record.status === 'active') {
      for (const existing of this.connections.values()) {
        if (
          existing.id !== record.id &&
          existing.status === 'active' &&
          existing.institutionId === record.institutionId &&
          existing.partnerKind === record.partnerKind &&
          existing.externalTenantId === record.externalTenantId
        ) {
          throw new IntegrationRepositoryError(
            'CONFLICT',
            `An active "${record.partnerKind}" integration connection already exists for external tenant "${record.externalTenantId}" in institution "${record.institutionId}".`,
          );
        }
      }
    }
    const cloned = deepCloneIntegration(record);
    this.connections.set(cloned.id, cloned);
    return deepCloneIntegration(cloned);
  }

  async getConnectionById(
    id: string,
  ): Promise<InstitutionIntegrationConnectionRecord | null> {
    const safeId = assertValidIntegrationId(id, 'connectionId');
    const found = this.connections.get(safeId);
    return found ? deepCloneIntegration(found) : null;
  }

  async listConnectionsByInstitution(
    institutionId: string,
  ): Promise<InstitutionIntegrationConnectionRecord[]> {
    const safeInstId = assertValidIntegrationId(institutionId, 'institutionId');
    return Array.from(this.connections.values())
      .filter((item) => item.institutionId === safeInstId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((item) => deepCloneIntegration(item));
  }

  async saveSsoState(
    record: PartnerSsoStateRecord,
  ): Promise<PartnerSsoStateRecord> {
    validateSsoStateRecord(record);
    const cloned = deepCloneIntegration(record);
    this.ssoStates.set(cloned.id, cloned);
    return deepCloneIntegration(cloned);
  }

  async getSsoStateByHash(
    stateHash: string,
  ): Promise<PartnerSsoStateRecord | null> {
    const trimmed = typeof stateHash === 'string' ? stateHash.trim() : '';
    if (!trimmed) return null;
    for (const record of this.ssoStates.values()) {
      if (record.stateHash === trimmed) {
        return deepCloneIntegration(record);
      }
    }
    return null;
  }

  async saveAccountLink(
    record: PartnerAccountLinkRecord,
  ): Promise<PartnerAccountLinkRecord> {
    validateAccountLinkRecord(record);
    if (record.status === 'active') {
      for (const existing of this.accountLinks.values()) {
        if (
          existing.id !== record.id &&
          existing.status === 'active' &&
          existing.connectionId === record.connectionId
        ) {
          if (
            existing.partnerExternalUserId === record.partnerExternalUserId &&
            existing.userId !== record.userId
          ) {
            throw new IntegrationRepositoryError(
              'CONFLICT',
              `External partner user "${record.partnerExternalUserId}" is already actively linked to another Study Buddy user.`,
            );
          }
          if (
            existing.userId === record.userId &&
            existing.partnerExternalUserId !== record.partnerExternalUserId
          ) {
            throw new IntegrationRepositoryError(
              'CONFLICT',
              `Study Buddy user "${record.userId}" is already actively linked to another external partner identity on this connection.`,
            );
          }
        }
      }
    }
    const cloned = deepCloneIntegration(record);
    this.accountLinks.set(cloned.id, cloned);
    return deepCloneIntegration(cloned);
  }

  async getAccountLinkById(
    id: string,
  ): Promise<PartnerAccountLinkRecord | null> {
    const safeId = assertValidIntegrationId(id, 'linkId');
    const found = this.accountLinks.get(safeId);
    return found ? deepCloneIntegration(found) : null;
  }

  async getActiveAccountLinkByConnectionAndUser(
    connectionId: string,
    userId: string,
  ): Promise<PartnerAccountLinkRecord | null> {
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const safeUserId = assertValidIntegrationId(userId, 'userId');
    for (const item of this.accountLinks.values()) {
      if (
        item.connectionId === safeConnId &&
        item.userId === safeUserId &&
        item.status === 'active'
      ) {
        return deepCloneIntegration(item);
      }
    }
    return null;
  }

  async getActiveAccountLinkByExternalUser(
    connectionId: string,
    partnerExternalUserId: string,
  ): Promise<PartnerAccountLinkRecord | null> {
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const safeExtId = assertValidIntegrationId(
      partnerExternalUserId,
      'partnerExternalUserId',
    );
    for (const item of this.accountLinks.values()) {
      if (
        item.connectionId === safeConnId &&
        item.partnerExternalUserId === safeExtId &&
        item.status === 'active'
      ) {
        return deepCloneIntegration(item);
      }
    }
    return null;
  }

  async listAccountLinksByUser(
    userId: string,
  ): Promise<PartnerAccountLinkRecord[]> {
    const safeUserId = assertValidIntegrationId(userId, 'userId');
    return Array.from(this.accountLinks.values())
      .filter((item) => item.userId === safeUserId)
      .sort((a, b) => a.linkedAt.localeCompare(b.linkedAt))
      .map((item) => deepCloneIntegration(item));
  }

  async listAccountLinksByConnection(
    connectionId: string,
  ): Promise<PartnerAccountLinkRecord[]> {
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    return Array.from(this.accountLinks.values())
      .filter((item) => item.connectionId === safeConnId)
      .sort((a, b) => a.linkedAt.localeCompare(b.linkedAt))
      .map((item) => deepCloneIntegration(item));
  }

  async saveDispatch(
    record: IntegrationDistributionDispatchRecord,
  ): Promise<IntegrationDistributionDispatchRecord> {
    validateDispatchRecord(record);
    const cloned = deepCloneIntegration(record);
    this.dispatches.set(cloned.id, cloned);
    return deepCloneIntegration(cloned);
  }

  async listDispatchesByConnection(
    connectionId: string,
  ): Promise<IntegrationDistributionDispatchRecord[]> {
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    return Array.from(this.dispatches.values())
      .filter((item) => item.connectionId === safeConnId)
      .sort((a, b) => a.dispatchedAt.localeCompare(b.dispatchedAt))
      .map((item) => deepCloneIntegration(item));
  }

  async saveMonitoringEvent(
    record: IntegrationMonitoringEventRecord,
  ): Promise<IntegrationMonitoringEventRecord> {
    validateMonitoringEventRecord(record);
    const cloned = deepCloneIntegration(record);
    this.monitoringEvents.set(cloned.id, cloned);
    return deepCloneIntegration(cloned);
  }

  async listMonitoringEventsByConnection(
    connectionId: string,
    limit = 50,
  ): Promise<IntegrationMonitoringEventRecord[]> {
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const boundedLimit = Math.min(Math.max(1, Math.floor(limit)), 200);
    return Array.from(this.monitoringEvents.values())
      .filter((item) => item.connectionId === safeConnId)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, boundedLimit)
      .map((item) => deepCloneIntegration(item));
  }
}
