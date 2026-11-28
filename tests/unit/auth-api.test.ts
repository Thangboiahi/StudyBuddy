import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST as logoutPost } from '@/app/api/auth/logout/route';
import {
  DELETE as sessionDelete,
  GET as sessionGet,
  POST as sessionPost,
} from '@/app/api/auth/session/route';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import {
  CSRF_HEADER_NAME,
  CSRF_HEADER_VALUE,
  validateCsrfAndOrigin,
} from '@/server/security/csrf';

function createMockAdapter(overrides?: {
  configured?: boolean;
  revokeSpy?: (uid: string) => void;
}): SessionAuthAdapter {
  const configured = overrides?.configured ?? true;
  const nowSeconds = Math.floor(Date.now() / 1000);

  return {
    providerName: 'mock-firebase',
    isConfigured: () => configured,
    async createSessionCookie(idToken) {
      if (!configured) {
        throw new AuthServiceError('AUTH_NOT_CONFIGURED', 'Not configured');
      }
      if (idToken.startsWith('expired-id-token')) {
        throw new AuthServiceError('SESSION_EXPIRED', 'Token expired.');
      }
      if (!idToken.startsWith('valid-id-token')) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid ID token.');
      }
      return 'signed-session-cookie-value';
    },
    async verifySessionCookie(sessionCookie) {
      if (!configured) {
        throw new AuthServiceError('AUTH_NOT_CONFIGURED', 'Not configured');
      }
      if (sessionCookie === 'expired-session') {
        throw new AuthServiceError('SESSION_EXPIRED', 'Session expired.');
      }
      if (sessionCookie === 'revoked-session') {
        throw new AuthServiceError('SESSION_REVOKED', 'Session revoked.');
      }
      if (sessionCookie !== 'signed-session-cookie-value') {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: 'uid_learner_101',
        email: 'alex@studybuddy.test',
        emailVerified: true,
        displayName: 'Alex Rivera',
        photoURL: null,
        authTime: nowSeconds,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions(uid) {
      overrides?.revokeSpy?.(uid);
    },
  };
}

afterEach(() => {
  setSessionServiceForTesting(null);
});

describe('CSRF and Origin validation (src/server/security/csrf.ts)', () => {
  it('rejects requests without custom CSRF header', () => {
    const req = new Request('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:3000',
      },
    });
    expect(validateCsrfAndOrigin(req)).toEqual({
      ok: false,
      reason: 'MISSING_CSRF_HEADER',
    });
  });

  it('rejects missing origin/referer, null origin, and cross-origin requests', () => {
    const missingOrigin = new Request('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: {
        [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
      },
    });
    expect(validateCsrfAndOrigin(missingOrigin)).toEqual({
      ok: false,
      reason: 'ORIGIN_MISMATCH',
    });

    const nullOrigin = new Request('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: {
        [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        Origin: 'null',
      },
    });
    expect(validateCsrfAndOrigin(nullOrigin)).toEqual({
      ok: false,
      reason: 'ORIGIN_MISMATCH',
    });

    const crossOrigin = new Request('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: {
        [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        Origin: 'https://evil.example',
      },
    });
    expect(validateCsrfAndOrigin(crossOrigin)).toEqual({
      ok: false,
      reason: 'ORIGIN_MISMATCH',
    });
  });

  it('allows matching Origin or x-forwarded host with valid CSRF header', () => {
    const sameOrigin = new Request('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: {
        [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        Origin: 'http://localhost:3000',
      },
    });
    expect(validateCsrfAndOrigin(sameOrigin)).toEqual({ ok: true });

    const forwarded = new Request('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: {
        [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        Origin: 'https://studybuddy.example',
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'studybuddy.example',
      },
    });
    expect(validateCsrfAndOrigin(forwarded)).toEqual({ ok: true });
  });
});

