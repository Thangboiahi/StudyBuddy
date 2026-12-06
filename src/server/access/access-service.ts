import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import type { AppShellNavItem } from '@/components/layout/AppShell';
import { FirestoreAccessRepository } from './firestore-access-repository';
import {
  assertValidAccessId,
  isAssignmentCurrentlyActive,
  type AccessDecision,
  type AccessRepository,
  type InstitutionMembership,
  type InstitutionSummary,
  type RoleAssignment,
  type RoleKind,
  type UserAccessSnapshot,
  type WorkspaceKey,
} from './types';

export const defaultAccessRepository: AccessRepository =
  new FirestoreAccessRepository();

let testingAccessRepository: AccessRepository | null = null;

export function getActiveAccessRepository(): AccessRepository {
  if (testingAccessRepository) {
    return testingAccessRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().access;
  }
  return defaultAccessRepository;
}

export function setAccessRepositoryForTesting(
  repository: AccessRepository | null,
): void {
  testingAccessRepository = repository;
}

const INSTITUTION_ROLES: ReadonlySet<RoleKind> = new Set([
  'institution_admin',
  'teacher',
  'student',
  'institution_member',
]);

function dedupeRoles(roles: readonly RoleKind[]): RoleKind[] {
  return Array.from(new Set(roles));
}

function isMembershipActiveForInstitution(
  membership: InstitutionMembership,
  institutionsById: ReadonlyMap<string, InstitutionSummary>,
): boolean {
  if (membership.membershipStatus !== 'active') {
    return false;
  }
  const inst = institutionsById.get(membership.institutionId);
  if (inst && inst.status === 'suspended') {
    return false;
  }
  return true;
}

export function deriveSnapshotFromRecords(params: {
  readonly userId: string;
  readonly assignments: readonly RoleAssignment[];
  readonly memberships: readonly InstitutionMembership[];
  readonly institutions?: readonly InstitutionSummary[];
  readonly now?: Date;
}): UserAccessSnapshot {
  const safeUserId = assertValidAccessId(params.userId, 'userId');
  const now = params.now ?? new Date();
  const institutions = params.institutions ?? [];
  const institutionsById = new Map<string, InstitutionSummary>(
    institutions.map((item) => [item.id, item]),
  );

  const activeMembershipTenants = new Set<string>();
  for (const membership of params.memberships) {
    if (
      membership.userId === safeUserId &&
      isMembershipActiveForInstitution(membership, institutionsById)
    ) {
      activeMembershipTenants.add(membership.institutionId);
    }
  }

  const effectiveAssignments: RoleAssignment[] = [];
  for (const assignment of params.assignments) {
    if (
      assignment.userId !== safeUserId ||
      !isAssignmentCurrentlyActive(assignment, now)
    ) {
      continue;
    }

    if (assignment.tenantId !== null) {
      if (!activeMembershipTenants.has(assignment.tenantId)) {
        continue;
      }
      effectiveAssignments.push(assignment);
      continue;
    }

    // Institutional roles without an explicit tenantId are never valid.
    if (INSTITUTION_ROLES.has(assignment.role)) {
      continue;
    }

    effectiveAssignments.push(assignment);
  }

  const roles = dedupeRoles([
    'independent_learner',
    ...effectiveAssignments.map((item) => item.role),
  ]);

  const activeInstitutionalTenants = effectiveAssignments
    .filter(
      (item): item is RoleAssignment & { readonly tenantId: string } =>
        item.tenantId !== null && INSTITUTION_ROLES.has(item.role),
    )
    .map((item) => item.tenantId);

  const firstActiveMembershipTenant =
    params.memberships.find((item) =>
      isMembershipActiveForInstitution(item, institutionsById),
    )?.institutionId ?? null;

  const activeTenantId =
    activeInstitutionalTenants[0] ?? firstActiveMembershipTenant;

  const allowedWorkspaces: WorkspaceKey[] = ['app'];
  if (activeInstitutionalTenants.length > 0) {
    allowedWorkspaces.push('institution');
  }
  if (roles.includes('creator')) {
    allowedWorkspaces.push('creator');
  }
  if (roles.includes('platform_admin')) {
    allowedWorkspaces.push('admin');
  }

  return {
    userId: safeUserId,
    roles,
    activeAssignments: effectiveAssignments,
    allAssignments: [...params.assignments],
    memberships: [...params.memberships],
    institutions: [...institutions],
    activeTenantId,
    allowedWorkspaces,
  };
}

