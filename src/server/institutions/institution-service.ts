import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { randomUUID } from 'node:crypto';
import { AuditEventLogger } from '@/server/audit/audit-service';
import type { AuditEventType } from '@/server/audit/types';
import { FirestoreInstitutionRepository } from './firestore-institution-repository';
import {
  InstitutionRepositoryError,
  VALID_ASSIGNMENT_COMPLETION_METHODS,
  VALID_ASSIGNMENT_REFERENCE_KINDS,
  VALID_COHORT_KINDS,
  VALID_DISTRIBUTION_RESOURCE_KINDS,
  VALID_INSTITUTION_MEMBERSHIP_STATUSES,
  VALID_INSTITUTION_ROLES,
  VALID_PERSONAL_SHARE_CONSENT_SCOPES,
  assertValidInstitutionId,
  assertValidIsoTimestamp,
  normalizeInstitutionSlug,
  type AcademicAssignmentRecord,
  type AssignmentDistributionTarget,
  type AssignmentSubmissionHistoryEntry,
  type AssignmentSubmissionRecord,
  type CreateAcademicAssignmentInput,
  type CreateInstitutionCohortInput,
  type CreateInstitutionWorkspaceInput,
  type DistributeAcademicAssignmentInput,
  type EvaluateAssignmentSubmissionInput,
  type GetTeacherAuthorisedReportInput,
  type GrantPersonalShareConsentInput,
  type InstitutionCohortRecord,
  type InstitutionMembershipRecord,
  type InstitutionRecord,
  type InstitutionRepository,
  type InstitutionRole,
  type InstitutionalDistributionRecord,
  type LeaveInstitutionWorkspaceInput,
  type ManageInstitutionMembershipInput,
  type PersonalShareConsentRecord,
  type PersonalShareConsentScope,
  type PublishSelectiveDistributionInput,
  type RevokePersonalShareConsentInput,
  type SubmitAssignmentResponseInput,
  type TeacherAuthorisedReportSubmissionRow,
  type TeacherAuthorisedReportView,
  type UpdateCohortRosterInput,
} from './types';

export const defaultInstitutionRepository: InstitutionRepository =
  new FirestoreInstitutionRepository();

let testingInstitutionRepository: InstitutionRepository | null = null;

export function getActiveInstitutionRepository(): InstitutionRepository {
  if (testingInstitutionRepository) {
    return testingInstitutionRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().institutions;
  }
  return defaultInstitutionRepository;
}

export function setInstitutionRepositoryForTesting(
  repository: InstitutionRepository | null,
): void {
  testingInstitutionRepository = repository;
}

const PERSONAL_DATA_BOUNDARY_NOTE =
  'Teacher and institutional reports expose institutional assignment submissions and explicitly consented summary scopes only. Learner private study plans, notes, bookmarks, and personal exam attempts remain strictly isolated.';

function generateEntityId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function dedupeIds(values: readonly string[] | undefined): string[] {
  if (!values || values.length === 0) return [];
  const unique = new Set<string>();
  for (const val of values) {
    unique.add(assertValidInstitutionId(val, 'userId'));
  }
  return Array.from(unique);
}

function dedupeRoles(roles: readonly InstitutionRole[]): InstitutionRole[] {
  if (!Array.isArray(roles) || roles.length === 0) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'At least one institution role is required.',
    );
  }
  const unique = new Set<InstitutionRole>();
  for (const role of roles) {
    if (!VALID_INSTITUTION_ROLES.has(role)) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        `Unsupported institution role: "${String(role)}".`,
      );
    }
    unique.add(role);
  }
  return Array.from(unique);
}

async function emitInstitutionAuditBestEffort(input: {
  eventType: Extract<
    AuditEventType,
    | 'institution.created'
    | 'institution.membership.updated'
    | 'institution.cohort.updated'
    | 'institution.assignment.created'
    | 'institution.assignment.distributed'
    | 'institution.assignment.submitted'
    | 'institution.assignment.evaluated'
    | 'institution.consent.updated'
  >;
  actorUserId: string;
  actorRoleContext: string;
  tenantId: string;
  targetResourceType: string;
  targetResourceId: string;
  outcome: 'success' | 'denied' | 'failure';
  reasonCode: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  await AuditEventLogger.logEventBestEffort({
    eventType: input.eventType,
    actorUserId: input.actorUserId,
    actorRoleContext: input.actorRoleContext,
    tenantId: input.tenantId,
    targetResourceType: input.targetResourceType,
    targetResourceId: input.targetResourceId,
    outcome: input.outcome,
    reasonCode: input.reasonCode,
    requestId: generateEntityId('req_inst'),
    metadata: input.metadata,
  });
}

async function requireInstitution(
  institutionId: string,
  repository: InstitutionRepository,
): Promise<InstitutionRecord> {
  const safeId = assertValidInstitutionId(institutionId, 'institutionId');
  const institution = await repository.getInstitutionById(safeId);
  if (!institution) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `Institution "${safeId}" not found.`,
    );
  }
  return institution;
}

async function requireActiveMembership(
  institutionId: string,
  userId: string,
  repository: InstitutionRepository,
  allowedRoles?: readonly InstitutionRole[],
): Promise<InstitutionMembershipRecord> {
  const safeInstId = assertValidInstitutionId(institutionId, 'institutionId');
  const safeUserId = assertValidInstitutionId(userId, 'userId');
  const membership = await repository.getMembershipByInstitutionAndUser(
    safeInstId,
    safeUserId,
  );
  if (!membership || membership.status !== 'active') {
    throw new InstitutionRepositoryError(
      'FORBIDDEN',
      `Actor "${safeUserId}" does not hold an active membership in institution "${safeInstId}".`,
    );
  }
  if (allowedRoles && allowedRoles.length > 0) {
    const hasAllowedRole = allowedRoles.some((role) =>
      membership.roles.includes(role),
    );
    if (!hasAllowedRole) {
      throw new InstitutionRepositoryError(
        'FORBIDDEN',
        `Actor "${safeUserId}" lacks required institutional role (${allowedRoles.join(' | ')}) in institution "${safeInstId}".`,
      );
    }
  }
  return membership;
}

