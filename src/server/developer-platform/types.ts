import 'server-only';

export type DeveloperScope =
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

export type DeveloperPlanTier =
  | 'developer_free'
  | 'developer_pro'
  | 'institution'
  | 'enterprise'
  | 'pay_as_you_go';

export type DeveloperEnvironment = 'sandbox' | 'production';

export type DeveloperAppStatus = 'active' | 'suspended' | 'revoked';

export interface DeveloperAppRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly name: string;
  readonly description: string;
  readonly environment: DeveloperEnvironment;
  readonly tier: DeveloperPlanTier;
  readonly redirectUris: string[];
  readonly allowedScopes: DeveloperScope[];
  readonly rateLimitPerMinute: number;
  readonly status: DeveloperAppStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type DeveloperCredentialStatus = 'active' | 'rotated' | 'revoked';

export interface DeveloperCredentialRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly appId: string;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly keyPrefix: string;
  readonly secretHash: string;
  readonly scopes: DeveloperScope[];
  readonly status: DeveloperCredentialStatus;
  readonly expiresAt: string | null;
  readonly lastUsedAt: string | null;
  readonly rotatedFromCredentialId: string | null;
  readonly createdAt: string;
  readonly revokedAt: string | null;
}

export interface OAuthAuthorizationCodeRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly codeHash: string;
  readonly appId: string;
  readonly userId: string;
  readonly tenantId: string | null;
  readonly redirectUri: string;
  readonly scopes: DeveloperScope[];
  readonly codeChallenge: string;
  readonly codeChallengeMethod: 'S256';
  readonly expiresAt: string;
  readonly consumedAt: string | null;
  readonly createdAt: string;
}

export type DeveloperGrantType = 'client_credentials' | 'authorization_code';

export interface DeveloperAccessTokenRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly tokenHash: string;
  readonly tokenPrefix: string;
  readonly appId: string;
  readonly grantType: DeveloperGrantType;
  readonly subjectUserId: string | null;
  readonly tenantId: string | null;
  readonly environment: DeveloperEnvironment;
  readonly scopes: DeveloperScope[];
  readonly status: 'active' | 'revoked';
  readonly expiresAt: string;
  readonly createdAt: string;
  readonly revokedAt: string | null;
}

export type WebhookEventName =
  | 'study_plan.created'
  | 'schedule.completed'
  | 'test.published'
  | 'test_attempt.started'
  | 'test_attempt.submitted'
  | 'test_evaluation.completed'
  | 'test_result.published'
  | 'entitlement.granted'
  | 'entitlement.revoked'
  | 'purchase.completed'
  | 'institution.assignment.created'
  | 'institution.assignment.completed'
  | 'resource.imported'
  | 'question_bank.imported';

export type WebhookEndpointStatus = 'active' | 'paused' | 'revoked';

export interface DeveloperWebhookEndpointRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly appId: string;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly url: string;
  readonly subscribedEvents: WebhookEventName[];
  readonly signingSecretHash: string;
  readonly signingSecretLast4: string;
  readonly status: WebhookEndpointStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type WebhookDeliveryStatus =
  | 'pending'
  | 'delivered'
  | 'retrying'
  | 'dead_letter';

export interface WebhookDeliveryRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly eventId: string;
  readonly endpointId: string;
  readonly appId: string;
  readonly tenantId: string | null;
  readonly eventName: WebhookEventName;
  readonly schemaVersionPayload: '1.0.0';
  readonly timestamp: string;
  readonly signatureHeader: string;
  readonly payloadJson: string;
  readonly attemptCount: number;
  readonly maxAttempts: number;
  readonly status: WebhookDeliveryStatus;
  readonly lastError: string | null;
  readonly nextRetryAt: string | null;
  readonly deliveredAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ApiIdempotencyRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly appId: string;
  readonly routeKey: string;
  readonly idempotencyKey: string;
  readonly requestHash: string;
  readonly statusCode: number;
  readonly responseJson: string;
  readonly createdAt: string;
  readonly expiresAt: string;
}

export type DeveloperUsageUnit =
  | 'api_requests'
  | 'completed_attempts'
  | 'ai_evaluated_answers'
  | 'webhook_deliveries'
  | 'active_learners';

