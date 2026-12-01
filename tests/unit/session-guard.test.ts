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
    expect(workspaceResult).toMatchObject({
      allowed: false,
      ok: false,
      status: 401,
      reason: 'unauthenticated',
      reasonCode: 'DENIED_UNAUTHENTICATED',
      workspace: 'learner',
      signInUrl: '/auth/sign-in?returnTo=%2Fapp',
    });

    const externalRedirectAttempt = await requireWorkspaceAccess('app', {
      returnTo: 'https://evil.example/steal',
    });
    expect(externalRedirectAttempt).toMatchObject({
      allowed: false,
      ok: false,
      status: 401,
      reason: 'unauthenticated',
      reasonCode: 'DENIED_UNAUTHENTICATED',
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
      expect(appAccess.ok).toBe(true);
      expect(appAccess.actor.userId).toBe('uid_universal_42');
      expect(appAccess.session.roles).toEqual(['independent_learner']);
      expect(appAccess.decision.reasonCode).toBe('GRANTED_PERSONAL_ACCOUNT');
    }

    expect(
      await requireWorkspaceAccess('institution', { provider: validProvider }),
    ).toMatchObject({
      allowed: false,
      ok: false,
      status: 403,
      reason: 'missing_tenant_scope',
      reasonCode: 'DENIED_MISSING_ROLE',
      workspace: 'institution',
    });

    expect(
      await requireWorkspaceAccess('creator', { provider: validProvider }),
    ).toMatchObject({
      allowed: false,
      ok: false,
      status: 403,
      reason: 'forbidden',
      reasonCode: 'DENIED_MISSING_ROLE',
      workspace: 'creator',
    });

    expect(
      await requireWorkspaceAccess('admin', { provider: validProvider }),
    ).toMatchObject({
      allowed: false,
      ok: false,
      status: 403,
      reason: 'forbidden',
      reasonCode: 'DENIED_MISSING_ROLE',
      workspace: 'admin',
    });

    for (const badCookie of [undefined, 'expired-cookie', 'revoked-cookie']) {
      const denied = await requireWorkspaceAccess('app', {
        provider: new CookieSessionProvider(badCookie, service),
      });
      expect(denied).toMatchObject({
        allowed: false,
        ok: false,
        status: 401,
        reason: 'unauthenticated',
        reasonCode: 'DENIED_UNAUTHENTICATED',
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
    expect(learnerAccess).toMatchObject({
      allowed: true,
      ok: true,
      actor,
      workspace: 'learner',
      decision: {
        allowed: true,
        reasonCode: 'GRANTED_PERSONAL_ACCOUNT',
      },
    });

    const creatorAccess = await requireWorkspaceAccess('creator', { provider });
    expect(creatorAccess).toMatchObject({
      allowed: true,
      ok: true,
      actor,
      workspace: 'creator',
      decision: {
        allowed: true,
        reasonCode: 'GRANTED_SCOPED_ROLE',
      },
    });

    const adminAccess = await requireWorkspaceAccess('admin', { provider });
    expect(adminAccess).toMatchObject({
      allowed: false,
      ok: false,
      status: 403,
      reason: 'forbidden',
      reasonCode: 'DENIED_MISSING_ROLE',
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
    ).toMatchObject({
      allowed: false,
      ok: false,
      status: 403,
      reason: 'missing_tenant_scope',
      reasonCode: 'DENIED_MISSING_ROLE',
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
    ).toMatchObject({
      allowed: false,
      ok: false,
      status: 403,
      reason: 'forbidden',
      reasonCode: 'DENIED_TENANT_MISMATCH',
      workspace: 'institution',
    });

    expect(
      await requireWorkspaceAccess('institution', {
        provider: tenantProvider,
        requiredTenantId: 'tenant_alpha',
      }),
    ).toMatchObject({
      allowed: true,
      ok: true,
      actor: tenantActor,
      workspace: 'institution',
      decision: {
        allowed: true,
        reasonCode: 'GRANTED_SCOPED_ROLE',
        tenantId: 'tenant_alpha',
      },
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
