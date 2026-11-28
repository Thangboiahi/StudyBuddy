import { describe, expect, it } from 'vitest';
import { sanitizeReturnUrl } from '@/lib/security/redirect';
import {
  DenyByDefaultSessionProvider,
  requireAuth,
  requireWorkspaceAccess,
} from '@/server/auth/session-guard';
import type { ActorContext, AuthSessionPort } from '@/server/auth/types';

function createMockSessionProvider(
  actor: ActorContext | null,
): AuthSessionPort {
  return {
    async getVerifiedSession() {
      return actor;
    },
  };
}

describe('Server-side session and workspace access guards (ADR-0003)', () => {
  it('fails closed with 401 by default when no verified session exists', async () => {
    const authResult = await requireAuth();
    expect(authResult).toEqual({
      allowed: false,
      status: 401,
      reason: 'unauthenticated',
    });

    const workspaceResult = await requireWorkspaceAccess('learner');
    expect(workspaceResult).toEqual({
      allowed: false,
      status: 401,
      reason: 'unauthenticated',
      workspace: 'learner',
    });

    const stubProvider = new DenyByDefaultSessionProvider();
    expect(await stubProvider.getVerifiedSession()).toBeNull();
  });

  it('allows concurrent roles on a single universal account for authorised workspaces', async () => {
    const actor: ActorContext = {
      userId: 'user_universal_123',
      roles: ['independent_learner', 'creator'],
      sessionIssuedAt: '2026-11-28T00:00:00.000Z',
    };
    const provider = createMockSessionProvider(actor);

    const learnerAccess = await requireWorkspaceAccess('learner', { provider });
    expect(learnerAccess).toEqual({
      allowed: true,
      actor,
      workspace: 'learner',
    });

    const creatorAccess = await requireWorkspaceAccess('creator', { provider });
    expect(creatorAccess).toEqual({
      allowed: true,
      actor,
      workspace: 'creator',
    });

    const adminAccess = await requireWorkspaceAccess('admin', { provider });
    expect(adminAccess).toEqual({
      allowed: false,
      status: 403,
      reason: 'forbidden',
      workspace: 'admin',
    });
  });

  it('enforces explicit institutional tenant scoping and blocks cross-tenant access', async () => {
    const teacherWithoutTenant = createMockSessionProvider({
      userId: 'user_teacher_1',
      roles: ['independent_learner', 'teacher'],
      sessionIssuedAt: '2026-11-28T00:00:00.000Z',
    });

    expect(
      await requireWorkspaceAccess('institution', {
        provider: teacherWithoutTenant,
      }),
    ).toEqual({
      allowed: false,
      status: 403,
      reason: 'missing_tenant_scope',
      workspace: 'institution',
    });

    const tenantActor: ActorContext = {
      userId: 'user_teacher_1',
      roles: ['independent_learner', 'teacher'],
      activeTenantId: 'tenant_alpha',
      sessionIssuedAt: '2026-11-28T00:00:00.000Z',
    };
    const tenantProvider = createMockSessionProvider(tenantActor);

    expect(
      await requireWorkspaceAccess('institution', {
        provider: tenantProvider,
        requiredTenantId: 'tenant_beta',
      }),
    ).toEqual({
      allowed: false,
      status: 403,
      reason: 'forbidden',
      workspace: 'institution',
    });

    expect(
      await requireWorkspaceAccess('institution', {
        provider: tenantProvider,
        requiredTenantId: 'tenant_alpha',
      }),
    ).toEqual({
      allowed: true,
      actor: tenantActor,
      workspace: 'institution',
    });
  });
});

describe('Open-redirect return URL sanitization (ADR-0003)', () => {
  it('permits safe internal relative paths', () => {
    expect(sanitizeReturnUrl('/app')).toBe('/app');
    expect(sanitizeReturnUrl('/app/planner?view=week#today')).toBe(
      '/app/planner?view=week#today',
    );
  });

  it('rejects external URLs, protocol-relative URLs, backslashes, and control chars', () => {
    expect(sanitizeReturnUrl('https://evil.example/phish')).toBe('/app');
    expect(sanitizeReturnUrl('http://evil.example')).toBe('/app');
    expect(sanitizeReturnUrl('//evil.example/app')).toBe('/app');
    expect(sanitizeReturnUrl('/\\evil.example')).toBe('/app');
    expect(sanitizeReturnUrl('javascript:alert(1)')).toBe('/app');
    expect(sanitizeReturnUrl('/app\r\nSet-Cookie: a=b')).toBe('/app');
    expect(sanitizeReturnUrl('')).toBe('/app');
    expect(sanitizeReturnUrl(undefined)).toBe('/app');
  });
});
