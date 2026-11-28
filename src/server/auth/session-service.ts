import 'server-only';
import { FirebaseAdminSessionAdapter } from './firebase-admin-adapter';
import {
  AuthServiceError,
  type AuthErrorCode,
  type SessionAuthAdapter,
  type VerifiedIdentity,
} from './provider';

export const SESSION_COOKIE_NAME = '__session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5;
export const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;

export function getSessionCookieOptions(isProd?: boolean) {
  return {
    httpOnly: true,
    secure: isProd ?? process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function getClearedSessionCookieOptions(isProd?: boolean) {
  return {
    httpOnly: true,
    secure: isProd ?? process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
}

export type VerifySessionResult =
  | { readonly ok: true; readonly identity: VerifiedIdentity }
  | { readonly ok: false; readonly code: AuthErrorCode | 'NO_SESSION' };

export interface SessionService {
  isConfigured(): boolean;
  createSessionFromIdToken(idToken: string): Promise<{
    readonly sessionCookie: string;
    readonly identity: VerifiedIdentity;
  }>;
  verifySession(
    sessionCookie: string | undefined,
    checkRevoked?: boolean,
  ): Promise<VerifySessionResult>;
  revokeSession(
    sessionCookie: string | undefined,
    revokeAllDevices?: boolean,
  ): Promise<void>;
}

export function createSessionService(
  adapter: SessionAuthAdapter = new FirebaseAdminSessionAdapter(),
): SessionService {
  return {
    isConfigured(): boolean {
      return adapter.isConfigured();
    },

    async createSessionFromIdToken(idToken: string) {
      if (!adapter.isConfigured()) {
        throw new AuthServiceError(
          'AUTH_NOT_CONFIGURED',
          'Authentication service is not configured.',
        );
      }

      const sessionCookie = await adapter.createSessionCookie(
        idToken,
        SESSION_MAX_AGE_MS,
      );
      const identity = await adapter.verifySessionCookie(sessionCookie, false);
      return { sessionCookie, identity };
    },

    async verifySession(
      sessionCookie: string | undefined,
      checkRevoked = false,
    ): Promise<VerifySessionResult> {
      if (!sessionCookie || sessionCookie.trim().length === 0) {
        return { ok: false, code: 'NO_SESSION' };
      }

      if (!adapter.isConfigured()) {
        return { ok: false, code: 'AUTH_NOT_CONFIGURED' };
      }

      try {
        const identity = await adapter.verifySessionCookie(
          sessionCookie,
          checkRevoked,
        );
        return { ok: true, identity };
      } catch (error) {
        if (error instanceof AuthServiceError) {
          return { ok: false, code: error.code };
        }
        return { ok: false, code: 'INTERNAL_AUTH_ERROR' };
      }
    },

    async revokeSession(
      sessionCookie: string | undefined,
      revokeAllDevices = false,
    ): Promise<void> {
      if (
        !revokeAllDevices ||
        !sessionCookie ||
        sessionCookie.trim().length === 0 ||
        !adapter.isConfigured()
      ) {
        return;
      }

      try {
        const identity = await adapter.verifySessionCookie(sessionCookie, false);
        if (identity.uid) {
          await adapter.revokeUserSessions(identity.uid);
        }
      } catch {
        // Logout must still clear the local session cookie even if the cookie already expired.
      }
    },
  };
}

export const defaultSessionService: SessionService = createSessionService();

let testingSessionService: SessionService | null = null;

export function getActiveSessionService(): SessionService {
  return testingSessionService ?? defaultSessionService;
}

export function setSessionServiceForTesting(
  service: SessionService | null,
): void {
  testingSessionService = service;
}
