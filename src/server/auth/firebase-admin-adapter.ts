import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirebaseAdminConfig } from '@/server/config/env';
import {
  AuthServiceError,
  type SessionAuthAdapter,
  type VerifiedIdentity,
} from './provider';

const FIREBASE_AUTH_APP_NAME = 'studybuddy-auth';
const MAX_ID_TOKEN_AUTH_AGE_SECONDS = 300;

function mapDecodedToken(decoded: DecodedIdToken): VerifiedIdentity {
  return {
    uid: decoded.uid,
    email: typeof decoded.email === 'string' ? decoded.email : null,
    emailVerified: Boolean(decoded.email_verified),
    displayName: typeof decoded.name === 'string' ? decoded.name : null,
    photoURL: typeof decoded.picture === 'string' ? decoded.picture : null,
    authTime:
      typeof decoded.auth_time === 'number'
        ? decoded.auth_time
        : Math.floor(Date.now() / 1000),
    expiresAt:
      typeof decoded.exp === 'number'
        ? decoded.exp
        : Math.floor(Date.now() / 1000),
  };
}

function mapFirebaseAuthError(error: unknown): AuthServiceError {
  if (error instanceof AuthServiceError) {
    return error;
  }

  const code =
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';

  if (
    code === 'auth/session-cookie-expired' ||
    code === 'auth/id-token-expired'
  ) {
    return new AuthServiceError(
      'SESSION_EXPIRED',
      'Authentication session has expired.',
    );
  }

  if (
    code === 'auth/session-cookie-revoked' ||
    code === 'auth/id-token-revoked'
  ) {
    return new AuthServiceError(
      'SESSION_REVOKED',
      'Authentication session has been revoked.',
    );
  }

  if (
    code === 'auth/argument-error' ||
    code === 'auth/invalid-id-token' ||
    code === 'auth/invalid-session-cookie' ||
    code.startsWith('auth/invalid-')
  ) {
    return new AuthServiceError(
      'INVALID_TOKEN',
      'Invalid authentication token or session cookie.',
    );
  }

  return new AuthServiceError(
    'INTERNAL_AUTH_ERROR',
    'Unable to verify authentication session.',
  );
}

export class FirebaseAdminSessionAdapter implements SessionAuthAdapter {
  readonly providerName = 'firebase-admin';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getAppOrThrow(): App {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new AuthServiceError(
        'AUTH_NOT_CONFIGURED',
        'Firebase Admin authentication is not configured.',
      );
    }

    const existing = getApps().find(
      (candidate) => candidate.name === FIREBASE_AUTH_APP_NAME,
    );
    if (existing) {
      return existing;
    }

    return initializeApp(
      {
        credential: cert({
          projectId: config.projectId,
          clientEmail: config.clientEmail,
          privateKey: config.privateKey,
        }),
        projectId: config.projectId,
      },
      FIREBASE_AUTH_APP_NAME,
    );
  }

  async createSessionCookie(
    idToken: string,
    expiresInMs: number,
  ): Promise<string> {
    const app = this.getAppOrThrow();

    try {
      const auth = getAuth(app);
      const decoded = await auth.verifyIdToken(idToken);
      const nowSeconds = Math.floor(Date.now() / 1000);
      if (
        typeof decoded.auth_time !== 'number' ||
        nowSeconds - decoded.auth_time > MAX_ID_TOKEN_AUTH_AGE_SECONDS
      ) {
        throw new AuthServiceError(
          'INVALID_TOKEN',
          'Recent sign-in is required to establish a session.',
        );
      }

      return await auth.createSessionCookie(idToken, {
        expiresIn: expiresInMs,
      });
    } catch (error) {
      throw mapFirebaseAuthError(error);
    }
  }

  async verifySessionCookie(
    sessionCookie: string,
    checkRevoked = false,
  ): Promise<VerifiedIdentity> {
    const app = this.getAppOrThrow();

    try {
      const auth = getAuth(app);
      const decoded = await auth.verifySessionCookie(sessionCookie, checkRevoked);
      return mapDecodedToken(decoded);
    } catch (error) {
      throw mapFirebaseAuthError(error);
    }
  }

  async revokeUserSessions(uid: string): Promise<void> {
    const app = this.getAppOrThrow();

    try {
      const auth = getAuth(app);
      await auth.revokeRefreshTokens(uid);
    } catch (error) {
      throw mapFirebaseAuthError(error);
    }
  }
}
