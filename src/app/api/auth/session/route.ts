import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sanitizeReturnTo } from '@/lib/security/redirect';
import { AuditEventLogger } from '@/server/audit/audit-service';
import { AuthServiceError } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  getActiveSessionService,
  getSessionCookieOptions,
} from '@/server/auth/session-service';
import { validateCsrfAndOrigin } from '@/server/security/csrf';
import {
  authErrorResponse,
  handleLogoutRequest,
  readSessionCookieFromRequest,
} from '../_helpers';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const;

const createSessionBodySchema = z.object({
  idToken: z.string().trim().min(20).max(8192),
  returnTo: z.string().optional(),
});

export async function GET(request: Request): Promise<NextResponse> {
  const service = getActiveSessionService();
  const sessionCookie = await readSessionCookieFromRequest(request);
  const verification = await service.verifySession(sessionCookie);

  if (!verification.ok) {
    return NextResponse.json(
      {
        authenticated: false,
        configured: service.isConfigured(),
        user: null,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  const { identity } = verification;
  return NextResponse.json(
    {
      authenticated: true,
      configured: service.isConfigured(),
      user: {
        uid: identity.uid,
        email: identity.email,
        displayName: identity.displayName,
        emailVerified: identity.emailVerified,
        roles: ['independent_learner'],
      },
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  const requestId =
    request.headers.get('x-request-id')?.trim() || crypto.randomUUID();
  const csrf = validateCsrfAndOrigin(request);
  if (!csrf.ok) {
    await AuditEventLogger.logEventBestEffort({
      eventType: 'auth.session.rejected',
      actorUserId: 'anonymous',
      actorRoleContext: 'unauthenticated',
      tenantId: null,
      targetResourceType: 'auth_session',
      targetResourceId: 'session_endpoint',
      outcome: 'denied',
      reasonCode: csrf.reason,
      requestId,
      metadata: { method: 'POST' },
    });
    return NextResponse.json(
      {
        error: {
          code: 'CSRF_FORBIDDEN',
          message: 'Invalid request origin or CSRF header.',
        },
      },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_REQUEST',
          message: 'Invalid JSON request body.',
        },
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const parsed = createSessionBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: 'INVALID_REQUEST',
          message: 'A valid Firebase ID token is required.',
        },
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const service = getActiveSessionService();

  try {
    const { sessionCookie, identity } = await service.createSessionFromIdToken(
      parsed.data.idToken,
    );

    const redirectTo = sanitizeReturnTo(parsed.data.returnTo, '/app');
    const response = NextResponse.json(
      {
        authenticated: true,
        redirectTo,
        user: {
          uid: identity.uid,
          email: identity.email,
          displayName: identity.displayName,
          emailVerified: identity.emailVerified,
        },
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );

    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionCookie,
      getSessionCookieOptions(),
    );

    await AuditEventLogger.logEventBestEffort({
      eventType: 'auth.session.created',
      actorUserId: identity.uid,
      actorRoleContext: 'independent_learner',
      tenantId: null,
      targetResourceType: 'auth_session',
      targetResourceId: identity.uid,
      outcome: 'success',
      reasonCode: 'SESSION_CREATED',
      requestId,
      metadata: {
        verifiedAccount: identity.emailVerified,
        redirectTo,
      },
    });

    return response;
  } catch (error) {
    const reasonCode =
      error instanceof AuthServiceError ? error.code : 'INTERNAL_AUTH_ERROR';
    await AuditEventLogger.logEventBestEffort({
      eventType: 'auth.session.rejected',
      actorUserId: 'anonymous',
      actorRoleContext: 'unauthenticated',
      tenantId: null,
      targetResourceType: 'auth_session',
      targetResourceId: 'session_endpoint',
      outcome:
        error instanceof AuthServiceError &&
        error.code !== 'AUTH_NOT_CONFIGURED'
          ? 'denied'
          : 'failure',
      reasonCode,
      requestId,
      metadata: { method: 'POST' },
    });
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  return handleLogoutRequest(request);
}
