import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AuditEventLogger } from '@/server/audit/audit-service';
import { AuthServiceError } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  getActiveSessionService,
  getClearedSessionCookieOptions,
} from '@/server/auth/session-service';
import { validateCsrfAndOrigin } from '@/server/security/csrf';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const;

const logoutBodySchema = z
  .object({
    revokeAll: z.boolean().optional(),
  })
  .optional();

function parseCookieFromHeader(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      const rawValue = part.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return undefined;
}

export async function readSessionCookieFromRequest(
  request: Request,
): Promise<string | undefined> {
  const fromHeader = parseCookieFromHeader(
    request.headers.get('cookie'),
    SESSION_COOKIE_NAME,
  );
  if (fromHeader !== undefined) {
    return fromHeader;
  }

  try {
    const store = await cookies();
    return store.get(SESSION_COOKIE_NAME)?.value;
  } catch {
    return undefined;
  }
}

export function authErrorResponse(error: unknown): NextResponse {
  if (error instanceof AuthServiceError) {
    if (error.code === 'AUTH_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'AUTH_NOT_CONFIGURED',
            message: 'Authentication service is not configured.',
          },
        },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    if (
      error.code === 'INVALID_TOKEN' ||
      error.code === 'SESSION_EXPIRED' ||
      error.code === 'SESSION_REVOKED'
    ) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }
  }

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_AUTH_ERROR',
        message: 'Unable to complete authentication request.',
      },
    },
    { status: 500, headers: NO_STORE_HEADERS },
  );
}

export async function handleLogoutRequest(
  request: Request,
): Promise<NextResponse> {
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

  let revokeAll = false;
  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    try {
      const parsedJson: unknown = JSON.parse(rawText);
      const parsedBody = logoutBodySchema.safeParse(parsedJson);
      if (!parsedBody.success) {
        return NextResponse.json(
          {
            error: {
              code: 'INVALID_REQUEST',
              message: 'Invalid logout payload.',
            },
          },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      revokeAll = Boolean(parsedBody.data?.revokeAll);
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
  }

  const sessionCookie = await readSessionCookieFromRequest(request);
  const service = getActiveSessionService();
  let actorUserId = 'anonymous';
  if (sessionCookie && service.isConfigured()) {
    const verification = await service.verifySession(sessionCookie, false);
    if (verification.ok) {
      actorUserId = verification.identity.uid;
    }
  }
  await service.revokeSession(sessionCookie, revokeAll);

  const requestId =
    request.headers.get('x-request-id')?.trim() || crypto.randomUUID();
  await AuditEventLogger.logEventBestEffort({
    eventType: 'auth.session.logout',
    actorUserId,
    actorRoleContext:
      actorUserId === 'anonymous' ? 'unauthenticated' : 'independent_learner',
    tenantId: null,
    targetResourceType: 'auth_session',
    targetResourceId: actorUserId,
    outcome: 'success',
    reasonCode: revokeAll ? 'SESSION_REVOKED_ALL' : 'SESSION_LOGOUT',
    requestId,
    metadata: { revokeAll },
  });

  const response = NextResponse.json(
    { authenticated: false },
    { status: 200, headers: NO_STORE_HEADERS },
  );
  response.cookies.set(
    SESSION_COOKIE_NAME,
    '',
    getClearedSessionCookieOptions(),
  );
  return response;
}
