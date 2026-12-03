import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildCandidateSafePreview,
  createTestDraft,
  getPublishedSnapshotById,
  getTestById,
  listPublishedSnapshotsForTest,
  listTestsForOwner,
  publishTestVersion,
} from '@/server/assessments/assessment-service';
import {
  executeIdempotentApiOperation,
  verifyBearerAccessToken,
} from '@/server/developer-platform/developer-platform-service';
import {
  authenticateV1Request,
  mapV1ErrorToResponse,
  resolvePrincipalUserId,
  safeV1IdSchema,
  v1InvalidJsonResponse,
  v1Json,
  v1ValidationErrorResponse,
} from '../_helpers';

const questionRefSchema = z
  .object({
    bankId: safeV1IdSchema,
    questionId: safeV1IdSchema,
    mandatory: z.boolean().optional(),
    marksOverride: z.number().min(0).max(1000).nullable().optional(),
    negativeMarksOverride: z.number().min(0).max(1000).nullable().optional(),
  })
  .strict();

const testSectionInputSchema = z
  .object({
    id: safeV1IdSchema.optional(),
    title: z.string().trim().min(1).max(160),
    instructions: z.string().trim().max(2000).optional(),
    order: z.number().int().min(1).max(100).optional(),
    timeLimitMinutes: z.number().int().min(1).max(600).nullable().optional(),
    shuffleQuestions: z.boolean().optional(),
    shuffleOptions: z.boolean().optional(),
    allowRevisit: z.boolean().optional(),
    lockOnExit: z.boolean().optional(),
    questionRefs: z.array(questionRefSchema).min(1),
  })
  .strict();

const createTestDraftBodySchema = z
  .object({
    action: z.literal('create_draft').optional(),
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(2000).optional(),
    instructions: z.string().trim().max(4000).optional(),
    timingMode: z.enum(['overall', 'sectional', 'combined']).optional(),
    overallDurationMinutes: z.number().int().min(1).max(600).optional(),
    preTestCountdownSeconds: z.number().int().min(0).max(600).optional(),
    visibility: z
      .enum([
        'public_discoverable',
        'private',
        'invite_only',
        'unlisted',
        'institution_restricted',
      ])
      .optional(),
    monetizationKind: z
      .enum([
        'free',
        'paid',
        'subscription',
        'institution_included',
      ])
      .optional(),
    evaluationMode: z
      .enum([
        'deterministic_auto',
        'ai_assisted_rubric',
        'manual_teacher',
        'hybrid',
      ])
      .optional(),
    resultReleasePolicy: z
      .enum([
        'immediate_after_submission',
        'scheduled_release',
        'manual_after_review',
      ])
      .optional(),
    sections: z.array(testSectionInputSchema).min(1),
  })
  .strict();

const publishTestBodySchema = z
  .object({
    action: z.literal('publish'),
    testId: safeV1IdSchema,
  })
  .strict();