async function validateAndResolveDistributionTarget(params: {
  institutionId: string;
  target: AssignmentDistributionTarget;
  repository: InstitutionRepository;
  requireNonEmpty: boolean;
}): Promise<{
  normalizedTarget: AssignmentDistributionTarget;
  targetedLearnerIds: Set<string>;
}> {
  const { institutionId, target, repository, requireNonEmpty } = params;
  if (
    !target ||
    (target.scope !== 'cohort' && target.scope !== 'selected_learners')
  ) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'distributionTarget.scope must be "cohort" or "selected_learners".',
    );
  }

  const cohortIds = dedupeIds(target.cohortIds);
  const learnerUserIds = dedupeIds(target.learnerUserIds);

  if (requireNonEmpty) {
    if (target.scope === 'cohort' && cohortIds.length === 0) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        'Selective cohort distribution requires at least one cohortId; broad un-targeted broadcasts are not allowed.',
      );
    }
    if (target.scope === 'selected_learners' && learnerUserIds.length === 0) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        'Selective learner distribution requires at least one learnerUserId; broad un-targeted broadcasts are not allowed.',
      );
    }
  }

  const targetedLearnerIds = new Set<string>();

  for (const cohortId of cohortIds) {
    const cohort = await repository.getCohortById(cohortId);
    if (!cohort || cohort.institutionId !== institutionId) {
      throw new InstitutionRepositoryError(
        'FORBIDDEN',
        `Cohort "${cohortId}" does not belong to institution "${institutionId}".`,
      );
    }
    if (cohort.status !== 'active') {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        `Cohort "${cohortId}" is archived and cannot receive selective distributions.`,
      );
    }
    for (const studentId of cohort.studentUserIds) {
      targetedLearnerIds.add(studentId);
    }
  }

  for (const learnerId of learnerUserIds) {
    const membership = await repository.getMembershipByInstitutionAndUser(
      institutionId,
      learnerId,
    );
    if (!membership || membership.status !== 'active') {
      throw new InstitutionRepositoryError(
        'FORBIDDEN',
        `Learner "${learnerId}" does not hold an active membership in institution "${institutionId}".`,
      );
    }
    targetedLearnerIds.add(learnerId);
  }

  return {
    normalizedTarget: {
      scope: target.scope,
      cohortIds,
      learnerUserIds,
    },
    targetedLearnerIds,
  };
}

function isLearnerExplicitlyTargeted(params: {
  learnerUserId: string;
  target: AssignmentDistributionTarget;
  learnerCohortIds: ReadonlySet<string>;
}): boolean {
  if (params.target.learnerUserIds.includes(params.learnerUserId)) {
    return true;
  }
  return params.target.cohortIds.some((cohortId) =>
    params.learnerCohortIds.has(cohortId),
  );
}

// --- Public Service Operations ---

export async function createInstitutionWorkspace(
  input: CreateInstitutionWorkspaceInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<{
  institution: InstitutionRecord;
  membership: InstitutionMembershipRecord;
}> {
  const safeCreatorId = assertValidInstitutionId(
    input.createdByUserId,
    'createdByUserId',
  );
  const safeSlug = normalizeInstitutionSlug(input.slug);
  const name = input.name?.trim() ?? '';
  if (name.length === 0 || name.length > 160) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Institution name must be between 1 and 160 characters.',
    );
  }
  const description = (input.description ?? '').trim();
  if (description.length > 2000) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Institution description cannot exceed 2000 characters.',
    );
  }

  const existingBySlug = await repository.getInstitutionBySlug(safeSlug);
  if (existingBySlug) {
    throw new InstitutionRepositoryError(
      'CONFLICT',
      `Institution slug "${safeSlug}" is already in use.`,
    );
  }

  const nowIso = now.toISOString();
  const institutionId = generateEntityId('inst');

  const institution = await repository.saveInstitution({
    id: institutionId,
    schemaVersion: 1,
    slug: safeSlug,
    name,
    description,
    status: 'active',
    createdByUserId: safeCreatorId,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const membership = await repository.saveMembership({
    id: generateEntityId('imem'),
    schemaVersion: 1,
    institutionId: institution.id,
    userId: safeCreatorId,
    roles: ['institution_admin'],
    status: 'active',
    invitedByUserId: null,
    joinedAt: nowIso,
    leftAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.created',
    actorUserId: safeCreatorId,
    actorRoleContext: 'institution_admin',
    tenantId: institution.id,
    targetResourceType: 'institution',
    targetResourceId: institution.id,
    outcome: 'success',
    reasonCode: 'INSTITUTION_WORKSPACE_CREATED',
    metadata: {
      slug: institution.slug,
    },
  });

  return { institution, membership };
}

export async function manageInstitutionMembership(
  input: ManageInstitutionMembershipInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<InstitutionMembershipRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeActorId = assertValidInstitutionId(input.actorUserId, 'actorUserId');
  const safeTargetId = assertValidInstitutionId(
    input.targetUserId,
    'targetUserId',
  );

  // Membership != Admin: only an active institution_admin in THIS institution can administer memberships.
  await requireActiveMembership(institution.id, safeActorId, repository, [
    'institution_admin',
  ]);

  const roles = dedupeRoles(input.roles);
  const nextStatus = input.status ?? 'active';
  if (!VALID_INSTITUTION_MEMBERSHIP_STATUSES.has(nextStatus)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid membership status.',
    );
  }

  const existing = await repository.getMembershipByInstitutionAndUser(
    institution.id,
    safeTargetId,
  );

  // Guard against stranding an active institution with zero active institution_admins.
  const wasActiveAdmin =
    existing !== null &&
    existing.status === 'active' &&
    existing.roles.includes('institution_admin');
  const willBeActiveAdmin =
    nextStatus === 'active' && roles.includes('institution_admin');

  if (
    institution.status === 'active' &&
    wasActiveAdmin &&
    !willBeActiveAdmin
  ) {
    const allMembers = await repository.listMembershipsByInstitution(
      institution.id,
    );
    const otherActiveAdmins = allMembers.filter(
      (m) =>
        m.userId !== safeTargetId &&
        m.status === 'active' &&
        m.roles.includes('institution_admin'),
    );
    if (otherActiveAdmins.length === 0) {
      throw new InstitutionRepositoryError(
        'CONFLICT',
        'Cannot remove or deactivate the last active institution_admin while the institution is active.',
      );
    }
  }

  const nowIso = now.toISOString();
  const joinedAt =
    nextStatus === 'active'
      ? (existing?.joinedAt ?? nowIso)
      : (existing?.joinedAt ?? null);
  const leftAt = nextStatus === 'left' ? nowIso : null;

  const saved = await repository.saveMembership({
    id: existing?.id ?? generateEntityId('imem'),
    schemaVersion: 1,
    institutionId: institution.id,
    userId: safeTargetId,
    roles,
    status: nextStatus,
    invitedByUserId:
      existing?.invitedByUserId ??
      (safeActorId === safeTargetId ? null : safeActorId),
    joinedAt,
    leftAt,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.membership.updated',
    actorUserId: safeActorId,
    actorRoleContext: 'institution_admin',
    tenantId: institution.id,
    targetResourceType: 'institution_membership',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'MEMBERSHIP_MANAGED',
    metadata: {
      targetUserId: safeTargetId,
      status: saved.status,
      roleCount: saved.roles.length,
    },
  });

  return saved;
}

