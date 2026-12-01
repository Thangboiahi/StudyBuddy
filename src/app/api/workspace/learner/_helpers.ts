import 'server-only';
import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest } from '@/app/api/auth/_helpers';
import {
  CookieSessionProvider,
  requireWorkspaceAccess,
} from '@/server/auth/session-guard';
import type { WorkspaceSession } from '@/server/auth/types';
import { LearnerWorkspaceError } from '@/server/learner-workspace/types';
import { validateCsrfAndOrigin } from '@/server/security/csrf';

export const WORKSPACE_NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const;

export type AuthenticatedWorkspaceRequest =
  | {
      readonly ok: true;
      readonly session: WorkspaceSession;
    }
  | {
      readonly ok: false;
      readonly response: NextResponse;
    };

export async function requireAuthenticatedLearnerWorkspace(
  request: Request,
): Promise<AuthenticatedWorkspaceRequest> {
  const sessionCookie = await readSessionCookieFromRequest(request);
  const access = await requireWorkspaceAccess('app', {
    provider: new CookieSessionProvider(sessionCookie),
  });

  if (!access.allowed) {
    if (access.status === 401) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: {
              code: 'UNAUTHENTICATED',
              message: 'Authentication required.',
            },
          },
          { status: 401, headers: WORKSPACE_NO_STORE_HEADERS },
        ),
      };
    }

    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: access.reasonCode,
            message: 'Learner workspace access denied.',
          },
        },
        { status: 403, headers: WORKSPACE_NO_STORE_HEADERS },
      ),
    };
  }

  return {
    ok: true,
    session: access.session,
  };
}

export function requireValidWorkspaceCsrf(
  request: Request,
): NextResponse | null {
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
    { status: 403, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}

export function invalidWorkspaceInputResponse(message: string): NextResponse {
  return NextResponse.json(
    {
      error: {
        code: 'INVALID_INPUT',
        message,
      },
    },
    { status: 400, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}

export function workspaceErrorResponse(error: unknown): NextResponse {
  if (error instanceof LearnerWorkspaceError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Personal workspace persistence is not configured.',
          },
        },
        { status: 503, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (error.code === 'INVALID_WORKSPACE_INPUT') {
      return invalidWorkspaceInputResponse(error.message);
    }

    if (error.code === 'WORKSPACE_ACCESS_DENIED') {
      return NextResponse.json(
        {
          error: {
            code: 'WORKSPACE_ACCESS_DENIED',
            message: 'Personal workspace access denied.',
          },
        },
        { status: 403, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }
  }

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_WORKSPACE_ERROR',
        message: 'Unable to complete personal learner workspace request.',
      },
    },
    { status: 500, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}

export function buildDashboardContextFromSession(session: WorkspaceSession) {
  const activeMembershipCount = session.memberships.filter(
    (item) => item.membershipStatus === 'active',
  ).length;

  return {
    displayName:
      session.displayName ?? session.email ?? session.userId,
    roles: [...session.roles],
    activeTenantId: session.activeTenantId,
    activeMembershipCount,
  };
}
