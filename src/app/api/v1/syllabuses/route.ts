import { NextResponse } from 'next/server';
import {
  getSyllabusById,
  listSyllabusesForScope,
} from '@/server/syllabus-resources/syllabus-resource-service';
import {
  authenticateV1Request,
  mapV1ErrorToResponse,
  resolvePrincipalUserId,
  v1Json,
} from '../_helpers';

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['syllabuses:read']);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const url = new URL(request.url);
    const syllabusId = url.searchParams.get('id')?.trim();
    const rawVisibility = url.searchParams.get('visibility')?.trim();
    const workspaceScopeParam: 'personal' | 'institution' | 'public' | undefined =
      rawVisibility === 'public_free' || rawVisibility === 'public'
        ? 'public'
        : rawVisibility === 'personal' || rawVisibility === 'institution'
          ? rawVisibility
          : undefined;

    if (syllabusId) {
      const syllabus = await getSyllabusById(syllabusId);
      if (!syllabus) {
        return v1Json(
          {
            error: {
              code: 'NOT_FOUND',
              message: `Syllabus "${syllabusId}" not found.`,
            },
          },
          404,
          auth.rateLimitHeaders,
        );
      }

      const canRead =
        syllabus.workspaceScope === 'public' ||
        syllabus.ownerUserId === callerUserId ||
        (syllabus.tenantId !== null &&
          syllabus.tenantId === auth.principal.tenantId);

      if (!canRead) {
        return v1Json(
          {
            error: {
              code: 'FORBIDDEN',
              message: 'Caller is not authorized to view this syllabus.',
            },
          },
          403,
          auth.rateLimitHeaders,
        );
      }

      return v1Json(
        {
          syllabus,
        },
        200,
        auth.rateLimitHeaders,
      );
    }

    const allSyllabuses = await listSyllabusesForScope(
      workspaceScopeParam ? { workspaceScope: workspaceScopeParam } : {},
    );

    const accessible = allSyllabuses.filter(
      (item) =>
        item.workspaceScope === 'public' ||
        item.ownerUserId === callerUserId ||
        (item.tenantId !== null && item.tenantId === auth.principal.tenantId),
    );

    return v1Json(
      {
        syllabuses: accessible,
        count: accessible.length,
      },
      200,
      auth.rateLimitHeaders,
    );
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}