export interface DeveloperUsageMeterRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly appId: string;
  readonly tenantId: string | null;
  readonly periodKey: string;
  readonly environment: DeveloperEnvironment;
  readonly counts: Record<DeveloperUsageUnit, number>;
  readonly monthlyRequestQuota: number;
  readonly updatedAt: string;
}

export interface VerifiedApiPrincipal {
  readonly tokenId: string;
  readonly appId: string;
  readonly grantType: DeveloperGrantType;
  readonly subjectUserId: string | null;
  readonly tenantId: string | null;
  readonly environment: DeveloperEnvironment;
  readonly scopes: DeveloperScope[];
  readonly rateLimitRemaining: number;
  readonly rateLimitResetAt: string;
}

// --- Service Inputs & Results ---

export interface RegisterDeveloperAppInput {
  readonly ownerUserId: string;
  readonly tenantId?: string | null;
  readonly name: string;
  readonly description?: string;
  readonly environment?: DeveloperEnvironment;
  readonly tier?: DeveloperPlanTier;
  readonly redirectUris?: readonly string[];
  readonly allowedScopes: readonly DeveloperScope[];
  readonly rateLimitPerMinute?: number;
  readonly status?: DeveloperAppStatus;
  readonly now?: Date;
}

export interface UpdateDeveloperAppStatusInput {
  readonly appId: string;
  readonly actorUserId: string;
  readonly status: DeveloperAppStatus;
  readonly now?: Date;
}

export interface IssueDeveloperCredentialInput {
  readonly appId: string;
  readonly actorUserId: string;
  readonly scopes?: readonly DeveloperScope[];
  readonly expiresAt?: string | null;
  readonly now?: Date;
}

export interface IssuedDeveloperCredentialResult {
  readonly credential: DeveloperCredentialRecord;
  readonly clientSecretOnce: string;
}

export interface RotateDeveloperCredentialInput {
  readonly credentialId: string;
  readonly actorUserId: string;
  readonly expiresAt?: string | null;
  readonly now?: Date;
}

export interface RevokeDeveloperCredentialInput {
  readonly credentialId: string;
  readonly actorUserId: string;
  readonly now?: Date;
}

export interface CreateOAuthAuthorizationCodeInput {
  readonly appId: string;
  readonly userId: string;
  readonly redirectUri: string;
  readonly scopes: readonly DeveloperScope[];
  readonly codeChallenge: string;
  readonly codeChallengeMethod?: 'S256';
  readonly ttlSeconds?: number;
  readonly now?: Date;
}

export interface CreatedOAuthAuthorizationCodeResult {
  readonly authorization: OAuthAuthorizationCodeRecord;
  readonly authorizationCodeOnce: string;
}

export interface ExchangeOAuthAuthorizationCodeInput {
  readonly appId?: string;
  readonly credentialId: string;
  readonly clientSecret?: string;
  readonly authorizationCode: string;
  readonly redirectUri: string;
  readonly codeVerifier: string;
  readonly tokenTtlSeconds?: number;
  readonly now?: Date;
}

export interface IssueClientCredentialsTokenInput {
  readonly appId?: string;
  readonly credentialId: string;
  readonly clientSecret: string;
  readonly scopes?: readonly DeveloperScope[];
  readonly tokenTtlSeconds?: number;
  readonly now?: Date;
}

export interface IssuedAccessTokenResult {
  readonly tokenRecord: DeveloperAccessTokenRecord;
  readonly accessTokenOnce: string;
  readonly tokenType: 'Bearer';
  readonly expiresInSeconds: number;
}

export interface VerifyBearerAccessTokenInput {
  readonly rawToken: string;
  readonly requiredScopes?: readonly DeveloperScope[];
  readonly consumeRateLimit?: boolean;
  readonly now?: Date;
}

export interface RevokeAccessTokenInput {
  readonly tokenId: string;
  readonly actorUserId: string;
  readonly now?: Date;
}

export interface RateLimitCheckResult {
  readonly allowed: boolean;
  readonly limitPerMinute: number;
  readonly remaining: number;
  readonly resetAt: string;
}

export interface ExecuteIdempotentApiOperationInput<T> {
  readonly appId: string;
  readonly routeKey: string;
  readonly idempotencyKey: string;
  readonly requestPayload: unknown;
  readonly ttlSeconds?: number;
  readonly now?: Date;
  readonly execute: () => Promise<{ statusCode: number; body: T }>;
}

