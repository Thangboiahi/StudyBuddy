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
  deepCloneIntegration,
  validateAccountLinkRecord,
  validateConnectionRecord,
  validateDispatchRecord,
  validateMonitoringEventRecord,
  validateSsoStateRecord,
} from './memory-integration-repository';
import {
  IntegrationRepositoryError,
  assertValidIntegrationId,
  type InstitutionIntegrationConnectionRecord,
  type IntegrationDistributionDispatchRecord,
  type IntegrationMonitoringEventRecord,
  type IntegrationRepository,
  type PartnerAccountLinkRecord,
  type PartnerSsoStateRecord,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

function getOrInitAdminApp(): App | null {
  const config = getFirebaseAdminConfig();
  if (!config) {
    return null;
  }
  const existing = getApps().find((a) => a.name === FIREBASE_ADMIN_APP_NAME);
  if (existing) {
    return existing;
  }
  return initializeApp(
    {
      credential: cert({
        projectId: config.projectId,
        clientEmail: config.clientEmail,
        privateKey: config.privateKey,
      }),
    },
    FIREBASE_ADMIN_APP_NAME,
  );
}

function getFirestoreDb(): Firestore | null {
  const app = getOrInitAdminApp();
  if (!app) {
    return null;
  }
  return getFirestore(app);
}

export class FirestoreIntegrationRepository implements IntegrationRepository {
  readonly providerName = 'firestore';
  private db: Firestore | null = null;

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private assertDb(): Firestore {
    if (!this.db) {
      this.db = getFirestoreDb();
    }
    if (!this.db) {
      throw new IntegrationRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore integration persistence is not configured.',
      );
    }
    return this.db;
  }

  async saveConnection(
    record: InstitutionIntegrationConnectionRecord,
  ): Promise<InstitutionIntegrationConnectionRecord> {
    const db = this.assertDb();
    validateConnectionRecord(record);
    const cloned = deepCloneIntegration(record);
    await db
      .collection('institutionIntegrationConnections')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneIntegration(cloned);
  }

  async getConnectionById(
    id: string,
  ): Promise<InstitutionIntegrationConnectionRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidIntegrationId(id, 'connectionId');
    const snap = await db
      .collection('institutionIntegrationConnections')
      .doc(safeId)
      .get();
    if (!snap.exists) return null;
    return deepCloneIntegration(
      snap.data() as InstitutionIntegrationConnectionRecord,
    );
  }

  async listConnectionsByInstitution(
    institutionId: string,
  ): Promise<InstitutionIntegrationConnectionRecord[]> {
    const db = this.assertDb();
    const safeInstId = assertValidIntegrationId(institutionId, 'institutionId');
    const snap = await db
      .collection('institutionIntegrationConnections')
      .where('institutionId', '==', safeInstId)
      .get();
    return snap.docs
      .map((d) =>
        deepCloneIntegration(
          d.data() as InstitutionIntegrationConnectionRecord,
        ),
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveSsoState(
    record: PartnerSsoStateRecord,
  ): Promise<PartnerSsoStateRecord> {
    const db = this.assertDb();
    validateSsoStateRecord(record);
    const cloned = deepCloneIntegration(record);
    await db
      .collection('partnerSsoStates')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneIntegration(cloned);
  }

  async getSsoStateByHash(
    stateHash: string,
  ): Promise<PartnerSsoStateRecord | null> {
    const db = this.assertDb();
    const trimmed = typeof stateHash === 'string' ? stateHash.trim() : '';
    if (!trimmed) return null;
    const snap = await db
      .collection('partnerSsoStates')
      .where('stateHash', '==', trimmed)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneIntegration(doc.data() as PartnerSsoStateRecord);
  }

  async saveAccountLink(
    record: PartnerAccountLinkRecord,
  ): Promise<PartnerAccountLinkRecord> {
    const db = this.assertDb();
    validateAccountLinkRecord(record);
    const cloned = deepCloneIntegration(record);
    await db
      .collection('partnerAccountLinks')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneIntegration(cloned);
  }

  async getAccountLinkById(
    id: string,
  ): Promise<PartnerAccountLinkRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidIntegrationId(id, 'linkId');
    const snap = await db.collection('partnerAccountLinks').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneIntegration(snap.data() as PartnerAccountLinkRecord);
  }

  async getActiveAccountLinkByConnectionAndUser(
    connectionId: string,
    userId: string,
  ): Promise<PartnerAccountLinkRecord | null> {
    const db = this.assertDb();
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const safeUserId = assertValidIntegrationId(userId, 'userId');
    const snap = await db
      .collection('partnerAccountLinks')
      .where('connectionId', '==', safeConnId)
      .where('userId', '==', safeUserId)
      .where('status', '==', 'active')
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneIntegration(doc.data() as PartnerAccountLinkRecord);
  }

  async getActiveAccountLinkByExternalUser(
    connectionId: string,
    partnerExternalUserId: string,
  ): Promise<PartnerAccountLinkRecord | null> {
    const db = this.assertDb();
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const safeExtId = assertValidIntegrationId(
      partnerExternalUserId,
      'partnerExternalUserId',
    );
    const snap = await db
      .collection('partnerAccountLinks')
      .where('connectionId', '==', safeConnId)
      .where('partnerExternalUserId', '==', safeExtId)
      .where('status', '==', 'active')
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneIntegration(doc.data() as PartnerAccountLinkRecord);
  }

  async listAccountLinksByUser(
    userId: string,
  ): Promise<PartnerAccountLinkRecord[]> {
    const db = this.assertDb();
    const safeUserId = assertValidIntegrationId(userId, 'userId');
    const snap = await db
      .collection('partnerAccountLinks')
      .where('userId', '==', safeUserId)
      .get();
    return snap.docs
      .map((d) => deepCloneIntegration(d.data() as PartnerAccountLinkRecord))
      .sort((a, b) => a.linkedAt.localeCompare(b.linkedAt));
  }

  async listAccountLinksByConnection(
    connectionId: string,
  ): Promise<PartnerAccountLinkRecord[]> {
    const db = this.assertDb();
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const snap = await db
      .collection('partnerAccountLinks')
      .where('connectionId', '==', safeConnId)
      .get();
    return snap.docs
      .map((d) => deepCloneIntegration(d.data() as PartnerAccountLinkRecord))
      .sort((a, b) => a.linkedAt.localeCompare(b.linkedAt));
  }

  async saveDispatch(
    record: IntegrationDistributionDispatchRecord,
  ): Promise<IntegrationDistributionDispatchRecord> {
    const db = this.assertDb();
    validateDispatchRecord(record);
    const cloned = deepCloneIntegration(record);
    await db
      .collection('integrationDistributionDispatches')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneIntegration(cloned);
  }

  async listDispatchesByConnection(
    connectionId: string,
  ): Promise<IntegrationDistributionDispatchRecord[]> {
    const db = this.assertDb();
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const snap = await db
      .collection('integrationDistributionDispatches')
      .where('connectionId', '==', safeConnId)
      .get();
    return snap.docs
      .map((d) =>
        deepCloneIntegration(
          d.data() as IntegrationDistributionDispatchRecord,
        ),
      )
      .sort((a, b) => a.dispatchedAt.localeCompare(b.dispatchedAt));
  }

  async saveMonitoringEvent(
    record: IntegrationMonitoringEventRecord,
  ): Promise<IntegrationMonitoringEventRecord> {
    const db = this.assertDb();
    validateMonitoringEventRecord(record);
    const cloned = deepCloneIntegration(record);
    await db
      .collection('integrationMonitoringEvents')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneIntegration(cloned);
  }

  async listMonitoringEventsByConnection(
    connectionId: string,
    limit = 50,
  ): Promise<IntegrationMonitoringEventRecord[]> {
    const db = this.assertDb();
    const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
    const boundedLimit = Math.min(Math.max(1, Math.floor(limit)), 200);
    const snap = await db
      .collection('integrationMonitoringEvents')
      .where('connectionId', '==', safeConnId)
      .get();
    return snap.docs
      .map((d) =>
        deepCloneIntegration(d.data() as IntegrationMonitoringEventRecord),
      )
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, boundedLimit);
  }
}