export async function leaveInstitutionWorkspace(
  input: LeaveInstitutionWorkspaceInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<InstitutionMembershipRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeUserId = assertValidInstitutionId(input.userId, 'userId');

  const existing = await repository.getMembershipByInstitutionAndUser(
    institution.id,
    safeUserId,
  );
  if (!existing) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `No membership found for user "${safeUserId}" in institution "${institution.id}".`,
    );
  }

  if (existing.status === 'left') {
    return existing;
  }

  if (
    institution.status === 'active' &&
    existing.status === 'active' &&
    existing.roles.includes('institution_admin')
  ) {
    const allMembers = await repository.listMembershipsByInstitution(
      institution.id,
    );
    const otherActiveAdmins = allMembers.filter(
      (m) =>
        m.userId !== safeUserId &&
        m.status === 'active' &&
        m.roles.includes('institution_admin'),
    );
    if (otherActiveAdmins.length === 0) {
      throw new InstitutionRepositoryError(
        'CONFLICT',
        'Last active institution_admin cannot leave an active institution without transferring admin duties or archiving.',
      );
    }
  }

  const nowIso = now.toISOString();
  const updated = await repository.saveMembership({
    ...existing,
    status: 'left',
    leftAt: nowIso,
    updatedAt: nowIso,
  });

  // Note: Leaving an institution revokes tenant visibility/access ONLY.
  // Personal learner accounts, study plans, goals, notes, and attempts remain completely untouched.
  await emitInstitutionAuditBestEffort({
    eventType: 'institution.membership.updated',
    actorUserId: safeUserId,
    actorRoleContext: existing.roles[0] ?? 'student',
    tenantId: institution.id,
    targetResourceType: 'institution_membership',
    targetResourceId: updated.id,
    outcome: 'success',
    reasonCode: 'MEMBER_LEFT_INSTITUTION',
    metadata: {
      status: 'left',
    },
  });

  return updated;
}

export async function listInstitutionsForUser(
  userId: string,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<
  Array<{
    institution: InstitutionRecord;
    membership: InstitutionMembershipRecord;
  }>
> {
  const safeUserId = assertValidInstitutionId(userId, 'userId');
  const memberships = await repository.listMembershipsByUser(safeUserId);
  const results: Array<{
    institution: InstitutionRecord;
    membership: InstitutionMembershipRecord;
  }> = [];

  for (const membership of memberships) {
    if (membership.status !== 'active') {
      continue;
    }
    const institution = await repository.getInstitutionById(
      membership.institutionId,
    );
    if (!institution || institution.status !== 'active') {
      continue;
    }
    results.push({ institution, membership });
  }

  return results;
}

export async function listMembershipsForInstitution(
  institutionId: string,
  actorUserId: string,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<InstitutionMembershipRecord[]> {
  const institution = await requireInstitution(institutionId, repository);
  await requireActiveMembership(institution.id, actorUserId, repository, [
    'institution_admin',
    'teacher',
  ]);
  return repository.listMembershipsByInstitution(institution.id);
}

export async function createInstitutionCohort(
  input: CreateInstitutionCohortInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<InstitutionCohortRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeActorId = assertValidInstitutionId(input.actorUserId, 'actorUserId');
  await requireActiveMembership(institution.id, safeActorId, repository, [
    'institution_admin',
    'teacher',
  ]);

  if (!VALID_COHORT_KINDS.has(input.kind)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid cohort kind.',
    );
  }
  const name = input.name?.trim() ?? '';
  if (name.length === 0 || name.length > 160) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Cohort name must be between 1 and 160 characters.',
    );
  }
  const code = input.code?.trim() ?? '';
  if (code.length === 0 || code.length > 48) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Cohort code must be between 1 and 48 characters.',
    );
  }
  const academicTerm = input.academicTerm?.trim() ?? '';
  if (academicTerm.length === 0 || academicTerm.length > 80) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'academicTerm must be between 1 and 80 characters.',
    );
  }
  const description = (input.description ?? '').trim();

  const existingCohorts = await repository.listCohortsByInstitution(
    institution.id,
  );
  if (
    existingCohorts.some(
      (c) => c.code.trim().toLowerCase() === code.toLowerCase(),
    )
  ) {
    throw new InstitutionRepositoryError(
      'CONFLICT',
      `Cohort code "${code}" already exists in institution "${institution.id}".`,
    );
  }

  const teacherUserIds = dedupeIds(input.teacherUserIds);
  const studentUserIds = dedupeIds(input.studentUserIds);

  for (const teacherId of teacherUserIds) {
    await requireActiveMembership(institution.id, teacherId, repository, [
      'institution_admin',
      'teacher',
    ]);
  }
  for (const studentId of studentUserIds) {
    await requireActiveMembership(institution.id, studentId, repository);
  }

  const nowIso = now.toISOString();
  const saved = await repository.saveCohort({
    id: generateEntityId('cohort'),
    schemaVersion: 1,
    institutionId: institution.id,
    kind: input.kind,
    name,
    code,
    description,
    academicTerm,
    teacherUserIds,
    studentUserIds,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.cohort.updated',
    actorUserId: safeActorId,
    actorRoleContext: 'teacher',
    tenantId: institution.id,
    targetResourceType: 'institution_cohort',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'COHORT_CREATED',
    metadata: {
      kind: saved.kind,
      studentCount: saved.studentUserIds.length,
      teacherCount: saved.teacherUserIds.length,
    },
  });

  return saved;
}

