import 'server-only';
import {
  SyllabusResourceRepositoryError,
  assertValidSyllabusResourceId,
  normalizeVerificationStatus,
  type CreateLearningResourceInput,
  type CreateSyllabusInput,
  type CreateSyllabusVersionInput,
  type LearningResource,
  type ResourceFilter,
  type ResourceSyllabusMapping,
  type SyllabusFilter,
  type SyllabusRecord,
  type SyllabusResourceRepository,
} from './types';

export function buildStarterSyllabusSeed(): SyllabusRecord {
  const timestamp = '2026-11-28T00:00:00.000Z';
  return {
    id: 'syl-cs-core',
    schemaVersion: 1,
    ownerUserId: 'system',
    tenantId: null,
    workspaceScope: 'public',
    title: 'Computer Science & Algorithm Foundations',
    versionLabel: '2026.1',
    issuerAuthority: 'Study Buddy Academic Standards Board',
    sourceKind: 'official_preset',
    sourceReference: 'https://standards.studybuddy.dev/curricula/cs-foundations-2026',
    applicableYear: '2026',
    verificationStatus: 'officially_verified',
    lastVerifiedAt: timestamp,
    licenceNote: 'Creative Commons Attribution 4.0 International (CC BY 4.0)',
    subjects: [
      {
        id: 'subj-cs-dsa',
        code: 'CS-101',
        name: 'Data Structures and Algorithms',
        order: 1,
        units: [
          {
            id: 'unit-linear-structures',
            title: 'Linear Data Structures and Hashing',
            order: 1,
            topics: [
              {
                id: 'topic-hash-tables',
                title: 'Hash Tables and Collision Resolution',
                order: 1,
                subtopics: [
                  {
                    id: 'subtopic-chaining',
                    title: 'Separate Chaining and Load Factor',
                    order: 1,
                    objectives: [
                      {
                        id: 'obj-hash-calc',
                        code: 'CS-DSA-01',
                        title: 'Calculate load factors and evaluate worst-case lookup bounds',
                        summary: 'Understand O(1) average lookup vs O(n) degenerate behavior',
                      },
                    ],
                  },
                ],
                objectives: [
                  {
                    id: 'obj-hash-principles',
                    code: 'CS-DSA-00',
                    title: 'Formulate deterministic hash functions satisfying uniform distribution',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function buildStarterResourceSeed(): LearningResource {
  const timestamp = '2026-11-28T00:00:00.000Z';
  return {
    id: 'res-algo-reference',
    schemaVersion: 1,
    ownerUserId: 'system',
    tenantId: null,
    workspaceScope: 'public',
    title: 'Introduction to Algorithms (CLRS) — Chapter 11 Hash Tables',
    resourceKind: 'book_reference',
    visibility: 'public_free',
    summary: 'Definitive reference text for hash functions, open addressing, and universal hashing theorems.',
    sourceUrlOrRef: 'MIT Press ISBN 978-0262046305',
    editionOrVersion: '4th Edition',
    provenanceNote: 'Curated university textbook reference chapter',
    licenceNote: 'Referenced academic citation',
    syllabusMappings: [
      {
        syllabusId: 'syl-cs-core',
        subjectId: 'subj-cs-dsa',
        unitId: 'unit-linear-structures',
        topicId: 'topic-hash-tables',
        subtopicId: 'subtopic-chaining',
      },
    ],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export class MemorySyllabusResourceRepository implements SyllabusResourceRepository {
  readonly providerName = 'in-memory-syllabus-resource';

  private syllabuses: SyllabusRecord[] = [];
  private resources: LearningResource[] = [];
  private syllabusCounter = 100;
  private resourceCounter = 100;
  private versionCounter = 1;

  constructor(seedDefault = true) {
    if (seedDefault) {
      this.reset();
    }
  }

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.syllabuses = [buildStarterSyllabusSeed()];
    this.resources = [buildStarterResourceSeed()];
    this.syllabusCounter = 100;
    this.resourceCounter = 100;
    this.versionCounter = 1;
  }

  clear(): void {
    this.syllabuses = [];
    this.resources = [];
    this.syllabusCounter = 0;
    this.resourceCounter = 0;
    this.versionCounter = 0;
  }

  async getSyllabusById(id: string): Promise<SyllabusRecord | null> {
    const safeId = assertValidSyllabusResourceId(id, 'syllabusId');
    const match = this.syllabuses.find((s) => s.id === safeId);
    return match ? { ...match } : null;
  }

  async createSyllabus(input: CreateSyllabusInput): Promise<SyllabusRecord> {
    const trimmedTitle = input.title?.trim();
    if (!trimmedTitle) {
      throw new SyllabusResourceRepositoryError(
        'INVALID_SYLLABUS_INPUT',
        'Syllabus title is required.',
      );
    }

    const id = input.id ? assertValidSyllabusResourceId(input.id, 'id') : `syl-${++this.syllabusCounter}`;
    const nowIso = new Date().toISOString();

    const verificationStatus = normalizeVerificationStatus({
      requestedStatus: input.verificationStatus,
      isAiGenerated: input.isAiGenerated,
      isImported: input.isImported,
      hasOfficialEvidence: input.hasOfficialEvidence,
    });

    const record: SyllabusRecord = {
      id,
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

    this.syllabuses.push(record);
    return { ...record };
  }

  async createSyllabusVersion(
    existingSyllabusId: string,
    input: CreateSyllabusVersionInput,
  ): Promise<SyllabusRecord> {
    const safeId = assertValidSyllabusResourceId(existingSyllabusId, 'existingSyllabusId');
    const existing = this.syllabuses.find((s) => s.id === safeId);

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

    const nowIso = new Date().toISOString();
    const newId = `${existing.id}-v${++this.versionCounter}`;

    const verificationStatus = normalizeVerificationStatus({
      requestedStatus: input.verificationStatus ?? existing.verificationStatus,
      hasOfficialEvidence: input.hasOfficialEvidence,
    });

    const newRecord: SyllabusRecord = {
      id: newId,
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

    // Note: existing syllabus remains untouched in this.syllabuses, preserving prior version
    this.syllabuses.push(newRecord);
    return { ...newRecord };
  }

  async listSyllabuses(filter?: SyllabusFilter): Promise<SyllabusRecord[]> {
    return this.syllabuses
      .filter((s) => {
        if (filter?.ownerUserId !== undefined && s.ownerUserId !== filter.ownerUserId) {
          return false;
        }
        if (filter?.tenantId !== undefined && s.tenantId !== filter.tenantId) {
          return false;
        }
        if (filter?.workspaceScope !== undefined && s.workspaceScope !== filter.workspaceScope) {
          return false;
        }
        if (filter?.sourceKind !== undefined && s.sourceKind !== filter.sourceKind) {
          return false;
        }
        return true;
      })
      .map((s) => ({ ...s }));
  }

  async getResourceById(id: string): Promise<LearningResource | null> {
    const safeId = assertValidSyllabusResourceId(id, 'resourceId');
    const match = this.resources.find((r) => r.id === safeId);
    return match ? { ...match } : null;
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

    const id = input.id ? assertValidSyllabusResourceId(input.id, 'id') : `res-${++this.resourceCounter}`;
    const nowIso = new Date().toISOString();

    const record: LearningResource = {
      id,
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

    this.resources.push(record);
    return { ...record };
  }

  async addResourceMapping(
    resourceId: string,
    mapping: ResourceSyllabusMapping,
  ): Promise<LearningResource> {
    const safeId = assertValidSyllabusResourceId(resourceId, 'resourceId');
    const index = this.resources.findIndex((r) => r.id === safeId);

    if (index === -1) {
      throw new SyllabusResourceRepositoryError(
        'RESOURCE_NOT_FOUND',
        `Resource with ID "${safeId}" not found.`,
      );
    }

    const existing = this.resources[index]!;
    const duplicate = existing.syllabusMappings.some(
      (m) =>
        m.syllabusId === mapping.syllabusId &&
        m.subjectId === mapping.subjectId &&
        m.unitId === mapping.unitId &&
        m.topicId === mapping.topicId &&
        m.subtopicId === mapping.subtopicId,
    );

    if (!duplicate) {
      const nowIso = new Date().toISOString();
      const updated: LearningResource = {
        ...existing,
        syllabusMappings: [...existing.syllabusMappings, { ...mapping }],
        updatedAt: nowIso,
      };
      this.resources[index] = updated;
      return { ...updated };
    }

    return { ...existing };
  }

  async listResources(filter?: ResourceFilter): Promise<LearningResource[]> {
    return this.resources
      .filter((r) => {
        if (filter?.ownerUserId !== undefined && r.ownerUserId !== filter.ownerUserId) {
          return false;
        }
        if (filter?.tenantId !== undefined && r.tenantId !== filter.tenantId) {
          return false;
        }
        if (filter?.workspaceScope !== undefined && r.workspaceScope !== filter.workspaceScope) {
          return false;
        }
        if (filter?.resourceKind !== undefined && r.resourceKind !== filter.resourceKind) {
          return false;
        }
        if (filter?.visibility !== undefined && r.visibility !== filter.visibility) {
          return false;
        }
        if (filter?.topicId) {
          const hasTopic = r.syllabusMappings.some((m) => m.topicId === filter.topicId);
          if (!hasTopic) return false;
        }
        if (filter?.syllabusId) {
          const hasSyllabus = r.syllabusMappings.some((m) => m.syllabusId === filter.syllabusId);
          if (!hasSyllabus) return false;
        }
        return true;
      })
      .map((r) => ({ ...r }));
  }
}
