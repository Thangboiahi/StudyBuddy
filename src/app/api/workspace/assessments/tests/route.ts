import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  createTestDraft,
  getTestById,
  listPublishedSnapshotsForTest,
  listTestsForOwner,
  publishTestVersion,
  updateTestDraft,
} from '@/server/assessments/assessment-service';
import type { PublishedTestSnapshot } from '@/server/assessments/types';
import {
  buildAssessmentActorContext,
  extractActiveTenantIds,
  mapAssessmentErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../_helpers';

const questionRefSchema = z.object({
  bankId: z.string().trim().min(1).max(128),
  questionId: z.string().trim().min(1).max(128),
  mandatory: z.boolean().optional().default(true),
  marksOverride: z.number().positive().max(1000).nullable().optional(),
  negativeMarksOverride: z.number().min(0).max(1000).nullable().optional(),
});

const sectionInputSchema = z.object({
  id: z.string().trim().min(1).max(128).optional(),
  title: z.string().trim().min(1).max(160),
  instructions: z.string().trim().max(4000).optional(),
  order: z.number().int().min(1).max(100).optional(),
  questionRefs: z.array(questionRefSchema).max(250),
  timeLimitMinutes: z.number().int().min(1).max(600).nullable().optional(),
  marksPerQuestionDefault: z.number().positive().max(1000).optional(),
  negativeMarksDefault: z.number().min(0).max(1000).optional(),
  shuffleQuestions: z.boolean().optional(),
  shuffleOptions: z.boolean().optional(),
  allowRevisit: z.boolean().optional(),
  lockOnExit: z.boolean().optional(),
});

const scopeEnum = z.enum(['personal', 'institution', 'public']);
const timingModeEnum = z.enum(['overall', 'sectional', 'combined']);
const lateEntryPolicyEnum = z.enum([
  'disallow',
  'allow_without_extension',
  'grace_window',
]);
const visibilityEnum = z.enum([
  'public_discoverable',
  'private',
  'invite_only',
  'unlisted',
  'institution_restricted',
]);
const monetizationKindEnum = z.enum([
  'free',
  'paid',
  'subscription',
  'institution_included',
]);
const evaluationModeEnum = z.enum([
  'deterministic_auto',
  'ai_assisted_rubric',
  'manual_teacher',
  'hybrid',
]);
const resultReleasePolicyEnum = z.enum([
  'immediate_after_submission',
  'scheduled_release',
  'manual_after_review',
]);
const rankingVisibilityEnum = z.enum([
  'public',
  'private',
  'anonymous',
  'friends_only',
  'disabled',
]);
const statusEnum = z.enum(['draft', 'published', 'archived']);

const createTestActionSchema = z.object({
  action: z.literal('create'),
  workspaceScope: scopeEnum.optional().default('personal'),
  tenantId: z.string().trim().min(1).max(128).nullable().optional(),
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(2000).optional(),
  categoryTag: z.string().trim().max(80).optional(),
  subjectTag: z.string().trim().max(80).optional(),
  language: z.string().trim().max(32).optional(),
  instructions: z.string().trim().max(8000).optional(),
  waitingLobbyMessage: z.string().trim().max(2000).optional(),
  preTestCountdownSeconds: z.number().int().min(0).max(3600).optional(),
  timingMode: timingModeEnum.optional(),
  overallDurationMinutes: z.number().int().min(1).max(720),
  availabilityStartAt: z.string().trim().max(64).nullable().optional(),
  availabilityEndAt: z.string().trim().max(64).nullable().optional(),
  timezone: z.string().trim().max(64).optional(),
  registrationDeadlineAt: z.string().trim().max(64).nullable().optional(),
  lateEntryPolicy: lateEntryPolicyEnum.optional(),
  graceWindowMinutes: z.number().int().min(0).max(180).optional(),
  maxAttempts: z.number().int().min(1).max(100).optional(),
  officialRankingFirstAttemptOnly: z.boolean().optional(),
  visibility: visibilityEnum.optional(),
  monetizationKind: monetizationKindEnum.optional(),
  evaluationMode: evaluationModeEnum.optional(),
  resultReleasePolicy: resultReleasePolicyEnum.optional(),
  rankingVisibility: rankingVisibilityEnum.optional(),
  sections: z.array(sectionInputSchema).min(1).max(50),
});

const updateTestActionSchema = z.object({
  action: z.literal('update'),
  testId: z.string().trim().min(1).max(128),
  title: z.string().trim().min(1).max(180).optional(),
  description: z.string().trim().max(2000).optional(),
  categoryTag: z.string().trim().max(80).optional(),
  subjectTag: z.string().trim().max(80).optional(),
  language: z.string().trim().max(32).optional(),
  instructions: z.string().trim().max(8000).optional(),
  waitingLobbyMessage: z.string().trim().max(2000).optional(),
  preTestCountdownSeconds: z.number().int().min(0).max(3600).optional(),
  timingMode: timingModeEnum.optional(),
  overallDurationMinutes: z.number().int().min(1).max(720).optional(),
  availabilityStartAt: z.string().trim().max(64).nullable().optional(),
  availabilityEndAt: z.string().trim().max(64).nullable().optional(),
  timezone: z.string().trim().max(64).optional(),
  registrationDeadlineAt: z.string().trim().max(64).nullable().optional(),
  lateEntryPolicy: lateEntryPolicyEnum.optional(),
  graceWindowMinutes: z.number().int().min(0).max(180).optional(),
  maxAttempts: z.number().int().min(1).max(100).optional(),
  officialRankingFirstAttemptOnly: z.boolean().optional(),
  visibility: visibilityEnum.optional(),
  monetizationKind: monetizationKindEnum.optional(),
  evaluationMode: evaluationModeEnum.optional(),
  resultReleasePolicy: resultReleasePolicyEnum.optional(),
  rankingVisibility: rankingVisibilityEnum.optional(),
  status: statusEnum.optional(),
  sections: z.array(sectionInputSchema).min(1).max(50).optional(),
});

const publishTestActionSchema = z.object({
  action: z.literal('publish'),
  testId: z.string().trim().min(1).max(128),
});

const postTestMutationSchema = z.discriminatedUnion('action', [
  createTestActionSchema,
  updateTestActionSchema,
  publishTestActionSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const actorContext = buildAssessmentActorContext(auth.session);
    const { searchParams } = new URL(request.url);
    const testIdParam = searchParams.get('testId');

    if (testIdParam && testIdParam.trim().length > 0) {
      const test = await getTestById(testIdParam.trim(), actorContext);
      if (!test || test.ownerUserId !== auth.session.userId) {
        return noStoreJson(
          {
            error: {
              code: 'RESOURCE_NOT_FOUND',
              message: 'Requested test definition was not found.',
            },
          },
          404,
        );
      }
      const snapshots = await listPublishedSnapshotsForTest(
        test.id,
        actorContext,
      );
      return noStoreJson({ test, snapshots }, 200);
    }

    const tests = await listTestsForOwner(auth.session.userId);
    const snapshotsByTestId: Record<string, PublishedTestSnapshot[]> = {};
    for (const test of tests) {
      snapshotsByTestId[test.id] = await listPublishedSnapshotsForTest(
        test.id,
        actorContext,
      );
    }

    return noStoreJson({ tests, snapshotsByTestId }, 200);
  } catch (error) {
    return mapAssessmentErrorToResponse(error);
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

  const parsed = postTestMutationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid test builder request payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const actorContext = buildAssessmentActorContext(auth.session);
    const activeTenantIds = extractActiveTenantIds(auth.session);
    const payload = parsed.data;

    if (payload.action === 'create') {
      let resolvedTenantId: string | null = null;
      if (payload.workspaceScope === 'institution') {
        const requestedTenantId =
          payload.tenantId ?? auth.session.activeTenantId;
        if (!requestedTenantId) {
          return noStoreJson(
            {
              error: {
                code: 'INVALID_ASSESSMENT_INPUT',
                message:
                  'An institutional tenantId is required for institution-scoped tests.',
              },
            },
            400,
          );
        }
        if (!activeTenantIds.includes(requestedTenantId)) {
          return noStoreJson(
            {
              error: {
                code: 'FORBIDDEN_INSTITUTION_SCOPE',
                message:
                  'You do not hold an active membership for the requested institution.',
              },
            },
            403,
          );
        }
        resolvedTenantId = requestedTenantId;
      }

      const test = await createTestDraft(
        {
          workspaceScope: payload.workspaceScope,
          ownerUserId: auth.session.userId,
          tenantId: resolvedTenantId,
          title: payload.title,
          description: payload.description,
          categoryTag: payload.categoryTag,
          subjectTag: payload.subjectTag,
          language: payload.language,
          instructions: payload.instructions,
          waitingLobbyMessage: payload.waitingLobbyMessage,
          preTestCountdownSeconds: payload.preTestCountdownSeconds,
          timingMode: payload.timingMode,
          overallDurationMinutes: payload.overallDurationMinutes,
          availabilityStartAt: payload.availabilityStartAt,
          availabilityEndAt: payload.availabilityEndAt,
          timezone: payload.timezone,
          registrationDeadlineAt: payload.registrationDeadlineAt,
          lateEntryPolicy: payload.lateEntryPolicy,
          graceWindowMinutes: payload.graceWindowMinutes,
          maxAttempts: payload.maxAttempts,
          officialRankingFirstAttemptOnly:
            payload.officialRankingFirstAttemptOnly,
          visibility: payload.visibility,
          monetizationKind: payload.monetizationKind,
          evaluationMode: payload.evaluationMode,
          resultReleasePolicy: payload.resultReleasePolicy,
          rankingVisibility: payload.rankingVisibility,
          sections: payload.sections,
        },
        undefined,
        actorContext,
      );

      return noStoreJson({ test }, 201);
    }

    if (payload.action === 'update') {
      const test = await updateTestDraft(payload.testId, actorContext, {
        title: payload.title,
        description: payload.description,
        categoryTag: payload.categoryTag,
        subjectTag: payload.subjectTag,
        language: payload.language,
        instructions: payload.instructions,
        waitingLobbyMessage: payload.waitingLobbyMessage,
        preTestCountdownSeconds: payload.preTestCountdownSeconds,
        timingMode: payload.timingMode,
        overallDurationMinutes: payload.overallDurationMinutes,
        availabilityStartAt: payload.availabilityStartAt,
        availabilityEndAt: payload.availabilityEndAt,
        timezone: payload.timezone,
        registrationDeadlineAt: payload.registrationDeadlineAt,
        lateEntryPolicy: payload.lateEntryPolicy,
        graceWindowMinutes: payload.graceWindowMinutes,
        maxAttempts: payload.maxAttempts,
        officialRankingFirstAttemptOnly:
          payload.officialRankingFirstAttemptOnly,
        visibility: payload.visibility,
        monetizationKind: payload.monetizationKind,
        evaluationMode: payload.evaluationMode,
        resultReleasePolicy: payload.resultReleasePolicy,
        rankingVisibility: payload.rankingVisibility,
        status: payload.status,
        sections: payload.sections,
      });

      return noStoreJson({ test }, 200);
    }

    const snapshot = await publishTestVersion(payload.testId, actorContext);
    const test = await getTestById(payload.testId, actorContext);
    return noStoreJson({ snapshot, test }, 201);
  } catch (error) {
    return mapAssessmentErrorToResponse(error);
  }
}
