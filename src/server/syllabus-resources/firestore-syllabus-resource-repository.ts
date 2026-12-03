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
  SyllabusResourceRepositoryError,
  assertValidSyllabusResourceId,
  normalizeVerificationStatus,
  type CreateLearningResourceInput,
  type CreateSyllabusInput,
  type CreateSyllabusVersionInput,
  type LearningResource,
  type ResourceFilter,
  type ResourceKind,
  type ResourceSyllabusMapping,
  type ResourceVisibility,
  type SubjectNode,
  type SyllabusFilter,
  type SyllabusRecord,
  type SyllabusResourceRepository,
  type SyllabusSourceKind,
  type SyllabusVerificationStatus,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

const VALID_SOURCE_KINDS = new Set<SyllabusSourceKind>([
  'personal',
  'community',
  'official_preset',
  'institution',
  'imported',
]);

const VALID_VERIFICATION_STATUSES = new Set<SyllabusVerificationStatus>([
  'draft',
  'ai_generated_unverified',
  'imported_unverified',
  'user_reviewed',
  'community_reviewed',
  'officially_verified',
]);

const VALID_RESOURCE_KINDS = new Set<ResourceKind>([
  'book_reference',
  'document',
  'article',
  'video',
  'question_bank_ref',
  'test_ref',
  'guide',
]);

