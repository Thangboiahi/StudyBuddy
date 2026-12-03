import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AssessmentRepositoryError } from '@/server/assessments/types';
import {
  checkAndConsumeRateLimit,
  getActiveDeveloperRepository,
  recordDeveloperUsage,
  verifyBearerAccessToken,
} from '@/server/developer-platform/developer-platform-service';
import {
  DeveloperPlatformError,
  VALID_DEVELOPER_SCOPES,
  type DeveloperCredentialRecord,
  type DeveloperRepository,
  type DeveloperScope,
  type DeveloperWebhookEndpointRecord,
  type VerifiedApiPrincipal,
} from '@/server/developer-platform/types';
import { EvaluationRepositoryError } from '@/server/evaluation/types';
import { ExamDeliveryRepositoryError } from '@/server/exam-delivery/types';
import { LearningLoopRepositoryError } from '@/server/learning-loop/types';
import { LearningPlannerRepositoryError } from '@/server/learning-planner/types';
import { SyllabusResourceRepositoryError } from '@/server/syllabus-resources/types';

export const V1_NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const;

export const safeV1IdSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .refine(
    (val) => !val.includes('/') && val !== '.' && val !== '..',
    'Identifier contains invalid path characters.',
  );

export const developerScopeSchema = z
  .string()
  .trim()
  .refine(
    (val): val is DeveloperScope =>
      VALID_DEVELOPER_SCOPES.has(val as DeveloperScope),
    'Scope is not in the restricted non-admin developer scope allowlist.',
  );

export function v1Json(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: {
      ...V1_NO_STORE_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

export function buildRateLimitHeaders(principal: {
  rateLimitRemaining: number;
  rateLimitResetAt: string;
}): Record<string, string> {
  return {
    'X-RateLimit-Remaining': String(Math.max(0, principal.rateLimitRemaining)),
    'X-RateLimit-Reset': principal.rateLimitResetAt,
  };
}

export function v1InvalidJsonResponse(
  rateHeaders?: Record<string, string>,
): NextResponse {
  return v1Json(
    {
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
      },
    },
    400,
    rateHeaders,
  );
}

export function v1ValidationErrorResponse(
  error: z.ZodError,
  rateHeaders?: Record<string, string>,
): NextResponse {
  const firstIssue = error.issues[0];
  const pathPrefix =
    firstIssue && firstIssue.path.length > 0
      ? `${firstIssue.path.join('.')}: `
      : '';
  return v1Json(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: firstIssue
          ? `${pathPrefix}${firstIssue.message}`
          : 'Invalid request payload.',
      },
    },
    400,
    rateHeaders,
  );
}

export function mapV1ErrorToResponse(
  error: unknown,
  rateHeaders?: Record<string, string>,
): NextResponse {
  if (error instanceof DeveloperPlatformError) {
    switch (error.code) {
      case 'UNAUTHORIZED':
      case 'TOKEN_EXPIRED':
      case 'TOKEN_REVOKED':
      case 'CODE_EXPIRED':
      case 'CODE_ALREADY_USED':
        return v1Json(
          {
            error: {
              code: error.code,
              message: error.message,
              ...(error.details ? { details: error.details } : {}),
            },
          },
          401,
          rateHeaders,
        );
      case 'INSUFFICIENT_SCOPE':
      case 'FORBIDDEN':
      case 'APP_SUSPENDED':
        return v1Json(
          {
            error: {
              code: error.code,
              message: error.message,
              ...(error.details ? { details: error.details } : {}),
            },
          },
          403,
          rateHeaders,
        );
      case 'INVALID_SCOPE':
      case 'INVALID_PKCE':
      case 'VALIDATION_ERROR':
      case 'WEBHOOK_SIGNATURE_INVALID':
        return v1Json(
          {
            error: {
              code: error.code,
              message: error.message,
              ...(error.details ? { details: error.details } : {}),
            },
          },
          400,
          rateHeaders,
        );
      case 'NOT_FOUND':
        return v1Json(
          {
            error: {
              code: 'NOT_FOUND',
              message: error.message,
            },
          },
          404,
          rateHeaders,
        );
      case 'CONFLICT':
      case 'IDEMPOTENCY_CONFLICT':
        return v1Json(
          {
            error: {
              code: error.code,
              message: error.message,
            },
          },
          409,
          rateHeaders,
        );
      case 'RATE_LIMIT_EXCEEDED':
      case 'QUOTA_EXCEEDED': {
        const resetAt =
          typeof error.details?.resetAt === 'string'
            ? error.details.resetAt
            : new Date(Date.now() + 60000).toISOString();
        const retrySeconds = Math.max(
          1,
          Math.ceil((Date.parse(resetAt) - Date.now()) / 1000) || 60,
        );
        return v1Json(
          {
            error: {
              code: error.code,
              message: error.message,
              ...(error.details ? { details: error.details } : {}),
            },
          },
          429,
          {
            ...(rateHeaders ?? {}),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': resetAt,
            'Retry-After': String(retrySeconds),
          },
        );
      }
      case 'PERSISTENCE_NOT_CONFIGURED':
        return v1Json(
          {
            error: {
              code: 'PERSISTENCE_NOT_CONFIGURED',
              message:
                'Developer platform persistence is not configured in this environment.',
            },
          },
          503,
          rateHeaders,
        );
    }
  }

  if (
    error instanceof SyllabusResourceRepositoryError ||
    error instanceof LearningPlannerRepositoryError ||
    error instanceof AssessmentRepositoryError ||
    error instanceof ExamDeliveryRepositoryError ||
    error instanceof EvaluationRepositoryError ||
    error instanceof LearningLoopRepositoryError
  ) {
    const code = error.code;
    if (code === 'PERSISTENCE_NOT_CONFIGURED') {
      return v1Json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: error.message,
          },
        },
        503,
        rateHeaders,
      );
    }
    if (
      code === 'NOT_FOUND' ||
      code === 'PLAN_NOT_FOUND' ||
      code === 'INSTANCE_NOT_FOUND' ||
      code === 'ITEM_NOT_FOUND' ||
      code === 'TEST_NOT_FOUND'
    ) {
      return v1Json(
        {
          error: {
            code: 'NOT_FOUND',
            message: error.message,
          },
        },
        404,
        rateHeaders,
      );
    }
    if (
      code === 'FORBIDDEN' ||
      code === 'PLAN_ACCESS_DENIED' ||
      code === 'ASSESSMENT_ACCESS_DENIED' ||
      code === 'RANKING_VISIBILITY_DENIED'
    ) {
      return v1Json(
        {
          error: {
            code: 'FORBIDDEN',
            message: error.message,
          },
        },
        403,
        rateHeaders,
      );
    }
    if (
      code === 'MAX_ATTEMPTS_REACHED' ||
      code === 'ATTEMPT_EXPIRED' ||
      code === 'SECTION_LOCKED' ||
      code === 'LOBBY_COUNTDOWN_ACTIVE' ||
      code === 'ATTEMPT_NOT_SUBMITTED' ||
      code === 'REVIEW_REQUIRED' ||
      code === 'EVALUATION_NOT_RELEASED'
    ) {
      return v1Json(
        {
          error: {
            code,
            message: error.message,
          },
        },
        409,
        rateHeaders,
      );
    }
    return v1Json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: error.message,
        },
      },
      400,
      rateHeaders,
    );
  }

  return v1Json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred while processing the API v1 request.',
      },
    },
    500,
    rateHeaders,
  );
}

