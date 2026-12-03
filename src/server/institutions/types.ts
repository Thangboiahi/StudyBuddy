import 'server-only';

export type InstitutionRole =
  | 'institution_admin'
  | 'teacher'
  | 'evaluator'
  | 'student'
  | 'guardian_observer';

export type InstitutionMembershipStatus =
  | 'active'
  | 'invited'
  | 'suspended'
  | 'left';

export interface InstitutionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly status: 'active' | 'archived';
  readonly createdByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InstitutionMembershipRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly userId: string;
  readonly roles: InstitutionRole[];
  readonly status: InstitutionMembershipStatus;
  readonly invitedByUserId: string | null;
  readonly joinedAt: string | null;
  readonly leftAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type CohortStructureKind = 'class' | 'course' | 'batch' | 'group';

export interface InstitutionCohortRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly kind: CohortStructureKind;
  readonly name: string;
  readonly code: string;
  readonly description: string;
  readonly academicTerm: string;
  readonly teacherUserIds: string[];
  readonly studentUserIds: string[];
  readonly status: 'active' | 'archived';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type AssignmentReferenceKind =
  | 'test'
  | 'practice'
  | 'study_plan'
  | 'topic'
  | 'document'
  | 'live_class'
  | 'external_resource'
  | 'custom_task';

export type AssignmentCompletionMethod =
  | 'test_attempt'
  | 'pdf_upload_ref'
  | 'written_response'
  | 'project_link'
  | 'attendance'
  | 'practice_set'
  | 'other';

export type AssignmentStatus = 'draft' | 'distributed' | 'closed' | 'archived';

export interface AssignmentDistributionTarget {
  readonly scope: 'cohort' | 'selected_learners';
  readonly cohortIds: string[];
  readonly learnerUserIds: string[];
}

export interface AcademicAssignmentRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly cohortId: string | null;
  readonly assignedByUserId: string;
  readonly evaluatorUserIds: string[];
  readonly title: string;
  readonly instructions: string;
  readonly referenceKind: AssignmentReferenceKind;
  readonly referenceResourceId: string | null;
  readonly externalResourceUrl: string | null;
  readonly permittedCompletionMethods: AssignmentCompletionMethod[];
  readonly dueAt: string | null;
  readonly lateSubmissionAllowed: boolean;
  readonly maxPoints: number | null;
  readonly distributionTarget: AssignmentDistributionTarget;
  readonly status: AssignmentStatus;
  readonly distributedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type AssignmentSubmissionStatus =
  | 'not_started'
  | 'in_progress'
  | 'submitted'
  | 'evaluated'
  | 'returned';

export interface AssignmentSubmissionHistoryEntry {
  readonly action: 'created' | 'updated' | 'submitted' | 'evaluated' | 'returned';
  readonly actorUserId: string;
  readonly timestamp: string;
  readonly note?: string;
}

export interface AssignmentSubmissionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly learnerUserId: string;
  readonly completionMethod: AssignmentCompletionMethod;
  readonly linkedAttemptId: string | null;
  readonly writtenResponse: string | null;
  readonly artifactRef: string | null;
  readonly status: AssignmentSubmissionStatus;
  readonly submittedAt: string | null;
  readonly evaluatorUserId: string | null;
  readonly awardedPoints: number | null;
  readonly evaluatorFeedback: string | null;
  readonly evaluatedAt: string | null;
  readonly history: AssignmentSubmissionHistoryEntry[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type InstitutionalDistributionResourceKind =
  | 'notice'
  | 'syllabus_ref'
  | 'resource_ref'
  | 'schedule_notice';

export interface InstitutionalDistributionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly publishedByUserId: string;
  readonly title: string;
  readonly body: string;
  readonly resourceKind: InstitutionalDistributionResourceKind;
  readonly referenceResourceId: string | null;
  readonly target: AssignmentDistributionTarget;
  readonly publishedAt: string;
  readonly createdAt: string;
}

export type PersonalShareConsentScope =
  | 'topic_mastery_summary'
  | 'study_plan_progress'
  | 'practice_summary';

export interface PersonalShareConsentRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly learnerUserId: string;
  readonly scope: PersonalShareConsentScope;
  readonly status: 'active' | 'revoked';
  readonly grantedAt: string;
  readonly revokedAt: string | null;
  readonly updatedAt: string;
}

export interface TeacherAuthorisedReportSubmissionRow {
  readonly submissionId: string;
  readonly learnerUserId: string;
  readonly completionMethod: AssignmentCompletionMethod;
  readonly status: AssignmentSubmissionStatus;
  readonly submittedAt: string | null;
  readonly awardedPoints: number | null;
  readonly evaluatedAt: string | null;
  readonly consentedScopes: PersonalShareConsentScope[];
}