export async function updateCohortRoster(
  input: UpdateCohortRosterInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<InstitutionCohortRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeActorId = assertValidInstitutionId(input.actorUserId, 'actorUserId');
  const safeCohortId = assertValidInstitutionId(input.cohortId, 'cohortId');

  await requireActiveMembership(institution.id, safeActorId, repository, [
    'institution_admin',
    'teacher',
  ]);

  const existing = await repository.getCohortById(safeCohortId);
  if (!existing || existing.institutionId !== institution.id) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `Cohort "${safeCohortId}" not found in institution "${institution.id}".`,
    );
  }

  const teacherUserIds =
    input.teacherUserIds !== undefined
      ? dedupeIds(input.teacherUserIds)
      : existing.teacherUserIds;
  const studentUserIds =
    input.studentUserIds !== undefined
      ? dedupeIds(input.studentUserIds)
      : existing.studentUserIds;

  for (const teacherId of teacherUserIds) {
    await requireActiveMembership(institution.id, teacherId, repository, [
      'institution_admin',
      'teacher',
    ]);
  }
  for (const studentId of studentUserIds) {
    await requireActiveMembership(institution.id, studentId, repository);
  }

  const nextName =
    input.name !== undefined ? input.name.trim() : existing.name;
  if (nextName.length === 0 || nextName.length > 160) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Cohort name must be between 1 and 160 characters.',
    );
  }
  const nextTerm =
    input.academicTerm !== undefined
      ? input.academicTerm.trim()
      : existing.academicTerm;
  if (nextTerm.length === 0 || nextTerm.length > 80) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'academicTerm must be between 1 and 80 characters.',
    );
  }
  const nextStatus = input.status ?? existing.status;
  if (nextStatus !== 'active' && nextStatus !== 'archived') {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid cohort status.',
    );
  }

  const nowIso = now.toISOString();
  const updated = await repository.saveCohort({
    ...existing,
    name: nextName,
    description:
      input.description !== undefined
        ? input.description.trim()
        : existing.description,
    academicTerm: nextTerm,
    teacherUserIds,
    studentUserIds,
    status: nextStatus,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.cohort.updated',
    actorUserId: safeActorId,
    actorRoleContext: 'teacher',
    tenantId: institution.id,
    targetResourceType: 'institution_cohort',
    targetResourceId: updated.id,
    outcome: 'success',
    reasonCode: 'COHORT_ROSTER_UPDATED',
    metadata: {
      studentCount: updated.studentUserIds.length,
      teacherCount: updated.teacherUserIds.length,
      status: updated.status,
    },
  });

  return updated;
}