describe('Auth API route handlers (/api/auth/session & /api/auth/logout)', () => {
  it('POST /api/auth/session enforces CSRF, fails closed when unconfigured, and rejects bad tokens', async () => {
    setSessionServiceForTesting(
      createSessionService(createMockAdapter({ configured: false })),
    );

    const noCsrfRes = await sessionPost(
      new Request('http://localhost:3000/api/auth/session', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken: 'valid-id-token-0123456789012345' }),
      }),
    );
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.headers.get('set-cookie')).toBeNull();

    const unconfiguredRes = await sessionPost(
      new Request('http://localhost:3000/api/auth/session', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken: 'valid-id-token-0123456789012345' }),
      }),
    );
    expect(unconfiguredRes.status).toBe(503);
    expect(await unconfiguredRes.json()).toEqual({
      error: {
        code: 'AUTH_NOT_CONFIGURED',
        message: 'Authentication service is not configured.',
      },
    });
    expect(unconfiguredRes.headers.get('set-cookie')).toBeNull();

    setSessionServiceForTesting(
      createSessionService(createMockAdapter({ configured: true })),
    );

    const badTokenRes = await sessionPost(
      new Request('http://localhost:3000/api/auth/session', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ idToken: 'invalid-id-token-0123456789012345' }),
      }),
    );
    expect(badTokenRes.status).toBe(401);
    expect(badTokenRes.headers.get('set-cookie')).toBeNull();
  });

  it('POST /api/auth/session issues HttpOnly SameSite=Lax cookie, sanitizes returnTo, and sets no-store', async () => {
    setSessionServiceForTesting(
      createSessionService(createMockAdapter({ configured: true })),
    );

    const externalRedirectRes = await sessionPost(
      new Request('http://localhost:3000/api/auth/session', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          idToken: 'valid-id-token-0123456789012345',
          returnTo: 'https://evil.com/phish',
        }),
      }),
    );

    expect(externalRedirectRes.status).toBe(200);
    expect(externalRedirectRes.headers.get('cache-control')).toBe('no-store');

    const setCookieHeader = externalRedirectRes.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain(
      `${SESSION_COOKIE_NAME}=signed-session-cookie-value`,
    );
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toMatch(/SameSite=lax/i);

    const body = await externalRedirectRes.json();
    expect(body).toEqual({
      authenticated: true,
      redirectTo: '/app',
      user: {
        uid: 'uid_learner_101',
        email: 'alex@studybuddy.test',
        displayName: 'Alex Rivera',
        emailVerified: true,
      },
    });

    const relativeRedirectRes = await sessionPost(
      new Request('http://localhost:3000/api/auth/session', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          idToken: 'valid-id-token-0123456789012345',
          returnTo: '/app/planner',
        }),
      }),
    );
    expect((await relativeRedirectRes.json()).redirectTo).toBe('/app/planner');
  });

  it('GET /api/auth/session validates cookie cleanly without leaking tokens or raw cookie values', async () => {
    setSessionServiceForTesting(
      createSessionService(createMockAdapter({ configured: true })),
    );

    const validRes = await sessionGet(
      new Request('http://localhost:3000/api/auth/session', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=signed-session-cookie-value`,
        },
      }),
    );
    expect(validRes.status).toBe(200);
    expect(validRes.headers.get('cache-control')).toBe('no-store');
    const validText = await validRes.text();
    expect(validText).not.toContain('signed-session-cookie-value');
    expect(JSON.parse(validText)).toEqual({
      authenticated: true,
      configured: true,
      user: {
        uid: 'uid_learner_101',
        email: 'alex@studybuddy.test',
        displayName: 'Alex Rivera',
        emailVerified: true,
        roles: ['independent_learner'],
      },
    });

    for (const cookieHeader of [
      '',
      `${SESSION_COOKIE_NAME}=expired-session`,
      `${SESSION_COOKIE_NAME}=revoked-session`,
    ]) {
      const res = await sessionGet(
        new Request('http://localhost:3000/api/auth/session', {
          headers: cookieHeader ? { cookie: cookieHeader } : undefined,
        }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(await res.json()).toEqual({
        authenticated: false,
        configured: true,
        user: null,
      });
    }
  });

  it('POST /api/auth/logout and DELETE /api/auth/session enforce CSRF, clear cookie, and revoke devices when requested', async () => {
    const revokeSpy = vi.fn();
    setSessionServiceForTesting(
      createSessionService(createMockAdapter({ configured: true, revokeSpy })),
    );

    const deniedLogout = await logoutPost(
      new Request('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: { Origin: 'http://localhost:3000' },
      }),
    );
    expect(deniedLogout.status).toBe(403);

    const logoutRes = await logoutPost(
      new Request('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=signed-session-cookie-value`,
        },
        body: JSON.stringify({ revokeAll: true }),
      }),
    );
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get('cache-control')).toBe('no-store');
    expect(revokeSpy).toHaveBeenCalledWith('uid_learner_101');
    const clearedCookie = logoutRes.headers.get('set-cookie') ?? '';
    expect(clearedCookie).toContain(`${SESSION_COOKIE_NAME}=;`);
    expect(clearedCookie).toContain('Max-Age=0');
    expect(await logoutRes.json()).toEqual({ authenticated: false });

    revokeSpy.mockClear();
    const deleteRes = await sessionDelete(
      new Request('http://localhost:3000/api/auth/session', {
        method: 'DELETE',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          cookie: `${SESSION_COOKIE_NAME}=signed-session-cookie-value`,
        },
      }),
    );
    expect(deleteRes.status).toBe(200);
    expect(revokeSpy).not.toHaveBeenCalled();
    expect(deleteRes.headers.get('set-cookie') ?? '').toContain('Max-Age=0');
  });
});