export interface TeacherAuthorisedReportView {
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly assignmentTitle: string;
  readonly targetedLearnerCount: number;
  readonly submittedCount: number;
  readonly evaluatedCount: number;
  readonly submissions: Array<TeacherAuthorisedReportSubmissionRow>;
  readonly personalDataBoundaryNote: string;
}

// --- Service Inputs ---

export interface CreateInstitutionWorkspaceInput {
  readonly name: string;
  readonly slug: string;
  readonly description?: string;
  readonly createdByUserId: string;
}

export interface ManageInstitutionMembershipInput {
  readonly institutionId: string;
  readonly actorUserId: string;
  readonly targetUserId: string;
  readonly roles: readonly InstitutionRole[];
  readonly status?: InstitutionMembershipStatus;
}

export interface LeaveInstitutionWorkspaceInput {
  readonly institutionId: string;
  readonly userId: string;
}

export interface CreateInstitutionCohortInput {
  readonly institutionId: string;
  readonly actorUserId: string;
  readonly kind: CohortStructureKind;
  readonly name: string;
  readonly code: string;
  readonly description?: string;
  readonly academicTerm: string;
  readonly teacherUserIds?: readonly string[];
  readonly studentUserIds?: readonly string[];
}

export interface UpdateCohortRosterInput {
  readonly institutionId: string;
  readonly cohortId: string;
  readonly actorUserId: string;
  readonly name?: string;
  readonly description?: string;
  readonly academicTerm?: string;
  readonly teacherUserIds?: readonly string[];
  readonly studentUserIds?: readonly string[];
  readonly status?: 'active' | 'archived';
}

export interface CreateAcademicAssignmentInput {
  readonly institutionId: string;
  readonly actorUserId: string;
  readonly cohortId?: string | null;
  readonly evaluatorUserIds?: readonly string[];
  readonly title: string;
  readonly instructions: string;
  readonly referenceKind: AssignmentReferenceKind;
  readonly referenceResourceId?: string | null;
  readonly externalResourceUrl?: string | null;
  readonly permittedCompletionMethods: readonly AssignmentCompletionMethod[];
  readonly dueAt?: string | null;
  readonly lateSubmissionAllowed?: boolean;
  readonly maxPoints?: number | null;
  readonly distributionTarget?: AssignmentDistributionTarget;
}

export interface DistributeAcademicAssignmentInput {
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly actorUserId: string;
  readonly distributionTarget: AssignmentDistributionTarget;
  readonly cohortId?: string | null;
}

export interface SubmitAssignmentResponseInput {
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly learnerUserId: string;
  readonly completionMethod: AssignmentCompletionMethod;
  readonly linkedAttemptId?: string | null;
  readonly writtenResponse?: string | null;
  readonly artifactRef?: string | null;
  readonly note?: string;
  readonly now?: Date;
}

export interface EvaluateAssignmentSubmissionInput {
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly submissionId: string;
  readonly evaluatorUserId: string;
  readonly awardedPoints: number | null;
  readonly evaluatorFeedback?: string | null;
  readonly status?: 'evaluated' | 'returned';
}

export interface PublishSelectiveDistributionInput {
  readonly institutionId: string;
  readonly publishedByUserId: string;
  readonly title: string;
  readonly body: string;
  readonly resourceKind: InstitutionalDistributionResourceKind;
  readonly referenceResourceId?: string | null;
  readonly target: AssignmentDistributionTarget;
}

export interface GrantPersonalShareConsentInput {
  readonly institutionId: string;
  readonly learnerUserId: string;
  readonly scope: PersonalShareConsentScope;
}

export interface RevokePersonalShareConsentInput {
  readonly institutionId: string;
  readonly learnerUserId: string;
  readonly scope: PersonalShareConsentScope;
}

export interface GetTeacherAuthorisedReportInput {
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly actorUserId: string;
}

// --- Validation Constants & Helpers ---

export const VALID_INSTITUTION_ROLES = new Set<InstitutionRole>([
  'institution_admin',
  'teacher',
  'evaluator',
  'student',
  'guardian_observer',
]);

export const VALID_INSTITUTION_MEMBERSHIP_STATUSES =
  new Set<InstitutionMembershipStatus>(['active', 'invited', 'suspended', 'left']);

export const VALID_COHORT_KINDS = new Set<CohortStructureKind>([
  'class',
  'course',
  'batch',
  'group',
]);

export const VALID_ASSIGNMENT_REFERENCE_KINDS = new Set<AssignmentReferenceKind>([
  'test',
  'practice',
  'study_plan',
  'topic',
  'document',
  'live_class',
  'external_resource',
  'custom_task',
]);

export const VALID_ASSIGNMENT_COMPLETION_METHODS =
  new Set<AssignmentCompletionMethod>([
    'test_attempt',
    'pdf_upload_ref',
    'written_response',
    'project_link',
    'attendance',
    'practice_set',
    'other',
  ]);

