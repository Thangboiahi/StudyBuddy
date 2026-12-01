import { afterEach, describe, expect, it } from 'vitest';
import { GET as accessSnapshotGet } from '@/app/api/access/snapshot/route';
import {
  assertPersonalRecordAccess,
  buildAuthorizedWorkspaceNav,
  buildUserAccessSnapshot,
  evaluateWorkspaceAccess,
  setAccessRepositoryForTesting,
} from '@/server/access/access-service';
import { FirestoreAccessRepository } from '@/server/access/firestore-access-repository';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { AccessRepositoryError } from '@/server/access/types';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  CookieSessionProvider,
  requireWorkspaceAccess,
} from '@/server/auth/session-guard';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';

function createMockAuthAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-access-session',
    isConfigured: () => true,
    async createSessionCookie(idToken) {
      return `cookie:${idToken}`;
    },
    async verifySessionCookie(cookie) {
      if (cookie === 'cookie-multi-role') {
        return {
          uid: 'user-multi',
          email: 'multi@studybuddy.test',
          emailVerified: true,
          displayName: 'Multi Role Learner',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      if (cookie === 'cookie-baseline') {
        return {
          uid: 'user-baseline',
          email: 'baseline@studybuddy.test',
          emailVerified: true,
          displayName: 'Baseline Learner',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
    },
    async revokeUserSessions() {},
  };
}

afterEach(() => {
  setAccessRepositoryForTesting(null);
  setSessionServiceForTesting(null);
});

describe('Scoped role assignments, memberships, and tenant isolation (ADR-0007)', () => {
  it('allows baseline independent_learner only in app workspace and denies institution, creator, and admin', async () => {
    const repo = new MemoryAccessRepository();

    expect(
      await evaluateWorkspaceAccess({
        userId: null,
        workspace: 'app',
        repository: repo,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_UNAUTHENTICATED',
    });

    const snapshot = await buildUserAccessSnapshot('user-baseline', new Date(), repo);
    expect(snapshot.roles).toEqual(['independent_learner']);
    expect(snapshot.allowedWorkspaces).toEqual(['app']);
    expect(snapshot.activeTenantId).toBeNull();

    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-baseline',
        workspace: 'app',
        snapshot,
      }),
    ).toMatchObject({
      allowed: true,
      reasonCode: 'GRANTED_PERSONAL_ACCOUNT',
      tenantId: null,
    });

    for (const restricted of ['institution', 'creator', 'admin'] as const) {
      expect(
        await evaluateWorkspaceAccess({
          userId: 'user-baseline',
          workspace: restricted,
          snapshot,
        }),
      ).toMatchObject({
        allowed: false,
        reasonCode: 'DENIED_MISSING_ROLE',
      });
    }
  });

  it('enforces membership != admin and blocks implicit upward/cross-tenant privilege inheritance', async () => {
    const repo = new MemoryAccessRepository();
    repo.seedInstitution({ id: 'inst-1', name: 'Northbridge College' });
    repo.seedInstitution({ id: 'inst-2', name: 'Southgate Academy' });

    await repo.upsertMembership({
      institutionId: 'inst-1',
      userId: 'user-member',
      membershipStatus: 'active',
      joinedAt: '2026-11-28T00:00:00.000Z',
    });

    await repo.grantRoleAssignment({
      userId: 'user-member',
      role: 'institution_member',
      scopeType: 'institution',
      scopeId: 'inst-1',
      tenantId: 'inst-1',
      status: 'active',
      grantedBy: 'admin-1',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });

    await repo.grantRoleAssignment({
      userId: 'user-member',
      role: 'teacher',
      scopeType: 'course_class_batch',
      scopeId: 'batch-math-101',
      tenantId: 'inst-1',
      status: 'active',
      grantedBy: 'admin-1',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });

    const snapshot = await buildUserAccessSnapshot('user-member', new Date(), repo);
    expect(snapshot.roles).toContain('institution_member');
    expect(snapshot.roles).toContain('teacher');
    expect(snapshot.roles).not.toContain('institution_admin');
    expect(snapshot.roles).not.toContain('platform_admin');

    // Allowed into inst-1 non-admin workspace
    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-member',
        workspace: 'institution',
        tenantId: 'inst-1',
        snapshot,
      }),
    ).toMatchObject({
      allowed: true,
      reasonCode: 'GRANTED_SCOPED_ROLE',
      tenantId: 'inst-1',
    });

    // Membership + teacher role in inst-1 NEVER implies institution_admin
    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-member',
        workspace: 'institution',
        tenantId: 'inst-1',
        requireInstitutionAdmin: true,
        snapshot,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_MISSING_ROLE',
      tenantId: 'inst-1',
    });

    // Cross-tenant attempt into inst-2 fails closed with DENIED_TENANT_MISMATCH
    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-member',
        workspace: 'institution',
        tenantId: 'inst-2',
        snapshot,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_TENANT_MISMATCH',
      tenantId: 'inst-2',
    });

    // Never implies platform_admin
    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-member',
        workspace: 'admin',
        snapshot,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_MISSING_ROLE',
    });
  });

  it('prevents cross-tenant leakage even for institution_admin and requires global platform_admin for admin workspace', async () => {
    const repo = new MemoryAccessRepository();
    repo.seedInstitution({ id: 'inst-alpha', name: 'Alpha' });
    repo.seedInstitution({ id: 'inst-beta', name: 'Beta' });

    await repo.upsertMembership({
      institutionId: 'inst-alpha',
      userId: 'user-inst-admin',
      membershipStatus: 'active',
      joinedAt: '2026-11-28T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-inst-admin',
      role: 'institution_admin',
      scopeType: 'institution',
      scopeId: 'inst-alpha',
      tenantId: 'inst-alpha',
      status: 'active',
      grantedBy: 'platform-root',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });

    const snapshot = await buildUserAccessSnapshot('user-inst-admin', new Date(), repo);

    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-inst-admin',
        workspace: 'institution',
        tenantId: 'inst-alpha',
        requireInstitutionAdmin: true,
        snapshot,
      }),
    ).toMatchObject({
      allowed: true,
      reasonCode: 'GRANTED_SCOPED_ROLE',
      tenantId: 'inst-alpha',
    });

    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-inst-admin',
        workspace: 'institution',
        tenantId: 'inst-beta',
        requireInstitutionAdmin: true,
        snapshot,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_TENANT_MISMATCH',
      tenantId: 'inst-beta',
    });

    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-inst-admin',
        workspace: 'admin',
        snapshot,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_MISSING_ROLE',
    });

    // Personal workspace never accepts institutional tenant context
    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-inst-admin',
        workspace: 'app',
        tenantId: 'inst-alpha',
        snapshot,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_PERSONAL_BOUNDARY',
    });
  });

  it('supports concurrent multi-institution and creator roles on one universal account', async () => {
    const repo = new MemoryAccessRepository();
    repo.seedInstitution({ id: 'inst-one', name: 'Institute One' });
    repo.seedInstitution({ id: 'inst-two', name: 'Institute Two' });

    await repo.upsertMembership({
      institutionId: 'inst-one',
      userId: 'user-multi',
      membershipStatus: 'active',
      joinedAt: '2026-11-28T00:00:00.000Z',
    });
    await repo.upsertMembership({
      institutionId: 'inst-two',
      userId: 'user-multi',
      membershipStatus: 'active',
      joinedAt: '2026-11-28T00:00:00.000Z',
    });

    await repo.grantRoleAssignment({
      userId: 'user-multi',
      role: 'student',
      scopeType: 'institution',
      scopeId: 'inst-one',
      tenantId: 'inst-one',
      status: 'active',
      grantedBy: 'admin-1',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-multi',
      role: 'teacher',
      scopeType: 'institution',
      scopeId: 'inst-two',
      tenantId: 'inst-two',
      status: 'active',
      grantedBy: 'admin-2',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-multi',
      role: 'creator',
      scopeType: 'global',
      scopeId: 'global',
      tenantId: null,
      status: 'active',
      grantedBy: 'platform-root',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });

    const snapshot = await buildUserAccessSnapshot('user-multi', new Date(), repo);
    expect(snapshot.roles).toEqual([
      'independent_learner',
      'student',
      'teacher',
      'creator',
    ]);
    expect(snapshot.allowedWorkspaces).toEqual(['app', 'institution', 'creator']);
    expect(snapshot.institutions.map((item) => item.id).sort()).toEqual([
      'inst-one',
      'inst-two',
    ]);

    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-multi',
        workspace: 'institution',
        tenantId: 'inst-two',
        snapshot,
      }),
    ).toMatchObject({
      allowed: true,
      reasonCode: 'GRANTED_SCOPED_ROLE',
      tenantId: 'inst-two',
    });

    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-multi',
        workspace: 'creator',
        snapshot,
      }),
    ).toMatchObject({
      allowed: true,
      reasonCode: 'GRANTED_SCOPED_ROLE',
    });

    const nav = buildAuthorizedWorkspaceNav(snapshot.allowedWorkspaces, '/app');
    expect(nav.map((item) => item.href)).toEqual([
      '/app',
      '/app/account',
      '/institution',
      '/creator',
      '/theme',
    ]);
  });

  it('revokes tenant access cleanly when leaving an institution while keeping universal personal learner account active', async () => {
    const repo = new MemoryAccessRepository();
    repo.seedInstitution({ id: 'inst-leave', name: 'Leaving College' });

    await repo.upsertMembership({
      institutionId: 'inst-leave',
      userId: 'user-departing',
      membershipStatus: 'active',
      joinedAt: '2026-11-01T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-departing',
      role: 'student',
      scopeType: 'institution',
      scopeId: 'inst-leave',
      tenantId: 'inst-leave',
      status: 'active',
      grantedBy: 'admin-1',
      grantedAt: '2026-11-01T00:00:00.000Z',
    });

    // Depart institution
    await repo.upsertMembership({
      institutionId: 'inst-leave',
      userId: 'user-departing',
      membershipStatus: 'departed',
      joinedAt: '2026-11-01T00:00:00.000Z',
      departedAt: '2026-11-28T00:00:00.000Z',
    });
    const revokedCount = await repo.revokeRoleAssignmentsForTenant(
      'user-departing',
      'inst-leave',
      '2026-11-28T00:00:00.000Z',
    );
    expect(revokedCount).toBe(1);

    const afterDeparture = await buildUserAccessSnapshot(
      'user-departing',
      new Date(),
      repo,
    );
    expect(afterDeparture.roles).toEqual(['independent_learner']);
    expect(afterDeparture.allowedWorkspaces).toEqual(['app']);

    // Denied from institution workspace
    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-departing',
        workspace: 'institution',
        tenantId: 'inst-leave',
        snapshot: afterDeparture,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_MEMBERSHIP_INACTIVE',
      tenantId: 'inst-leave',
    });

    // Universal personal account stays completely intact
    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-departing',
        workspace: 'app',
        snapshot: afterDeparture,
      }),
    ).toMatchObject({
      allowed: true,
      reasonCode: 'GRANTED_PERSONAL_ACCOUNT',
    });
  });

  it('ignores expired role assignments and suspended institutions', async () => {
    const repo = new MemoryAccessRepository();
    repo.seedInstitution({
      id: 'inst-suspended',
      name: 'Suspended Org',
      status: 'suspended',
    });
    await repo.upsertMembership({
      institutionId: 'inst-suspended',
      userId: 'user-time',
      membershipStatus: 'active',
      joinedAt: '2026-11-01T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-time',
      role: 'teacher',
      scopeType: 'institution',
      scopeId: 'inst-suspended',
      tenantId: 'inst-suspended',
      status: 'active',
      grantedBy: 'admin-1',
      grantedAt: '2026-11-01T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-time',
      role: 'creator',
      scopeType: 'global',
      scopeId: 'global',
      tenantId: null,
      status: 'active',
      grantedBy: 'root',
      grantedAt: '2026-11-01T00:00:00.000Z',
      expiresAt: '2026-11-20T00:00:00.000Z',
    });

    const snapshot = await buildUserAccessSnapshot(
      'user-time',
      new Date('2026-11-28T00:00:00.000Z'),
      repo,
    );
    expect(snapshot.roles).toEqual(['independent_learner']);
    expect(snapshot.allowedWorkspaces).toEqual(['app']);

    expect(
      await evaluateWorkspaceAccess({
        userId: 'user-time',
        workspace: 'institution',
        tenantId: 'inst-suspended',
        snapshot,
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_MEMBERSHIP_INACTIVE',
    });
  });

  it('enforces assertPersonalRecordAccess against cross-user and institutional bypasses', () => {
    expect(
      assertPersonalRecordAccess({
        actorUserId: 'learner-1',
        ownerUserId: 'learner-1',
      }),
    ).toMatchObject({
      allowed: true,
      reasonCode: 'GRANTED_PERSONAL_ACCOUNT',
    });

    expect(
      assertPersonalRecordAccess({
        actorUserId: 'inst-admin-1',
        ownerUserId: 'learner-1',
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_PERSONAL_BOUNDARY',
    });

    expect(
      assertPersonalRecordAccess({
        actorUserId: 'learner-1',
        ownerUserId: 'learner-1',
        requestedViaTenantId: 'inst-1',
      }),
    ).toMatchObject({
      allowed: false,
      reasonCode: 'DENIED_PERSONAL_BOUNDARY',
      tenantId: 'inst-1',
    });
  });

  it('fails closed in FirestoreAccessRepository when unconfigured and validates IDs', async () => {
    const memoryRepo = new MemoryAccessRepository();
    await expect(
      memoryRepo.listActiveRoleAssignments('bad/user/id'),
    ).rejects.toMatchObject({
      code: 'INVALID_ACCESS_INPUT',
    });

    const firestoreRepo = new FirestoreAccessRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.listActiveRoleAssignments('user-1'),
    ).rejects.toBeInstanceOf(AccessRepositoryError);
    await expect(
      firestoreRepo.listActiveRoleAssignments('user-1'),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
    await expect(
      firestoreRepo.listMembershipsForUser('user-1'),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
    await expect(firestoreRepo.getInstitution('inst-1')).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
  });
});

describe('CookieSessionProvider + GET /api/access/snapshot integration (P2-04)', () => {
  it('resolves server-side snapshot via CookieSessionProvider and enforces workspace guards', async () => {
    const repo = new MemoryAccessRepository();
    repo.seedInstitution({ id: 'inst-live', name: 'Live University' });
    await repo.upsertMembership({
      institutionId: 'inst-live',
      userId: 'user-multi',
      membershipStatus: 'active',
      joinedAt: '2026-11-28T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-multi',
      role: 'teacher',
      scopeType: 'institution',
      scopeId: 'inst-live',
      tenantId: 'inst-live',
      status: 'active',
      grantedBy: 'admin-live',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });
    await repo.grantRoleAssignment({
      userId: 'user-multi',
      role: 'creator',
      scopeType: 'global',
      scopeId: 'global',
      tenantId: null,
      status: 'active',
      grantedBy: 'platform-root',
      grantedAt: '2026-11-28T00:00:00.000Z',
    });

    setAccessRepositoryForTesting(repo);
    const sessionService = createSessionService(createMockAuthAdapter());
    setSessionServiceForTesting(sessionService);

    const provider = new CookieSessionProvider('cookie-multi-role', sessionService);
    const instAllowed = await requireWorkspaceAccess('institution', {
      provider,
      tenantId: 'inst-live',
    });
    expect(instAllowed.allowed).toBe(true);
    if (instAllowed.allowed) {
      expect(instAllowed.session.activeTenantId).toBe('inst-live');
      expect(instAllowed.session.roles).toEqual([
        'independent_learner',
        'teacher',
        'creator',
      ]);
    }

    const instAdminDenied = await requireWorkspaceAccess('institution', {
      provider,
      tenantId: 'inst-live',
      requireInstitutionAdmin: true,
    });
    expect(instAdminDenied).toMatchObject({
      allowed: false,
      status: 403,
      reasonCode: 'DENIED_MISSING_ROLE',
    });

    // Unauthenticated API snapshot returns 401 with no-store
    const unauthRes = await accessSnapshotGet(
      new Request('http://localhost:3000/api/access/snapshot'),
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get('cache-control')).toBe('no-store');

    // Authenticated API snapshot returns 200 with server-resolved roles & allowedWorkspaces
    const authRes = await accessSnapshotGet(
      new Request('http://localhost:3000/api/access/snapshot', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-multi-role`,
        },
      }),
    );
    expect(authRes.status).toBe(200);
    expect(authRes.headers.get('cache-control')).toBe('no-store');
    const payload = await authRes.json();
    expect(payload).toMatchObject({
      userId: 'user-multi',
      roles: ['independent_learner', 'teacher', 'creator'],
      activeTenantId: 'inst-live',
      allowedWorkspaces: ['app', 'institution', 'creator'],
    });
    expect(payload.memberships).toHaveLength(1);
    expect(payload.activeAssignments).toHaveLength(2);
    expect(payload.institutions).toHaveLength(1);
  });
});