export async function listCohortsForActor(
  institutionId: string,
  actorUserId: string,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<InstitutionCohortRecord[]> {
  const institution = await requireInstitution(institutionId, repository);
  const safeActorId = assertValidInstitutionId(actorUserId, 'actorUserId');
  const membership = await requireActiveMembership(
    institution.id,
    safeActorId,
    repository,
  );
  const cohorts = await repository.listCohortsByInstitution(institution.id);

  if (
    membership.roles.includes('institution_admin') ||
    membership.roles.includes('teacher') ||
    membership.roles.includes('evaluator')
  ) {
    return cohorts;
  }

  return cohorts.filter(
    (c) =>
      c.teacherUserIds.includes(safeActorId) ||
      c.studentUserIds.includes(safeActorId),
  );
}

export async function createAcademicAssignment(
  input: CreateAcademicAssignmentInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<AcademicAssignmentRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeActorId = assertValidInstitutionId(input.actorUserId, 'actorUserId');
  const actorMembership = await requireActiveMembership(
    institution.id,
    safeActorId,
    repository,
    ['institution_admin', 'teacher'],
  );

  const title = input.title?.trim() ?? '';
  if (title.length === 0 || title.length > 200) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Assignment title must be between 1 and 200 characters.',
    );
  }
  const instructions = (input.instructions ?? '').trim();
  if (instructions.length > 8000) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Assignment instructions cannot exceed 8000 characters.',
    );
  }
  if (!VALID_ASSIGNMENT_REFERENCE_KINDS.has(input.referenceKind)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid assignment referenceKind.',
    );
  }

  const permittedCompletionMethods = Array.from(
    new Set(input.permittedCompletionMethods ?? []),
  );
  if (permittedCompletionMethods.length === 0) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'At least one permittedCompletionMethod must be specified.',
    );
  }
  for (const method of permittedCompletionMethods) {
    if (!VALID_ASSIGNMENT_COMPLETION_METHODS.has(method)) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        `Unsupported completion method: "${String(method)}".`,
      );
    }
  }

  let cohortId: string | null = null;
  if (input.cohortId !== undefined && input.cohortId !== null) {
    cohortId = assertValidInstitutionId(input.cohortId, 'cohortId');
    const cohort = await repository.getCohortById(cohortId);
    if (!cohort || cohort.institutionId !== institution.id) {
      throw new InstitutionRepositoryError(
        'FORBIDDEN',
        `Cohort "${cohortId}" does not belong to institution "${institution.id}".`,
      );
    }
  }

  const evaluatorUserIds = dedupeIds(input.evaluatorUserIds);
  for (const evaluatorId of evaluatorUserIds) {
    await requireActiveMembership(institution.id, evaluatorId, repository, [
      'institution_admin',
      'teacher',
      'evaluator',
    ]);
  }

  const referenceResourceId =
    input.referenceResourceId !== undefined && input.referenceResourceId !== null
      ? assertValidInstitutionId(input.referenceResourceId, 'referenceResourceId')
      : null;
  const externalResourceUrl =
    input.externalResourceUrl !== undefined && input.externalResourceUrl !== null
      ? input.externalResourceUrl.trim() || null
      : null;

  const dueAt =
    input.dueAt !== undefined && input.dueAt !== null
      ? assertValidIsoTimestamp(input.dueAt, 'dueAt')
      : null;

  const maxPoints =
    input.maxPoints !== undefined ? input.maxPoints : null;
  if (
    maxPoints !== null &&
    (typeof maxPoints !== 'number' || !Number.isFinite(maxPoints) || maxPoints < 0)
  ) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'maxPoints must be null or a non-negative finite number.',
    );
  }

  const rawTarget: AssignmentDistributionTarget = input.distributionTarget ?? {
    scope: cohortId ? 'cohort' : 'selected_learners',
    cohortIds: cohortId ? [cohortId] : [],
    learnerUserIds: [],
  };
  const { normalizedTarget } = await validateAndResolveDistributionTarget({
    institutionId: institution.id,
    target: rawTarget,
    repository,
    requireNonEmpty: false,
  });

  const nowIso = now.toISOString();
  const saved = await repository.saveAssignment({
    id: generateEntityId('asgn'),
    schemaVersion: 1,
    institutionId: institution.id,
    cohortId,
    assignedByUserId: safeActorId,
    evaluatorUserIds,
    title,
    instructions,
    referenceKind: input.referenceKind,
    referenceResourceId,
    externalResourceUrl,
    permittedCompletionMethods,
    dueAt,
    lateSubmissionAllowed: input.lateSubmissionAllowed ?? false,
    maxPoints,
    distributionTarget: normalizedTarget,
    status: 'draft',
    distributedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.assignment.created',
    actorUserId: safeActorId,
    actorRoleContext: actorMembership.roles[0] ?? 'teacher',
    tenantId: institution.id,
    targetResourceType: 'academic_assignment',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'ASSIGNMENT_CREATED',
    metadata: {
      referenceKind: saved.referenceKind,
      methodCount: saved.permittedCompletionMethods.length,
    },
  });

  return saved;
}

export async function distributeAcademicAssignment(
  input: DistributeAcademicAssignmentInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<AcademicAssignmentRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeActorId = assertValidInstitutionId(input.actorUserId, 'actorUserId');
  const actorMembership = await requireActiveMembership(
    institution.id,
    safeActorId,
    repository,
    ['institution_admin', 'teacher'],
  );

  const safeAssignmentId = assertValidInstitutionId(
    input.assignmentId,
    'assignmentId',
  );
  const existing = await repository.getAssignmentById(safeAssignmentId);
  if (!existing || existing.institutionId !== institution.id) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `Assignment "${safeAssignmentId}" not found in institution "${institution.id}".`,
    );
  }
  if (existing.status === 'archived') {
    throw new InstitutionRepositoryError(
      'CONFLICT',
      'Archived assignments cannot be distributed.',
    );
  }

  let nextCohortId = existing.cohortId;
  if (input.cohortId !== undefined) {
    if (input.cohortId === null) {
      nextCohortId = null;
    } else {
      const safeCohortId = assertValidInstitutionId(input.cohortId, 'cohortId');
      const cohort = await repository.getCohortById(safeCohortId);
      if (!cohort || cohort.institutionId !== institution.id) {
        throw new InstitutionRepositoryError(
          'FORBIDDEN',
          `Cohort "${safeCohortId}" does not belong to institution "${institution.id}".`,
        );
      }
      nextCohortId = safeCohortId;
    }
  }

  // Selective distribution enforcement: must specify non-empty cohortIds or learnerUserIds within THIS institution.
  const { normalizedTarget, targetedLearnerIds } =
    await validateAndResolveDistributionTarget({
      institutionId: institution.id,
      target: input.distributionTarget,
      repository,
      requireNonEmpty: true,
    });

  const nowIso = now.toISOString();
  const updated = await repository.saveAssignment({
    ...existing,
    cohortId: nextCohortId,
    distributionTarget: normalizedTarget,
    status: 'distributed',
    distributedAt: existing.distributedAt ?? nowIso,
    updatedAt: nowIso,
  });

  // Note: Selective institutional distribution does NOT modify any learner's personal StudyPlan / PersonalPlanInstance.
  await emitInstitutionAuditBestEffort({
    eventType: 'institution.assignment.distributed',
    actorUserId: safeActorId,
    actorRoleContext: actorMembership.roles[0] ?? 'teacher',
    tenantId: institution.id,
    targetResourceType: 'academic_assignment',
    targetResourceId: updated.id,
    outcome: 'success',
    reasonCode: 'ASSIGNMENT_SELECTIVELY_DISTRIBUTED',
    metadata: {
      scope: updated.distributionTarget.scope,
      targetedLearnerCount: targetedLearnerIds.size,
    },
  });

  return updated;
}

