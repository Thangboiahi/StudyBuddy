import { createHmac, timingSafeEqual } from 'node:crypto';

export type StudyBuddyDeveloperScope =
  | 'syllabuses:read'
  | 'study-plans:read'
  | 'study-plans:create'
  | 'study-plans:update'
  | 'tests:read'
  | 'tests:create'
  | 'tests:publish'
  | 'attempts:read'
  | 'attempts:create'
  | 'results:read'
  | 'analytics:read'
  | 'assignments:read'
  | 'webhooks:manage';

export type StudyBuddyWebhookEventName =
  | 'test_attempt.submitted'
  | 'evaluation.result.released'
  | 'study_plan.milestone.completed'
  | 'institution.assignment.published'
  | 'institution.assignment.completed';

export interface StudyBuddyApiErrorPayload {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details?: Record<string, unknown>;
  };
}

export class StudyBuddySdkError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;
  readonly rateLimitRemaining: number | null;
  readonly rateLimitResetAt: string | null;
  readonly retryAfterSeconds: number | null;

  constructor(input: {
    status: number;
    code: string;
    message: string;
    details?: Record<string, unknown>;
    rateLimitRemaining?: number | null;
    rateLimitResetAt?: string | null;
    retryAfterSeconds?: number | null;
  }) {
    super(input.message);
    this.name = 'StudyBuddySdkError';
    this.status = input.status;
    this.code = input.code;
    this.details = input.details;
    this.rateLimitRemaining = input.rateLimitRemaining ?? null;
    this.rateLimitResetAt = input.rateLimitResetAt ?? null;
    this.retryAfterSeconds = input.retryAfterSeconds ?? null;
  }
}

export interface StudyBuddyClientOptions {
  readonly baseUrl: string;
  readonly accessToken?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface ExchangeClientCredentialsInput {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly appId?: string;
  readonly scopes?: readonly StudyBuddyDeveloperScope[];
  readonly ttlSeconds?: number;
}

export interface ExchangeAuthorizationCodeInput {
  readonly clientId: string;
  readonly clientSecret?: string;
  readonly appId?: string;
  readonly code: string;
  readonly redirectUri: string;
  readonly codeVerifier: string;
  readonly ttlSeconds?: number;
}

export interface OAuthTokenExchangeResponse {
  readonly access_token: string;
  readonly token_type: 'Bearer';
  readonly expires_in: number;
  readonly scope: string;
  readonly environment: 'sandbox' | 'production';
}

export interface StudyBuddyRequestOptions {
  readonly idempotencyKey?: string;
  readonly accessTokenOverride?: string;
}

/**
 * Dependency-free TypeScript SDK client for Study Buddy Public REST API v1 (/api/v1/*).
 */
export class StudyBuddyClient {
  private readonly baseUrl: string;
  private accessToken: string | null;
  private readonly fetchImpl: typeof fetch;