export interface IdempotentApiOperationResult<T> {
  readonly replayed: boolean;
  readonly statusCode: number;
  readonly body: T;
  readonly record: ApiIdempotencyRecord;
}

export interface RegisterWebhookEndpointInput {
  readonly appId: string;
  readonly actorUserId: string;
  readonly url: string;
  readonly subscribedEvents: readonly WebhookEventName[];
  readonly now?: Date;
}

export interface RegisteredWebhookEndpointResult {
  readonly endpoint: DeveloperWebhookEndpointRecord;
  readonly signingSecretOnce: string;
}

export interface BuildAndEnqueueSignedWebhookEventInput {
  readonly appId: string;
  readonly endpointId: string;
  readonly signingSecret?: string;
  readonly eventName: WebhookEventName;
  readonly data: Record<string, unknown>;
  readonly eventId?: string;
  readonly maxAttempts?: number;
  readonly now?: Date;
}

export interface RecordWebhookDeliveryAttemptInput {
  readonly deliveryId: string;
  readonly succeeded: boolean;
  readonly errorMessage?: string | null;
  readonly retryDelaySeconds?: number;
  readonly now?: Date;
}

export interface RecordDeveloperUsageInput {
  readonly appId: string;
  readonly unit: DeveloperUsageUnit;
  readonly quantity?: number;
  readonly periodKey?: string;
  readonly monthlyRequestQuotaOverride?: number;
  readonly now?: Date;
}

// --- Validation Sets & Constants ---

export const VALID_DEVELOPER_SCOPES = new Set<DeveloperScope>([
  'syllabuses:read',
  'study-plans:read',
  'study-plans:create',
  'study-plans:update',
  'tests:read',
  'tests:create',
  'tests:publish',
  'attempts:read',
  'attempts:create',
  'results:read',
  'analytics:read',
  'assignments:read',
  'webhooks:manage',
]);

export const VALID_DEVELOPER_PLAN_TIERS = new Set<DeveloperPlanTier>([
  'developer_free',
  'developer_pro',
  'institution',
  'enterprise',
  'pay_as_you_go',
]);

export const VALID_DEVELOPER_ENVIRONMENTS = new Set<DeveloperEnvironment>([
  'sandbox',
  'production',
]);

export const VALID_DEVELOPER_APP_STATUSES = new Set<DeveloperAppStatus>([
  'active',
  'suspended',
  'revoked',
]);

export const VALID_WEBHOOK_EVENT_NAMES = new Set<WebhookEventName>([
  'study_plan.created',
  'schedule.completed',
  'test.published',
  'test_attempt.started',
  'test_attempt.submitted',
  'test_evaluation.completed',
  'test_result.published',
  'entitlement.granted',
  'entitlement.revoked',
  'purchase.completed',
  'institution.assignment.created',
  'institution.assignment.completed',
  'resource.imported',
  'question_bank.imported',
]);

export const VALID_DEVELOPER_USAGE_UNITS = new Set<DeveloperUsageUnit>([
  'api_requests',
  'completed_attempts',
  'ai_evaluated_answers',
  'webhook_deliveries',
  'active_learners',
]);

export const DEFAULT_RATE_LIMIT_BY_TIER: Record<DeveloperPlanTier, number> = {
  developer_free: 60,
  developer_pro: 300,
  institution: 600,
  enterprise: 1200,
  pay_as_you_go: 300,
};

export const DEFAULT_MONTHLY_QUOTA_BY_TIER: Record<DeveloperPlanTier, number> = {
  developer_free: 5000,
  developer_pro: 100000,
  institution: 250000,
  enterprise: 1000000,
  pay_as_you_go: 500000,
};

export const MAX_ACCESS_TOKEN_TTL_SECONDS = 3600;
export const DEFAULT_OAUTH_CODE_TTL_SECONDS = 300;
export const DEFAULT_WEBHOOK_REPLAY_TOLERANCE_SECONDS = 300;

export type DeveloperPlatformErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'UNAUTHORIZED'
  | 'INVALID_SCOPE'
  | 'INSUFFICIENT_SCOPE'
  | 'TOKEN_REVOKED'
  | 'TOKEN_EXPIRED'
  | 'APP_SUSPENDED'
  | 'CODE_ALREADY_USED'
  | 'CODE_EXPIRED'
  | 'INVALID_PKCE'
  | 'RATE_LIMIT_EXCEEDED'
  | 'IDEMPOTENCY_CONFLICT'
  | 'QUOTA_EXCEEDED'
  | 'WEBHOOK_SIGNATURE_INVALID'
  | 'CONFLICT'
  | 'PERSISTENCE_NOT_CONFIGURED';