const testsPostBodySchema = z.union([
  publishTestBodySchema,
  createTestDraftBodySchema,
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['tests:read']);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const url = new URL(request.url);
    const snapshotId = url.searchParams.get('snapshotId')?.trim();
    const testId = url.searchParams.get('testId')?.trim();

    if (snapshotId) {
      const snapshot = await getPublishedSnapshotById(snapshotId, callerUserId);
      if (!snapshot) {
        return v1Json(
          {
            error: {
              code: 'NOT_FOUND',
              message: `Published test snapshot "${snapshotId}" not found.`,
            },
          },
          404,
          auth.rateLimitHeaders,
        );
      }

      // Always return candidate-safe preview so answer keys/rubrics never leak pre-release
      const preview = buildCandidateSafePreview(snapshot);
      return v1Json({ preview }, 200, auth.rateLimitHeaders);
    }

    if (testId) {
      const test = await getTestById(testId, callerUserId);
      if (!test) {
        return v1Json(
          {
            error: {
              code: 'NOT_FOUND',
              message: `Test "${testId}" not found.`,
            },
          },
          404,
          auth.rateLimitHeaders,
        );
      }

      const snapshots = await listPublishedSnapshotsForTest(
        test.id,
        callerUserId,
      );
      const latestSnapshot =
        snapshots.length > 0 ? snapshots[snapshots.length - 1]! : null;
      const latestPreview = latestSnapshot
        ? buildCandidateSafePreview(latestSnapshot)
        : null;

      return v1Json(
        {
          test:
            test.ownerUserId === callerUserId
              ? test
              : {
                  id: test.id,
                  title: test.title,
                  description: test.description,
                  timingMode: test.timingMode,
                  overallDurationMinutes: test.overallDurationMinutes,
                  visibility: test.visibility,
                  status: test.status,
                  currentVersionNumber: test.currentVersionNumber,
                  latestPublishedSnapshotId: test.latestPublishedSnapshotId,
                },
          latestPreview,
        },
        200,
        auth.rateLimitHeaders,
      );
    }

    const ownedTests = await listTestsForOwner(callerUserId);
    return v1Json(
      {
        tests: ownedTests,
        count: ownedTests.length,
      },
      200,
      auth.rateLimitHeaders,
    );
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['tests:create']);
  if (!auth.ok) {
    return auth.response;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return v1InvalidJsonResponse(auth.rateLimitHeaders);
  }

  const parsed = testsPostBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return v1ValidationErrorResponse(parsed.error, auth.rateLimitHeaders);
  }

  try {
    if (parsed.data.action === 'publish') {
      // Publishing requires 'tests:publish' scope in addition to 'tests:create'
      await verifyBearerAccessToken({
        rawToken: request.headers.get('authorization') ?? '',
        requiredScopes: ['tests:create', 'tests:publish'],
        consumeRateLimit: false,
      });
    }

    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const idempotencyKey = request.headers.get('idempotency-key')?.trim();

    const executeMutation = async (): Promise<{
      statusCode: number;
      body: Record<string, unknown>;
    }> => {
      if (parsed.data.action === 'publish') {
        const snapshot = await publishTestVersion(
          parsed.data.testId,
          callerUserId,
        );
        return {
          statusCode: 201,
          body: {
            snapshotId: snapshot.id,
            testId: snapshot.testId,
            versionNumber: snapshot.versionNumber,
            preview: buildCandidateSafePreview(snapshot),
          },
        };
      }

      const created = await createTestDraft({
        workspaceScope: auth.principal.tenantId ? 'institution' : 'personal',
        ownerUserId: callerUserId,
        tenantId: auth.principal.tenantId,
        title: parsed.data.title,
        description: parsed.data.description,
        instructions: parsed.data.instructions,
        timingMode: parsed.data.timingMode,
        overallDurationMinutes: parsed.data.overallDurationMinutes ?? 60,
        preTestCountdownSeconds: parsed.data.preTestCountdownSeconds,
        visibility: parsed.data.visibility,
        monetizationKind: parsed.data.monetizationKind,
        evaluationMode: parsed.data.evaluationMode,
        resultReleasePolicy: parsed.data.resultReleasePolicy,
        sections: parsed.data.sections.map((section) => ({
          ...section,
          questionRefs: section.questionRefs.map((ref) => ({
            ...ref,
            mandatory: ref.mandatory ?? true,
          })),
        })),
      });
      return {
        statusCode: 201,
        body: { test: created },
      };
    };

    if (idempotencyKey) {
      const outcome = await executeIdempotentApiOperation({
        appId: auth.principal.appId,
        routeKey: 'POST /api/v1/tests',
        idempotencyKey,
        requestPayload: parsed.data,
        execute: executeMutation,
      });
      return v1Json(
        {
          ...outcome.body,
          idempotentReplay: outcome.replayed,
        },
        outcome.statusCode,
        auth.rateLimitHeaders,
      );
    }

    const result = await executeMutation();
    return v1Json(result.body, result.statusCode, auth.rateLimitHeaders);
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}
