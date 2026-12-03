import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { syncReleasedEvaluationToLearningLoop } from '@/server/learning-loop/learning-loop-service';
import {
  mapLearningLoopErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../_helpers';

const safeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

const syncEvaluationSchema = z
  .object({
    evaluationId: safeIdSchema,
    instanceId: safeIdSchema.nullable().optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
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
    return noStoreJson(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
      },
      400,
    );
  }

  const parsed = syncEvaluationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid learning-loop evaluation sync payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const outcome = await syncReleasedEvaluationToLearningLoop(
      auth.session.userId,
      {
        evaluationId: parsed.data.evaluationId,
        instanceId: parsed.data.instanceId ?? null,
      },
    );

    return noStoreJson({ outcome }, 200);
  } catch (error) {
    return mapLearningLoopErrorToResponse(error);
  }
}
