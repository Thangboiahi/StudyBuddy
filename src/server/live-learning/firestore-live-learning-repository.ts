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
  deepCloneLive,
  validateLiveAttachmentRecord,
  validateLiveAttendanceRecord,
  validateLiveRecordingRecord,
  validateLiveSessionRecord,
} from './memory-live-learning-repository';
import {
  LiveLearningError,
  assertValidLiveLearningId,
  type LiveAttendanceRecord,
  type LiveLearningRepository,
  type LiveRecordingRecord,
  type LiveSessionAttachmentRecord,
  type LiveSessionRecord,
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
 * - `liveSessions/{sessionId}`
 * - `liveSessionAttendance/{attendanceId}`
 * - `liveSessionRecordings/{recordingId}`
 * - `liveSessionAttachments/{attachmentId}`
 */
export class FirestoreLiveLearningRepository implements LiveLearningRepository {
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
      throw new LiveLearningError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore live learning persistence is not configured.',
      );
    }
    return this.db;
  }

  async saveSession(record: LiveSessionRecord): Promise<LiveSessionRecord> {
    const db = this.assertDb();
    validateLiveSessionRecord(record);
    const cloned = deepCloneLive(record);
    await db
      .collection('liveSessions')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneLive(cloned);
  }

  async getSessionById(sessionId: string): Promise<LiveSessionRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidLiveLearningId(sessionId, 'sessionId');
    const snap = await db.collection('liveSessions').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneLive(snap.data() as LiveSessionRecord);
  }

  async listAllSessions(): Promise<LiveSessionRecord[]> {
    const db = this.assertDb();
    const snap = await db.collection('liveSessions').get();
    return snap.docs
      .map((d) => deepCloneLive(d.data() as LiveSessionRecord))
      .sort((a, b) => a.scheduledStartAt.localeCompare(b.scheduledStartAt));
  }

  async listSessionsByInstitution(
    institutionId: string,
  ): Promise<LiveSessionRecord[]> {
    const db = this.assertDb();
    const safeInstId = assertValidLiveLearningId(
      institutionId,
      'institutionId',
    );
    const snap = await db
      .collection('liveSessions')
      .where('institutionId', '==', safeInstId)
      .get();
    return snap.docs
      .map((d) => deepCloneLive(d.data() as LiveSessionRecord))
      .sort((a, b) => a.scheduledStartAt.localeCompare(b.scheduledStartAt));
  }

  async saveAttendance(
    record: LiveAttendanceRecord,
  ): Promise<LiveAttendanceRecord> {
    const db = this.assertDb();
    validateLiveAttendanceRecord(record);
    const cloned = deepCloneLive(record);
    await db
      .collection('liveSessionAttendance')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneLive(cloned);
  }

  async getAttendanceBySessionAndLearner(
    sessionId: string,
    learnerUserId: string,
  ): Promise<LiveAttendanceRecord | null> {
    const db = this.assertDb();
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    const safeLearnerId = assertValidLiveLearningId(
      learnerUserId,
      'learnerUserId',
    );
    const snap = await db
      .collection('liveSessionAttendance')
      .where('sessionId', '==', safeSessionId)
      .where('learnerUserId', '==', safeLearnerId)
      .limit(1)
      .get();
    const first = snap.docs[0];
    if (!first) return null;
    return deepCloneLive(first.data() as LiveAttendanceRecord);
  }

  async listAttendanceBySession(
    sessionId: string,
  ): Promise<LiveAttendanceRecord[]> {
    const db = this.assertDb();
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    const snap = await db
      .collection('liveSessionAttendance')
      .where('sessionId', '==', safeSessionId)
      .get();
    return snap.docs
      .map((d) => deepCloneLive(d.data() as LiveAttendanceRecord))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveRecording(
    record: LiveRecordingRecord,
  ): Promise<LiveRecordingRecord> {
    const db = this.assertDb();
    validateLiveRecordingRecord(record);
    const cloned = deepCloneLive(record);
    await db
      .collection('liveSessionRecordings')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneLive(cloned);
  }

  async getRecordingById(
    recordingId: string,
  ): Promise<LiveRecordingRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidLiveLearningId(recordingId, 'recordingId');
    const snap = await db.collection('liveSessionRecordings').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneLive(snap.data() as LiveRecordingRecord);
  }

  async listRecordingsBySession(
    sessionId: string,
  ): Promise<LiveRecordingRecord[]> {
    const db = this.assertDb();
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    const snap = await db
      .collection('liveSessionRecordings')
      .where('sessionId', '==', safeSessionId)
      .get();
    return snap.docs
      .map((d) => deepCloneLive(d.data() as LiveRecordingRecord))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }

  async saveAttachment(
    record: LiveSessionAttachmentRecord,
  ): Promise<LiveSessionAttachmentRecord> {
    const db = this.assertDb();
    validateLiveAttachmentRecord(record);
    const cloned = deepCloneLive(record);
    await db
      .collection('liveSessionAttachments')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneLive(cloned);
  }

  async listAttachmentsBySession(
    sessionId: string,
  ): Promise<LiveSessionAttachmentRecord[]> {
    const db = this.assertDb();
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    const snap = await db
      .collection('liveSessionAttachments')
      .where('sessionId', '==', safeSessionId)
      .get();
    return snap.docs
      .map((d) => deepCloneLive(d.data() as LiveSessionAttachmentRecord))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
}
