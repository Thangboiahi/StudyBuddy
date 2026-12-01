import 'server-only';
import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest } from '@/app/api/auth/_helpers';
import { AccountRepositoryError } from '@/server/account/types';
import { CookieSessionProvider, requireAuth } from '@/server/auth/session-guard';
import type { ActorContext } from '@/server/auth/types';
import { validateCsrfAndOrigin } from '@/server/security/csrf';

export const ACCOUNT_NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const;

export type AuthenticatedAccountRequest =
  | {
      readonly ok: true;
      readonly actor: ActorContext;
    }
  | {
      readonly ok: false;
      readonly response: NextResponse;
    };

export async function requireAuthenticatedAccountRequest(
  request: Request,
): Promise<AuthenticatedAccountRequest> {
  const sessionCookie = await readSessionCookieFromRequest(request);
  const authResult = await requireAuth(new CookieSessionProvider(sessionCookie));

  if (!authResult.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Authentication required.',
          },
        },
        { status: 401, headers: ACCOUNT_NO_STORE_HEADERS },
      ),
    };
  }

  return {
    ok: true,
    actor: authResult.actor,
  };
}

export function requireValidAccountCsrf(request: Request): NextResponse | null {
  const csrf = validateCsrfAndOrigin(request);
  if (csrf.ok) {
    return null;
  }

  return NextResponse.json(
    {
      error: {
        code: 'CSRF_FORBIDDEN',
        message: 'Invalid request origin or CSRF header.',
      },
    },
    { status: 403, headers: ACCOUNT_NO_STORE_HEADERS },
  );
}

export function invalidAccountInputResponse(message: string): NextResponse {
  return NextResponse.json(
    {
      error: {
        code: 'INVALID_INPUT',
        message,
      },
    },
    { status: 400, headers: ACCOUNT_NO_STORE_HEADERS },
  );
}

export function accountErrorResponse(error: unknown): NextResponse {
  if (error instanceof AccountRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Account persistence service is not configured.',
          },
        },
        { status: 503, headers: ACCOUNT_NO_STORE_HEADERS },
      );
    }

    if (error.code === 'INVALID_ACCOUNT_INPUT') {
      return invalidAccountInputResponse(error.message);
    }

    if (error.code === 'ACCOUNT_ACCESS_DENIED') {
      return NextResponse.json(
        {
          error: {
            code: 'ACCOUNT_ACCESS_DENIED',
            message: 'Account access denied.',
          },
        },
        { status: 403, headers: ACCOUNT_NO_STORE_HEADERS },
      );
    }
  }

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_ACCOUNT_ERROR',
        message: 'Unable to complete account request.',
      },
    },
    { status: 500, headers: ACCOUNT_NO_STORE_HEADERS },
  );
}
