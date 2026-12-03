import 'server-only';
import {
  InstitutionRepositoryError,
  VALID_ASSIGNMENT_COMPLETION_METHODS,
  VALID_ASSIGNMENT_REFERENCE_KINDS,
  VALID_ASSIGNMENT_STATUSES,
  VALID_COHORT_KINDS,
  VALID_DISTRIBUTION_RESOURCE_KINDS,
  VALID_INSTITUTION_MEMBERSHIP_STATUSES,
  VALID_INSTITUTION_ROLES,
  VALID_PERSONAL_SHARE_CONSENT_SCOPES,
  VALID_SUBMISSION_STATUSES,
  assertValidInstitutionId,
  assertValidIsoTimestamp,
  normalizeInstitutionSlug,
  type AcademicAssignmentRecord,
  type AssignmentDistributionTarget,
  type AssignmentSubmissionRecord,
  type InstitutionCohortRecord,
  type InstitutionMembershipRecord,
  type InstitutionRecord,
  type InstitutionRepository,
  type InstitutionalDistributionRecord,
  type PersonalShareConsentRecord,
  type PersonalShareConsentScope,
} from './types';

export function deepCloneInstitution<T>(value: T): T {
  return structuredClone(value);
}

function validateDistributionTarget(target: AssignmentDistributionTarget): void {
  if (
    !target ||
    (target.scope !== 'cohort' && target.scope !== 'selected_learners')
  ) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'distributionTarget.scope must be "cohort" or "selected_learners".',
    );
  }
  for (const cohortId of target.cohortIds) {
    assertValidInstitutionId(cohortId, 'cohortId');
  }
  for (const learnerId of target.learnerUserIds) {
    assertValidInstitutionId(learnerId, 'learnerUserId');
  }
}