  constructor(options: StudyBuddyClientOptions) {
    const trimmed = options.baseUrl.trim().replace(/\/+$/, '');
    if (!trimmed) {
      throw new Error('StudyBuddyClient requires a non-empty baseUrl.');
    }
    this.baseUrl = trimmed;
    this.accessToken = options.accessToken?.trim() || null;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  setAccessToken(token: string | null): void {
    this.accessToken = token?.trim() || null;
  }

  getAccessToken(): string | null {
    return this.accessToken;
  }

  async exchangeClientCredentials(
    input: ExchangeClientCredentialsInput,
  ): Promise<OAuthTokenExchangeResponse> {
    const tokenRes = await this.request<OAuthTokenExchangeResponse>(
      'POST',
      '/api/v1/oauth/token',
      {
        body: {
          grant_type: 'client_credentials',
          client_id: input.clientId,
          client_secret: input.clientSecret,
          ...(input.appId ? { app_id: input.appId } : {}),
          ...(input.scopes ? { scope: input.scopes.join(' ') } : {}),
          ...(input.ttlSeconds ? { ttl_seconds: input.ttlSeconds } : {}),
        },
        skipAuth: true,
      },
    );
    this.accessToken = tokenRes.access_token;
    return tokenRes;
  }

  async exchangeAuthorizationCode(
    input: ExchangeAuthorizationCodeInput,
  ): Promise<OAuthTokenExchangeResponse> {
    const tokenRes = await this.request<OAuthTokenExchangeResponse>(
      'POST',
      '/api/v1/oauth/token',
      {
        body: {
          grant_type: 'authorization_code',
          client_id: input.clientId,
          ...(input.clientSecret ? { client_secret: input.clientSecret } : {}),
          ...(input.appId ? { app_id: input.appId } : {}),
          code: input.code,
          redirect_uri: input.redirectUri,
          code_verifier: input.codeVerifier,
          ...(input.ttlSeconds ? { ttl_seconds: input.ttlSeconds } : {}),
        },
        skipAuth: true,
      },
    );
    this.accessToken = tokenRes.access_token;
    return tokenRes;
  }

  async listSyllabuses(
    params?: { id?: string; visibility?: string },
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    const query = new URLSearchParams();
    if (params?.id) query.set('id', params.id);
    if (params?.visibility) query.set('visibility', params.visibility);
    const qs = query.toString();
    return this.request(
      'GET',
      `/api/v1/syllabuses${qs ? `?${qs}` : ''}`,
      options,
    );
  }

  async listStudyPlans(
    params?: { instanceId?: string; sourcePlanId?: string },
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    const query = new URLSearchParams();
    if (params?.instanceId) query.set('instanceId', params.instanceId);
    if (params?.sourcePlanId) query.set('sourcePlanId', params.sourcePlanId);
    const qs = query.toString();
    return this.request(
      'GET',
      `/api/v1/study-plans${qs ? `?${qs}` : ''}`,
      options,
    );
  }

  async createStudyPlan(
    payload:
      | {
          mode: 'adopt';
          sourcePlanId: string;
        }
      | {
          mode?: 'create_personal';
          title: string;
          objective: string;
          startDate: string;
          endDate: string;
        },
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    return this.request('POST', '/api/v1/study-plans', {
      ...options,
      body: payload,
    });
  }

  async listTests(
    params?: { testId?: string; snapshotId?: string },
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    const query = new URLSearchParams();
    if (params?.testId) query.set('testId', params.testId);
    if (params?.snapshotId) query.set('snapshotId', params.snapshotId);
    const qs = query.toString();
    return this.request('GET', `/api/v1/tests${qs ? `?${qs}` : ''}`, options);
  }

  async createTest(
    payload: Record<string, unknown>,
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    return this.request('POST', '/api/v1/tests', {
      ...options,
      body: payload,
    });
  }

  async startAttempt(
    payload: {
      publishedSnapshotId: string;
      mode?: 'examination' | 'practice' | 'revision';
      autoStartFromLobby?: boolean;
    },
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    return this.request('POST', '/api/v1/test-attempts', {
      ...options,
      body: {
        action: 'start',
        ...payload,
      },
    });
  }

  async submitAttempt(
    payload: {
      attemptId: string;
      idempotencyKey?: string;
    },
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    return this.request('POST', '/api/v1/test-attempts', {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? payload.idempotencyKey,
      body: {
        action: 'submit',
        attemptId: payload.attemptId,
      },
    });
  }

  async getResult(
    attemptId: string,
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    const query = new URLSearchParams({ attemptId });
    return this.request(
      'GET',
      `/api/v1/results?${query.toString()}`,
      options,
    );
  }

  async getAnalytics(options?: StudyBuddyRequestOptions): Promise<unknown> {
    return this.request('GET', '/api/v1/analytics', options);
  }

  async registerWebhook(
    payload: {
      url: string;
      subscribedEvents: readonly StudyBuddyWebhookEventName[];
    },
    options?: StudyBuddyRequestOptions,
  ): Promise<unknown> {
    return this.request('POST', '/api/v1/webhooks', {
      ...options,
      body: {
        action: 'register',
        url: payload.url,
        subscribedEvents: payload.subscribedEvents,
      },
    });
  }

  private async request<T = unknown>(
    method: 'GET' | 'POST',
    path: string,
    options?: StudyBuddyRequestOptions & {
      body?: unknown;
      skipAuth?: boolean;
    },
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };

    if (!options?.skipAuth) {
      const token = options?.accessTokenOverride ?? this.accessToken;
      if (!token) {
        throw new StudyBuddySdkError({
          status: 401,
          code: 'UNAUTHORIZED',
          message:
            'StudyBuddyClient has no active Bearer access token. Call exchangeClientCredentials(), exchangeAuthorizationCode(), or setAccessToken() first.',
        });
      }
      headers.Authorization = `Bearer ${token}`;
    }

    if (options?.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    let serializedBody: string | undefined;
    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(options.body);
    }

    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: serializedBody,
    });

