import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  getActiveLearningLoopRepository,
  linkScheduleItemToAssessment,
  listLinksForPlanInstance,
} from '@/server/learning-loop/learning-loop-service';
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

const optionalSafeIdSchema = safeIdSchema.nullable().optional();

const createLinkSchema = z
  .object({
    instanceId: safeIdSchema,
    scheduleItemId: safeIdSchema,
    kind: z.enum(['practice', 'examination', 'revision', 'assignment_ref']),
    testId: optionalSafeIdSchema,
    publishedSnapshotId: optionalSafeIdSchema,
    externalAssignmentRef: z.string().trim().min(1).max(200).nullable().optional(),
    titleSnapshot: z.string().trim().min(1).max(200).nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasTestRef = Boolean(data.testId) || Boolean(data.publishedSnapshotId);
    const hasAssignmentRef = Boolean(data.externalAssignmentRef);

    if (data.kind !== 'assignment_ref' && !hasTestRef) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['testId'],
        message: `Linking kind "${data.kind}" requires testId or publishedSnapshotId.`,
      });
    }

    if (data.kind === 'assignment_ref' && !hasAssignmentRef && !hasTestRef) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['externalAssignmentRef'],
        message:
          'Assignment reference links require externalAssignmentRef, testId, or publishedSnapshotId.',
      });
    }
  });

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawInstanceId = searchParams.get('instanceId');

    if (rawInstanceId !== null && rawInstanceId.trim().length > 0) {
      const parsedId = safeIdSchema.safeParse(rawInstanceId);
      if (!parsedId.success) {
        return noStoreJson(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid instanceId query parameter.',
              issues: parsedId.error.issues,
            },
          },
          400,
        );
      }

      const links = await listLinksForPlanInstance(
        auth.session.userId,
        parsedId.data,
      );
      return noStoreJson({ links }, 200);
    }

    const links = await getActiveLearningLoopRepository().listLinksByOwner(
      auth.session.userId,
    );
    return noStoreJson({ links }, 200);
  } catch (error) {
    return mapLearningLoopErrorToResponse(error);
  }
}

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

  const parsed = createLinkSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid plan-activity link payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const payload = parsed.data;
    const link = await linkScheduleItemToAssessment(auth.session.userId, {
      instanceId: payload.instanceId,
      scheduleItemId: payload.scheduleItemId,
      kind: payload.kind,
      testId: payload.testId ?? null,
      publishedSnapshotId: payload.publishedSnapshotId ?? null,
      externalAssignmentRef: payload.externalAssignmentRef ?? null,
      titleSnapshot: payload.titleSnapshot ?? null,
      tenantId: auth.session.activeTenantId,
    });

    return noStoreJson({ link }, 201);
  } catch (error) {
    return mapLearningLoopErrorToResponse(error);
  }
}