export const VALID_ASSIGNMENT_STATUSES = new Set<AssignmentStatus>([
  'draft',
  'distributed',
  'closed',
  'archived',
]);

export const VALID_SUBMISSION_STATUSES = new Set<AssignmentSubmissionStatus>([
  'not_started',
  'in_progress',
  'submitted',
  'evaluated',
  'returned',
]);

export const VALID_DISTRIBUTION_RESOURCE_KINDS =
  new Set<InstitutionalDistributionResourceKind>([
    'notice',
    'syllabus_ref',
    'resource_ref',
    'schedule_notice',
  ]);

export const VALID_PERSONAL_SHARE_CONSENT_SCOPES =
  new Set<PersonalShareConsentScope>([
    'topic_mastery_summary',
    'study_plan_progress',
    'practice_summary',
  ]);

export const INSTITUTION_SLUG_PATTERN = /^[a-z0-9][a-z0-9-_]{1,62}[a-z0-9]$/;

export type InstitutionErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'PERSISTENCE_NOT_CONFIGURED';

export class InstitutionRepositoryError extends Error {
  readonly code: InstitutionErrorCode;

  constructor(code: InstitutionErrorCode, message: string) {
    super(message);
    this.name = 'InstitutionRepositoryError';
    this.code = code;
  }
}

export function assertValidInstitutionId(value: string, label = 'identifier'): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new InstitutionRepositoryError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

export function normalizeInstitutionSlug(slug: string): string {
  const normalized = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  if (!INSTITUTION_SLUG_PATTERN.test(normalized)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Institution slug must be 3-64 lowercase alphanumeric characters (hyphens/underscores allowed internally).',
    );
  }
  return normalized;
}

export function assertValidIsoTimestamp(value: string, label = 'timestamp'): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) {
    throw new InstitutionRepositoryError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

// --- Repository Port ---

export interface InstitutionRepository {
  readonly providerName: string;
  isConfigured(): boolean;

  // Institutions
  saveInstitution(record: InstitutionRecord): Promise<InstitutionRecord>;
  getInstitutionById(id: string): Promise<InstitutionRecord | null>;
  getInstitutionBySlug(slug: string): Promise<InstitutionRecord | null>;

  // Memberships
  saveMembership(
    record: InstitutionMembershipRecord,
  ): Promise<InstitutionMembershipRecord>;
  getMembershipByInstitutionAndUser(
    institutionId: string,
    userId: string,
  ): Promise<InstitutionMembershipRecord | null>;
  listMembershipsByUser(userId: string): Promise<InstitutionMembershipRecord[]>;
  listMembershipsByInstitution(
    institutionId: string,
  ): Promise<InstitutionMembershipRecord[]>;

  // Cohorts
  saveCohort(record: InstitutionCohortRecord): Promise<InstitutionCohortRecord>;
  getCohortById(id: string): Promise<InstitutionCohortRecord | null>;
  listCohortsByInstitution(
    institutionId: string,
  ): Promise<InstitutionCohortRecord[]>;

  // Assignments
  saveAssignment(
    record: AcademicAssignmentRecord,
  ): Promise<AcademicAssignmentRecord>;
  getAssignmentById(id: string): Promise<AcademicAssignmentRecord | null>;
  listAssignmentsByInstitution(
    institutionId: string,
  ): Promise<AcademicAssignmentRecord[]>;

  // Submissions
  saveSubmission(
    record: AssignmentSubmissionRecord,
  ): Promise<AssignmentSubmissionRecord>;
  getSubmissionById(id: string): Promise<AssignmentSubmissionRecord | null>;
  getSubmissionByAssignmentAndLearner(
    assignmentId: string,
    learnerUserId: string,
  ): Promise<AssignmentSubmissionRecord | null>;
  listSubmissionsByAssignment(
    assignmentId: string,
  ): Promise<AssignmentSubmissionRecord[]>;

  // Distributions
  saveDistribution(
    record: InstitutionalDistributionRecord,
  ): Promise<InstitutionalDistributionRecord>;
  listDistributionsByInstitution(
    institutionId: string,
  ): Promise<InstitutionalDistributionRecord[]>;

  // Consents
  saveConsent(
    record: PersonalShareConsentRecord,
  ): Promise<PersonalShareConsentRecord>;
  getConsentByInstitutionLearnerScope(
    institutionId: string,
    learnerUserId: string,
    scope: PersonalShareConsentScope,
  ): Promise<PersonalShareConsentRecord | null>;
  listConsentsByLearner(
    learnerUserId: string,
    institutionId?: string,
  ): Promise<PersonalShareConsentRecord[]>;
  listConsentsByInstitution(
    institutionId: string,
  ): Promise<PersonalShareConsentRecord[]>;
}
