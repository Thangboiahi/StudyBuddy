import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  deleteLearnerNote,
  loadLearnerNotes,
  saveLearnerNote,
} from '@/server/learner-workspace/learner-workspace-service';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  workspaceErrorResponse,
} from '../_helpers';

export const dynamic = 'force-dynamic';

const upsertNoteBodySchema = z
  .object({
    id: z.string().trim().min(1).max(128).optional(),
    title: z.string().trim().min(1).max(120),
    topicTag: z.string().trim().min(1).max(60),
    body: z.string().trim().min(1).max(10000),
  })
  .strict();

const deleteNoteBodySchema = z
  .object({
    noteId: z.string().trim().min(1).max(128),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const notes = await loadLearnerNotes(auth.session.userId);
    return NextResponse.json(
      { notes },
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

  const parsed = upsertNoteBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return invalidWorkspaceInputResponse(
      firstIssue?.message ?? 'Invalid personal note payload.',
    );
  }

  try {
    const note = await saveLearnerNote(auth.session.userId, parsed.data);
    const status = parsed.data.id ? 200 : 201;

    return NextResponse.json(
      { note },
      { status, headers: WORKSPACE_NO_STORE_HEADERS },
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
  const queryNoteId = url.searchParams.get('noteId')?.trim();
  let noteId = queryNoteId && queryNoteId.length > 0 ? queryNoteId : null;

  if (!noteId) {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return invalidWorkspaceInputResponse(
        'Provide a noteId query parameter or JSON body.',
      );
    }
    const parsed = deleteNoteBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return invalidWorkspaceInputResponse(
        firstIssue?.message ?? 'Invalid noteId payload.',
      );
    }
    noteId = parsed.data.noteId;
  }

  if (noteId.length > 128) {
    return invalidWorkspaceInputResponse('Invalid noteId.');
  }

  try {
    const deleted = await deleteLearnerNote(auth.session.userId, noteId);
    if (!deleted) {
      return NextResponse.json(
        {
          error: {
            code: 'NOTE_NOT_FOUND',
            message: 'Personal study note not found.',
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