    const rawRateRemaining = response.headers.get('x-ratelimit-remaining');
    const rateLimitRemaining =
      rawRateRemaining !== null && !Number.isNaN(Number(rawRateRemaining))
        ? Number(rawRateRemaining)
        : null;
    const rateLimitResetAt = response.headers.get('x-ratelimit-reset');
    const rawRetryAfter = response.headers.get('retry-after');
    const retryAfterSeconds =
      rawRetryAfter !== null && !Number.isNaN(Number(rawRetryAfter))
        ? Number(rawRetryAfter)
        : null;

    const json = (await response.json().catch(() => ({}))) as T &
      Partial<StudyBuddyApiErrorPayload>;

    if (!response.ok) {
      throw new StudyBuddySdkError({
        status: response.status,
        code: json.error?.code ?? `HTTP_${response.status}`,
        message:
          json.error?.message ??
          `Study Buddy API request failed with status ${response.status}.`,
        details: json.error?.details,
        rateLimitRemaining,
        rateLimitResetAt,
        retryAfterSeconds,
      });
    }

    return json;
  }
}

export interface VerifyStudyBuddyWebhookInput {
  readonly signingSecret: string;
  readonly payloadJson: string;
  readonly signatureHeader: string;
  readonly toleranceSeconds?: number;
  readonly nowUnixSeconds?: number;
}

export interface VerifyStudyBuddyWebhookResult {
  readonly valid: boolean;
  readonly reason:
    | 'VALID'
    | 'MALFORMED_HEADER'
    | 'TIMESTAMP_OUT_OF_TOLERANCE'
    | 'SIGNATURE_MISMATCH';
  readonly timestampSeconds: number | null;
}

/**
 * Verifies the `X-StudyBuddy-Signature: t=<unixSeconds>,v1=<hmacSha256Hex>` webhook
 * header in constant time with a configurable replay tolerance window (default 300s).
 */
export function verifyStudyBuddyWebhookSignature(
  input: VerifyStudyBuddyWebhookInput,
): VerifyStudyBuddyWebhookResult {
  const toleranceSeconds = input.toleranceSeconds ?? 300;
  const nowSeconds =
    input.nowUnixSeconds ?? Math.floor(Date.now() / 1000);

  if (
    typeof input.signatureHeader !== 'string' ||
    typeof input.signingSecret !== 'string' ||
    !input.signingSecret
  ) {
    return {
      valid: false,
      reason: 'MALFORMED_HEADER',
      timestampSeconds: null,
    };
  }

  const parts = input.signatureHeader.split(',').map((part) => part.trim());
  let timestampStr: string | null = null;
  let signatureHex: string | null = null;

  for (const part of parts) {
    if (part.startsWith('t=')) {
      timestampStr = part.slice(2);
    } else if (part.startsWith('v1=')) {
      signatureHex = part.slice(3);
    }
  }

  if (
    !timestampStr ||
    !signatureHex ||
    !/^\d+$/.test(timestampStr) ||
    !/^[0-9a-f]{64}$/i.test(signatureHex)
  ) {
    return {
      valid: false,
      reason: 'MALFORMED_HEADER',
      timestampSeconds: null,
    };
  }

  const timestampSeconds = Number.parseInt(timestampStr, 10);
  if (
    !Number.isSafeInteger(timestampSeconds) ||
    Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds
  ) {
    return {
      valid: false,
      reason: 'TIMESTAMP_OUT_OF_TOLERANCE',
      timestampSeconds,
    };
  }

  const expectedHex = createHmac('sha256', input.signingSecret)
    .update(`${timestampSeconds}.${input.payloadJson}`, 'utf8')
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const actualBuf = Buffer.from(signatureHex.toLowerCase(), 'utf8');
  if (
    expectedBuf.length !== actualBuf.length ||
    !timingSafeEqual(expectedBuf, actualBuf)
  ) {
    return {
      valid: false,
      reason: 'SIGNATURE_MISMATCH',
      timestampSeconds,
    };
  }

  return {
    valid: true,
    reason: 'VALID',
    timestampSeconds,
  };
}