export type AuthenticateV1Result =
  | {
      readonly ok: true;
      readonly principal: VerifiedApiPrincipal;
      readonly rateLimitHeaders: Record<string, string>;
    }
  | {
      readonly ok: false;
      readonly response: NextResponse;
    };

/**
 * Authenticates an incoming `/api/v1/*` request using `Authorization: Bearer <token>`,
 * verifies required non-admin scopes, enforces per-app fixed-window rate limiting,
 * and increments the `api_requests` monthly usage meter.
 */
export async function authenticateV1Request(
  request: Request,
  requiredScopes: readonly DeveloperScope[] = [],
  now: Date = new Date(),
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<AuthenticateV1Result> {
  const authHeader = request.headers.get('authorization') ?? '';
  if (!authHeader.trim() || !/^Bearer\s+\S+/i.test(authHeader.trim())) {
    return {
      ok: false,
      response: v1Json(
        {
          error: {
            code: 'UNAUTHORIZED',
            message:
              'Missing or malformed Authorization: Bearer <token> header.',
          },
        },
        401,
      ),
    };
  }

  let rateHeaders: Record<string, string> | undefined;
  try {
    const verified = await verifyBearerAccessToken(
      {
        rawToken: authHeader,
        requiredScopes,
        consumeRateLimit: false,
        now,
      },
      requiredScopes,
      now,
      repository,
    );

    const rateCheck = await checkAndConsumeRateLimit(
      verified.appId,
      now,
      repository,
    );

    const principal: VerifiedApiPrincipal = {
      ...verified,
      rateLimitRemaining: rateCheck.remaining,
      rateLimitResetAt: rateCheck.resetAt,
    };
    rateHeaders = buildRateLimitHeaders(principal);

    await recordDeveloperUsage(
      {
        appId: principal.appId,
        unit: 'api_requests',
        quantity: 1,
        now,
      },
      repository,
    );

    return {
      ok: true,
      principal,
      rateLimitHeaders: rateHeaders,
    };
  } catch (error) {
    return {
      ok: false,
      response: mapV1ErrorToResponse(error, rateHeaders),
    };
  }
}

/**
 * Resolves the effective user ID for user-scoped domain services:
 * - For `authorization_code` tokens: `principal.subjectUserId`
 * - For `client_credentials` tokens: the owning developer app's `ownerUserId`
 */
export async function resolvePrincipalUserId(
  principal: VerifiedApiPrincipal,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<string> {
  if (principal.subjectUserId) {
    return principal.subjectUserId;
  }
  const app = await repository.getAppById(principal.appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'UNAUTHORIZED',
      'Developer application for token no longer exists.',
    );
  }
  return app.ownerUserId;
}

export function sanitizeCredentialRecord(
  record: DeveloperCredentialRecord,
): Omit<DeveloperCredentialRecord, 'secretHash'> {
  const { secretHash: _omitted, ...safe } = record;
  void _omitted;
  return safe;
}

export function sanitizeWebhookEndpointRecord(
  record: DeveloperWebhookEndpointRecord,
): Omit<DeveloperWebhookEndpointRecord, 'signingSecretHash'> {
  const { signingSecretHash: _omitted, ...safe } = record;
  void _omitted;
  return safe;
}