export async function listVisibleAssignmentsForLearner(
  institutionId: string,
  learnerUserId: string,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<AcademicAssignmentRecord[]> {
  const institution = await requireInstitution(institutionId, repository);
  const safeLearnerId = assertValidInstitutionId(learnerUserId, 'learnerUserId');
  await requireActiveMembership(institution.id, safeLearnerId, repository);

  const [assignments, cohorts] = await Promise.all([
    repository.listAssignmentsByInstitution(institution.id),
    repository.listCohortsByInstitution(institution.id),
  ]);

  const learnerCohortIds = new Set<string>(
    cohorts
      .filter(
        (c) =>
          c.status === 'active' && c.studentUserIds.includes(safeLearnerId),
      )
      .map((c) => c.id),
  );

  return assignments.filter(
    (assignment) =>
      (assignment.status === 'distributed' || assignment.status === 'closed') &&
      isLearnerExplicitlyTargeted({
        learnerUserId: safeLearnerId,
        target: assignment.distributionTarget,
        learnerCohortIds,
      }),
  );
}

export async function submitAssignmentResponse(
  input: SubmitAssignmentResponseInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<AssignmentSubmissionRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeLearnerId = assertValidInstitutionId(
    input.learnerUserId,
    'learnerUserId',
  );
  await requireActiveMembership(institution.id, safeLearnerId, repository);

  const safeAssignmentId = assertValidInstitutionId(
    input.assignmentId,
    'assignmentId',
  );
  const assignment = await repository.getAssignmentById(safeAssignmentId);
  if (!assignment || assignment.institutionId !== institution.id) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `Assignment "${safeAssignmentId}" not found in institution "${institution.id}".`,
    );
  }
  if (assignment.status !== 'distributed') {
    throw new InstitutionRepositoryError(
      'CONFLICT',
      `Assignment "${safeAssignmentId}" is not open for submission (status: ${assignment.status}).`,
    );
  }

  const cohorts = await repository.listCohortsByInstitution(institution.id);
  const learnerCohortIds = new Set<string>(
    cohorts
      .filter(
        (c) =>
          c.status === 'active' && c.studentUserIds.includes(safeLearnerId),
      )
      .map((c) => c.id),
  );

  if (
    !isLearnerExplicitlyTargeted({
      learnerUserId: safeLearnerId,
      target: assignment.distributionTarget,
      learnerCohortIds,
    })
  ) {
    throw new InstitutionRepositoryError(
      'FORBIDDEN',
      `Learner "${safeLearnerId}" is not targeted by assignment "${safeAssignmentId}".`,
    );
  }

  if (!VALID_ASSIGNMENT_COMPLETION_METHODS.has(input.completionMethod)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid completionMethod.',
    );
  }
  if (!assignment.permittedCompletionMethods.includes(input.completionMethod)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      `Completion method "${input.completionMethod}" is not permitted for assignment "${safeAssignmentId}".`,
    );
  }

  const evalNow = input.now ?? new Date();
  if (assignment.dueAt !== null && !assignment.lateSubmissionAllowed) {
    const dueMs = Date.parse(assignment.dueAt);
    if (!Number.isNaN(dueMs) && evalNow.getTime() > dueMs) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        `Assignment "${safeAssignmentId}" is past due (${assignment.dueAt}) and late submissions are disabled.`,
      );
    }
  }

  const linkedAttemptId =
    input.linkedAttemptId !== undefined && input.linkedAttemptId !== null
      ? assertValidInstitutionId(input.linkedAttemptId, 'linkedAttemptId')
      : null;
  const writtenResponse =
    input.writtenResponse !== undefined && input.writtenResponse !== null
      ? input.writtenResponse
      : null;
  const artifactRef =
    input.artifactRef !== undefined && input.artifactRef !== null
      ? input.artifactRef.trim() || null
      : null;

  const existing = await repository.getSubmissionByAssignmentAndLearner(
    assignment.id,
    safeLearnerId,
  );
  const nowIso = evalNow.toISOString();

  const history: AssignmentSubmissionHistoryEntry[] = existing
    ? [...existing.history]
    : [
        {
          action: 'created',
          actorUserId: safeLearnerId,
          timestamp: nowIso,
          ...(input.note ? { note: input.note } : {}),
        },
      ];

  history.push({
    action: 'submitted',
    actorUserId: safeLearnerId,
    timestamp: nowIso,
    ...(input.note ? { note: input.note } : {}),
  });

  const saved = await repository.saveSubmission({
    id: existing?.id ?? generateEntityId('asub'),
    schemaVersion: 1,
    institutionId: institution.id,
    assignmentId: assignment.id,
    learnerUserId: safeLearnerId,
    completionMethod: input.completionMethod,
    linkedAttemptId,
    writtenResponse,
    artifactRef,
    status: 'submitted',
    submittedAt: nowIso,
    evaluatorUserId: existing?.evaluatorUserId ?? null,
    awardedPoints: existing?.awardedPoints ?? null,
    evaluatorFeedback: existing?.evaluatorFeedback ?? null,
    evaluatedAt: existing?.evaluatedAt ?? null,
    history,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.assignment.submitted',
    actorUserId: safeLearnerId,
    actorRoleContext: 'student',
    tenantId: institution.id,
    targetResourceType: 'assignment_submission',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'ASSIGNMENT_SUBMITTED',
    metadata: {
      assignmentId: assignment.id,
      completionMethod: saved.completionMethod,
    },
  });

  return saved;
}