export async function buildUserAccessSnapshot(
  userId: string,
  now: Date = new Date(),
  repository: AccessRepository = getActiveAccessRepository(),
): Promise<UserAccessSnapshot> {
  const safeUserId = assertValidAccessId(userId, 'userId');

  if (!repository.isConfigured()) {
    return {
      userId: safeUserId,
      roles: ['independent_learner'],
      activeAssignments: [],
      allAssignments: [],
      memberships: [],
      institutions: [],
      activeTenantId: null,
      allowedWorkspaces: ['app'],
    };
  }

  const [assignments, memberships] = await Promise.all([
    repository.listActiveRoleAssignments(safeUserId, now),
    repository.listMembershipsForUser(safeUserId),
  ]);

  const uniqueInstitutionIds = Array.from(
    new Set(memberships.map((item) => item.institutionId)),
  );
  const institutionLookups = await Promise.all(
    uniqueInstitutionIds.map((id) => repository.getInstitution(id)),
  );
  const institutions = institutionLookups.filter(
    (item): item is InstitutionSummary => item !== null,
  );

  return deriveSnapshotFromRecords({
    userId: safeUserId,
    assignments,
    memberships,
    institutions,
    now,
  });
}

export interface EvaluateWorkspaceAccessParams {
  readonly userId: string | null;
  readonly workspace: WorkspaceKey;
  readonly tenantId?: string | null;
  readonly requireInstitutionAdmin?: boolean;
  readonly snapshot?: UserAccessSnapshot;
  readonly repository?: AccessRepository;
  readonly now?: Date;
}

export async function evaluateWorkspaceAccess(
  params: EvaluateWorkspaceAccessParams,
): Promise<AccessDecision> {
  if (!params.userId || params.userId.trim().length === 0) {
    return {
      allowed: false,
      reasonCode: 'DENIED_UNAUTHENTICATED',
      matchedAssignmentIds: [],
      tenantId: null,
    };
  }

  const snapshot =
    params.snapshot ??
    (await buildUserAccessSnapshot(
      params.userId,
      params.now,
      params.repository ?? getActiveAccessRepository(),
    ));

  if (params.workspace === 'app') {
    if (params.tenantId) {
      return {
        allowed: false,
        reasonCode: 'DENIED_PERSONAL_BOUNDARY',
        matchedAssignmentIds: [],
        tenantId: params.tenantId,
      };
    }

    return {
      allowed: true,
      reasonCode: 'GRANTED_PERSONAL_ACCOUNT',
      matchedAssignmentIds: [],
      tenantId: null,
    };
  }

  if (params.workspace === 'creator') {
    const matched = snapshot.activeAssignments.filter(
      (item) => item.role === 'creator' && item.tenantId === null,
    );
    if (matched.length === 0) {
      return {
        allowed: false,
        reasonCode: 'DENIED_MISSING_ROLE',
        matchedAssignmentIds: [],
        tenantId: null,
      };
    }
    return {
      allowed: true,
      reasonCode: 'GRANTED_SCOPED_ROLE',
      matchedAssignmentIds: matched.map((item) => item.id),
      tenantId: null,
    };
  }

  if (params.workspace === 'admin') {
    const matched = snapshot.activeAssignments.filter(
      (item) =>
        item.role === 'platform_admin' &&
        item.scopeType === 'global' &&
        item.tenantId === null,
    );
    if (matched.length === 0) {
      return {
        allowed: false,
        reasonCode: 'DENIED_MISSING_ROLE',
        matchedAssignmentIds: [],
        tenantId: null,
      };
    }
    return {
      allowed: true,
      reasonCode: 'GRANTED_SCOPED_ROLE',
      matchedAssignmentIds: matched.map((item) => item.id),
      tenantId: null,
    };
  }

  // WorkspaceKey === 'institution'
  const requestedTenantId = params.tenantId?.trim() || null;
  const targetTenantId = requestedTenantId ?? snapshot.activeTenantId;

  if (!targetTenantId) {
    // Check if the user has any inactive membership so we return DENIED_MEMBERSHIP_INACTIVE where applicable.
    const hasInactiveMembership = snapshot.memberships.some(
      (item) => item.membershipStatus !== 'active',
    );
    return {
      allowed: false,
      reasonCode: hasInactiveMembership
        ? 'DENIED_MEMBERSHIP_INACTIVE'
        : 'DENIED_MISSING_ROLE',
      matchedAssignmentIds: [],
      tenantId: null,
    };
  }

  const membershipForTenant = snapshot.memberships.find(
    (item) => item.institutionId === targetTenantId,
  );
  const institutionsById = new Map(
    snapshot.institutions.map((item) => [item.id, item]),
  );

  if (membershipForTenant && !isMembershipActiveForInstitution(membershipForTenant, institutionsById)) {
    return {
      allowed: false,
      reasonCode: 'DENIED_MEMBERSHIP_INACTIVE',
      matchedAssignmentIds: [],
      tenantId: targetTenantId,
    };
  }

  if (!membershipForTenant) {
    const hasOtherTenantActivity =
      snapshot.memberships.some((item) => item.membershipStatus === 'active') ||
      snapshot.activeAssignments.some((item) => item.tenantId !== null);

    return {
      allowed: false,
      reasonCode: hasOtherTenantActivity
        ? 'DENIED_TENANT_MISMATCH'
        : 'DENIED_MISSING_ROLE',
      matchedAssignmentIds: [],
      tenantId: targetTenantId,
    };
  }

  const tenantAssignments = snapshot.activeAssignments.filter(
    (item) =>
      item.tenantId === targetTenantId && INSTITUTION_ROLES.has(item.role),
  );

  if (tenantAssignments.length === 0) {
    return {
      allowed: false,
      reasonCode: 'DENIED_MISSING_ROLE',
      matchedAssignmentIds: [],
      tenantId: targetTenantId,
    };
  }

  if (params.requireInstitutionAdmin) {
    const adminMatches = tenantAssignments.filter(
      (item) =>
        item.role === 'institution_admin' &&
        item.scopeType === 'institution' &&
        item.scopeId === targetTenantId,
    );
    if (adminMatches.length === 0) {
      return {
        allowed: false,
        reasonCode: 'DENIED_MISSING_ROLE',
        matchedAssignmentIds: [],
        tenantId: targetTenantId,
      };
    }
    return {
      allowed: true,
      reasonCode: 'GRANTED_SCOPED_ROLE',
      matchedAssignmentIds: adminMatches.map((item) => item.id),
      tenantId: targetTenantId,
    };
  }

  return {
    allowed: true,
    reasonCode: 'GRANTED_SCOPED_ROLE',
    matchedAssignmentIds: tenantAssignments.map((item) => item.id),
    tenantId: targetTenantId,
  };
}

