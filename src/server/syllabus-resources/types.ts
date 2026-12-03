import 'server-only';

export type SyllabusSourceKind =
  | 'personal'
  | 'community'
  | 'official_preset'
  | 'institution'
  | 'imported';

export type SyllabusVerificationStatus =
  | 'draft'
  | 'ai_generated_unverified'
  | 'imported_unverified'
  | 'user_reviewed'
  | 'community_reviewed'
  | 'officially_verified';

export type ResourceKind =
  | 'book_reference'
  | 'document'
  | 'article'
  | 'video'
  | 'question_bank_ref'
  | 'test_ref'
  | 'guide';

export type ResourceVisibility =
  | 'private'
  | 'public_free'
  | 'public_paid'
  | 'unlisted'
  | 'invite_only'
  | 'institution_restricted';

export interface LearningObjectiveNode {
  readonly id: string;
  readonly code?: string;
  readonly title: string;
  readonly summary?: string;
}

export interface SubtopicNode {
  readonly id: string;
  readonly title: string;
  readonly order: number;
  readonly objectives: LearningObjectiveNode[];
}

export interface TopicNode {
  readonly id: string;
  readonly title: string;
  readonly order: number;
  readonly subtopics: SubtopicNode[];
  readonly objectives: LearningObjectiveNode[];
}

export interface UnitNode {
  readonly id: string;
  readonly title: string;
  readonly order: number;
  readonly topics: TopicNode[];
}

export interface SubjectNode {
  readonly id: string;
  readonly code?: string;
  readonly name: string;
  readonly order: number;
  readonly units: UnitNode[];
}