export class DeveloperPlatformError extends Error {
  readonly code: DeveloperPlatformErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(
    code: DeveloperPlatformErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DeveloperPlatformError';
    this.code = code;
    this.details = details;
  }
}

export function assertValidDeveloperId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new DeveloperPlatformError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

export function assertValidDeveloperIsoTimestamp(
  value: string,
  label = 'timestamp',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) {
    throw new DeveloperPlatformError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

export function createEmptyUsageCounts(): Record<DeveloperUsageUnit, number> {
  return {
    api_requests: 0,
    completed_attempts: 0,
    ai_evaluated_answers: 0,
    webhook_deliveries: 0,
    active_learners: 0,
  };
}

// --- Repository Port ---

export interface DeveloperRepository {
  readonly providerName: string;
  isConfigured(): boolean;

  // Developer Apps
  saveApp(record: DeveloperAppRecord): Promise<DeveloperAppRecord>;
  getAppById(id: string): Promise<DeveloperAppRecord | null>;
  listAppsByOwner(ownerUserId: string): Promise<DeveloperAppRecord[]>;
  listAppsByTenant(tenantId: string): Promise<DeveloperAppRecord[]>;

  // Developer Credentials
  saveCredential(
    record: DeveloperCredentialRecord,
  ): Promise<DeveloperCredentialRecord>;
  getCredentialById(id: string): Promise<DeveloperCredentialRecord | null>;
  listCredentialsByApp(appId: string): Promise<DeveloperCredentialRecord[]>;

  // OAuth Authorization Codes
  saveOAuthAuthorization(
    record: OAuthAuthorizationCodeRecord,
  ): Promise<OAuthAuthorizationCodeRecord>;
  getOAuthAuthorizationByCodeHash(
    codeHash: string,
  ): Promise<OAuthAuthorizationCodeRecord | null>;

  // Access Tokens
  saveAccessToken(
    record: DeveloperAccessTokenRecord,
  ): Promise<DeveloperAccessTokenRecord>;
  getAccessTokenById(id: string): Promise<DeveloperAccessTokenRecord | null>;
  getAccessTokenByHash(
    tokenHash: string,
  ): Promise<DeveloperAccessTokenRecord | null>;
  listAccessTokensByApp(appId: string): Promise<DeveloperAccessTokenRecord[]>;

  // Webhooks
  saveWebhookEndpoint(
    record: DeveloperWebhookEndpointRecord,
  ): Promise<DeveloperWebhookEndpointRecord>;
  getWebhookEndpointById(
    id: string,
  ): Promise<DeveloperWebhookEndpointRecord | null>;
  listWebhookEndpointsByApp(
    appId: string,
  ): Promise<DeveloperWebhookEndpointRecord[]>;

  // Webhook Deliveries
  saveWebhookDelivery(
    record: WebhookDeliveryRecord,
  ): Promise<WebhookDeliveryRecord>;
  getWebhookDeliveryById(id: string): Promise<WebhookDeliveryRecord | null>;
  listWebhookDeliveriesByApp(appId: string): Promise<WebhookDeliveryRecord[]>;

  // Idempotency Keys
  saveIdempotencyRecord(
    record: ApiIdempotencyRecord,
  ): Promise<ApiIdempotencyRecord>;
  getIdempotencyRecord(
    appId: string,
    routeKey: string,
    idempotencyKey: string,
  ): Promise<ApiIdempotencyRecord | null>;

  // Usage Meters
  saveUsageMeter(
    record: DeveloperUsageMeterRecord,
  ): Promise<DeveloperUsageMeterRecord>;
  getUsageMeterByAppAndPeriod(
    appId: string,
    periodKey: string,
  ): Promise<DeveloperUsageMeterRecord | null>;
  listUsageMetersByApp(appId: string): Promise<DeveloperUsageMeterRecord[]>;

  // Fixed-window rate limit counter
  incrementRateLimitWindow(appId: string, windowKey: string): Promise<number>;
}
