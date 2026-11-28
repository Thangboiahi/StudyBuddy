import 'server-only';

export type AuthErrorCode =
  | 'AUTH_NOT_CONFIGURED'
  | 'INVALID_TOKEN'
  | 'SESSION_EXPIRED'
  | 'SESSION_REVOKED'
  | 'INTERNAL_AUTH_ERROR';

export class AuthServiceError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

export interface VerifiedIdentity {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly displayName: string | null;
  readonly photoURL: string | null;
  readonly authTime: number;
  readonly expiresAt: number;
}

export interface SessionAuthAdapter {
  readonly providerName: string;
  isConfigured(): boolean;
  createSessionCookie(idToken: string, expiresInMs: number): Promise<string>;
  verifySessionCookie(
    sessionCookie: string,
    checkRevoked?: boolean,
  ): Promise<VerifiedIdentity>;
  revokeUserSessions(uid: string): Promise<void>;
}
