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
  GuardianRepositoryError,
  assertValidGuardianId,
  type CreateGuardianLinkInput,
  type GuardianApprovalGates,
  type GuardianLink,
  type GuardianLinkStatus,
  type GuardianRelationshipType,
  type GuardianRepository,
  type GuardianVisibilityPermissions,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

const VALID_RELATIONSHIPS = new Set<GuardianRelationshipType>([
  'parent',
  'legal_guardian',
]);

const VALID_STATUSES = new Set<GuardianLinkStatus>([
  'pending_verification',
  'active',
  'paused',
  'revoked',
  'aged_out',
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

function normalizeVisibility(raw: unknown): GuardianVisibilityPermissions {
  const record = isRecord(raw) ? raw : {};
  return {
    viewSummaryProgress: record.viewSummaryProgress === true,
    viewInstitutionalDeadlines: record.viewInstitutionalDeadlines === true,
    viewScheduledSessions: record.viewScheduledSessions === true,
    viewOfficialTestResults: record.viewOfficialTestResults === true,
    receiveSafetyAlerts: record.receiveSafetyAlerts === true,
  };
}

function normalizeApprovals(raw: unknown): GuardianApprovalGates {
  const record = isRecord(raw) ? raw : {};
  return {
    approvePaidPurchases: record.approvePaidPurchases === true,
    approvePublicSharing: record.approvePublicSharing === true,
    approveExternalIntegrations: record.approveExternalIntegrations === true,
  };
}

function normalizeGuardianLink(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): GuardianLink | null {
  if (
    typeof data.guardianUserId !== 'string' ||
    typeof data.learnerUserId !== 'string' ||
    typeof data.relationshipType !== 'string' ||
    !VALID_RELATIONSHIPS.has(data.relationshipType as GuardianRelationshipType)
  ) {
    return null;
  }

  const status: GuardianLinkStatus =
    typeof data.status === 'string' &&
    VALID_STATUSES.has(data.status as GuardianLinkStatus)
      ? (data.status as GuardianLinkStatus)
      : 'revoked';

  return {
    id,
    schemaVersion: 1,
    guardianUserId: data.guardianUserId,
    learnerUserId: data.learnerUserId,
    relationshipType: data.relationshipType as GuardianRelationshipType,
    jurisdictionCode: asNonEmptyString(data.jurisdictionCode, 'UNSPECIFIED'),
    ageBandPolicyKey: asNonEmptyString(data.ageBandPolicyKey, 'unconfigured'),
    legalReviewSignedOff: data.legalReviewSignedOff === true,
    status,
    consentMethod: asNonEmptyString(data.consentMethod, 'unverified'),
    consentVersion: asNonEmptyString(data.consentVersion, '1.0'),
    consentVerifiedAt: asNullableString(data.consentVerifiedAt),
    visibilityPermissions: normalizeVisibility(data.visibilityPermissions),
    approvalGates: normalizeApprovals(data.approvalGates),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
    revokedAt: asNullableString(data.revokedAt),
  };
}

/**
 * Server-side Firestore GuardianRepository backed by `guardianLinks/{linkId}`.
 * Fails closed with `PERSISTENCE_NOT_CONFIGURED` whenever Firebase Admin credentials are absent.
 */
export class FirestoreGuardianRepository implements GuardianRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new GuardianRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Guardian supervision persistence service is not configured.',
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

  async createLink(input: CreateGuardianLinkInput): Promise<GuardianLink> {
    const guardianUserId = assertValidGuardianId(
      input.guardianUserId,
      'guardianUserId',
    );
    const learnerUserId = assertValidGuardianId(
      input.learnerUserId,
      'learnerUserId',
    );

    if (guardianUserId === learnerUserId) {
      throw new GuardianRepositoryError(
        'INVALID_GUARDIAN_INPUT',
        'Guardian and learner must be distinct universal accounts.',
      );
    }

    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const docRef = input.id
        ? db
            .collection('guardianLinks')
            .doc(assertValidGuardianId(input.id, 'linkId'))
        : db.collection('guardianLinks').doc();

      const record: GuardianLink = {
        id: docRef.id,
        schemaVersion: 1,
        guardianUserId,
        learnerUserId,
        relationshipType: input.relationshipType,
        jurisdictionCode: input.jurisdictionCode.trim(),
        ageBandPolicyKey: input.ageBandPolicyKey.trim(),
        legalReviewSignedOff: input.legalReviewSignedOff,
        status: input.status,
        consentMethod: input.consentMethod.trim(),
        consentVersion: input.consentVersion.trim(),
        consentVerifiedAt: input.consentVerifiedAt,
        visibilityPermissions: { ...input.visibilityPermissions },
        approvalGates: { ...input.approvalGates },
        createdAt: nowIso,
        updatedAt: nowIso,
        revokedAt: input.status === 'revoked' ? nowIso : null,
      };

      await docRef.set(record);
      return record;
    } catch (error) {
      if (error instanceof GuardianRepositoryError) {
        throw error;
      }
      throw new GuardianRepositoryError(
        'GUARDIAN_STORAGE_ERROR',
        'Unable to store guardian link.',
      );
    }
  }

  async listLinksForGuardian(guardianUserId: string): Promise<GuardianLink[]> {
    const safeGuardianId = assertValidGuardianId(
      guardianUserId,
      'guardianUserId',
    );
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('guardianLinks')
        .where('guardianUserId', '==', safeGuardianId)
        .get();

      const results: GuardianLink[] = [];
      for (const doc of snapshot.docs) {
        const raw = doc.data();
        if (!isRecord(raw)) {
          continue;
        }
        const normalized = normalizeGuardianLink(doc.id, raw, nowIso);
        if (normalized) {
          results.push(normalized);
        }
      }
      return results;
    } catch (error) {
      if (error instanceof GuardianRepositoryError) {
        throw error;
      }
      throw new GuardianRepositoryError(
        'GUARDIAN_STORAGE_ERROR',
        'Unable to read guardian links.',
      );
    }
  }

  async listLinksForLearner(learnerUserId: string): Promise<GuardianLink[]> {
    const safeLearnerId = assertValidGuardianId(learnerUserId, 'learnerUserId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('guardianLinks')
        .where('learnerUserId', '==', safeLearnerId)
        .get();

      const results: GuardianLink[] = [];
      for (const doc of snapshot.docs) {
        const raw = doc.data();
        if (!isRecord(raw)) {
          continue;
        }
        const normalized = normalizeGuardianLink(doc.id, raw, nowIso);
        if (normalized) {
          results.push(normalized);
        }
      }
      return results;
    } catch (error) {
      if (error instanceof GuardianRepositoryError) {
        throw error;
      }
      throw new GuardianRepositoryError(
        'GUARDIAN_STORAGE_ERROR',
        'Unable to read learner guardian links.',
      );
    }
  }

  async updateLinkStatus(
    linkId: string,
    status: GuardianLinkStatus,
    actorUserId: string,
    nowIso: string,
  ): Promise<GuardianLink | null> {
    const safeLinkId = assertValidGuardianId(linkId, 'linkId');
    assertValidGuardianId(actorUserId, 'actorUserId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('guardianLinks').doc(safeLinkId);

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
        const normalized = normalizeGuardianLink(snapshot.id, raw, nowIso);
        if (!normalized) {
          return null;
        }
        const revokedAt = status === 'revoked' ? nowIso : normalized.revokedAt;
        const updated: GuardianLink = {
          ...normalized,
          status,
          updatedAt: nowIso,
          revokedAt,
        };
        tx.update(docRef, {
          status,
          updatedAt: nowIso,
          revokedAt,
        });
        return updated;
      });
    } catch (error) {
      if (error instanceof GuardianRepositoryError) {
        throw error;
      }
      throw new GuardianRepositoryError(
        'GUARDIAN_STORAGE_ERROR',
        'Unable to update guardian link status.',
      );
    }
  }
}
