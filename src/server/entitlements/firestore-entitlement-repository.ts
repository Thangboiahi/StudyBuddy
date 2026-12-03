import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
import {
  EntitlementRepositoryError,
  assertValidEntitlementId,
  type EntitlementGrant,
  type EntitlementGrantSource,
  type EntitlementRepository,
  type EntitlementResourceType,
  type EntitlementStatus,
  type GrantEntitlementInput,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

const VALID_RESOURCE_TYPES = new Set<EntitlementResourceType>([
  'study_plan',
  'syllabus',
  'resource',
  'question_bank',
  'test',
  'test_series',
  'revision_package',
  'course',
  'live_class',
  'live_session',
  'file',
]);

const VALID_GRANT_SOURCES = new Set<EntitlementGrantSource>([
  'purchase',
  'bundle',
  'subscription',
  'institution_enrolment',
  'author_invitation',
  'complimentary_promo',
]);

const VALID_STATUSES = new Set<EntitlementStatus>([
  'active',
  'expired',
  'revoked',
  'suspended',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function normalizeGrant(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): EntitlementGrant | null {
  if (
    typeof data.principalUserId !== 'string' ||
    typeof data.resourceType !== 'string' ||
    !VALID_RESOURCE_TYPES.has(data.resourceType as EntitlementResourceType) ||
    typeof data.resourceId !== 'string' ||
    typeof data.grantSource !== 'string' ||
    !VALID_GRANT_SOURCES.has(data.grantSource as EntitlementGrantSource)
  ) {
    return null;
  }

  const status: EntitlementStatus =
    typeof data.status === 'string' &&
    VALID_STATUSES.has(data.status as EntitlementStatus)
      ? (data.status as EntitlementStatus)
      : 'revoked';

  const usageLimit =
    typeof data.usageLimit === 'number' && Number.isFinite(data.usageLimit)
      ? data.usageLimit
      : null;

  const usageCount =
    typeof data.usageCount === 'number' && Number.isFinite(data.usageCount)
      ? data.usageCount
      : 0;

  return {
    id,
    schemaVersion: 1,
    principalUserId: data.principalUserId,
    resourceType: data.resourceType as EntitlementResourceType,
    resourceId: data.resourceId,
    grantSource: data.grantSource as EntitlementGrantSource,
    grantedBy: asNonEmptyString(data.grantedBy, 'system'),
    tenantId: asNullableString(data.tenantId),
    status,
    startsAt: asNonEmptyString(data.startsAt, nowIso),
    endsAt: asNullableString(data.endsAt),
    usageLimit,
    usageCount,
    idempotencyKey: asNonEmptyString(data.idempotencyKey, id),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
    revokedAt: asNullableString(data.revokedAt),
  };
}

/**
 * Server-side Firestore EntitlementRepository backed by `entitlements/{entitlementId}`.
 * Fails closed with `PERSISTENCE_NOT_CONFIGURED` whenever Firebase Admin credentials are absent.
 */
export class FirestoreEntitlementRepository implements EntitlementRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new EntitlementRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Entitlement persistence service is not configured.',
      );
    }

    let app: App | undefined = getApps().find(
      (candidate) => candidate.name === FIREBASE_ADMIN_APP_NAME,
    );

    if (!app) {
      app = initializeApp(
        {
          credential: cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey,
          }),
          projectId: config.projectId,
        },
        FIREBASE_ADMIN_APP_NAME,
      );
    }

    return getFirestore(app);
  }

  async listGrantsForPrincipal(
    principalUserId: string,
    resourceType: EntitlementResourceType,
    resourceId: string,
  ): Promise<EntitlementGrant[]> {
    const safePrincipal = assertValidEntitlementId(
      principalUserId,
      'principalUserId',
    );
    const safeResourceId = assertValidEntitlementId(resourceId, 'resourceId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('entitlements')
        .where('principalUserId', '==', safePrincipal)
        .where('resourceType', '==', resourceType)
        .where('resourceId', '==', safeResourceId)
        .get();

      const results: EntitlementGrant[] = [];
      for (const doc of snapshot.docs) {
        const raw = doc.data();
        if (!isRecord(raw)) {
          continue;
        }
        const normalized = normalizeGrant(doc.id, raw, nowIso);
        if (normalized) {
          results.push(normalized);
        }
      }
      return results;
    } catch (error) {
      if (error instanceof EntitlementRepositoryError) {
        throw error;
      }
      throw new EntitlementRepositoryError(
        'ENTITLEMENT_STORAGE_ERROR',
        'Unable to read entitlements.',
      );
    }
  }

  async grantEntitlement(
    input: GrantEntitlementInput,
  ): Promise<EntitlementGrant> {
    const principalUserId = assertValidEntitlementId(
      input.principalUserId,
      'principalUserId',
    );
    const resourceId = assertValidEntitlementId(input.resourceId, 'resourceId');
    const grantedBy = assertValidEntitlementId(input.grantedBy, 'grantedBy');
    const idempotencyKey = assertValidEntitlementId(
      input.idempotencyKey,
      'idempotencyKey',
    );
    const tenantId =
      input.tenantId !== null
        ? assertValidEntitlementId(input.tenantId, 'tenantId')
        : null;

    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const existingSnap = await tx.get(
          db
            .collection('entitlements')
            .where('idempotencyKey', '==', idempotencyKey)
            .limit(1),
        );

        const existingDoc = existingSnap.docs[0];
        if (existingDoc) {
          const raw = existingDoc.data();
          if (isRecord(raw)) {
            const normalized = normalizeGrant(existingDoc.id, raw, nowIso);
            if (normalized) {
              return normalized;
            }
          }
        }

        const docRef = db.collection('entitlements').doc();
        const record: EntitlementGrant = {
          id: docRef.id,
          schemaVersion: 1,
          principalUserId,
          resourceType: input.resourceType,
          resourceId,
          grantSource: input.grantSource,
          grantedBy,
          tenantId,
          status: input.status,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          usageLimit: input.usageLimit,
          usageCount: input.usageCount ?? 0,
          idempotencyKey,
          createdAt: nowIso,
          updatedAt: nowIso,
          revokedAt: input.status === 'revoked' ? nowIso : null,
        };
        tx.set(docRef, record);
        return record;
      });
    } catch (error) {
      if (error instanceof EntitlementRepositoryError) {
        throw error;
      }
      throw new EntitlementRepositoryError(
        'ENTITLEMENT_STORAGE_ERROR',
        'Unable to grant entitlement.',
      );
    }
  }

  async revokeEntitlement(
    entitlementId: string,
    revokedAtIso: string,
  ): Promise<EntitlementGrant | null> {
    const safeId = assertValidEntitlementId(entitlementId, 'entitlementId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('entitlements').doc(safeId);

    try {
      return await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(docRef);
        if (!snapshot.exists) {
          return null;
        }
        const raw = snapshot.data();
        if (!isRecord(raw)) {
          return null;
        }
        const normalized = normalizeGrant(snapshot.id, raw, revokedAtIso);
        if (!normalized) {
          return null;
        }
        const updated: EntitlementGrant = {
          ...normalized,
          status: 'revoked',
          revokedAt: revokedAtIso,
          updatedAt: revokedAtIso,
        };
        tx.update(docRef, {
          status: 'revoked',
          revokedAt: revokedAtIso,
          updatedAt: revokedAtIso,
        });
        return updated;
      });
    } catch (error) {
      if (error instanceof EntitlementRepositoryError) {
        throw error;
      }
      throw new EntitlementRepositoryError(
        'ENTITLEMENT_STORAGE_ERROR',
        'Unable to revoke entitlement.',
      );
    }
  }
}