export async function evaluateAssignmentSubmission(
  input: EvaluateAssignmentSubmissionInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<AssignmentSubmissionRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeEvaluatorId = assertValidInstitutionId(
    input.evaluatorUserId,
    'evaluatorUserId',
  );
  const evaluatorMembership = await requireActiveMembership(
    institution.id,
    safeEvaluatorId,
    repository,
  );

  const safeAssignmentId = assertValidInstitutionId(
    input.assignmentId,
    'assignmentId',
  );
  const safeSubmissionId = assertValidInstitutionId(
    input.submissionId,
    'submissionId',
  );

  const assignment = await repository.getAssignmentById(safeAssignmentId);
  if (!assignment || assignment.institutionId !== institution.id) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `Assignment "${safeAssignmentId}" not found in institution "${institution.id}".`,
    );
  }

  const isPrivilegedRole =
    evaluatorMembership.roles.includes('institution_admin') ||
    evaluatorMembership.roles.includes('teacher') ||
    (evaluatorMembership.roles.includes('evaluator') &&
      assignment.evaluatorUserIds.includes(safeEvaluatorId)) ||
    assignment.evaluatorUserIds.includes(safeEvaluatorId);

  if (!isPrivilegedRole) {
    throw new InstitutionRepositoryError(
      'FORBIDDEN',
      `Actor "${safeEvaluatorId}" is not authorised to evaluate assignment "${safeAssignmentId}".`,
    );
  }

  const existing = await repository.getSubmissionById(safeSubmissionId);
  if (
    !existing ||
    existing.institutionId !== institution.id ||
    existing.assignmentId !== assignment.id
  ) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `Submission "${safeSubmissionId}" not found for assignment "${safeAssignmentId}".`,
    );
  }

  if (input.awardedPoints !== null) {
    if (
      typeof input.awardedPoints !== 'number' ||
      !Number.isFinite(input.awardedPoints) ||
      input.awardedPoints < 0
    ) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        'awardedPoints must be null or a non-negative finite number.',
      );
    }
    if (
      assignment.maxPoints !== null &&
      input.awardedPoints > assignment.maxPoints
    ) {
      throw new InstitutionRepositoryError(
        'VALIDATION_ERROR',
        `awardedPoints (${input.awardedPoints}) cannot exceed assignment maxPoints (${assignment.maxPoints}).`,
      );
    }
  }

  const nextStatus = input.status ?? 'evaluated';
  if (nextStatus !== 'evaluated' && nextStatus !== 'returned') {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Evaluation status must be "evaluated" or "returned".',
    );
  }

  const nowIso = now.toISOString();
  const feedback =
    input.evaluatorFeedback !== undefined && input.evaluatorFeedback !== null
      ? input.evaluatorFeedback.trim()
      : existing.evaluatorFeedback;

  const history: AssignmentSubmissionHistoryEntry[] = [
    ...existing.history,
    {
      action: nextStatus === 'returned' ? 'returned' : 'evaluated',
      actorUserId: safeEvaluatorId,
      timestamp: nowIso,
      ...(feedback ? { note: feedback } : {}),
    },
  ];

  const saved = await repository.saveSubmission({
    ...existing,
    evaluatorUserId: safeEvaluatorId,
    awardedPoints: input.awardedPoints,
    evaluatorFeedback: feedback,
    status: nextStatus,
    evaluatedAt: nowIso,
    history,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.assignment.evaluated',
    actorUserId: safeEvaluatorId,
    actorRoleContext: evaluatorMembership.roles[0] ?? 'evaluator',
    tenantId: institution.id,
    targetResourceType: 'assignment_submission',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'ASSIGNMENT_EVALUATED',
    metadata: {
      assignmentId: assignment.id,
      status: saved.status,
      hasPoints: saved.awardedPoints !== null,
    },
  });

  return saved;
}

export async function publishSelectiveDistribution(
  input: PublishSelectiveDistributionInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<InstitutionalDistributionRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safePublisherId = assertValidInstitutionId(
    input.publishedByUserId,
    'publishedByUserId',
  );
  const publisherMembership = await requireActiveMembership(
    institution.id,
    safePublisherId,
    repository,
    ['institution_admin', 'teacher'],
  );

  const title = input.title?.trim() ?? '';
  if (title.length === 0 || title.length > 200) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Distribution title must be between 1 and 200 characters.',
    );
  }
  const body = (input.body ?? '').trim();
  if (!VALID_DISTRIBUTION_RESOURCE_KINDS.has(input.resourceKind)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      'Invalid distribution resourceKind.',
    );
  }
  const referenceResourceId =
    input.referenceResourceId !== undefined && input.referenceResourceId !== null
      ? assertValidInstitutionId(input.referenceResourceId, 'referenceResourceId')
      : null;

  const { normalizedTarget, targetedLearnerIds } =
    await validateAndResolveDistributionTarget({
      institutionId: institution.id,
      target: input.target,
      repository,
      requireNonEmpty: true,
    });

  const nowIso = now.toISOString();
  const saved = await repository.saveDistribution({
    id: generateEntityId('idist'),
    schemaVersion: 1,
    institutionId: institution.id,
    publishedByUserId: safePublisherId,
    title,
    body,
    resourceKind: input.resourceKind,
    referenceResourceId,
    target: normalizedTarget,
    publishedAt: nowIso,
    createdAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.assignment.distributed',
    actorUserId: safePublisherId,
    actorRoleContext: publisherMembership.roles[0] ?? 'teacher',
    tenantId: institution.id,
    targetResourceType: 'institution_distribution',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'INSTITUTIONAL_NOTICE_DISTRIBUTED',
    metadata: {
      resourceKind: saved.resourceKind,
      targetedLearnerCount: targetedLearnerIds.size,
    },
  });

  return saved;
}

export async function listVisibleDistributionsForLearner(
  institutionId: string,
  learnerUserId: string,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<InstitutionalDistributionRecord[]> {
  const institution = await requireInstitution(institutionId, repository);
  const safeLearnerId = assertValidInstitutionId(learnerUserId, 'learnerUserId');
  await requireActiveMembership(institution.id, safeLearnerId, repository);

  const [distributions, cohorts] = await Promise.all([
    repository.listDistributionsByInstitution(institution.id),
    repository.listCohortsByInstitution(institution.id),
  ]);

  const learnerCohortIds = new Set<string>(
    cohorts
      .filter(
        (c) =>
          c.status === 'active' && c.studentUserIds.includes(safeLearnerId),
      )
      .map((c) => c.id),
  );

  return distributions.filter((dist) =>
    isLearnerExplicitlyTargeted({
      learnerUserId: safeLearnerId,
      target: dist.target,
      learnerCohortIds,
    }),
  );
}

export async function grantPersonalShareConsent(
  input: GrantPersonalShareConsentInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<PersonalShareConsentRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeLearnerId = assertValidInstitutionId(
    input.learnerUserId,
    'learnerUserId',
  );
  await requireActiveMembership(institution.id, safeLearnerId, repository);

  if (!VALID_PERSONAL_SHARE_CONSENT_SCOPES.has(input.scope)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      `Invalid personal share consent scope: "${String(input.scope)}".`,
    );
  }

  const existing = await repository.getConsentByInstitutionLearnerScope(
    institution.id,
    safeLearnerId,
    input.scope,
  );
  const nowIso = now.toISOString();

  const saved = await repository.saveConsent({
    id: existing?.id ?? generateEntityId('consent'),
    schemaVersion: 1,
    institutionId: institution.id,
    learnerUserId: safeLearnerId,
    scope: input.scope,
    status: 'active',
    grantedAt: nowIso,
    revokedAt: null,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.consent.updated',
    actorUserId: safeLearnerId,
    actorRoleContext: 'student',
    tenantId: institution.id,
    targetResourceType: 'learner_institution_consent',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'PERSONAL_SHARE_CONSENT_GRANTED',
    metadata: {
      scope: saved.scope,
      status: saved.status,
    },
  });

  return saved;
}