export function validateInstitutionRecord(record: InstitutionRecord): void {
  assertValidInstitutionId(record.id, 'institutionId');
  assertValidInstitutionId(record.createdByUserId, 'createdByUserId');
  normalizeInstitutionSlug(record.slug);
  const name = record.name?.trim() ?? '';
  if (name.length === 0 || name.length > 160) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Institution name must be between 1 and 160 characters.',
    );
  }
  if ((record.description?.length ?? 0) > 2000) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Institution description cannot exceed 2000 characters.',
    );
  }
  if (record.status !== 'active' && record.status !== 'archived') {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid institution status.',
    );
  }
  assertValidIsoTimestamp(record.createdAt, 'createdAt');
  assertValidIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateMembershipRecord(
  record: InstitutionMembershipRecord,
): void {
  assertValidInstitutionId(record.id, 'membershipId');
  assertValidInstitutionId(record.institutionId, 'institutionId');
  assertValidInstitutionId(record.userId, 'userId');
  if (!Array.isArray(record.roles) || record.roles.length === 0) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Membership must specify at least one institution role.',
    );
  }
  for (const role of record.roles) {
    if (!VALID_INSTITUTION_ROLES.has(role)) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        `Invalid institution role: "${String(role)}".`,
      );
    }
  }
  if (!VALID_INSTITUTION_MEMBERSHIP_STATUSES.has(record.status)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid institution membership status.',
    );
  }
  if (record.invitedByUserId !== null) {
    assertValidInstitutionId(record.invitedByUserId, 'invitedByUserId');
  }
  if (record.joinedAt !== null) {
    assertValidIsoTimestamp(record.joinedAt, 'joinedAt');
  }
  if (record.leftAt !== null) {
    assertValidIsoTimestamp(record.leftAt, 'leftAt');
  }
  assertValidIsoTimestamp(record.createdAt, 'createdAt');
  assertValidIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateCohortRecord(record: InstitutionCohortRecord): void {
  assertValidInstitutionId(record.id, 'cohortId');
  assertValidInstitutionId(record.institutionId, 'institutionId');
  if (!VALID_COHORT_KINDS.has(record.kind)) {
    throw new InstitutionRepositoryError('VALIDATION_ERROR', 'Invalid cohort kind.');
  }
  const name = record.name?.trim() ?? '';
  if (name.length === 0 || name.length > 160) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Cohort name must be between 1 and 160 characters.',
    );
  }
  const code = record.code?.trim() ?? '';
  if (code.length === 0 || code.length > 48) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Cohort code must be between 1 and 48 characters.',
    );
  }
  const term = record.academicTerm?.trim() ?? '';
  if (term.length === 0 || term.length > 80) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Academic term must be between 1 and 80 characters.',
    );
  }
  for (const teacherId of record.teacherUserIds) {
    assertValidInstitutionId(teacherId, 'teacherUserId');
  }
  for (const studentId of record.studentUserIds) {
    assertValidInstitutionId(studentId, 'studentUserId');
  }
  if (record.status !== 'active' && record.status !== 'archived') {
    throw new InstitutionRepositoryError('VALIDATION_ERROR', 'Invalid cohort status.');
  }
  assertValidIsoTimestamp(record.createdAt, 'createdAt');
  assertValidIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateAssignmentRecord(
  record: AcademicAssignmentRecord,
): void {
  assertValidInstitutionId(record.id, 'assignmentId');
  assertValidInstitutionId(record.institutionId, 'institutionId');
  if (record.cohortId !== null) {
    assertValidInstitutionId(record.cohortId, 'cohortId');
  }
  assertValidInstitutionId(record.assignedByUserId, 'assignedByUserId');
  for (const evaluatorId of record.evaluatorUserIds) {
    assertValidInstitutionId(evaluatorId, 'evaluatorUserId');
  }
  const title = record.title?.trim() ?? '';
  if (title.length === 0 || title.length > 200) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Assignment title must be between 1 and 200 characters.',
    );
  }
  if ((record.instructions?.length ?? 0) > 8000) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Assignment instructions cannot exceed 8000 characters.',
    );
  }
  if (!VALID_ASSIGNMENT_REFERENCE_KINDS.has(record.referenceKind)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid assignment referenceKind.',
    );
  }
  if (record.referenceResourceId !== null) {
    assertValidInstitutionId(record.referenceResourceId, 'referenceResourceId');
  }
  if (
    !Array.isArray(record.permittedCompletionMethods) ||
    record.permittedCompletionMethods.length === 0
  ) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Assignment must permit at least one completion method.',
    );
  }
  for (const method of record.permittedCompletionMethods) {
    if (!VALID_ASSIGNMENT_COMPLETION_METHODS.has(method)) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        `Invalid completion method: "${String(method)}".`,
      );
    }
  }
  if (record.dueAt !== null) {
    assertValidIsoTimestamp(record.dueAt, 'dueAt');
  }
  if (
    record.maxPoints !== null &&
    (typeof record.maxPoints !== 'number' ||
      !Number.isFinite(record.maxPoints) ||
      record.maxPoints < 0)
  ) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'maxPoints must be null or a non-negative finite number.',
    );
  }
  validateDistributionTarget(record.distributionTarget);
  if (!VALID_ASSIGNMENT_STATUSES.has(record.status)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid assignment status.',
    );
  }
  if (record.distributedAt !== null) {
    assertValidIsoTimestamp(record.distributedAt, 'distributedAt');
  }
  assertValidIsoTimestamp(record.createdAt, 'createdAt');
  assertValidIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateSubmissionRecord(
  record: AssignmentSubmissionRecord,
): void {
  assertValidInstitutionId(record.id, 'submissionId');
  assertValidInstitutionId(record.institutionId, 'institutionId');
  assertValidInstitutionId(record.assignmentId, 'assignmentId');
  assertValidInstitutionId(record.learnerUserId, 'learnerUserId');
  if (!VALID_ASSIGNMENT_COMPLETION_METHODS.has(record.completionMethod)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid submission completionMethod.',
    );
  }
  if (record.linkedAttemptId !== null) {
    assertValidInstitutionId(record.linkedAttemptId, 'linkedAttemptId');
  }
  if (!VALID_SUBMISSION_STATUSES.has(record.status)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid submission status.',
    );
  }
  if (record.submittedAt !== null) {
    assertValidIsoTimestamp(record.submittedAt, 'submittedAt');
  }
  if (record.evaluatorUserId !== null) {
    assertValidInstitutionId(record.evaluatorUserId, 'evaluatorUserId');
  }
  if (
    record.awardedPoints !== null &&
    (typeof record.awardedPoints !== 'number' ||
      !Number.isFinite(record.awardedPoints) ||
      record.awardedPoints < 0)
  ) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'awardedPoints must be null or a non-negative finite number.',
    );
  }
  if (record.evaluatedAt !== null) {
    assertValidIsoTimestamp(record.evaluatedAt, 'evaluatedAt');
  }
  assertValidIsoTimestamp(record.createdAt, 'createdAt');
  assertValidIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateDistributionRecord(
  record: InstitutionalDistributionRecord,
): void {
  assertValidInstitutionId(record.id, 'distributionId');
  assertValidInstitutionId(record.institutionId, 'institutionId');
  assertValidInstitutionId(record.publishedByUserId, 'publishedByUserId');
  const title = record.title?.trim() ?? '';
  if (title.length === 0 || title.length > 200) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Distribution title must be between 1 and 200 characters.',
    );
  }
  if (!VALID_DISTRIBUTION_RESOURCE_KINDS.has(record.resourceKind)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid distribution resourceKind.',
    );
  }
  if (record.referenceResourceId !== null) {
    assertValidInstitutionId(record.referenceResourceId, 'referenceResourceId');
  }
  validateDistributionTarget(record.target);
  assertValidIsoTimestamp(record.publishedAt, 'publishedAt');
  assertValidIsoTimestamp(record.createdAt, 'createdAt');
}

