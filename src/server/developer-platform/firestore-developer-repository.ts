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
  deepCloneDeveloper,
  validateDeveloperAccessTokenRecord,
  validateDeveloperAppRecord,
  validateDeveloperCredentialRecord,
  validateIdempotencyRecord,
  validateOAuthAuthorizationRecord,
  validateUsageMeterRecord,
  validateWebhookDeliveryRecord,
  validateWebhookEndpointRecord,
} from './memory-developer-repository';
import {
  DeveloperPlatformError,
  assertValidDeveloperId,
  type ApiIdempotencyRecord,
  type DeveloperAccessTokenRecord,
  type DeveloperAppRecord,
  type DeveloperCredentialRecord,
  type DeveloperRepository,
  type DeveloperUsageMeterRecord,
  type DeveloperWebhookEndpointRecord,
  type OAuthAuthorizationCodeRecord,
  type WebhookDeliveryRecord,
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

export class FirestoreDeveloperRepository implements DeveloperRepository {
  readonly providerName = 'firestore';
  private db: Firestore | null = null;
  private readonly localRateLimitFallback = new Map<string, number>();

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private assertDb(): Firestore {
    if (!this.db) {
      this.db = getFirestoreDb();
    }
    if (!this.db) {
      throw new DeveloperPlatformError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore developer platform persistence is not configured.',
      );
    }
    return this.db;
  }

  // Developer Apps
  async saveApp(record: DeveloperAppRecord): Promise<DeveloperAppRecord> {
    const db = this.assertDb();
    validateDeveloperAppRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('developerApps')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getAppById(id: string): Promise<DeveloperAppRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidDeveloperId(id, 'appId');
    const snap = await db.collection('developerApps').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneDeveloper(snap.data() as DeveloperAppRecord);
  }

  async listAppsByOwner(ownerUserId: string): Promise<DeveloperAppRecord[]> {
    const db = this.assertDb();
    const safeOwnerId = assertValidDeveloperId(ownerUserId, 'ownerUserId');
    const snap = await db
      .collection('developerApps')
      .where('ownerUserId', '==', safeOwnerId)
      .get();
    return snap.docs.map((d) =>
      deepCloneDeveloper(d.data() as DeveloperAppRecord),
    );
  }

  async listAppsByTenant(tenantId: string): Promise<DeveloperAppRecord[]> {
    const db = this.assertDb();
    const safeTenantId = assertValidDeveloperId(tenantId, 'tenantId');
    const snap = await db
      .collection('developerApps')
      .where('tenantId', '==', safeTenantId)
      .get();
    return snap.docs.map((d) =>
      deepCloneDeveloper(d.data() as DeveloperAppRecord),
    );
  }

  // Developer Credentials
  async saveCredential(
    record: DeveloperCredentialRecord,
  ): Promise<DeveloperCredentialRecord> {
    const db = this.assertDb();
    validateDeveloperCredentialRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('developerCredentials')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getCredentialById(
    id: string,
  ): Promise<DeveloperCredentialRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidDeveloperId(id, 'credentialId');
    const snap = await db.collection('developerCredentials').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneDeveloper(snap.data() as DeveloperCredentialRecord);
  }

  async listCredentialsByApp(
    appId: string,
  ): Promise<DeveloperCredentialRecord[]> {
    const db = this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const snap = await db
      .collection('developerCredentials')
      .where('appId', '==', safeAppId)
      .get();
    return snap.docs.map((d) =>
      deepCloneDeveloper(d.data() as DeveloperCredentialRecord),
    );
  }

  // OAuth Authorization Codes
  async saveOAuthAuthorization(
    record: OAuthAuthorizationCodeRecord,
  ): Promise<OAuthAuthorizationCodeRecord> {
    const db = this.assertDb();
    validateOAuthAuthorizationRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('oauthAuthorizations')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getOAuthAuthorizationByCodeHash(
    codeHash: string,
  ): Promise<OAuthAuthorizationCodeRecord | null> {
    const db = this.assertDb();
    const trimmed = typeof codeHash === 'string' ? codeHash.trim() : '';
    const snap = await db
      .collection('oauthAuthorizations')
      .where('codeHash', '==', trimmed)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneDeveloper(doc.data() as OAuthAuthorizationCodeRecord);
  }

  // Access Tokens
  async saveAccessToken(
    record: DeveloperAccessTokenRecord,
  ): Promise<DeveloperAccessTokenRecord> {
    const db = this.assertDb();
    validateDeveloperAccessTokenRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('developerAccessTokens')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getAccessTokenById(
    id: string,
  ): Promise<DeveloperAccessTokenRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidDeveloperId(id, 'tokenId');
    const snap = await db.collection('developerAccessTokens').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneDeveloper(snap.data() as DeveloperAccessTokenRecord);
  }

  async getAccessTokenByHash(
    tokenHash: string,
  ): Promise<DeveloperAccessTokenRecord | null> {
    const db = this.assertDb();
    const trimmed = typeof tokenHash === 'string' ? tokenHash.trim() : '';
    const snap = await db
      .collection('developerAccessTokens')
      .where('tokenHash', '==', trimmed)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneDeveloper(doc.data() as DeveloperAccessTokenRecord);
  }

  async listAccessTokensByApp(
    appId: string,
  ): Promise<DeveloperAccessTokenRecord[]> {
    const db = this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const snap = await db
      .collection('developerAccessTokens')
      .where('appId', '==', safeAppId)
      .get();
    return snap.docs.map((d) =>
      deepCloneDeveloper(d.data() as DeveloperAccessTokenRecord),
    );
  }

  // Webhooks
  async saveWebhookEndpoint(
    record: DeveloperWebhookEndpointRecord,
  ): Promise<DeveloperWebhookEndpointRecord> {
    const db = this.assertDb();
    validateWebhookEndpointRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('developerWebhooks')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getWebhookEndpointById(
    id: string,
  ): Promise<DeveloperWebhookEndpointRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidDeveloperId(id, 'endpointId');
    const snap = await db.collection('developerWebhooks').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneDeveloper(snap.data() as DeveloperWebhookEndpointRecord);
  }

  async listWebhookEndpointsByApp(
    appId: string,
  ): Promise<DeveloperWebhookEndpointRecord[]> {
    const db = this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const snap = await db
      .collection('developerWebhooks')
      .where('appId', '==', safeAppId)
      .get();
    return snap.docs.map((d) =>
      deepCloneDeveloper(d.data() as DeveloperWebhookEndpointRecord),
    );
  }

  // Webhook Deliveries
  async saveWebhookDelivery(
    record: WebhookDeliveryRecord,
  ): Promise<WebhookDeliveryRecord> {
    const db = this.assertDb();
    validateWebhookDeliveryRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('webhookDeliveries')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getWebhookDeliveryById(
    id: string,
  ): Promise<WebhookDeliveryRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidDeveloperId(id, 'deliveryId');
    const snap = await db.collection('webhookDeliveries').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneDeveloper(snap.data() as WebhookDeliveryRecord);
  }

  async listWebhookDeliveriesByApp(
    appId: string,
  ): Promise<WebhookDeliveryRecord[]> {
    const db = this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const snap = await db
      .collection('webhookDeliveries')
      .where('appId', '==', safeAppId)
      .get();
    return snap.docs.map((d) =>
      deepCloneDeveloper(d.data() as WebhookDeliveryRecord),
    );
  }

  // Idempotency Keys
  async saveIdempotencyRecord(
    record: ApiIdempotencyRecord,
  ): Promise<ApiIdempotencyRecord> {
    const db = this.assertDb();
    validateIdempotencyRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('apiIdempotencyKeys')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getIdempotencyRecord(
    appId: string,
    routeKey: string,
    idempotencyKey: string,
  ): Promise<ApiIdempotencyRecord | null> {
    const db = this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const snap = await db
      .collection('apiIdempotencyKeys')
      .where('appId', '==', safeAppId)
      .where('routeKey', '==', routeKey.trim())
      .where('idempotencyKey', '==', idempotencyKey.trim())
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneDeveloper(doc.data() as ApiIdempotencyRecord);
  }

  // Usage Meters
  async saveUsageMeter(
    record: DeveloperUsageMeterRecord,
  ): Promise<DeveloperUsageMeterRecord> {
    const db = this.assertDb();
    validateUsageMeterRecord(record);
    const cloned = deepCloneDeveloper(record);
    await db
      .collection('developerUsageMeters')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneDeveloper(cloned);
  }

  async getUsageMeterByAppAndPeriod(
    appId: string,
    periodKey: string,
  ): Promise<DeveloperUsageMeterRecord | null> {
    const db = this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const snap = await db
      .collection('developerUsageMeters')
      .where('appId', '==', safeAppId)
      .where('periodKey', '==', periodKey.trim())
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneDeveloper(doc.data() as DeveloperUsageMeterRecord);
  }

  async listUsageMetersByApp(
    appId: string,
  ): Promise<DeveloperUsageMeterRecord[]> {
    const db = this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const snap = await db
      .collection('developerUsageMeters')
      .where('appId', '==', safeAppId)
      .get();
    return snap.docs.map((d) =>
      deepCloneDeveloper(d.data() as DeveloperUsageMeterRecord),
    );
  }

  async incrementRateLimitWindow(
    appId: string,
    windowKey: string,
  ): Promise<number> {
    this.assertDb();
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const key = `${safeAppId}::${windowKey}`;
    const next = (this.localRateLimitFallback.get(key) ?? 0) + 1;
    this.localRateLimitFallback.set(key, next);
    return next;
  }
}
