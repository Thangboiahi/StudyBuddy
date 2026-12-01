import { NextResponse } from 'next/server';
import { readSessionCookieFromRequest } from '@/app/api/auth/_helpers';
import { buildUserAccessSnapshot } from '@/server/access/access-service';
import { AccessRepositoryError } from '@/server/access/types';
import { CookieSessionProvider, requireAuth } from '@/server/auth/session-guard';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const;

export async function GET(request: Request): Promise<NextResponse> {
  const sessionCookie = await readSessionCookieFromRequest(request);
  const auth = await requireAuth(new CookieSessionProvider(sessionCookie));

  if (!auth.allowed) {
    return NextResponse.json(
      {
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Authentication required.',
        },
      },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const snapshot = await buildUserAccessSnapshot(auth.actor.userId);
    return NextResponse.json(
      {
        userId: snapshot.userId,
        roles: snapshot.roles,
        memberships: snapshot.memberships,
        activeAssignments: snapshot.activeAssignments,
        institutions: snapshot.institutions,
        activeTenantId: snapshot.activeTenantId,
        allowedWorkspaces: snapshot.allowedWorkspaces,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (error) {
    if (error instanceof AccessRepositoryError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: 'Unable to load workspace access snapshot.',
          },
        },
        {
          status: error.code === 'PERSISTENCE_NOT_CONFIGURED' ? 503 : 500,
          headers: NO_STORE_HEADERS,
        },
      );
    }

    return NextResponse.json(
      {
        error: {
          code: 'ACCESS_STORAGE_ERROR',
          message: 'Unable to load workspace access snapshot.',
        },
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