export async function revokePersonalShareConsent(
  input: RevokePersonalShareConsentInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
  now: Date = new Date(),
): Promise<PersonalShareConsentRecord> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeLearnerId = assertValidInstitutionId(
    input.learnerUserId,
    'learnerUserId',
  );
  if (!VALID_PERSONAL_SHARE_CONSENT_SCOPES.has(input.scope)) {
    throw new InstitutionRepositoryError(
      'VALIDATION_ERROR',
      `Invalid personal share consent scope: "${String(input.scope)}".`,
    );
  }

  const existing = await repository.getConsentByInstitutionLearnerScope(
    institution.id,
    safeLearnerId,
    input.scope,
  );
  if (!existing) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `No consent record found for scope "${input.scope}" in institution "${institution.id}".`,
    );
  }

  const nowIso = now.toISOString();
  const updated = await repository.saveConsent({
    ...existing,
    status: 'revoked',
    revokedAt: nowIso,
    updatedAt: nowIso,
  });

  await emitInstitutionAuditBestEffort({
    eventType: 'institution.consent.updated',
    actorUserId: safeLearnerId,
    actorRoleContext: 'student',
    tenantId: institution.id,
    targetResourceType: 'learner_institution_consent',
    targetResourceId: updated.id,
    outcome: 'success',
    reasonCode: 'PERSONAL_SHARE_CONSENT_REVOKED',
    metadata: {
      scope: updated.scope,
      status: updated.status,
    },
  });

  return updated;
}

export async function listPersonalShareConsentsForLearner(
  learnerUserId: string,
  institutionId?: string,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<PersonalShareConsentRecord[]> {
  const safeLearnerId = assertValidInstitutionId(
    learnerUserId,
    'learnerUserId',
  );
  return repository.listConsentsByLearner(safeLearnerId, institutionId);
}

export async function getTeacherAuthorisedReport(
  input: GetTeacherAuthorisedReportInput,
  repository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<TeacherAuthorisedReportView> {
  const institution = await requireInstitution(input.institutionId, repository);
  const safeActorId = assertValidInstitutionId(input.actorUserId, 'actorUserId');
  const actorMembership = await requireActiveMembership(
    institution.id,
    safeActorId,
    repository,
  );

  const safeAssignmentId = assertValidInstitutionId(
    input.assignmentId,
    'assignmentId',
  );
  const assignment = await repository.getAssignmentById(safeAssignmentId);
  if (!assignment || assignment.institutionId !== institution.id) {
    throw new InstitutionRepositoryError(
      'NOT_FOUND',
      `Assignment "${safeAssignmentId}" not found in institution "${institution.id}".`,
    );
  }

  const canViewReport =
    actorMembership.roles.includes('institution_admin') ||
    actorMembership.roles.includes('teacher') ||
    (actorMembership.roles.includes('evaluator') &&
      assignment.evaluatorUserIds.includes(safeActorId));

  if (!canViewReport) {
    throw new InstitutionRepositoryError(
      'FORBIDDEN',
      `Actor "${safeActorId}" is not authorised to view institutional reports for assignment "${safeAssignmentId}".`,
    );
  }

  const [submissions, consents, cohorts] = await Promise.all([
    repository.listSubmissionsByAssignment(assignment.id),
    repository.listConsentsByInstitution(institution.id),
    repository.listCohortsByInstitution(institution.id),
  ]);

  const targetedLearners = new Set<string>(
    assignment.distributionTarget.learnerUserIds,
  );
  for (const cohortId of assignment.distributionTarget.cohortIds) {
    const cohort = cohorts.find(
      (c) => c.id === cohortId && c.institutionId === institution.id,
    );
    if (cohort) {
      for (const studentId of cohort.studentUserIds) {
        targetedLearners.add(studentId);
      }
    }
  }

  const activeScopesByLearner = new Map<string, PersonalShareConsentScope[]>();
  for (const consent of consents) {
    if (consent.status !== 'active') continue;
    const list = activeScopesByLearner.get(consent.learnerUserId) ?? [];
    if (!list.includes(consent.scope)) {
      list.push(consent.scope);
    }
    activeScopesByLearner.set(consent.learnerUserId, list);
  }

  const rows: TeacherAuthorisedReportSubmissionRow[] = submissions.map((sub) => ({
    submissionId: sub.id,
    learnerUserId: sub.learnerUserId,
    completionMethod: sub.completionMethod,
    status: sub.status,
    submittedAt: sub.submittedAt,
    awardedPoints: sub.awardedPoints,
    evaluatedAt: sub.evaluatedAt,
    consentedScopes: [...(activeScopesByLearner.get(sub.learnerUserId) ?? [])],
  }));

  const submittedCount = submissions.filter(
    (s) =>
      s.status === 'submitted' ||
      s.status === 'evaluated' ||
      s.status === 'returned',
  ).length;
  const evaluatedCount = submissions.filter(
    (s) => s.status === 'evaluated' || s.status === 'returned',
  ).length;

  return {
    institutionId: institution.id,
    assignmentId: assignment.id,
    assignmentTitle: assignment.title,
    targetedLearnerCount: targetedLearners.size,
    submittedCount,
    evaluatedCount,
    submissions: rows,
    personalDataBoundaryNote: PERSONAL_DATA_BOUNDARY_NOTE,
  };
}