/**
 * Enforces strict personal-vs-institutional isolation per ADR-0007 and Blueprint §3.
 * Institutional roles/admins NEVER obtain implicit access to another learner's personal records.
 */
export function assertPersonalRecordAccess(params: {
  readonly actorUserId: string;
  readonly ownerUserId: string;
  readonly requestedViaTenantId?: string | null;
}): AccessDecision {
  if (
    params.requestedViaTenantId !== undefined &&
    params.requestedViaTenantId !== null &&
    params.requestedViaTenantId.trim().length > 0
  ) {
    return {
      allowed: false,
      reasonCode: 'DENIED_PERSONAL_BOUNDARY',
      matchedAssignmentIds: [],
      tenantId: params.requestedViaTenantId.trim(),
    };
  }

  if (
    params.actorUserId.trim().length === 0 ||
    params.ownerUserId.trim().length === 0 ||
    params.actorUserId !== params.ownerUserId
  ) {
    return {
      allowed: false,
      reasonCode: 'DENIED_PERSONAL_BOUNDARY',
      matchedAssignmentIds: [],
      tenantId: null,
    };
  }

  return {
    allowed: true,
    reasonCode: 'GRANTED_PERSONAL_ACCOUNT',
    matchedAssignmentIds: [],
    tenantId: null,
  };
}

export function buildAuthorizedWorkspaceNav(
  allowedWorkspaces: readonly WorkspaceKey[],
  activePath: '/app' | '/app/account' | '/institution' | '/creator' | '/admin',
): AppShellNavItem[] {
  const items: AppShellNavItem[] = [
    {
      href: '/app',
      label: 'Personal Learner',
      shortLabel: 'LN',
      active: activePath === '/app',
    },
    {
      href: '/app/account',
      label: 'Account & Preferences',
      shortLabel: 'AC',
      active: activePath === '/app/account',
    },
  ];

  if (allowedWorkspaces.includes('institution')) {
    items.push({
      href: '/institution',
      label: 'Institution Workspace',
      shortLabel: 'IN',
      active: activePath === '/institution',
    });
  }

  if (allowedWorkspaces.includes('creator')) {
    items.push({
      href: '/creator',
      label: 'Creator Studio',
      shortLabel: 'CR',
      active: activePath === '/creator',
    });
  }

  if (allowedWorkspaces.includes('admin')) {
    items.push({
      href: '/admin',
      label: 'Platform Admin',
      shortLabel: 'AD',
      active: activePath === '/admin',
    });
  }

  items.push({
    href: '/theme',
    label: 'Theme Studio',
    shortLabel: 'TH',
  });

  return items;
}
