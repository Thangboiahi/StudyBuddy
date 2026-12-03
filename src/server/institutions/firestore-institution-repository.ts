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
  deepCloneInstitution,
  validateAssignmentRecord,
  validateCohortRecord,
  validateConsentRecord,
  validateDistributionRecord,
  validateInstitutionRecord,
  validateMembershipRecord,
  validateSubmissionRecord,
} from './memory-institution-repository';
import {
  InstitutionRepositoryError,
  assertValidInstitutionId,
  normalizeInstitutionSlug,
  type AcademicAssignmentRecord,
  type AssignmentSubmissionRecord,
  type InstitutionCohortRecord,
  type InstitutionMembershipRecord,
  type InstitutionRecord,
  type InstitutionRepository,
  type InstitutionalDistributionRecord,
  type PersonalShareConsentRecord,
  type PersonalShareConsentScope,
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

export class FirestoreInstitutionRepository implements InstitutionRepository {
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
      throw new InstitutionRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Firestore institution persistence is not configured.',
      );
    }
    return this.db;
  }

  // Institutions
  async saveInstitution(
    record: InstitutionRecord,
  ): Promise<InstitutionRecord> {
    const db = this.assertDb();
    validateInstitutionRecord(record);
    const cloned = deepCloneInstitution({
      ...record,
      slug: normalizeInstitutionSlug(record.slug),
    });
    const existingSlugSnap = await db
      .collection('institutions')
      .where('slug', '==', cloned.slug)
      .limit(2)
      .get();
    for (const doc of existingSlugSnap.docs) {
      if (doc.id !== cloned.id) {
        throw new InstitutionRepositoryError(
          'CONFLICT',
          `Institution slug "${cloned.slug}" is already taken.`,
        );
      }
    }
    await db
      .collection('institutions')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneInstitution(cloned);
  }

  async getInstitutionById(id: string): Promise<InstitutionRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidInstitutionId(id, 'institutionId');
    const snap = await db.collection('institutions').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneInstitution(snap.data() as InstitutionRecord);
  }

  async getInstitutionBySlug(slug: string): Promise<InstitutionRecord | null> {
    const db = this.assertDb();
    const normalized = normalizeInstitutionSlug(slug);
    const snap = await db
      .collection('institutions')
      .where('slug', '==', normalized)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneInstitution(doc.data() as InstitutionRecord);
  }

  // Memberships
  async saveMembership(
    record: InstitutionMembershipRecord,
  ): Promise<InstitutionMembershipRecord> {
    const db = this.assertDb();
    validateMembershipRecord(record);
    const cloned = deepCloneInstitution(record);
    await db
      .collection('institutionMemberships')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneInstitution(cloned);
  }

  async getMembershipByInstitutionAndUser(
    institutionId: string,
    userId: string,
  ): Promise<InstitutionMembershipRecord | null> {
    const db = this.assertDb();
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const safeUserId = assertValidInstitutionId(userId, 'userId');
    const snap = await db
      .collection('institutionMemberships')
      .where('institutionId', '==', safeInstId)
      .where('userId', '==', safeUserId)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneInstitution(doc.data() as InstitutionMembershipRecord);
  }

  async listMembershipsByUser(
    userId: string,
  ): Promise<InstitutionMembershipRecord[]> {
    const db = this.assertDb();
    const safeUserId = assertValidInstitutionId(userId, 'userId');
    const snap = await db
      .collection('institutionMemberships')
      .where('userId', '==', safeUserId)
      .get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as InstitutionMembershipRecord),
    );
  }

  async listMembershipsByInstitution(
    institutionId: string,
  ): Promise<InstitutionMembershipRecord[]> {
    const db = this.assertDb();
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const snap = await db
      .collection('institutionMemberships')
      .where('institutionId', '==', safeInstId)
      .get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as InstitutionMembershipRecord),
    );
  }

  // Cohorts
  async saveCohort(
    record: InstitutionCohortRecord,
  ): Promise<InstitutionCohortRecord> {
    const db = this.assertDb();
    validateCohortRecord(record);
    const cloned = deepCloneInstitution(record);
    await db
      .collection('institutionCohorts')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneInstitution(cloned);
  }

  async getCohortById(id: string): Promise<InstitutionCohortRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidInstitutionId(id, 'cohortId');
    const snap = await db.collection('institutionCohorts').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneInstitution(snap.data() as InstitutionCohortRecord);
  }

  async listCohortsByInstitution(
    institutionId: string,
  ): Promise<InstitutionCohortRecord[]> {
    const db = this.assertDb();
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const snap = await db
      .collection('institutionCohorts')
      .where('institutionId', '==', safeInstId)
      .get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as InstitutionCohortRecord),
    );
  }

  // Assignments
  async saveAssignment(
    record: AcademicAssignmentRecord,
  ): Promise<AcademicAssignmentRecord> {
    const db = this.assertDb();
    validateAssignmentRecord(record);
    const cloned = deepCloneInstitution(record);
    await db
      .collection('academicAssignments')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneInstitution(cloned);
  }

  async getAssignmentById(
    id: string,
  ): Promise<AcademicAssignmentRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidInstitutionId(id, 'assignmentId');
    const snap = await db.collection('academicAssignments').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneInstitution(snap.data() as AcademicAssignmentRecord);
  }

  async listAssignmentsByInstitution(
    institutionId: string,
  ): Promise<AcademicAssignmentRecord[]> {
    const db = this.assertDb();
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const snap = await db
      .collection('academicAssignments')
      .where('institutionId', '==', safeInstId)
      .get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as AcademicAssignmentRecord),
    );
  }

  // Submissions
  async saveSubmission(
    record: AssignmentSubmissionRecord,
  ): Promise<AssignmentSubmissionRecord> {
    const db = this.assertDb();
    validateSubmissionRecord(record);
    const cloned = deepCloneInstitution(record);
    await db
      .collection('assignmentSubmissions')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneInstitution(cloned);
  }

  async getSubmissionById(
    id: string,
  ): Promise<AssignmentSubmissionRecord | null> {
    const db = this.assertDb();
    const safeId = assertValidInstitutionId(id, 'submissionId');
    const snap = await db.collection('assignmentSubmissions').doc(safeId).get();
    if (!snap.exists) return null;
    return deepCloneInstitution(snap.data() as AssignmentSubmissionRecord);
  }

  async getSubmissionByAssignmentAndLearner(
    assignmentId: string,
    learnerUserId: string,
  ): Promise<AssignmentSubmissionRecord | null> {
    const db = this.assertDb();
    const safeAssignId = assertValidInstitutionId(assignmentId, 'assignmentId');
    const safeLearnerId = assertValidInstitutionId(
      learnerUserId,
      'learnerUserId',
    );
    const snap = await db
      .collection('assignmentSubmissions')
      .where('assignmentId', '==', safeAssignId)
      .where('learnerUserId', '==', safeLearnerId)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneInstitution(doc.data() as AssignmentSubmissionRecord);
  }

  async listSubmissionsByAssignment(
    assignmentId: string,
  ): Promise<AssignmentSubmissionRecord[]> {
    const db = this.assertDb();
    const safeAssignId = assertValidInstitutionId(assignmentId, 'assignmentId');
    const snap = await db
      .collection('assignmentSubmissions')
      .where('assignmentId', '==', safeAssignId)
      .get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as AssignmentSubmissionRecord),
    );
  }

  // Distributions
  async saveDistribution(
    record: InstitutionalDistributionRecord,
  ): Promise<InstitutionalDistributionRecord> {
    const db = this.assertDb();
    validateDistributionRecord(record);
    const cloned = deepCloneInstitution(record);
    await db
      .collection('institutionDistributions')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneInstitution(cloned);
  }

  async listDistributionsByInstitution(
    institutionId: string,
  ): Promise<InstitutionalDistributionRecord[]> {
    const db = this.assertDb();
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const snap = await db
      .collection('institutionDistributions')
      .where('institutionId', '==', safeInstId)
      .get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as InstitutionalDistributionRecord),
    );
  }

  // Consents
  async saveConsent(
    record: PersonalShareConsentRecord,
  ): Promise<PersonalShareConsentRecord> {
    const db = this.assertDb();
    validateConsentRecord(record);
    const cloned = deepCloneInstitution(record);
    await db
      .collection('learnerInstitutionConsents')
      .doc(cloned.id)
      .set(cloned, { merge: true });
    return deepCloneInstitution(cloned);
  }

  async getConsentByInstitutionLearnerScope(
    institutionId: string,
    learnerUserId: string,
    scope: PersonalShareConsentScope,
  ): Promise<PersonalShareConsentRecord | null> {
    const db = this.assertDb();
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const safeLearnerId = assertValidInstitutionId(
      learnerUserId,
      'learnerUserId',
    );
    const snap = await db
      .collection('learnerInstitutionConsents')
      .where('institutionId', '==', safeInstId)
      .where('learnerUserId', '==', safeLearnerId)
      .where('scope', '==', scope)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) return null;
    return deepCloneInstitution(doc.data() as PersonalShareConsentRecord);
  }

  async listConsentsByLearner(
    learnerUserId: string,
    institutionId?: string,
  ): Promise<PersonalShareConsentRecord[]> {
    const db = this.assertDb();
    const safeLearnerId = assertValidInstitutionId(
      learnerUserId,
      'learnerUserId',
    );
    let query = db
      .collection('learnerInstitutionConsents')
      .where('learnerUserId', '==', safeLearnerId);
    if (institutionId !== undefined) {
      const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
      query = query.where('institutionId', '==', safeInstId);
    }
    const snap = await query.get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as PersonalShareConsentRecord),
    );
  }

  async listConsentsByInstitution(
    institutionId: string,
  ): Promise<PersonalShareConsentRecord[]> {
    const db = this.assertDb();
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const snap = await db
      .collection('learnerInstitutionConsents')
      .where('institutionId', '==', safeInstId)
      .get();
    return snap.docs.map((d) =>
      deepCloneInstitution(d.data() as PersonalShareConsentRecord),
    );
  }
}
