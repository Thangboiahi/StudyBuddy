import 'server-only';
import {
  type AuditEvent,
  type AuditEventRepository,
  type PersistedAuditEventInput,
} from './types';

function cloneAuditEvent(event: AuditEvent): AuditEvent {
  return {
    ...event,
    metadata: { ...event.metadata },
  };
}

/**
 * Append-only in-memory AuditEventRepository for deterministic ADR-0010 tests.
 * Intentionally provides NO update() or delete() methods.
 */
export class MemoryAuditRepository implements AuditEventRepository {
  readonly providerName = 'memory';
  private readonly events: AuditEvent[] = [];
  private nextSeq = 1;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.events.length = 0;
    this.nextSeq = 1;
  }

  async append(input: PersistedAuditEventInput): Promise<AuditEvent> {
    const id = `aud_${this.nextSeq++}`;
    const occurredAt = new Date().toISOString();

    const record: AuditEvent = {
      id,
      schemaVersion: 1,
      eventType: input.eventType,
      occurredAt,
      actorUserId: input.actorUserId,
      actorRoleContext: input.actorRoleContext,
      tenantId: input.tenantId,
      targetResourceType: input.targetResourceType,
      targetResourceId: input.targetResourceId,
      outcome: input.outcome,
      reasonCode: input.reasonCode,
      requestId: input.requestId,
      metadata: { ...input.metadata },
    };

    this.events.push(record);
    return cloneAuditEvent(record);
  }

  async listRecent(limit = 50): Promise<AuditEvent[]> {
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    return this.events
      .slice(-safeLimit)
      .reverse()
      .map(cloneAuditEvent);
  }
}
