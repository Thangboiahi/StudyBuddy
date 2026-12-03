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
  deepClonePlatformOps,
  validateDataLifecycleJobRecord,
  validateDataResidencyPolicyRecord,
  validateDrDrillRecord,
  validateFeatureFlagRecord,
  validatePlatformIncidentRecord,
  validateReleaseReadinessRecord,
  validateSloDefinitionRecord,
} from './memory-platform-ops-repository';
import {
  PlatformOpsError,
  assertValidPlatformOpsId,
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

/**
 * Lazy-env fail-closed Firestore repository targeting:
 * - `platformSloDefinitions/{sloId}`
 * - `platformFeatureFlags/{flagId}`
 * - `dataResidencyPolicies/{policyId}`
 * - `dataLifecycleJobs/{jobId}`
 * - `platformIncidents/{incidentId}`
 * - `drDrillRecords/{drillId}`
 * - `releaseReadinessEvaluations/{evaluationId}`
 */
export class FirestorePlatformOpsRepository implements PlatformOpsRepository {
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
      throw new PlatformOpsError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore platform operations persistence is not configured.',
      );
    }
    return this.db;
  }

  async saveSloDefinition(
    record: PlatformSloDefinitionRecord,
  ): Promise<PlatformSloDefinitionRecord> {
    const db = this.assertDb();
    validateSloDefinitionRecord(record);
    const cloned = deepClonePlatformOps(record);
    await db
      .collection('platformSloDefinitions')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepClonePlatformOps(cloned);
  }

  async getSloDefinitionBySubsystem(
    subsystem: PlatformSubsystem,
  ): Promise<PlatformSloDefinitionRecord | null> {
    const db = this.assertDb();
    const snap = await db
      .collection('platformSloDefinitions')
      .where('subsystem', '==', subsystem)
      .limit(1)
      .get();
    const first = snap.docs[0];
    if (!first) return null;
    return deepClonePlatformOps(first.data() as PlatformSloDefinitionRecord);
  }

  async listSloDefinitions(): Promise<PlatformSloDefinitionRecord[]> {
    const db = this.assertDb();
    const snap = await db.collection('platformSloDefinitions').get();
    return snap.docs
      .map((d) => deepClonePlatformOps(d.data() as PlatformSloDefinitionRecord))
      .sort((a, b) => a.subsystem.localeCompare(b.subsystem));
  }

  async saveFeatureFlag(record: FeatureFlagRecord): Promise<FeatureFlagRecord> {
    const db = this.assertDb();
    validateFeatureFlagRecord(record);
    const normalizedKey = normalizeFeatureFlagKey(record.key);
    const cloned: FeatureFlagRecord = {
      ...deepClonePlatformOps(record),
      key: normalizedKey,
    };
    await db
      .collection('platformFeatureFlags')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepClonePlatformOps(cloned);
  }

  async getFeatureFlagByKey(key: string): Promise<FeatureFlagRecord | null> {
    const db = this.assertDb();
    const normalizedKey = normalizeFeatureFlagKey(key);
    const snap = await db
      .collection('platformFeatureFlags')
      .where('key', '==', normalizedKey)
      .limit(1)
      .get();
    const first = snap.docs[0];
    if (!first) return null;
    return deepClonePlatformOps(first.data() as FeatureFlagRecord);
  }

  async listFeatureFlags(): Promise<FeatureFlagRecord[]> {
    const db = this.assertDb();
    const snap = await db.collection('platformFeatureFlags').get();
    return snap.docs
      .map((d) => deepClonePlatformOps(d.data() as FeatureFlagRecord))
      .sort((a, b) => a.key.localeCompare(b.key));
  }

  async saveDataResidencyPolicy(
    record: DataResidencyPolicyRecord,
  ): Promise<DataResidencyPolicyRecord> {
    const db = this.assertDb();
    validateDataResidencyPolicyRecord(record);
    const cloned = deepClonePlatformOps(record);
    await db
      .collection('dataResidencyPolicies')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepClonePlatformOps(cloned);
  }

  async getDataResidencyPolicy(
    scope: DataResidencyPolicyScope,
    institutionId: string | null,
  ): Promise<DataResidencyPolicyRecord | null> {
    const db = this.assertDb();
    const snap = await db
      .collection('dataResidencyPolicies')
      .where('scope', '==', scope)
      .where('institutionId', '==', institutionId)
      .limit(1)
      .get();
    const first = snap.docs[0];
    if (!first) return null;
    return deepClonePlatformOps(first.data() as DataResidencyPolicyRecord);
  }

  async listDataResidencyPolicies(): Promise<DataResidencyPolicyRecord[]> {
    const db = this.assertDb();
    const snap = await db.collection('dataResidencyPolicies').get();
    return snap.docs
      .map((d) => deepClonePlatformOps(d.data() as DataResidencyPolicyRecord))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async saveDataLifecycleJob(
    record: DataLifecycleJobRecord,
  ): Promise<DataLifecycleJobRecord> {
    const db = this.assertDb();
    validateDataLifecycleJobRecord(record);
    const cloned = deepClonePlatformOps(record);
    await db
      .collection('dataLifecycleJobs')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepClonePlatformOps(cloned);
  }

  async getDataLifecycleJobById(
    jobId: string,
  ): Promise<DataLifecycleJobRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidPlatformOpsId(jobId, 'jobId');
    const snap = await db.collection('dataLifecycleJobs').doc(safeId).get();
    if (!snap.exists) return null;
    return deepClonePlatformOps(snap.data() as DataLifecycleJobRecord);
  }

  async getDataLifecycleJobByIdempotencyKey(
    requestedByUserId: string,
    idempotencyKey: string,
  ): Promise<DataLifecycleJobRecord | null> {
    const db = this.assertDb();
    const safeUserId = assertValidPlatformOpsId(
      requestedByUserId,
      'requestedByUserId',
    );
    const safeIdemKey = assertValidPlatformOpsId(
      idempotencyKey,
      'idempotencyKey',
    );
    const snap = await db
      .collection('dataLifecycleJobs')
      .where('requestedByUserId', '==', safeUserId)
      .where('idempotencyKey', '==', safeIdemKey)
      .limit(1)
      .get();
    const first = snap.docs[0];
    if (!first) return null;
    return deepClonePlatformOps(first.data() as DataLifecycleJobRecord);
  }

  async listDataLifecycleJobs(): Promise<DataLifecycleJobRecord[]> {
    const db = this.assertDb();
    const snap = await db.collection('dataLifecycleJobs').get();
    return snap.docs
      .map((d) => deepClonePlatformOps(d.data() as DataLifecycleJobRecord))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveIncident(
    record: PlatformIncidentRecord,
  ): Promise<PlatformIncidentRecord> {
    const db = this.assertDb();
    validatePlatformIncidentRecord(record);
    const cloned = deepClonePlatformOps(record);
    await db
      .collection('platformIncidents')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepClonePlatformOps(cloned);
  }

  async getIncidentById(
    incidentId: string,
  ): Promise<PlatformIncidentRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidPlatformOpsId(incidentId, 'incidentId');
    const snap = await db.collection('platformIncidents').doc(safeId).get();
    if (!snap.exists) return null;
    return deepClonePlatformOps(snap.data() as PlatformIncidentRecord);
  }

  async listIncidents(): Promise<PlatformIncidentRecord[]> {
    const db = this.assertDb();
    const snap = await db.collection('platformIncidents').get();
    return snap.docs
      .map((d) => deepClonePlatformOps(d.data() as PlatformIncidentRecord))
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt));
  }

  async saveDrDrill(
    record: DisasterRecoveryDrillRecord,
  ): Promise<DisasterRecoveryDrillRecord> {
    const db = this.assertDb();
    validateDrDrillRecord(record);
    const cloned = deepClonePlatformOps(record);
    await db
      .collection('drDrillRecords')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepClonePlatformOps(cloned);
  }

  async listDrDrills(): Promise<DisasterRecoveryDrillRecord[]> {
    const db = this.assertDb();
    const snap = await db.collection('drDrillRecords').get();
    return snap.docs
      .map((d) => deepClonePlatformOps(d.data() as DisasterRecoveryDrillRecord))
      .sort((a, b) => b.conductedAt.localeCompare(a.conductedAt));
  }

  async saveReleaseReadinessEvaluation(
    record: ReleaseReadinessEvaluationRecord,
  ): Promise<ReleaseReadinessEvaluationRecord> {
    const db = this.assertDb();
    validateReleaseReadinessRecord(record);
    const cloned = deepClonePlatformOps(record);
    await db
      .collection('releaseReadinessEvaluations')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepClonePlatformOps(cloned);
  }

  async listReleaseReadinessEvaluations(): Promise<
    ReleaseReadinessEvaluationRecord[]
  > {
    const db = this.assertDb();
    const snap = await db.collection('releaseReadinessEvaluations').get();
    return snap.docs
      .map((d) =>
        deepClonePlatformOps(d.data() as ReleaseReadinessEvaluationRecord),
      )
      .sort((a, b) => b.evaluatedAt.localeCompare(a.evaluatedAt));
  }
}
