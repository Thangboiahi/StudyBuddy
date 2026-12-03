import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PROMPT_STUDIO_GUIDANCE_LIBRARY } from '@/components/workspace/promptStudioClientTypes';
import { buildExternalAiPrompt } from '@/server/prompt-studio/prompt-builder';
import type { PromptTaskKind } from '@/server/prompt-studio/types';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../learner/_helpers';

export const dynamic = 'force-dynamic';

const taskKindSchema = z.enum([
  'syllabus_extraction',
  'syllabus_hierarchy',
  'book_toc_extraction',
  'book_syllabus_mapping',
  'study_plan_generation',
  'resource_mapping',
  'batch_continuation',
]);

const promptRequestSchema = z
  .object({
    taskKind: taskKindSchema.default('syllabus_extraction'),
    subject: z.string().trim().max(160).optional(),
    examination: z.string().trim().max(160).optional(),
    syllabusTitle: z.string().trim().max(200).optional(),
    bookTitle: z.string().trim().max(200).optional(),
    bookEdition: z.string().trim().max(100).optional(),
    chapterRange: z.string().trim().max(160).optional(),
    sourceNotes: z.string().trim().max(4000).optional(),
    batchSize: z.number().int().min(1).max(200).optional(),
    continuationHint: z.string().trim().max(300).optional(),
  })
  .strict();

function buildPromptResponse(params: {
  readonly taskKind: PromptTaskKind;
  readonly subject?: string;
  readonly examination?: string;
  readonly syllabusTitle?: string;
  readonly bookTitle?: string;
  readonly bookEdition?: string;
  readonly chapterRange?: string;
  readonly sourceNotes?: string;
  readonly batchSize?: number;
  readonly continuationHint?: string;
}): NextResponse {
  const promptSpec = buildExternalAiPrompt(params);
  return NextResponse.json(
    {
      promptSpec,
      guidanceGuides: PROMPT_STUDIO_GUIDANCE_LIBRARY,
    },
    { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const rawBatchSize = searchParams.get('batchSize');
  let parsedBatchSize: number | undefined;
  if (rawBatchSize !== null && rawBatchSize.trim().length > 0) {
    const num = Number(rawBatchSize);
    if (!Number.isInteger(num) || num < 1 || num > 200) {
      return invalidWorkspaceInputResponse(
        'batchSize must be an integer between 1 and 200.',
      );
    }
    parsedBatchSize = num;
  }

  const candidate = {
    taskKind: searchParams.get('taskKind') ?? undefined,
    subject: searchParams.get('subject') ?? undefined,
    examination: searchParams.get('examination') ?? undefined,
    syllabusTitle: searchParams.get('syllabusTitle') ?? undefined,
    bookTitle: searchParams.get('bookTitle') ?? undefined,
    bookEdition: searchParams.get('bookEdition') ?? undefined,
    chapterRange: searchParams.get('chapterRange') ?? undefined,
    sourceNotes: searchParams.get('sourceNotes') ?? undefined,
    batchSize: parsedBatchSize,
    continuationHint: searchParams.get('continuationHint') ?? undefined,
  };

  const parsed = promptRequestSchema.safeParse(candidate);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid prompt studio query parameters.',
    );
  }

  return buildPromptResponse(parsed.data);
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidWorkspaceInputResponse('Request body must be valid JSON.');
  }

  const parsed = promptRequestSchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid prompt studio parameters.',
    );
  }

  return buildPromptResponse(parsed.data);
}
