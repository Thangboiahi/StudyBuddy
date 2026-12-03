import 'server-only';
import {
  VALID_DEVELOPER_ENVIRONMENTS,
  VALID_DEVELOPER_PLAN_TIERS,
  VALID_DEVELOPER_SCOPES,
  VALID_WEBHOOK_EVENT_NAMES,
} from './types';

export interface OpenApiV1Document {
  readonly openapi: '3.1.0';
  readonly info: {
    readonly title: string;
    readonly version: string;
    readonly summary: string;
    readonly description: string;
  };
  readonly servers: ReadonlyArray<{
    readonly url: string;
    readonly description: string;
  }>;
  readonly components: Record<string, unknown>;
  readonly paths: Record<string, unknown>;
}

/**
 * Generates the canonical OpenAPI 3.1.0 machine-readable specification for
 * Study Buddy Public REST API v1 (/api/v1/*).
 */
export function buildOpenApiV1Spec(): OpenApiV1Document {
  const scopesList = Array.from(VALID_DEVELOPER_SCOPES);
  const webhookEventsList = Array.from(VALID_WEBHOOK_EVENT_NAMES);
  const tiersList = Array.from(VALID_DEVELOPER_PLAN_TIERS);
  const environmentsList = Array.from(VALID_DEVELOPER_ENVIRONMENTS);

  const scopeDescriptions: Record<string, string> = {
    'syllabuses:read': 'Read public and entitled syllabuses and curriculum trees.',
    'study-plans:read': 'Read personal study plan instances and source study plans.',
    'study-plans:create': 'Create or adopt personal study plan instances.',
    'study-plans:update': 'Update personal study plan schedules without mutating source plans.',
    'tests:read': 'Read published tests and candidate-safe test previews.',
    'tests:create': 'Create assessment test drafts.',
    'tests:publish': 'Publish immutable point-in-time test snapshots.',
    'attempts:read': 'Read test attempt status, server timers, and saved responses.',
    'attempts:create': 'Enter waiting lobby, start attempts, save answers, and submit idempotently.',
    'results:read': 'Read candidate-safe evaluation results (zero pre-release leakage).',
    'analytics:read': 'Read personal Planner-Assessment learning loop and mastery analytics.',
    'assignments:read': 'Read targeted institutional assignments within authorized tenant scope.',
    'webhooks:manage': 'Register HTTPS webhook endpoints and inspect signed event deliveries.',
  };

  return {
    openapi: '3.1.0',
    info: {
      title: 'Study Buddy Developer Platform & Public REST API',
      version: '1.0.0',
      summary:
        'Versioned /api/v1/* REST API for OAuth 2.0 token exchange, syllabuses, study plans, tests, test attempts, results, analytics, and HMAC-SHA256 signed webhooks.',
      description:
        'Machine-readable OpenAPI 3.1.0 contract for Study Buddy v1 Public REST APIs. Enforces restricted non-admin OAuth 2.0 scopes, PKCE S256, per-app fixed-window rate limiting, Idempotency-Key replay protection, and zero pre-release exam answer-key leakage.',
    },
    servers: [
      {
        url: '/api/v1',
        description: 'Versioned Public REST API v1 base path',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'sb_{test|live}_at_<hex>',
          description:
            'Short-lived OAuth 2.0 Bearer access token minted via POST /api/v1/oauth/token (TTL <= 3600s).',
        },
        oauth2ClientCredentials: {
          type: 'oauth2',
          flows: {
            clientCredentials: {
              tokenUrl: '/api/v1/oauth/token',
              scopes: scopeDescriptions,
            },
          },
        },
        oauth2AuthCodePkce: {
          type: 'oauth2',
          flows: {
            authorizationCode: {
              authorizationUrl: '/app/developers',
              tokenUrl: '/api/v1/oauth/token',
              scopes: scopeDescriptions,
            },
          },
        },
      },
      parameters: {
        IdempotencyKeyHeader: {
          name: 'Idempotency-Key',
          in: 'header',
          required: false,
          description:
            'Idempotency key (1-256 chars) for safe mutation retries. Replays with identical canonical JSON payload return the cached response; mismatched payloads return 409 IDEMPOTENCY_CONFLICT.',
          schema: {
            type: 'string',
            minLength: 1,
            maxLength: 256,
          },
        },
      },
      headers: {
        XRateLimitRemaining: {
          description:
            'Remaining requests allowed in the current 1-minute fixed window for this developer application.',
          schema: { type: 'integer', minimum: 0 },
        },
        XRateLimitReset: {
          description:
            'ISO-8601 UTC timestamp when the current 1-minute rate-limit window resets.',
          schema: { type: 'string', format: 'date-time' },
        },
        RetryAfter: {
          description:
            'Seconds until the current rate-limit window resets (returned on 429 responses).',
          schema: { type: 'integer', minimum: 1 },
        },
      },
      schemas: {
        ApiErrorEnvelope: {
          type: 'object',
          additionalProperties: false,
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              additionalProperties: false,
              required: ['code', 'message'],
              properties: {
                code: {
                  type: 'string',
                  enum: [
                    'INVALID_JSON',
                    'VALIDATION_ERROR',
                    'INVALID_SCOPE',
                    'INSUFFICIENT_SCOPE',
                    'UNAUTHORIZED',
                    'FORBIDDEN',
                    'NOT_FOUND',
                    'CONFLICT',
                    'TOKEN_EXPIRED',
                    'TOKEN_REVOKED',
                    'APP_SUSPENDED',
                    'CODE_EXPIRED',
                    'CODE_ALREADY_USED',
                    'INVALID_PKCE',
                    'RATE_LIMIT_EXCEEDED',
                    'QUOTA_EXCEEDED',
                    'IDEMPOTENCY_CONFLICT',
                    'WEBHOOK_SIGNATURE_INVALID',
                    'PERSISTENCE_NOT_CONFIGURED',
                    'INTERNAL_ERROR',
                  ],
                },
                message: { type: 'string' },
                details: {
                  type: 'object',
                  additionalProperties: true,
                },
              },
            },
          },
        },
        DeveloperScope: {
          type: 'string',
          enum: scopesList,
        },
        DeveloperPlanTier: {
          type: 'string',
          enum: tiersList,
        },
        DeveloperEnvironment: {
          type: 'string',
          enum: environmentsList,
        },
        WebhookEventName: {
          type: 'string',
          enum: webhookEventsList,
        },
        OAuthTokenRequest: {
          type: 'object',
          required: ['grant_type', 'client_id'],
          properties: {
            grant_type: {
              type: 'string',
              enum: ['client_credentials', 'authorization_code'],
            },
            app_id: {
              type: 'string',
              description:
                'Optional explicit developer application ID (resolved automatically from client_id when omitted).',
            },
            client_id: {
              type: 'string',
              description: 'Issued developer credential ID (devcred_...).',
            },
            client_secret: {
              type: 'string',
              description:
                'Developer credential plaintext secret (required for client_credentials and confidential authorization_code exchanges).',
            },
            scope: {
              oneOf: [
                { type: 'string' },
                {
                  type: 'array',
                  items: { $ref: '#/components/schemas/DeveloperScope' },
                },
              ],
            },
            code: {
              type: 'string',
              description:
                'Single-use authorization code (required for authorization_code grant).',
            },
            redirect_uri: {
              type: 'string',
              format: 'uri',
              description:
                'Exact redirect URI used during authorization request.',
            },
            code_verifier: {
              type: 'string',
              minLength: 43,
              maxLength: 128,
              description:
                'PKCE S256 code verifier matching the authorization code_challenge.',
            },
            ttl_seconds: {
              type: 'integer',
              minimum: 60,
              maximum: 3600,
            },
          },
        },
        OAuthTokenResponse: {
          type: 'object',
          additionalProperties: false,
          required: [
            'access_token',
            'token_type',
            'expires_in',
            'scope',
            'environment',
          ],
          properties: {
            access_token: { type: 'string' },
            token_type: { type: 'string', enum: ['Bearer'] },
            expires_in: { type: 'integer', maximum: 3600 },
            scope: { type: 'string' },
            environment: {
              $ref: '#/components/schemas/DeveloperEnvironment',
            },
          },
        },
        SignedWebhookEnvelope: {
          type: 'object',
          additionalProperties: false,
          required: [
            'eventId',
            'schemaVersion',
            'eventName',
            'appId',
            'tenantId',
            'timestamp',
            'data',
          ],
          properties: {
            eventId: { type: 'string' },
            schemaVersion: { type: 'string', enum: ['1.0.0'] },
            eventName: { $ref: '#/components/schemas/WebhookEventName' },
            appId: { type: 'string' },
            tenantId: { type: ['string', 'null'] },
            timestamp: { type: 'string', format: 'date-time' },
            data: { type: 'object', additionalProperties: true },
          },
        },
      },
    },
    paths: {
      '/api/v1/openapi': {
        get: {
          operationId: 'getOpenApiV1Spec',
          summary: 'Retrieve OpenAPI 3.1.0 machine-readable specification',
          security: [],
          responses: {
            '200': {
              description: 'OpenAPI 3.1.0 JSON specification',
            },
          },
        },
      },
      '/api/v1/oauth/token': {
        post: {
          operationId: 'exchangeOAuthToken',
          summary:
            'Exchange client_credentials or authorization_code + PKCE (S256) for a short-lived Bearer access token',
          security: [],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OAuthTokenRequest' },
              },
            },
          },
          responses: {
            '200': {
              description: 'Minted short-lived Bearer access token',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/OAuthTokenResponse' },
                },
              },
            },
            '400': {
              description: 'Validation or PKCE error',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiErrorEnvelope' },
                },
              },
            },
            '401': {
              description: 'Invalid credential or authorization code',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ApiErrorEnvelope' },
                },
              },
            },
          },
        },
      },
      '/api/v1/syllabuses': {
        get: {
          operationId: 'listSyllabuses',
          summary: 'List or inspect syllabuses within caller scope',
          security: [{ bearerAuth: ['syllabuses:read'] }],
          parameters: [
            {
              name: 'id',
              in: 'query',
              required: false,
              schema: { type: 'string' },
            },
            {
              name: 'visibility',
              in: 'query',
              required: false,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': { description: 'Syllabus list or single syllabus record' },
            '401': { description: 'Missing or invalid Bearer token' },
            '403': { description: 'Insufficient scope (syllabuses:read)' },
            '429': { description: 'Rate limit or monthly quota exceeded' },
          },
        },
      },
      '/api/v1/study-plans': {
        get: {
          operationId: 'listStudyPlans',
          summary:
            'List personal study plan instances and accessible source study plans',
          security: [{ bearerAuth: ['study-plans:read'] }],
          responses: {
            '200': {
              description: 'Personal plan instances and source plans',
            },
            '401': { description: 'Missing or invalid Bearer token' },
            '403': { description: 'Insufficient scope (study-plans:read)' },
          },
        },
        post: {
          operationId: 'createOrAdoptStudyPlan',
          summary:
            'Create a personal study plan instance or adopt a source study plan without mutating the source',
          security: [{ bearerAuth: ['study-plans:create'] }],
          parameters: [
            { $ref: '#/components/parameters/IdempotencyKeyHeader' },
          ],
          responses: {
            '201': { description: 'Created or adopted personal study plan' },
            '409': { description: 'Idempotency payload conflict' },
          },
        },
      },
      '/api/v1/tests': {
        get: {
          operationId: 'listOrGetTests',
          summary:
            'List accessible tests or get a candidate-safe published test snapshot preview (zero answer-key leakage)',
          security: [{ bearerAuth: ['tests:read'] }],
          responses: {
            '200': {
              description: 'Tests list or candidate-safe test preview',
            },
          },
        },
        post: {
          operationId: 'createOrPublishTest',
          summary:
            'Create an assessment test draft or publish an immutable point-in-time test snapshot',
          security: [{ bearerAuth: ['tests:create'] }],
          parameters: [
            { $ref: '#/components/parameters/IdempotencyKeyHeader' },
          ],
          responses: {
            '201': {
              description: 'Created test draft or published test snapshot',
            },
            '403': {
              description:
                'Missing tests:create or tests:publish scope for publish action',
            },
          },
        },
      },
      '/api/v1/test-attempts': {
        get: {
          operationId: 'listOrGetTestAttempts',
          summary:
            'List caller test attempts or retrieve a candidate-safe attempt view with server-authoritative timers',
          security: [{ bearerAuth: ['attempts:read'] }],
          responses: {
            '200': { description: 'Test attempts or candidate attempt view' },
          },
        },
        post: {
          operationId: 'mutateTestAttempt',
          summary:
            'Start a test attempt, save an answer, or submit an attempt idempotently',
          security: [{ bearerAuth: ['attempts:create'] }],
          parameters: [
            { $ref: '#/components/parameters/IdempotencyKeyHeader' },
          ],
          responses: {
            '200': { description: 'Updated or submitted test attempt' },
            '201': { description: 'Started test attempt' },
          },
        },
      },
      '/api/v1/results': {
        get: {
          operationId: 'getCandidateResult',
          summary:
            'Retrieve candidate-safe evaluation result for an attempt (strictly withholds scores, keys, rubrics, and explanations while unreleased)',
          security: [{ bearerAuth: ['results:read'] }],
          parameters: [
            {
              name: 'attemptId',
              in: 'query',
              required: true,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              description:
                'CandidateResultView (unreleased summary or released breakdown)',
            },
            '404': { description: 'Evaluation result not found' },
          },
        },
      },
      '/api/v1/analytics': {
        get: {
          operationId: 'getLearnerAnalyticsSummary',
          summary:
            'Retrieve personal Planner-Assessment learning loop summary keeping schedule coverage separate from measured assessment mastery',
          security: [{ bearerAuth: ['analytics:read'] }],
          responses: {
            '200': { description: 'LearnerLearningLoopSummary' },
          },
        },
      },
      '/api/v1/webhooks': {
        get: {
          operationId: 'listWebhooksAndDeliveries',
          summary:
            'List registered webhook endpoints and recent deliveries for the authenticated developer application (secrets omitted)',
          security: [{ bearerAuth: ['webhooks:manage'] }],
          responses: {
            '200': {
              description:
                'Webhook endpoints (signingSecretLast4 only) and delivery log',
            },
          },
        },
        post: {
          operationId: 'registerOrTestWebhook',
          summary:
            'Register an HTTPS webhook endpoint or enqueue a signed sandbox test event',
          security: [{ bearerAuth: ['webhooks:manage'] }],
          parameters: [
            { $ref: '#/components/parameters/IdempotencyKeyHeader' },
          ],
          responses: {
            '201': {
              description:
                'Registered webhook endpoint (with one-time signingSecretOnce) or enqueued signed delivery',
            },
          },
        },
      },
    },
  };
}
