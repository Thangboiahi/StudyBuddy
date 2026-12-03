import { NextResponse } from 'next/server';
import { z } from 'zod';
import { executeIdempotentApiOperation } from '@/server/developer-platform/developer-platform-service';
import {
  adoptStudyPlan,
  createPersonalPlanInstance,
  getPersonalPlanInstance,
  getStudyPlanSource,
  listPersonalPlanInstances,
  listStudyPlanSources,
} from '@/server/learning-planner/planner-service';
import {
  authenticateV1Request,
  mapV1ErrorToResponse,
  resolvePrincipalUserId,
  safeV1IdSchema,
  v1InvalidJsonResponse,
  v1Json,
  v1ValidationErrorResponse,
} from '../_helpers';

const adoptStudyPlanPostSchema = z
  .object({
    mode: z.literal('adopt'),
    sourcePlanId: safeV1IdSchema,
  })
  .strict();

const createPersonalPlanPostSchema = z
  .object({
    mode: z.literal('create_personal').optional(),
    title: z.string().trim().min(1).max(160),
    objective: z.string().trim().min(1).max(400),
    startDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
    masteryPercent: z.number().min(0).max(100).optional(),
  })
  .strict();

const studyPlanPostSchema = z.union([
  adoptStudyPlanPostSchema,
  createPersonalPlanPostSchema,
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['study-plans:read']);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const url = new URL(request.url);
    const instanceId = url.searchParams.get('instanceId')?.trim();
    const sourcePlanId = url.searchParams.get('sourcePlanId')?.trim();

    if (instanceId) {
      const instance = await getPersonalPlanInstance(instanceId, callerUserId);
      return v1Json({ instance }, 200, auth.rateLimitHeaders);
    }

    if (sourcePlanId) {
      const sourcePlan = await getStudyPlanSource(sourcePlanId);
      if (!sourcePlan) {
        return v1Json(
          {
            error: {
              code: 'NOT_FOUND',
              message: `Study plan source "${sourcePlanId}" not found.`,
            },
          },
          404,
          auth.rateLimitHeaders,
        );
      }
      const canView =
        sourcePlan.visibility === 'public_free' ||
        sourcePlan.ownerUserId === callerUserId ||
        (sourcePlan.tenantId !== null &&
          sourcePlan.tenantId === auth.principal.tenantId);
      if (!canView) {
        return v1Json(
          {
            error: {
              code: 'FORBIDDEN',
              message: 'Caller is not authorized to view this study plan source.',
            },
          },
          403,
          auth.rateLimitHeaders,
        );
      }
      return v1Json({ sourcePlan }, 200, auth.rateLimitHeaders);
    }

    const [personalInstances, allSourcePlans] = await Promise.all([
      listPersonalPlanInstances(callerUserId),
      listStudyPlanSources(),
    ]);

    const visibleSources = allSourcePlans.filter(
      (plan) =>
        plan.visibility === 'public_free' ||
        plan.ownerUserId === callerUserId ||
        (plan.tenantId !== null && plan.tenantId === auth.principal.tenantId),
    );

    return v1Json(
      {
        instances: personalInstances,
        sourcePlans: visibleSources,
      },
      200,
      auth.rateLimitHeaders,
    );
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['study-plans:create']);
  if (!auth.ok) {
    return auth.response;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return v1InvalidJsonResponse(auth.rateLimitHeaders);
  }

  const parsed = studyPlanPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return v1ValidationErrorResponse(parsed.error, auth.rateLimitHeaders);
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const idempotencyKey = request.headers.get('idempotency-key')?.trim();

    const executeCreation = async () => {
      if ('sourcePlanId' in parsed.data) {
        const adopted = await adoptStudyPlan(
          parsed.data.sourcePlanId,
          callerUserId,
        );
        return {
          statusCode: 201,
          body: { instance: adopted },
        };
      }

      const created = await createPersonalPlanInstance({
        ownerUserId: callerUserId,
        title: parsed.data.title,
        objective: parsed.data.objective,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        items: [],
        masteryPercent: parsed.data.masteryPercent ?? 0,
      });
      return {
        statusCode: 201,
        body: { instance: created },
      };
    };

    if (idempotencyKey) {
      const outcome = await executeIdempotentApiOperation({
        appId: auth.principal.appId,
        routeKey: 'POST /api/v1/study-plans',
        idempotencyKey,
        requestPayload: parsed.data,
        execute: executeCreation,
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

    const result = await executeCreation();
    return v1Json(result.body, result.statusCode, auth.rateLimitHeaders);
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}