export interface SyllabusRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string | null;
  readonly tenantId: string | null;
  readonly workspaceScope: 'personal' | 'institution' | 'public';
  readonly title: string;
  readonly versionLabel: string;
  readonly issuerAuthority: string | null;
  readonly sourceKind: SyllabusSourceKind;
  readonly sourceReference: string | null;
  readonly applicableYear: string | null;
  readonly verificationStatus: SyllabusVerificationStatus;
  readonly lastVerifiedAt: string | null;
  readonly licenceNote: string | null;
  readonly subjects: SubjectNode[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ResourceSyllabusMapping {
  readonly syllabusId: string;
  readonly subjectId?: string;
  readonly unitId?: string;
  readonly topicId?: string;
  readonly subtopicId?: string;
}

export interface LearningResource {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly workspaceScope: 'personal' | 'institution' | 'public';
  readonly title: string;
  readonly resourceKind: ResourceKind;
  readonly visibility: ResourceVisibility;
  readonly summary: string;
  readonly sourceUrlOrRef: string | null;
  readonly editionOrVersion: string | null;
  readonly provenanceNote: string;
  readonly licenceNote: string | null;
  readonly syllabusMappings: ResourceSyllabusMapping[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Normalizes and guards verification status per Master Blueprint §13.3 & Principle 15.
 * AI-generated or imported content must NEVER automatically receive 'officially_verified'
 * status without explicit official evidence (hasOfficialEvidence === true).
 */
export function normalizeVerificationStatus(input: {
  requestedStatus?: SyllabusVerificationStatus;
  isAiGenerated?: boolean;
  isImported?: boolean;
  hasOfficialEvidence?: boolean;
}): SyllabusVerificationStatus {
  const { requestedStatus, isAiGenerated, isImported, hasOfficialEvidence } = input;

  if (requestedStatus === 'officially_verified') {
    if (!hasOfficialEvidence) {
      if (isAiGenerated) {
        return 'ai_generated_unverified';
      }
      if (isImported) {
        return 'imported_unverified';
      }
      return 'draft';
    }
    return 'officially_verified';
  }

  if (requestedStatus) {
    return requestedStatus;
  }

  if (isAiGenerated) {
    return 'ai_generated_unverified';
  }

  if (isImported) {
    return 'imported_unverified';
  }

  return 'draft';
}

export type SyllabusResourceErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'SYLLABUS_NOT_FOUND'
  | 'RESOURCE_NOT_FOUND'
  | 'INVALID_SYLLABUS_INPUT'
  | 'INVALID_RESOURCE_INPUT'
  | 'SYLLABUS_STORAGE_ERROR'
  | 'RESOURCE_STORAGE_ERROR';

export class SyllabusResourceRepositoryError extends Error {
  constructor(
    public readonly code: SyllabusResourceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SyllabusResourceRepositoryError';
  }
}

export function assertValidSyllabusResourceId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new SyllabusResourceRepositoryError(
      'INVALID_SYLLABUS_INPUT',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

export interface CreateSyllabusInput {
  readonly id?: string;
  readonly title: string;
  readonly versionLabel?: string;
  readonly ownerUserId?: string | null;
  readonly tenantId?: string | null;
  readonly workspaceScope?: 'personal' | 'institution' | 'public';
  readonly issuerAuthority?: string | null;
  readonly sourceKind?: SyllabusSourceKind;
  readonly sourceReference?: string | null;
  readonly applicableYear?: string | null;
  readonly verificationStatus?: SyllabusVerificationStatus;
  readonly isAiGenerated?: boolean;
  readonly isImported?: boolean;
  readonly hasOfficialEvidence?: boolean;
  readonly lastVerifiedAt?: string | null;
  readonly licenceNote?: string | null;
  readonly subjects?: SubjectNode[];
}

export interface CreateSyllabusVersionInput {
  readonly newVersionLabel: string;
  readonly title?: string;
  readonly issuerAuthority?: string | null;
  readonly sourceReference?: string | null;
  readonly applicableYear?: string | null;
  readonly verificationStatus?: SyllabusVerificationStatus;
  readonly hasOfficialEvidence?: boolean;
  readonly licenceNote?: string | null;
  readonly subjects?: SubjectNode[];
  readonly changeSummary?: string;
}

export interface CreateLearningResourceInput {
  readonly id?: string;
  readonly ownerUserId: string;
  readonly title: string;
  readonly resourceKind: ResourceKind;
  readonly visibility: ResourceVisibility;
  readonly summary?: string;
  readonly tenantId?: string | null;
  readonly workspaceScope?: 'personal' | 'institution' | 'public';
  readonly sourceUrlOrRef?: string | null;
  readonly editionOrVersion?: string | null;
  readonly provenanceNote?: string;
  readonly licenceNote?: string | null;
  readonly syllabusMappings?: ResourceSyllabusMapping[];
}

export interface SyllabusFilter {
  readonly ownerUserId?: string | null;
  readonly tenantId?: string | null;
  readonly workspaceScope?: 'personal' | 'institution' | 'public';
  readonly sourceKind?: SyllabusSourceKind;
}

export interface ResourceFilter {
  readonly ownerUserId?: string;
  readonly tenantId?: string | null;
  readonly workspaceScope?: 'personal' | 'institution' | 'public';
  readonly topicId?: string;
  readonly syllabusId?: string;
  readonly resourceKind?: ResourceKind;
  readonly visibility?: ResourceVisibility;
}

export interface SyllabusResourceRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  getSyllabusById(id: string): Promise<SyllabusRecord | null>;
  createSyllabus(input: CreateSyllabusInput): Promise<SyllabusRecord>;
  createSyllabusVersion(
    existingSyllabusId: string,
    input: CreateSyllabusVersionInput,
  ): Promise<SyllabusRecord>;
  listSyllabuses(filter?: SyllabusFilter): Promise<SyllabusRecord[]>;
  getResourceById(id: string): Promise<LearningResource | null>;
  createResource(input: CreateLearningResourceInput): Promise<LearningResource>;
  addResourceMapping(
    resourceId: string,
    mapping: ResourceSyllabusMapping,
  ): Promise<LearningResource>;
  listResources(filter?: ResourceFilter): Promise<LearningResource[]>;
}