const VALID_RESOURCE_VISIBILITIES = new Set<ResourceVisibility>([
  'private',
  'public_free',
  'public_paid',
  'unlisted',
  'invite_only',
  'institution_restricted',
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

function normalizeSyllabus(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): SyllabusRecord | null {
  const title = asNonEmptyString(data.title, '');
  if (!title) return null;

  const sourceKind: SyllabusSourceKind =
    typeof data.sourceKind === 'string' && VALID_SOURCE_KINDS.has(data.sourceKind as SyllabusSourceKind)
      ? (data.sourceKind as SyllabusSourceKind)
      : 'personal';

  const verificationStatus: SyllabusVerificationStatus =
    typeof data.verificationStatus === 'string' &&
    VALID_VERIFICATION_STATUSES.has(data.verificationStatus as SyllabusVerificationStatus)
      ? (data.verificationStatus as SyllabusVerificationStatus)
      : 'draft';

  const workspaceScope =
    data.workspaceScope === 'institution' || data.workspaceScope === 'public'
      ? data.workspaceScope
      : 'personal';

  const subjects: SubjectNode[] = Array.isArray(data.subjects)
    ? (data.subjects.filter(isRecord) as unknown as SubjectNode[])
    : [];

  return {
    id,
    schemaVersion: 1,
    ownerUserId: asNullableString(data.ownerUserId),
    tenantId: asNullableString(data.tenantId),
    workspaceScope,
    title,
    versionLabel: asNonEmptyString(data.versionLabel, '1.0'),
    issuerAuthority: asNullableString(data.issuerAuthority),
    sourceKind,
    sourceReference: asNullableString(data.sourceReference),
    applicableYear: asNullableString(data.applicableYear),
    verificationStatus,
    lastVerifiedAt: asNullableString(data.lastVerifiedAt),
    licenceNote: asNullableString(data.licenceNote),
    subjects,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeResource(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): LearningResource | null {
  const title = asNonEmptyString(data.title, '');
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  if (!title || !ownerUserId) return null;

  const resourceKind: ResourceKind =
    typeof data.resourceKind === 'string' && VALID_RESOURCE_KINDS.has(data.resourceKind as ResourceKind)
      ? (data.resourceKind as ResourceKind)
      : 'document';

  const visibility: ResourceVisibility =
    typeof data.visibility === 'string' &&
    VALID_RESOURCE_VISIBILITIES.has(data.visibility as ResourceVisibility)
      ? (data.visibility as ResourceVisibility)
      : 'private';

  const workspaceScope =
    data.workspaceScope === 'institution' || data.workspaceScope === 'public'
      ? data.workspaceScope
      : 'personal';

  const syllabusMappings: ResourceSyllabusMapping[] = Array.isArray(data.syllabusMappings)
    ? (data.syllabusMappings.filter(isRecord) as unknown as ResourceSyllabusMapping[])
    : [];

  return {
    id,
    schemaVersion: 1,
    ownerUserId,
    tenantId: asNullableString(data.tenantId),
    workspaceScope,
    title,
    resourceKind,
    visibility,
    summary: asNonEmptyString(data.summary, ''),
    sourceUrlOrRef: asNullableString(data.sourceUrlOrRef),
    editionOrVersion: asNullableString(data.editionOrVersion),
    provenanceNote: asNonEmptyString(data.provenanceNote, 'User created'),
    licenceNote: asNullableString(data.licenceNote),
    syllabusMappings,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestoreSyllabusResourceRepository implements SyllabusResourceRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new SyllabusResourceRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Syllabus and resource persistence is not configured.',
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

  async getSyllabusById(id: string): Promise<SyllabusRecord | null> {
    const safeId = assertValidSyllabusResourceId(id, 'syllabusId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('syllabuses').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeSyllabus(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'SYLLABUS_STORAGE_ERROR',
        `Failed to retrieve syllabus "${safeId}".`,
      );
    }
  }

  async createSyllabus(input: CreateSyllabusInput): Promise<SyllabusRecord> {
    const trimmedTitle = input.title?.trim();
    if (!trimmedTitle) {
      throw new SyllabusResourceRepositoryError(
        'INVALID_SYLLABUS_INPUT',
        'Syllabus title is required.',
      );
    }

    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();
    const docRef = input.id
      ? db.collection('syllabuses').doc(assertValidSyllabusResourceId(input.id, 'id'))
      : db.collection('syllabuses').doc();

    const verificationStatus = normalizeVerificationStatus({
      requestedStatus: input.verificationStatus,
      isAiGenerated: input.isAiGenerated,
      isImported: input.isImported,
      hasOfficialEvidence: input.hasOfficialEvidence,
    });

    const record: SyllabusRecord = {
      id: docRef.id,
      schemaVersion: 1,
      ownerUserId: input.ownerUserId ?? null,
      tenantId: input.tenantId ?? null,
      workspaceScope: input.workspaceScope ?? 'personal',
      title: trimmedTitle,
      versionLabel: input.versionLabel?.trim() || '1.0',
      issuerAuthority: input.issuerAuthority?.trim() ?? null,
      sourceKind: input.sourceKind ?? 'personal',
      sourceReference: input.sourceReference?.trim() ?? null,
      applicableYear: input.applicableYear?.trim() ?? null,
      verificationStatus,
      lastVerifiedAt: input.lastVerifiedAt ?? (verificationStatus === 'officially_verified' ? nowIso : null),
      licenceNote: input.licenceNote?.trim() ?? null,
      subjects: input.subjects ? JSON.parse(JSON.stringify(input.subjects)) : [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await docRef.set(record);
      return { ...record };
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'SYLLABUS_STORAGE_ERROR',
        `Failed to create syllabus "${docRef.id}".`,
      );
    }
  }

  async createSyllabusVersion(
    existingSyllabusId: string,
    input: CreateSyllabusVersionInput,
  ): Promise<SyllabusRecord> {
    const safeId = assertValidSyllabusResourceId(existingSyllabusId, 'existingSyllabusId');
    const existing = await this.getSyllabusById(safeId);

    if (!existing) {
      throw new SyllabusResourceRepositoryError(
        'SYLLABUS_NOT_FOUND',
        `Syllabus with ID "${safeId}" not found.`,
      );
    }

    const trimmedVersion = input.newVersionLabel?.trim();
    if (!trimmedVersion) {
      throw new SyllabusResourceRepositoryError(
        'INVALID_SYLLABUS_INPUT',
        'New version label is required.',
      );
    }

    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();
    const docRef = db.collection('syllabuses').doc();

    const verificationStatus = normalizeVerificationStatus({
      requestedStatus: input.verificationStatus ?? existing.verificationStatus,
      hasOfficialEvidence: input.hasOfficialEvidence,
    });

    const newRecord: SyllabusRecord = {
      id: docRef.id,
      schemaVersion: 1,
      ownerUserId: existing.ownerUserId,
      tenantId: existing.tenantId,
      workspaceScope: existing.workspaceScope,
      title: input.title?.trim() || existing.title,
      versionLabel: trimmedVersion,
      issuerAuthority: input.issuerAuthority !== undefined ? input.issuerAuthority?.trim() ?? null : existing.issuerAuthority,
      sourceKind: existing.sourceKind,
      sourceReference: input.sourceReference !== undefined ? input.sourceReference?.trim() ?? null : existing.sourceReference,
      applicableYear: input.applicableYear !== undefined ? input.applicableYear?.trim() ?? null : existing.applicableYear,
      verificationStatus,
      lastVerifiedAt: verificationStatus === 'officially_verified' ? nowIso : existing.lastVerifiedAt,
      licenceNote: input.licenceNote !== undefined ? input.licenceNote?.trim() ?? null : existing.licenceNote,
      subjects: input.subjects ? JSON.parse(JSON.stringify(input.subjects)) : JSON.parse(JSON.stringify(existing.subjects)),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await docRef.set(newRecord);
      return { ...newRecord };
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'SYLLABUS_STORAGE_ERROR',
        `Failed to create syllabus version for "${safeId}".`,
      );
    }
  }

  async listSyllabuses(filter?: SyllabusFilter): Promise<SyllabusRecord[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db.collection('syllabuses');

      if (filter?.ownerUserId !== undefined) {
        query = query.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.tenantId !== undefined) {
        query = query.where('tenantId', '==', filter.tenantId);
      }
      if (filter?.workspaceScope !== undefined) {
        query = query.where('workspaceScope', '==', filter.workspaceScope);
      }
      if (filter?.sourceKind !== undefined) {
        query = query.where('sourceKind', '==', filter.sourceKind);
      }

      const snapshot = await query.get();
      const results: SyllabusRecord[] = [];

      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeSyllabus(doc.id, data, nowIso);
          if (item) results.push(item);
        }
      }

      return results;
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'SYLLABUS_STORAGE_ERROR',
        'Failed to query syllabuses.',
      );
    }
  }

  async getResourceById(id: string): Promise<LearningResource | null> {
    const safeId = assertValidSyllabusResourceId(id, 'resourceId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('resources').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeResource(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'RESOURCE_STORAGE_ERROR',
        `Failed to retrieve resource "${safeId}".`,
      );
    }
  }

  async createResource(input: CreateLearningResourceInput): Promise<LearningResource> {
    const trimmedTitle = input.title?.trim();
    if (!trimmedTitle) {
      throw new SyllabusResourceRepositoryError(
        'INVALID_RESOURCE_INPUT',
        'Resource title is required.',
      );
    }

    const trimmedOwner = input.ownerUserId?.trim();
    if (!trimmedOwner) {
      throw new SyllabusResourceRepositoryError(
        'INVALID_RESOURCE_INPUT',
        'Resource ownerUserId is required.',
      );
    }

    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();
    const docRef = input.id
      ? db.collection('resources').doc(assertValidSyllabusResourceId(input.id, 'id'))
      : db.collection('resources').doc();

    const record: LearningResource = {
      id: docRef.id,
      schemaVersion: 1,
      ownerUserId: trimmedOwner,
      tenantId: input.tenantId ?? null,
      workspaceScope: input.workspaceScope ?? 'personal',
      title: trimmedTitle,
      resourceKind: input.resourceKind,
      visibility: input.visibility,
      summary: input.summary?.trim() || '',
      sourceUrlOrRef: input.sourceUrlOrRef?.trim() ?? null,
      editionOrVersion: input.editionOrVersion?.trim() ?? null,
      provenanceNote: input.provenanceNote?.trim() || 'User created',
      licenceNote: input.licenceNote?.trim() ?? null,
      syllabusMappings: input.syllabusMappings ? JSON.parse(JSON.stringify(input.syllabusMappings)) : [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await docRef.set(record);
      return { ...record };
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'RESOURCE_STORAGE_ERROR',
        `Failed to create resource "${docRef.id}".`,
      );
    }
  }

  async addResourceMapping(
    resourceId: string,
    mapping: ResourceSyllabusMapping,
  ): Promise<LearningResource> {
    const safeId = assertValidSyllabusResourceId(resourceId, 'resourceId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('resources').doc(safeId);

    try {
      const doc = await docRef.get();
      if (!doc.exists) {
        throw new SyllabusResourceRepositoryError(
          'RESOURCE_NOT_FOUND',
          `Resource with ID "${safeId}" not found.`,
        );
      }

      const data = doc.data();
      const nowIso = new Date().toISOString();
      const existing = isRecord(data) ? normalizeResource(doc.id, data, nowIso) : null;
      if (!existing) {
        throw new SyllabusResourceRepositoryError(
          'RESOURCE_NOT_FOUND',
          `Resource with ID "${safeId}" is invalid.`,
        );
      }

      const duplicate = existing.syllabusMappings.some(
        (m) =>
          m.syllabusId === mapping.syllabusId &&
          m.subjectId === mapping.subjectId &&
          m.unitId === mapping.unitId &&
          m.topicId === mapping.topicId &&
          m.subtopicId === mapping.subtopicId,
      );

      if (!duplicate) {
        const updatedMappings = [...existing.syllabusMappings, { ...mapping }];
        await docRef.update({
          syllabusMappings: updatedMappings,
          updatedAt: nowIso,
        });
        return {
          ...existing,
          syllabusMappings: updatedMappings,
          updatedAt: nowIso,
        };
      }

      return { ...existing };
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'RESOURCE_STORAGE_ERROR',
        `Failed to update mapping on resource "${safeId}".`,
      );
    }
  }

  async listResources(filter?: ResourceFilter): Promise<LearningResource[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db.collection('resources');

      if (filter?.ownerUserId !== undefined) {
        query = query.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.tenantId !== undefined) {
        query = query.where('tenantId', '==', filter.tenantId);
      }
      if (filter?.workspaceScope !== undefined) {
        query = query.where('workspaceScope', '==', filter.workspaceScope);
      }
      if (filter?.resourceKind !== undefined) {
        query = query.where('resourceKind', '==', filter.resourceKind);
      }
      if (filter?.visibility !== undefined) {
        query = query.where('visibility', '==', filter.visibility);
      }

      const snapshot = await query.get();
      const results: LearningResource[] = [];

      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeResource(doc.id, data, nowIso);
          if (item) {
            if (filter?.topicId) {
              const hasTopic = item.syllabusMappings.some((m) => m.topicId === filter.topicId);
              if (!hasTopic) continue;
            }
            if (filter?.syllabusId) {
              const hasSyllabus = item.syllabusMappings.some((m) => m.syllabusId === filter.syllabusId);
              if (!hasSyllabus) continue;
            }
            results.push(item);
          }
        }
      }

      return results;
    } catch (error) {
      if (error instanceof SyllabusResourceRepositoryError) throw error;
      throw new SyllabusResourceRepositoryError(
        'RESOURCE_STORAGE_ERROR',
        'Failed to query resources.',
      );
    }
  }
}
