import 'server-only';
import {
  assertValidAccessId,
  isAssignmentCurrentlyActive,
  type AccessRepository,
  type GrantRoleAssignmentInput,
  type InstitutionMembership,
  type InstitutionSummary,
  type RoleAssignment,
  type UpsertMembershipInput,
} from './types';

function cloneAssignment(item: RoleAssignment): RoleAssignment {
  return { ...item };
}

function cloneMembership(item: InstitutionMembership): InstitutionMembership {
  return { ...item };
}

function cloneInstitution(item: InstitutionSummary): InstitutionSummary {
  return { ...item };
}

/**
 * Deterministic in-memory AccessRepository for authorization and tenant-isolation tests.
 */
export class MemoryAccessRepository implements AccessRepository {
  readonly providerName = 'memory';
  private readonly assignments = new Map<string, RoleAssignment>();
  private readonly memberships = new Map<string, InstitutionMembership>();
  private readonly institutions = new Map<string, InstitutionSummary>();
  private nextSeq = 1;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.assignments.clear();
    this.memberships.clear();
    this.institutions.clear();
    this.nextSeq = 1;
  }

  seedInstitution(input: {
    readonly id: string;
    readonly name: string;
    readonly slug?: string;
    readonly status?: 'active' | 'suspended';
  }): InstitutionSummary {
    const id = assertValidAccessId(input.id, 'institutionId');
    const now = new Date().toISOString();
    const record: InstitutionSummary = {
      id,
      schemaVersion: 1,
      name: input.name,
      slug: input.slug ?? id,
      status: input.status ?? 'active',
      createdAt: now,
      updatedAt: now,
    };
    this.institutions.set(id, record);
    return cloneInstitution(record);
  }

  async listActiveRoleAssignments(
    userId: string,
    now: Date = new Date(),
  ): Promise<RoleAssignment[]> {
    const safeUserId = assertValidAccessId(userId, 'userId');
    const result: RoleAssignment[] = [];

    for (const assignment of this.assignments.values()) {
      if (
        assignment.userId === safeUserId &&
        isAssignmentCurrentlyActive(assignment, now)
      ) {
        result.push(cloneAssignment(assignment));
      }
    }

    return result;
  }

  async listMembershipsForUser(
    userId: string,
  ): Promise<InstitutionMembership[]> {
    const safeUserId = assertValidAccessId(userId, 'userId');
    const result: InstitutionMembership[] = [];

    for (const membership of this.memberships.values()) {
      if (membership.userId === safeUserId) {
        result.push(cloneMembership(membership));
      }
    }

    return result;
  }

  async getInstitution(
    institutionId: string,
  ): Promise<InstitutionSummary | null> {
    const safeId = assertValidAccessId(institutionId, 'institutionId');
    const found = this.institutions.get(safeId);
    return found ? cloneInstitution(found) : null;
  }

  async grantRoleAssignment(
    input: GrantRoleAssignmentInput,
  ): Promise<RoleAssignment> {
    const userId = assertValidAccessId(input.userId, 'userId');
    const scopeId = assertValidAccessId(input.scopeId, 'scopeId');
    const grantedBy = assertValidAccessId(input.grantedBy, 'grantedBy');
    const tenantId =
      input.tenantId !== null
        ? assertValidAccessId(input.tenantId, 'tenantId')
        : null;

    const now = new Date().toISOString();
    const id = `ra_${this.nextSeq++}`;

    const record: RoleAssignment = {
      id,
      schemaVersion: 1,
      userId,
      role: input.role,
      scopeType: input.scopeType,
      scopeId,
      tenantId,
      status: input.status,
      grantedBy,
      grantedAt: input.grantedAt || now,
      revokedAt: null,
      ...(input.expiresAt !== undefined ? { expiresAt: input.expiresAt } : {}),
      createdAt: now,
      updatedAt: now,
    };

    this.assignments.set(id, record);
    return cloneAssignment(record);
  }

  async revokeRoleAssignmentsForTenant(
    userId: string,
    tenantId: string,
    revokedAtIso: string,
  ): Promise<number> {
    const safeUserId = assertValidAccessId(userId, 'userId');
    const safeTenantId = assertValidAccessId(tenantId, 'tenantId');
    let count = 0;

    for (const [id, assignment] of this.assignments.entries()) {
      if (
        assignment.userId === safeUserId &&
        assignment.tenantId === safeTenantId &&
        assignment.status !== 'revoked'
      ) {
        this.assignments.set(id, {
          ...assignment,
          status: 'revoked',
          revokedAt: revokedAtIso,
          updatedAt: revokedAtIso,
        });
        count += 1;
      }
    }

    return count;
  }

  async upsertMembership(
    input: UpsertMembershipInput,
  ): Promise<InstitutionMembership> {
    const institutionId = assertValidAccessId(
      input.institutionId,
      'institutionId',
    );
    const userId = assertValidAccessId(input.userId, 'userId');
    const key = `${institutionId}:${userId}`;
    const existing = this.memberships.get(key);
    const now = new Date().toISOString();

    const record: InstitutionMembership = {
      id: existing?.id ?? userId,
      schemaVersion: 1,
      institutionId,
      userId,
      membershipStatus: input.membershipStatus,
      joinedAt: input.joinedAt ?? existing?.joinedAt ?? null,
      departedAt:
        input.departedAt !== undefined
          ? input.departedAt
          : input.membershipStatus === 'departed'
            ? now
            : null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    this.memberships.set(key, record);

    if (!this.institutions.has(institutionId)) {
      this.seedInstitution({
        id: institutionId,
        name: institutionId,
      });
    }

    return cloneMembership(record);
  }
}
