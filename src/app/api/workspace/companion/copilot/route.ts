import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { generateExternalCopilotPrompt } from '@/server/companion/companion-service';
import { companionErrorResponse } from '../_helpers';

export const dynamic = 'force-dynamic';

const copilotRequestSchema = z
  .object({
    intent: z
      .enum([
        'doubt_explanation',
        'weak_topic_drill',
        'plan_adjustment',
        'concept_summary',
        'prompt_recipe',
      ])
      .default('prompt_recipe'),
    taskKind: z
      .enum([
        'syllabus_extraction',
        'syllabus_hierarchy',
        'book_toc_extraction',
        'book_syllabus_mapping',
        'study_plan_generation',
        'resource_mapping',
        'batch_continuation',
      ])
      .optional(),
    topicFocus: z.string().trim().max(200).optional(),
    targetTool: z.string().trim().max(80).optional(),
    customNotes: z.string().trim().max(2000).optional(),
    activeRoute: z
      .string()
      .trim()
      .max(160)
      .refine((v) => v.startsWith('/') && !v.startsWith('//'), {
        message: 'activeRoute must be an internal path starting with "/".',
      })
      .optional(),
  })
  .strict();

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

  const parsed = copilotRequestSchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid external copilot payload.',
    );
  }

  try {
    const result = await generateExternalCopilotPrompt(
      auth.session.userId,
      parsed.data,
    );
    return NextResponse.json(
      { result },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return companionErrorResponse(error);
  }
}
