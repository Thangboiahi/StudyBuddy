import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sanitizeReturnTo } from '@/lib/security/redirect';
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
  const csrf = validateCsrfAndOrigin(request);
  if (!csrf.ok) {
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

    const response = NextResponse.json(
      {
        authenticated: true,
        redirectTo: sanitizeReturnTo(parsed.data.returnTo, '/app'),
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

    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  return handleLogoutRequest(request);
}