export function validateConsentRecord(record: PersonalShareConsentRecord): void {
  assertValidInstitutionId(record.id, 'consentId');
  assertValidInstitutionId(record.institutionId, 'institutionId');
  assertValidInstitutionId(record.learnerUserId, 'learnerUserId');
  if (!VALID_PERSONAL_SHARE_CONSENT_SCOPES.has(record.scope)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid personal share consent scope.',
    );
  }
  if (record.status !== 'active' && record.status !== 'revoked') {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid personal share consent status.',
    );
  }
  assertValidIsoTimestamp(record.grantedAt, 'grantedAt');
  if (record.revokedAt !== null) {
    assertValidIsoTimestamp(record.revokedAt, 'revokedAt');
  }
  assertValidIsoTimestamp(record.updatedAt, 'updatedAt');
}

export class MemoryInstitutionRepository implements InstitutionRepository {
  readonly providerName = 'memory';

  private readonly institutions = new Map<string, InstitutionRecord>();
  private readonly institutionIdBySlug = new Map<string, string>();
  private readonly memberships = new Map<string, InstitutionMembershipRecord>();
  private readonly membershipIdByInstUser = new Map<string, string>();
  private readonly cohorts = new Map<string, InstitutionCohortRecord>();
  private readonly assignments = new Map<string, AcademicAssignmentRecord>();
  private readonly submissions = new Map<string, AssignmentSubmissionRecord>();
  private readonly submissionIdByAssignLearner = new Map<string, string>();
  private readonly distributions = new Map<
    string,
    InstitutionalDistributionRecord
  >();
  private readonly consents = new Map<string, PersonalShareConsentRecord>();
  private readonly consentIdByInstLearnerScope = new Map<string, string>();

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.institutions.clear();
    this.institutionIdBySlug.clear();
    this.memberships.clear();
    this.membershipIdByInstUser.clear();
    this.cohorts.clear();
    this.assignments.clear();
    this.submissions.clear();
    this.submissionIdByAssignLearner.clear();
    this.distributions.clear();
    this.consents.clear();
    this.consentIdByInstLearnerScope.clear();
  }

  async saveInstitution(
    record: InstitutionRecord,
  ): Promise<InstitutionRecord> {
    validateInstitutionRecord(record);
    const normalizedSlug = normalizeInstitutionSlug(record.slug);
    const existingSlugOwner = this.institutionIdBySlug.get(normalizedSlug);
    if (existingSlugOwner && existingSlugOwner !== record.id) {
      throw new InstitutionRepositoryError(
        'CONFLICT',
        `Institution slug "${normalizedSlug}" is already taken.`,
      );
    }

    const cloned = deepCloneInstitution({
      ...record,
      slug: normalizedSlug,
    });
    const prev = this.institutions.get(cloned.id);
    if (prev && prev.slug !== cloned.slug) {
      this.institutionIdBySlug.delete(prev.slug);
    }
    this.institutions.set(cloned.id, cloned);
    this.institutionIdBySlug.set(normalizedSlug, cloned.id);
    return deepCloneInstitution(cloned);
  }

  async getInstitutionById(id: string): Promise<InstitutionRecord | null> {
    const safeId = assertValidInstitutionId(id, 'institutionId');
    const found = this.institutions.get(safeId);
    return found ? deepCloneInstitution(found) : null;
  }

  async getInstitutionBySlug(slug: string): Promise<InstitutionRecord | null> {
    const normalized = normalizeInstitutionSlug(slug);
    const id = this.institutionIdBySlug.get(normalized);
    if (!id) return null;
    const found = this.institutions.get(id);
    return found ? deepCloneInstitution(found) : null;
  }

  async saveMembership(
    record: InstitutionMembershipRecord,
  ): Promise<InstitutionMembershipRecord> {
    validateMembershipRecord(record);
    const key = `${record.institutionId}::${record.userId}`;
    const existingId = this.membershipIdByInstUser.get(key);
    if (existingId && existingId !== record.id) {
      throw new InstitutionRepositoryError(
        'CONFLICT',
        `Membership already exists for user "${record.userId}" in institution "${record.institutionId}".`,
      );
    }
    const cloned = deepCloneInstitution(record);
    this.memberships.set(cloned.id, cloned);
    this.membershipIdByInstUser.set(key, cloned.id);
    return deepCloneInstitution(cloned);
  }

  async getMembershipByInstitutionAndUser(
    institutionId: string,
    userId: string,
  ): Promise<InstitutionMembershipRecord | null> {
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const safeUserId = assertValidInstitutionId(userId, 'userId');
    const id = this.membershipIdByInstUser.get(`${safeInstId}::${safeUserId}`);
    if (!id) return null;
    const found = this.memberships.get(id);
    return found ? deepCloneInstitution(found) : null;
  }

  async listMembershipsByUser(
    userId: string,
  ): Promise<InstitutionMembershipRecord[]> {
    const safeUserId = assertValidInstitutionId(userId, 'userId');
    const results: InstitutionMembershipRecord[] = [];
    for (const item of this.memberships.values()) {
      if (item.userId === safeUserId) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }

  async listMembershipsByInstitution(
    institutionId: string,
  ): Promise<InstitutionMembershipRecord[]> {
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const results: InstitutionMembershipRecord[] = [];
    for (const item of this.memberships.values()) {
      if (item.institutionId === safeInstId) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }

  async saveCohort(
    record: InstitutionCohortRecord,
  ): Promise<InstitutionCohortRecord> {
    validateCohortRecord(record);
    const cloned = deepCloneInstitution(record);
    this.cohorts.set(cloned.id, cloned);
    return deepCloneInstitution(cloned);
  }

  async getCohortById(id: string): Promise<InstitutionCohortRecord | null> {
    const safeId = assertValidInstitutionId(id, 'cohortId');
    const found = this.cohorts.get(safeId);
    return found ? deepCloneInstitution(found) : null;
  }

  async listCohortsByInstitution(
    institutionId: string,
  ): Promise<InstitutionCohortRecord[]> {
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const results: InstitutionCohortRecord[] = [];
    for (const item of this.cohorts.values()) {
      if (item.institutionId === safeInstId) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }

  async saveAssignment(
    record: AcademicAssignmentRecord,
  ): Promise<AcademicAssignmentRecord> {
    validateAssignmentRecord(record);
    const cloned = deepCloneInstitution(record);
    this.assignments.set(cloned.id, cloned);
    return deepCloneInstitution(cloned);
  }

  async getAssignmentById(
    id: string,
  ): Promise<AcademicAssignmentRecord | null> {
    const safeId = assertValidInstitutionId(id, 'assignmentId');
    const found = this.assignments.get(safeId);
    return found ? deepCloneInstitution(found) : null;
  }

  async listAssignmentsByInstitution(
    institutionId: string,
  ): Promise<AcademicAssignmentRecord[]> {
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const results: AcademicAssignmentRecord[] = [];
    for (const item of this.assignments.values()) {
      if (item.institutionId === safeInstId) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }

  async saveSubmission(
    record: AssignmentSubmissionRecord,
  ): Promise<AssignmentSubmissionRecord> {
    validateSubmissionRecord(record);
    const key = `${record.assignmentId}::${record.learnerUserId}`;
    const existingId = this.submissionIdByAssignLearner.get(key);
    if (existingId && existingId !== record.id) {
      throw new InstitutionRepositoryError(
        'CONFLICT',
        `Submission already exists for learner "${record.learnerUserId}" on assignment "${record.assignmentId}".`,
      );
    }
    const cloned = deepCloneInstitution(record);
    this.submissions.set(cloned.id, cloned);
    this.submissionIdByAssignLearner.set(key, cloned.id);
    return deepCloneInstitution(cloned);
  }

  async getSubmissionById(
    id: string,
  ): Promise<AssignmentSubmissionRecord | null> {
    const safeId = assertValidInstitutionId(id, 'submissionId');
    const found = this.submissions.get(safeId);
    return found ? deepCloneInstitution(found) : null;
  }

  async getSubmissionByAssignmentAndLearner(
    assignmentId: string,
    learnerUserId: string,
  ): Promise<AssignmentSubmissionRecord | null> {
    const safeAssignId = assertValidInstitutionId(assignmentId, 'assignmentId');
    const safeLearnerId = assertValidInstitutionId(
      learnerUserId,
      'learnerUserId',
    );
    const id = this.submissionIdByAssignLearner.get(
      `${safeAssignId}::${safeLearnerId}`,
    );
    if (!id) return null;
    const found = this.submissions.get(id);
    return found ? deepCloneInstitution(found) : null;
  }

  async listSubmissionsByAssignment(
    assignmentId: string,
  ): Promise<AssignmentSubmissionRecord[]> {
    const safeAssignId = assertValidInstitutionId(assignmentId, 'assignmentId');
    const results: AssignmentSubmissionRecord[] = [];
    for (const item of this.submissions.values()) {
      if (item.assignmentId === safeAssignId) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }

  async saveDistribution(
    record: InstitutionalDistributionRecord,
  ): Promise<InstitutionalDistributionRecord> {
    validateDistributionRecord(record);
    const cloned = deepCloneInstitution(record);
    this.distributions.set(cloned.id, cloned);
    return deepCloneInstitution(cloned);
  }

  async listDistributionsByInstitution(
    institutionId: string,
  ): Promise<InstitutionalDistributionRecord[]> {
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const results: InstitutionalDistributionRecord[] = [];
    for (const item of this.distributions.values()) {
      if (item.institutionId === safeInstId) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }

  async saveConsent(
    record: PersonalShareConsentRecord,
  ): Promise<PersonalShareConsentRecord> {
    validateConsentRecord(record);
    const key = `${record.institutionId}::${record.learnerUserId}::${record.scope}`;
    const existingId = this.consentIdByInstLearnerScope.get(key);
    if (existingId && existingId !== record.id) {
      throw new InstitutionRepositoryError(
        'CONFLICT',
        `Consent already exists for scope "${record.scope}" on learner "${record.learnerUserId}".`,
      );
    }
    const cloned = deepCloneInstitution(record);
    this.consents.set(cloned.id, cloned);
    this.consentIdByInstLearnerScope.set(key, cloned.id);
    return deepCloneInstitution(cloned);
  }

  async getConsentByInstitutionLearnerScope(
    institutionId: string,
    learnerUserId: string,
    scope: PersonalShareConsentScope,
  ): Promise<PersonalShareConsentRecord | null> {
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const safeLearnerId = assertValidInstitutionId(
      learnerUserId,
      'learnerUserId',
    );
    const id = this.consentIdByInstLearnerScope.get(
      `${safeInstId}::${safeLearnerId}::${scope}`,
    );
    if (!id) return null;
    const found = this.consents.get(id);
    return found ? deepCloneInstitution(found) : null;
  }

  async listConsentsByLearner(
    learnerUserId: string,
    institutionId?: string,
  ): Promise<PersonalShareConsentRecord[]> {
    const safeLearnerId = assertValidInstitutionId(
      learnerUserId,
      'learnerUserId',
    );
    const safeInstId =
      institutionId !== undefined
        ? assertValidInstitutionId(institutionId, 'institutionId')
        : null;
    const results: PersonalShareConsentRecord[] = [];
    for (const item of this.consents.values()) {
      if (
        item.learnerUserId === safeLearnerId &&
        (safeInstId === null || item.institutionId === safeInstId)
      ) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }

  async listConsentsByInstitution(
    institutionId: string,
  ): Promise<PersonalShareConsentRecord[]> {
    const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
    const results: PersonalShareConsentRecord[] = [];
    for (const item of this.consents.values()) {
      if (item.institutionId === safeInstId) {
        results.push(deepCloneInstitution(item));
      }
    }
    return results;
  }
}
