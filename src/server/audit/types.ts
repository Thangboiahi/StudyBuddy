import 'server-only';

export type AuditEventType =
  | 'auth.session.created'
  | 'auth.session.logout'
  | 'auth.session.rejected'
  | 'account.profile.updated'
  | 'account.theme.updated'
  | 'access.role.granted'
  | 'access.role.revoked'
  | 'entitlement.granted'
  | 'entitlement.revoked'
  | 'entitlement.evaluated.denied'
  | 'guardian.link.created'
  | 'guardian.link.status_changed'
  | 'guardian.link.revoked'
  | 'guardian.access.denied';

export type AuditOutcome = 'success' | 'denied' | 'failure';

export type AuditMetadataValue = string | number | boolean | null;

export interface AuditEvent {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly eventType: AuditEventType;
  readonly occurredAt: string;
  readonly actorUserId: string;
  readonly actorRoleContext: string;
  readonly tenantId: string | null;
  readonly targetResourceType: string;
  readonly targetResourceId: string;
  readonly outcome: AuditOutcome;
  readonly reasonCode: string;
  readonly requestId: string;
  readonly metadata: Record<string, AuditMetadataValue>;
}

export interface AppendAuditEventInput {
  readonly eventType: AuditEventType;
  readonly actorUserId: string;
  readonly actorRoleContext: string;
  readonly tenantId: string | null;
  readonly targetResourceType: string;
  readonly targetResourceId: string;
  readonly outcome: AuditOutcome;
  readonly reasonCode: string;
  readonly requestId: string;
  readonly metadata?: Record<string, unknown>;
}

export interface PersistedAuditEventInput {
  readonly eventType: AuditEventType;
  readonly actorUserId: string;
  readonly actorRoleContext: string;
  readonly tenantId: string | null;
  readonly targetResourceType: string;
  readonly targetResourceId: string;
  readonly outcome: AuditOutcome;
  readonly reasonCode: string;
  readonly requestId: string;
  readonly metadata: Record<string, AuditMetadataValue>;
}

export type AuditErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'INVALID_AUDIT_INPUT'
  | 'AUDIT_STORAGE_ERROR';

export class AuditRepositoryError extends Error {
  constructor(
    public readonly code: AuditErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AuditRepositoryError';
  }
}

/**
 * Strictly append-only repository interface per ADR-0010.
 * Intentionally exposes NO update() or delete() methods.
 */
export interface AuditEventRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  append(input: PersistedAuditEventInput): Promise<AuditEvent>;
  listRecent(limit?: number): Promise<AuditEvent[]>;
}
