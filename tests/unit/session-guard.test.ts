import { describe, expect, it } from 'vitest';
import { sanitizeReturnTo, sanitizeReturnUrl } from '@/lib/security/redirect';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  CookieSessionProvider,
  DenyByDefaultSessionProvider,
  requireAuth,
  requireWorkspaceAccess,
} from '@/server/auth/session-guard';
import { createSessionService } from '@/server/auth/session-service';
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
  it('fails closed with 401 and safe signInUrl by default when no verified session exists', async () => {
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
      signInUrl: '/auth/sign-in?returnTo=%2Fapp',
    });

    const externalRedirectAttempt = await requireWorkspaceAccess('app', {
      returnTo: 'https://evil.example/steal',
    });
    expect(externalRedirectAttempt).toEqual({
      allowed: false,
      status: 401,
      reason: 'unauthenticated',
      workspace: 'app',
      signInUrl: '/auth/sign-in?returnTo=%2Fapp',
    });

    const stubProvider = new DenyByDefaultSessionProvider();
    expect(await stubProvider.getVerifiedSession()).toBeNull();
  });

  it('allows verified universal user from session cookie into app workspace and denies privileged workspaces', async () => {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const mockAdapter: SessionAuthAdapter = {
      providerName: 'mock-firebase',
      isConfigured: () => true,
      async createSessionCookie(idToken) {
        return `cookie:${idToken}`;
      },
      async verifySessionCookie(cookie) {
        if (cookie === 'expired-cookie') {
          throw new AuthServiceError('SESSION_EXPIRED', 'Expired');
        }
        if (cookie === 'revoked-cookie') {
          throw new AuthServiceError('SESSION_REVOKED', 'Revoked');
        }
        if (cookie !== 'valid-session-cookie') {
          throw new AuthServiceError('INVALID_TOKEN', 'Invalid');
        }
        return {
          uid: 'uid_universal_42',
          email: 'learner@studybuddy.test',
          emailVerified: true,
          displayName: 'Universal Learner',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      },
      async revokeUserSessions() {},
    };

    const service = createSessionService(mockAdapter);
    const validProvider = new CookieSessionProvider('valid-session-cookie', service);

    const appAccess = await requireWorkspaceAccess('app', {
      provider: validProvider,
    });
    expect(appAccess.allowed).toBe(true);
    if (appAccess.allowed) {
      expect(appAccess.actor.userId).toBe('uid_universal_42');
      expect(appAccess.actor.roles).toEqual(['independent_learner']);
    }

    expect(
      await requireWorkspaceAccess('institution', { provider: validProvider }),
    ).toEqual({
      allowed: false,
      status: 403,
      reason: 'forbidden',
      workspace: 'institution',
    });

    expect(
      await requireWorkspaceAccess('creator', { provider: validProvider }),
    ).toEqual({
      allowed: false,
      status: 403,
      reason: 'forbidden',
      workspace: 'creator',
    });

    expect(
      await requireWorkspaceAccess('admin', { provider: validProvider }),
    ).toEqual({
      allowed: false,
      status: 403,
      reason: 'forbidden',
      workspace: 'admin',
    });

    for (const badCookie of [undefined, 'expired-cookie', 'revoked-cookie']) {
      const denied = await requireWorkspaceAccess('app', {
        provider: new CookieSessionProvider(badCookie, service),
      });
      expect(denied).toEqual({
        allowed: false,
        status: 401,
        reason: 'unauthenticated',
        workspace: 'app',
        signInUrl: '/auth/sign-in?returnTo=%2Fapp',
      });
    }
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
    expect(sanitizeReturnTo('/app/planner?view=week#today')).toBe(
      '/app/planner?view=week#today',
    );
  });

  it('rejects external URLs, protocol-relative URLs, backslashes, and control chars', () => {
    expect(sanitizeReturnTo('https://evil.example/phish')).toBe('/app');
    expect(sanitizeReturnTo('http://evil.example')).toBe('/app');
    expect(sanitizeReturnTo('//evil.example/app')).toBe('/app');
    expect(sanitizeReturnTo('/\\evil.example')).toBe('/app');
    expect(sanitizeReturnTo('javascript:alert(1)')).toBe('/app');
    expect(sanitizeReturnTo('/app\r\nSet-Cookie: a=b')).toBe('/app');
    expect(sanitizeReturnTo('')).toBe('/app');
    expect(sanitizeReturnTo(undefined)).toBe('/app');
  });
});
