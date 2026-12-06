import 'server-only';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import {
  getOrInitFirebaseAdminApp,
  isFirebaseAdminConfiguredForFirestore,
} from '@/server/persistence/firebase-admin';
import { redactAuditMetadata } from './redaction';
import {
  AuditRepositoryError,
  type AuditEvent,
  type AuditEventRepository,
  type AuditEventType,
  type AuditOutcome,
  type PersistedAuditEventInput,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

/**
 * Server-side append-only Firestore AuditEventRepository backed by `auditEvents/{eventId}`.
 * Intentionally exposes NO update() or delete() methods and fails closed when unconfigured.
 */
export class FirestoreAuditRepository implements AuditEventRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return isFirebaseAdminConfiguredForFirestore();
  }

  private getFirestoreOrThrow(): Firestore {
    const app = getOrInitFirebaseAdminApp(FIREBASE_ADMIN_APP_NAME, 'firestore');
    if (!app) {
      throw new AuditRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Audit logging persistence service is not configured.',
      );
    }

    return getFirestore(app);
  }

  async append(input: PersistedAuditEventInput): Promise<AuditEvent> {
    const db = this.getFirestoreOrThrow();
    const occurredAt = new Date().toISOString();

    try {
      const docRef = db.collection('auditEvents').doc();
      const record: AuditEvent = {
        id: docRef.id,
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
        metadata: redactAuditMetadata(input.metadata),
      };
      await docRef.set(record);
      return record;
    } catch (error) {
      if (error instanceof AuditRepositoryError) {
        throw error;
      }
      throw new AuditRepositoryError(
        'AUDIT_STORAGE_ERROR',
        'Unable to append audit event.',
      );
    }
  }

  async listRecent(limit = 50): Promise<AuditEvent[]> {
    const db = this.getFirestoreOrThrow();
    const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('auditEvents')
        .orderBy('occurredAt', 'desc')
        .limit(safeLimit)
        .get();

      const results: AuditEvent[] = [];
      for (const doc of snapshot.docs) {
        const raw = doc.data();
        if (!isRecord(raw)) {
          continue;
        }
        const rawMetadata = isRecord(raw.metadata) ? raw.metadata : {};
        results.push({
          id: doc.id,
          schemaVersion: 1,
          eventType: asString(
            raw.eventType,
            'auth.session.rejected',
          ) as AuditEventType,
          occurredAt: asString(raw.occurredAt, nowIso),
          actorUserId: asString(raw.actorUserId, 'system'),
          actorRoleContext: asString(raw.actorRoleContext, 'unknown'),
          tenantId: asNullableString(raw.tenantId),
          targetResourceType: asString(raw.targetResourceType, 'unknown'),
          targetResourceId: asString(raw.targetResourceId, 'unknown'),
          outcome: asString(raw.outcome, 'failure') as AuditOutcome,
          reasonCode: asString(raw.reasonCode, 'UNKNOWN'),
          requestId: asString(raw.requestId, doc.id),
          metadata: redactAuditMetadata(rawMetadata),
        });
      }
      return results;
    } catch (error) {
      if (error instanceof AuditRepositoryError) {
        throw error;
      }
      throw new AuditRepositoryError(
        'AUDIT_STORAGE_ERROR',
        'Unable to read audit events.',
      );
    }
  }
}
