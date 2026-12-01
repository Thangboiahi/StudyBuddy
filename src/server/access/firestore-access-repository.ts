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
  AccessRepositoryError,
  assertValidAccessId,
  isAssignmentCurrentlyActive,
  type AccessRepository,
  type GrantRoleAssignmentInput,
  type InstitutionMembership,
  type InstitutionSummary,
  type MembershipStatus,
  type RoleAssignment,
  type RoleAssignmentStatus,
  type RoleKind,
  type RoleScopeType,
  type UpsertMembershipInput,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

const VALID_ROLES = new Set<RoleKind>([
  'independent_learner',
  'student',
  'teacher',
  'parent_guardian',
  'creator',
  'institution_member',
  'institution_admin',
  'platform_admin',
  'developer',
]);

const VALID_SCOPE_TYPES = new Set<RoleScopeType>([
  'global',
  'personal',
  'institution',
  'course_class_batch',
  'group',
  'resource',
  'task',
]);

const VALID_ASSIGNMENT_STATUSES = new Set<RoleAssignmentStatus>([
  'active',
  'suspended',
  'revoked',
  'expired',
]);

const VALID_MEMBERSHIP_STATUSES = new Set<MembershipStatus>([
  'invited',
  'active',
  'suspended',
  'departed',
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

function normalizeRoleAssignment(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): RoleAssignment | null {
  if (
    typeof data.userId !== 'string' ||
    typeof data.role !== 'string' ||
    !VALID_ROLES.has(data.role as RoleKind) ||
    typeof data.scopeType !== 'string' ||
    !VALID_SCOPE_TYPES.has(data.scopeType as RoleScopeType) ||
    typeof data.scopeId !== 'string'
  ) {
    return null;
  }

  const status: RoleAssignmentStatus =
    typeof data.status === 'string' &&
    VALID_ASSIGNMENT_STATUSES.has(data.status as RoleAssignmentStatus)
      ? (data.status as RoleAssignmentStatus)
      : 'revoked';

  return {
    id,
    schemaVersion: 1,
    userId: data.userId,
    role: data.role as RoleKind,
    scopeType: data.scopeType as RoleScopeType,
    scopeId: data.scopeId,
    tenantId: asNullableString(data.tenantId),
    status,
    grantedBy: asNonEmptyString(data.grantedBy, 'system'),
    grantedAt: asNonEmptyString(data.grantedAt, nowIso),
    revokedAt: asNullableString(data.revokedAt),
    ...(data.expiresAt !== undefined
      ? { expiresAt: asNullableString(data.expiresAt) }
      : {}),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeMembership(
  id: string,
  institutionId: string,
  data: Record<string, unknown>,
  nowIso: string,
): InstitutionMembership | null {
  if (typeof data.userId !== 'string') {
    return null;
  }

  const membershipStatus: MembershipStatus =
    typeof data.membershipStatus === 'string' &&
    VALID_MEMBERSHIP_STATUSES.has(data.membershipStatus as MembershipStatus)
      ? (data.membershipStatus as MembershipStatus)
      : 'suspended';

  return {
    id,
    schemaVersion: 1,
    institutionId: asNonEmptyString(data.institutionId, institutionId),
    userId: data.userId,
    membershipStatus,
    joinedAt: asNullableString(data.joinedAt),
    departedAt: asNullableString(data.departedAt),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

/**
 * Server-side Firestore AccessRepository using `firebase-admin/firestore`.
 * Fails closed with `PERSISTENCE_NOT_CONFIGURED` whenever Firebase Admin env vars are absent.
 */
export class FirestoreAccessRepository implements AccessRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new AccessRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore access repository is not configured.',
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

  async listActiveRoleAssignments(
    userId: string,
    now: Date = new Date(),
  ): Promise<RoleAssignment[]> {
    const safeUserId = assertValidAccessId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const nowIso = now.toISOString();

    try {
      const snapshot = await db
        .collection('roleAssignments')
        .where('userId', '==', safeUserId)
        .where('status', '==', 'active')
        .get();

      const results: RoleAssignment[] = [];
      for (const doc of snapshot.docs) {
        const raw = doc.data();
        if (!isRecord(raw)) {
          continue;
        }
        const normalized = normalizeRoleAssignment(doc.id, raw, nowIso);
        if (normalized && isAssignmentCurrentlyActive(normalized, now)) {
          results.push(normalized);
        }
      }
      return results;
    } catch (error) {
      if (error instanceof AccessRepositoryError) {
        throw error;
      }
      throw new AccessRepositoryError(
        'ACCESS_STORAGE_ERROR',
        'Unable to load scoped role assignments.',
      );
    }
  }

  async listMembershipsForUser(
    userId: string,
  ): Promise<InstitutionMembership[]> {
    const safeUserId = assertValidAccessId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collectionGroup('memberships')
        .where('userId', '==', safeUserId)
        .get();

      const results: InstitutionMembership[] = [];
      for (const doc of snapshot.docs) {
        const raw = doc.data();
        if (!isRecord(raw)) {
          continue;
        }
        const parentInstId = doc.ref.parent.parent?.id ?? '';
        const normalized = normalizeMembership(
          doc.id,
          parentInstId,
          raw,
          nowIso,
        );
        if (normalized) {
          results.push(normalized);
        }
      }
      return results;
    } catch (error) {
      if (error instanceof AccessRepositoryError) {
        throw error;
      }
      throw new AccessRepositoryError(
        'ACCESS_STORAGE_ERROR',
        'Unable to load institution memberships.',
      );
    }
  }

  async getInstitution(
    institutionId: string,
  ): Promise<InstitutionSummary | null> {
    const safeId = assertValidAccessId(institutionId, 'institutionId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('institutions').doc(safeId).get();
      if (!doc.exists) {
        return null;
      }
      const raw = doc.data();
      if (!isRecord(raw)) {
        return null;
      }
      return {
        id: doc.id,
        schemaVersion: 1,
        name: asNonEmptyString(raw.name, doc.id),
        slug: asNonEmptyString(raw.slug, doc.id),
        status: raw.status === 'suspended' ? 'suspended' : 'active',
        createdAt: asNonEmptyString(raw.createdAt, nowIso),
        updatedAt: asNonEmptyString(raw.updatedAt, nowIso),
      };
    } catch (error) {
      if (error instanceof AccessRepositoryError) {
        throw error;
      }
      throw new AccessRepositoryError(
        'ACCESS_STORAGE_ERROR',
        'Unable to read institution record.',
      );
    }
  }

  async grantRoleAssignment(
    input: GrantRoleAssignmentInput,
  ): Promise<RoleAssignment> {
    const userId = assertValidAccessId(input.userId, 'userId');
    const scopeId = assertValidAccessId(input.scopeId, 'scopeId');
    const grantedBy = assertValidAccessId(input.grantedBy, 'grantedBy');
    const tenantId =
      input.tenantId !== null
        ? assertValidAccessId(input.tenantId, 'tenantId')
        : null;
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const docRef = db.collection('roleAssignments').doc();
      const record: RoleAssignment = {
        id: docRef.id,
        schemaVersion: 1,
        userId,
        role: input.role,
        scopeType: input.scopeType,
        scopeId,
        tenantId,
        status: input.status,
        grantedBy,
        grantedAt: input.grantedAt || nowIso,
        revokedAt: null,
        ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await docRef.set(record);
      return record;
    } catch (error) {
      if (error instanceof AccessRepositoryError) {
        throw error;
      }
      throw new AccessRepositoryError(
        'ACCESS_STORAGE_ERROR',
        'Unable to persist role assignment.',
      );
    }
  }

  async revokeRoleAssignmentsForTenant(
    userId: string,
    tenantId: string,
    revokedAtIso: string,
  ): Promise<number> {
    const safeUserId = assertValidAccessId(userId, 'userId');
    const safeTenantId = assertValidAccessId(tenantId, 'tenantId');
    const db = this.getFirestoreOrThrow();

    try {
      const snapshot = await db
        .collection('roleAssignments')
        .where('userId', '==', safeUserId)
        .where('status', '==', 'active')
        .where('tenantId', '==', safeTenantId)
        .get();

      if (snapshot.empty) {
        return 0;
      }

      const batch = db.batch();
      for (const doc of snapshot.docs) {
        batch.update(doc.ref, {
          status: 'revoked',
          revokedAt: revokedAtIso,
          updatedAt: revokedAtIso,
        });
      }
      await batch.commit();
      return snapshot.size;
    } catch (error) {
      if (error instanceof AccessRepositoryError) {
        throw error;
      }
      throw new AccessRepositoryError(
        'ACCESS_STORAGE_ERROR',
        'Unable to revoke tenant role assignments.',
      );
    }
  }

  async upsertMembership(
    input: UpsertMembershipInput,
  ): Promise<InstitutionMembership> {
    const institutionId = assertValidAccessId(
      input.institutionId,
      'institutionId',
    );
    const userId = assertValidAccessId(input.userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const docRef = db
      .collection('institutions')
      .doc(institutionId)
      .collection('memberships')
      .doc(userId);
    const nowIso = new Date().toISOString();

    try {
      return await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(docRef);
        const existing = snapshot.exists ? snapshot.data() : undefined;
        const createdAt =
          isRecord(existing) && typeof existing.createdAt === 'string'
            ? existing.createdAt
            : nowIso;
        const existingJoinedAt =
          isRecord(existing) && typeof existing.joinedAt === 'string'
            ? existing.joinedAt
            : null;

        const record: InstitutionMembership = {
          id: userId,
          schemaVersion: 1,
          institutionId,
          userId,
          membershipStatus: input.membershipStatus,
          joinedAt: input.joinedAt ?? existingJoinedAt,
          departedAt:
            input.departedAt !== undefined
              ? input.departedAt
              : input.membershipStatus === 'departed'
                ? nowIso
                : null,
          createdAt,
          updatedAt: nowIso,
        };
        tx.set(docRef, record, { merge: true });
        return record;
      });
    } catch (error) {
      if (error instanceof AccessRepositoryError) {
        throw error;
      }
      throw new AccessRepositoryError(
        'ACCESS_STORAGE_ERROR',
        'Unable to update institution membership.',
      );
    }
  }
}
