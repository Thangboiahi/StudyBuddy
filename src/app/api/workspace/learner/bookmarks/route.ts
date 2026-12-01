import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createLearnerBookmark,
  deleteLearnerBookmark,
  loadLearnerBookmarks,
} from '@/server/learner-workspace/learner-workspace-service';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  workspaceErrorResponse,
} from '../_helpers';

export const dynamic = 'force-dynamic';

const createBookmarkBodySchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    topicTag: z.string().trim().min(1).max(60),
    resourceKind: z.enum(['note', 'topic', 'question', 'guide']),
    note: z.string().trim().max(400).optional(),
  })
  .strict();

const deleteBookmarkBodySchema = z
  .object({
    bookmarkId: z.string().trim().min(1).max(128),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const bookmarks = await loadLearnerBookmarks(auth.session.userId);
    return NextResponse.json(
      { bookmarks },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return invalidWorkspaceInputResponse('Invalid JSON request body.');
  }

  const parsed = createBookmarkBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return invalidWorkspaceInputResponse(
      firstIssue?.message ?? 'Invalid personal bookmark payload.',
    );
  }

  try {
    const bookmark = await createLearnerBookmark(
      auth.session.userId,
      parsed.data,
    );

    return NextResponse.json(
      { bookmark },
      { status: 201, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  const url = new URL(request.url);
  const queryBookmarkId = url.searchParams.get('bookmarkId')?.trim();
  let bookmarkId =
    queryBookmarkId && queryBookmarkId.length > 0 ? queryBookmarkId : null;

  if (!bookmarkId) {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return invalidWorkspaceInputResponse(
        'Provide a bookmarkId query parameter or JSON body.',
      );
    }
    const parsed = deleteBookmarkBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return invalidWorkspaceInputResponse(
        firstIssue?.message ?? 'Invalid bookmarkId payload.',
      );
    }
    bookmarkId = parsed.data.bookmarkId;
  }

  if (bookmarkId.length > 128) {
    return invalidWorkspaceInputResponse('Invalid bookmarkId.');
  }

  try {
    const deleted = await deleteLearnerBookmark(
      auth.session.userId,
      bookmarkId,
    );
    if (!deleted) {
      return NextResponse.json(
        {
          error: {
            code: 'BOOKMARK_NOT_FOUND',
            message: 'Personal bookmark not found.',
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { deleted: true },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return workspaceErrorResponse(error);
  }
}
