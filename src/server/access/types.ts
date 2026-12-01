import 'server-only';

export type RoleKind =
  | 'independent_learner'
  | 'student'
  | 'teacher'
  | 'parent_guardian'
  | 'creator'
  | 'institution_member'
  | 'institution_admin'
  | 'platform_admin'
  | 'developer';

export type RoleScopeType =
  | 'global'
  | 'personal'
  | 'institution'
  | 'course_class_batch'
  | 'group'
  | 'resource'
  | 'task';

export type RoleAssignmentStatus =
  | 'active'
  | 'suspended'
  | 'revoked'
  | 'expired';

export type MembershipStatus =
  | 'invited'
  | 'active'
  | 'suspended'
  | 'departed';

export interface RoleAssignment {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly userId: string;
  readonly role: RoleKind;
  readonly scopeType: RoleScopeType;
  readonly scopeId: string;
  readonly tenantId: string | null;
  readonly status: RoleAssignmentStatus;
  readonly grantedBy: string;
  readonly grantedAt: string;
  readonly revokedAt: string | null;
  readonly expiresAt?: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InstitutionSummary {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly name: string;
  readonly slug: string;
  readonly status: 'active' | 'suspended';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InstitutionMembership {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly userId: string;
  readonly membershipStatus: MembershipStatus;
  readonly joinedAt: string | null;
  readonly departedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type WorkspaceKey = 'app' | 'institution' | 'creator' | 'admin';

export type AccessReasonCode =
  | 'GRANTED_PERSONAL_ACCOUNT'
  | 'GRANTED_SCOPED_ROLE'
  | 'DENIED_UNAUTHENTICATED'
  | 'DENIED_MISSING_ROLE'
  | 'DENIED_MEMBERSHIP_INACTIVE'
  | 'DENIED_TENANT_MISMATCH'
  | 'DENIED_PERSONAL_BOUNDARY';

export interface AccessDecision {
  readonly allowed: boolean;
  readonly reasonCode: AccessReasonCode;
  readonly matchedAssignmentIds: readonly string[];
  readonly tenantId: string | null;
}

export type GrantRoleAssignmentInput = Omit<
  RoleAssignment,
  'id' | 'schemaVersion' | 'createdAt' | 'updatedAt' | 'revokedAt'
>;

export type UpsertMembershipInput = Omit<
  InstitutionMembership,
  'id' | 'schemaVersion' | 'createdAt' | 'updatedAt' | 'departedAt'
> & {
  readonly departedAt?: string | null;
};

export interface UserAccessSnapshot {
  readonly userId: string;
  readonly roles: readonly RoleKind[];
  readonly activeAssignments: readonly RoleAssignment[];
  readonly allAssignments: readonly RoleAssignment[];
  readonly memberships: readonly InstitutionMembership[];
  readonly institutions: readonly InstitutionSummary[];
  readonly activeTenantId: string | null;
  readonly allowedWorkspaces: readonly WorkspaceKey[];
}

export type AccessErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'INVALID_ACCESS_INPUT'
  | 'ACCESS_STORAGE_ERROR';

export class AccessRepositoryError extends Error {
  constructor(
    public readonly code: AccessErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AccessRepositoryError';
  }
}

export interface AccessRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  listActiveRoleAssignments(
    userId: string,
    now?: Date,
  ): Promise<RoleAssignment[]>;
  listMembershipsForUser(userId: string): Promise<InstitutionMembership[]>;
  getInstitution(institutionId: string): Promise<InstitutionSummary | null>;
  grantRoleAssignment(input: GrantRoleAssignmentInput): Promise<RoleAssignment>;
  revokeRoleAssignmentsForTenant(
    userId: string,
    tenantId: string,
    revokedAtIso: string,
  ): Promise<number>;
  upsertMembership(
    input: UpsertMembershipInput,
  ): Promise<InstitutionMembership>;
}

export function assertValidAccessId(value: string, label = 'identifier'): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new AccessRepositoryError(
      'INVALID_ACCESS_INPUT',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

export function isAssignmentCurrentlyActive(
  assignment: Pick<RoleAssignment, 'status' | 'revokedAt' | 'expiresAt'>,
  now: Date = new Date(),
): boolean {
  if (assignment.status !== 'active') {
    return false;
  }
  if (assignment.revokedAt !== null) {
    return false;
  }
  if (assignment.expiresAt) {
    const expiresMs = Date.parse(assignment.expiresAt);
    if (!Number.isNaN(expiresMs) && expiresMs <= now.getTime()) {
      return false;
    }
  }
  return true;
}
