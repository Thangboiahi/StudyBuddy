import 'server-only';
import {
  DeveloperPlatformError,
  VALID_DEVELOPER_APP_STATUSES,
  VALID_DEVELOPER_ENVIRONMENTS,
  VALID_DEVELOPER_PLAN_TIERS,
  VALID_DEVELOPER_SCOPES,
  VALID_WEBHOOK_EVENT_NAMES,
  assertValidDeveloperId,
  assertValidDeveloperIsoTimestamp,
  type ApiIdempotencyRecord,
  type DeveloperAccessTokenRecord,
  type DeveloperAppRecord,
  type DeveloperCredentialRecord,
  type DeveloperRepository,
  type DeveloperUsageMeterRecord,
  type DeveloperWebhookEndpointRecord,
  type OAuthAuthorizationCodeRecord,
  type WebhookDeliveryRecord,
} from './types';

export function deepCloneDeveloper<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function validateDeveloperAppRecord(record: DeveloperAppRecord): void {
  assertValidDeveloperId(record.id, 'appId');
  assertValidDeveloperId(record.ownerUserId, 'ownerUserId');
  if (record.tenantId !== null) {
    assertValidDeveloperId(record.tenantId, 'tenantId');
  }
  if (record.schemaVersion !== 1) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Unsupported DeveloperAppRecord schemaVersion.',
    );
  }
  if (!record.name || record.name.trim().length < 2 || record.name.trim().length > 120) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Developer app name must be between 2 and 120 characters.',
    );
  }
  if (!VALID_DEVELOPER_ENVIRONMENTS.has(record.environment)) {
    throw new DeveloperPlatformError('VALIDATION_ERROR', 'Invalid app environment.');
  }
  if (!VALID_DEVELOPER_PLAN_TIERS.has(record.tier)) {
    throw new DeveloperPlatformError('VALIDATION_ERROR', 'Invalid developer plan tier.');
  }
  if (!VALID_DEVELOPER_APP_STATUSES.has(record.status)) {
    throw new DeveloperPlatformError('VALIDATION_ERROR', 'Invalid developer app status.');
  }
  if (!Array.isArray(record.allowedScopes) || record.allowedScopes.length === 0) {
    throw new DeveloperPlatformError(
      'INVALID_SCOPE',
      'At least one allowed developer scope is required.',
    );
  }
  for (const scope of record.allowedScopes) {
    if (!VALID_DEVELOPER_SCOPES.has(scope)) {
      throw new DeveloperPlatformError(
        'INVALID_SCOPE',
        `Scope "${String(scope)}" is not permitted on developer applications.`,
      );
    }
  }
  if (
    typeof record.rateLimitPerMinute !== 'number' ||
    !Number.isInteger(record.rateLimitPerMinute) ||
    record.rateLimitPerMinute < 1 ||
    record.rateLimitPerMinute > 100000
  ) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'rateLimitPerMinute must be a positive integer between 1 and 100000.',
    );
  }
  assertValidDeveloperIsoTimestamp(record.createdAt, 'createdAt');
  assertValidDeveloperIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateDeveloperCredentialRecord(
  record: DeveloperCredentialRecord,
): void {
  assertValidDeveloperId(record.id, 'credentialId');
  assertValidDeveloperId(record.appId, 'appId');
  assertValidDeveloperId(record.ownerUserId, 'ownerUserId');
  if (record.tenantId !== null) {
    assertValidDeveloperId(record.tenantId, 'tenantId');
  }
  if (!record.secretHash || record.secretHash.length !== 64) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Credential secretHash must be a 64-character SHA-256 hex digest.',
    );
  }
  if (!Array.isArray(record.scopes) || record.scopes.length === 0) {
    throw new DeveloperPlatformError(
      'INVALID_SCOPE',
      'Credential must specify at least one valid scope.',
    );
  }
  for (const scope of record.scopes) {
    if (!VALID_DEVELOPER_SCOPES.has(scope)) {
      throw new DeveloperPlatformError(
        'INVALID_SCOPE',
        `Unsupported credential scope "${String(scope)}".`,
      );
    }
  }
  assertValidDeveloperIsoTimestamp(record.createdAt, 'createdAt');
}

export function validateOAuthAuthorizationRecord(
  record: OAuthAuthorizationCodeRecord,
): void {
  assertValidDeveloperId(record.id, 'authorizationId');
  assertValidDeveloperId(record.appId, 'appId');
  assertValidDeveloperId(record.userId, 'userId');
  if (!record.codeHash || record.codeHash.length !== 64) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'OAuth authorization codeHash must be a 64-character SHA-256 hex digest.',
    );
  }
  if (record.codeChallengeMethod !== 'S256' || !record.codeChallenge.trim()) {
    throw new DeveloperPlatformError(
      'INVALID_PKCE',
      'PKCE S256 codeChallenge is required.',
    );
  }
  assertValidDeveloperIsoTimestamp(record.expiresAt, 'expiresAt');
  assertValidDeveloperIsoTimestamp(record.createdAt, 'createdAt');
}

export function validateDeveloperAccessTokenRecord(
  record: DeveloperAccessTokenRecord,
): void {
  assertValidDeveloperId(record.id, 'tokenId');
  assertValidDeveloperId(record.appId, 'appId');
  if (!record.tokenHash || record.tokenHash.length !== 64) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Access tokenHash must be a 64-character SHA-256 hex digest.',
    );
  }
  for (const scope of record.scopes) {
    if (!VALID_DEVELOPER_SCOPES.has(scope)) {
      throw new DeveloperPlatformError(
        'INVALID_SCOPE',
        `Unsupported token scope "${String(scope)}".`,
      );
    }
  }
  assertValidDeveloperIsoTimestamp(record.expiresAt, 'expiresAt');
  assertValidDeveloperIsoTimestamp(record.createdAt, 'createdAt');
}

export function validateWebhookEndpointRecord(
  record: DeveloperWebhookEndpointRecord,
): void {
  assertValidDeveloperId(record.id, 'endpointId');
  assertValidDeveloperId(record.appId, 'appId');
  assertValidDeveloperId(record.ownerUserId, 'ownerUserId');
  if (!record.signingSecretHash || record.signingSecretHash.length !== 64) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Webhook signingSecretHash must be a 64-character SHA-256 hex digest.',
    );
  }
  if (!Array.isArray(record.subscribedEvents) || record.subscribedEvents.length === 0) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'At least one subscribed webhook event is required.',
    );
  }
  for (const ev of record.subscribedEvents) {
    if (!VALID_WEBHOOK_EVENT_NAMES.has(ev)) {
      throw new DeveloperPlatformError(
        'VALIDATION_ERROR',
        `Unsupported webhook event "${String(ev)}".`,
      );
    }
  }
  assertValidDeveloperIsoTimestamp(record.createdAt, 'createdAt');
  assertValidDeveloperIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateWebhookDeliveryRecord(
  record: WebhookDeliveryRecord,
): void {
  assertValidDeveloperId(record.id, 'deliveryId');
  assertValidDeveloperId(record.endpointId, 'endpointId');
  assertValidDeveloperId(record.appId, 'appId');
  if (!VALID_WEBHOOK_EVENT_NAMES.has(record.eventName)) {
    throw new DeveloperPlatformError('VALIDATION_ERROR', 'Invalid webhook eventName.');
  }
  assertValidDeveloperIsoTimestamp(record.createdAt, 'createdAt');
  assertValidDeveloperIsoTimestamp(record.updatedAt, 'updatedAt');
}

export function validateIdempotencyRecord(record: ApiIdempotencyRecord): void {
  assertValidDeveloperId(record.id, 'idempotencyRecordId');
  assertValidDeveloperId(record.appId, 'appId');
  if (!record.routeKey.trim() || !record.idempotencyKey.trim()) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'routeKey and idempotencyKey are required.',
    );
  }
  assertValidDeveloperIsoTimestamp(record.createdAt, 'createdAt');
  assertValidDeveloperIsoTimestamp(record.expiresAt, 'expiresAt');
}

export function validateUsageMeterRecord(
  record: DeveloperUsageMeterRecord,
): void {
  assertValidDeveloperId(record.id, 'usageMeterId');
  assertValidDeveloperId(record.appId, 'appId');
  if (!/^\d{4}-\d{2}$/.test(record.periodKey)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Usage meter periodKey must use YYYY-MM format.',
    );
  }
  assertValidDeveloperIsoTimestamp(record.updatedAt, 'updatedAt');
}

export class MemoryDeveloperRepository implements DeveloperRepository {
  readonly providerName = 'memory';

  private readonly apps = new Map<string, DeveloperAppRecord>();
  private readonly credentials = new Map<string, DeveloperCredentialRecord>();
  private readonly oauthCodesByHash = new Map<
    string,
    OAuthAuthorizationCodeRecord
  >();
  private readonly accessTokens = new Map<string, DeveloperAccessTokenRecord>();
  private readonly webhooks = new Map<string, DeveloperWebhookEndpointRecord>();
  private readonly deliveries = new Map<string, WebhookDeliveryRecord>();
  private readonly idempotencyRecords = new Map<string, ApiIdempotencyRecord>();
  private readonly usageMeters = new Map<string, DeveloperUsageMeterRecord>();
  private readonly rateLimitWindows = new Map<string, number>();

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.apps.clear();
    this.credentials.clear();
    this.oauthCodesByHash.clear();
    this.accessTokens.clear();
    this.webhooks.clear();
    this.deliveries.clear();
    this.idempotencyRecords.clear();
    this.usageMeters.clear();
    this.rateLimitWindows.clear();
  }

  // Developer Apps
  async saveApp(record: DeveloperAppRecord): Promise<DeveloperAppRecord> {
    validateDeveloperAppRecord(record);
    const cloned = deepCloneDeveloper(record);
    this.apps.set(cloned.id, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getAppById(id: string): Promise<DeveloperAppRecord | null> {
    const safeId = assertValidDeveloperId(id, 'appId');
    const found = this.apps.get(safeId);
    return found ? deepCloneDeveloper(found) : null;
  }

  async listAppsByOwner(ownerUserId: string): Promise<DeveloperAppRecord[]> {
    const safeOwnerId = assertValidDeveloperId(ownerUserId, 'ownerUserId');
    return Array.from(this.apps.values())
      .filter((app) => app.ownerUserId === safeOwnerId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((app) => deepCloneDeveloper(app));
  }

  async listAppsByTenant(tenantId: string): Promise<DeveloperAppRecord[]> {
    const safeTenantId = assertValidDeveloperId(tenantId, 'tenantId');
    return Array.from(this.apps.values())
      .filter((app) => app.tenantId === safeTenantId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((app) => deepCloneDeveloper(app));
  }

  // Developer Credentials
  async saveCredential(
    record: DeveloperCredentialRecord,
  ): Promise<DeveloperCredentialRecord> {
    validateDeveloperCredentialRecord(record);
    const cloned = deepCloneDeveloper(record);
    this.credentials.set(cloned.id, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getCredentialById(
    id: string,
  ): Promise<DeveloperCredentialRecord | null> {
    const safeId = assertValidDeveloperId(id, 'credentialId');
    const found = this.credentials.get(safeId);
    return found ? deepCloneDeveloper(found) : null;
  }

  async listCredentialsByApp(
    appId: string,
  ): Promise<DeveloperCredentialRecord[]> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    return Array.from(this.credentials.values())
      .filter((cred) => cred.appId === safeAppId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((cred) => deepCloneDeveloper(cred));
  }

  // OAuth Authorization Codes
  async saveOAuthAuthorization(
    record: OAuthAuthorizationCodeRecord,
  ): Promise<OAuthAuthorizationCodeRecord> {
    validateOAuthAuthorizationRecord(record);
    const cloned = deepCloneDeveloper(record);
    this.oauthCodesByHash.set(cloned.codeHash, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getOAuthAuthorizationByCodeHash(
    codeHash: string,
  ): Promise<OAuthAuthorizationCodeRecord | null> {
    const trimmed = typeof codeHash === 'string' ? codeHash.trim() : '';
    const found = this.oauthCodesByHash.get(trimmed);
    return found ? deepCloneDeveloper(found) : null;
  }

  // Access Tokens
  async saveAccessToken(
    record: DeveloperAccessTokenRecord,
  ): Promise<DeveloperAccessTokenRecord> {
    validateDeveloperAccessTokenRecord(record);
    const cloned = deepCloneDeveloper(record);
    this.accessTokens.set(cloned.id, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getAccessTokenById(
    id: string,
  ): Promise<DeveloperAccessTokenRecord | null> {
    const safeId = assertValidDeveloperId(id, 'tokenId');
    const found = this.accessTokens.get(safeId);
    return found ? deepCloneDeveloper(found) : null;
  }

  async getAccessTokenByHash(
    tokenHash: string,
  ): Promise<DeveloperAccessTokenRecord | null> {
    const trimmed = typeof tokenHash === 'string' ? tokenHash.trim() : '';
    for (const token of this.accessTokens.values()) {
      if (token.tokenHash === trimmed) {
        return deepCloneDeveloper(token);
      }
    }
    return null;
  }

  async listAccessTokensByApp(
    appId: string,
  ): Promise<DeveloperAccessTokenRecord[]> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    return Array.from(this.accessTokens.values())
      .filter((tok) => tok.appId === safeAppId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((tok) => deepCloneDeveloper(tok));
  }

  // Webhooks
  async saveWebhookEndpoint(
    record: DeveloperWebhookEndpointRecord,
  ): Promise<DeveloperWebhookEndpointRecord> {
    validateWebhookEndpointRecord(record);
    const cloned = deepCloneDeveloper(record);
    this.webhooks.set(cloned.id, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getWebhookEndpointById(
    id: string,
  ): Promise<DeveloperWebhookEndpointRecord | null> {
    const safeId = assertValidDeveloperId(id, 'endpointId');
    const found = this.webhooks.get(safeId);
    return found ? deepCloneDeveloper(found) : null;
  }

  async listWebhookEndpointsByApp(
    appId: string,
  ): Promise<DeveloperWebhookEndpointRecord[]> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    return Array.from(this.webhooks.values())
      .filter((ep) => ep.appId === safeAppId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((ep) => deepCloneDeveloper(ep));
  }

  // Webhook Deliveries
  async saveWebhookDelivery(
    record: WebhookDeliveryRecord,
  ): Promise<WebhookDeliveryRecord> {
    validateWebhookDeliveryRecord(record);
    const cloned = deepCloneDeveloper(record);
    this.deliveries.set(cloned.id, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getWebhookDeliveryById(
    id: string,
  ): Promise<WebhookDeliveryRecord | null> {
    const safeId = assertValidDeveloperId(id, 'deliveryId');
    const found = this.deliveries.get(safeId);
    return found ? deepCloneDeveloper(found) : null;
  }

  async listWebhookDeliveriesByApp(
    appId: string,
  ): Promise<WebhookDeliveryRecord[]> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    return Array.from(this.deliveries.values())
      .filter((del) => del.appId === safeAppId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((del) => deepCloneDeveloper(del));
  }

  // Idempotency Keys
  async saveIdempotencyRecord(
    record: ApiIdempotencyRecord,
  ): Promise<ApiIdempotencyRecord> {
    validateIdempotencyRecord(record);
    const cloned = deepCloneDeveloper(record);
    const compositeKey = `${cloned.appId}::${cloned.routeKey}::${cloned.idempotencyKey}`;
    this.idempotencyRecords.set(compositeKey, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getIdempotencyRecord(
    appId: string,
    routeKey: string,
    idempotencyKey: string,
  ): Promise<ApiIdempotencyRecord | null> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const compositeKey = `${safeAppId}::${routeKey.trim()}::${idempotencyKey.trim()}`;
    const found = this.idempotencyRecords.get(compositeKey);
    return found ? deepCloneDeveloper(found) : null;
  }

  // Usage Meters
  async saveUsageMeter(
    record: DeveloperUsageMeterRecord,
  ): Promise<DeveloperUsageMeterRecord> {
    validateUsageMeterRecord(record);
    const cloned = deepCloneDeveloper(record);
    const compositeKey = `${cloned.appId}::${cloned.periodKey}`;
    this.usageMeters.set(compositeKey, cloned);
    return deepCloneDeveloper(cloned);
  }

  async getUsageMeterByAppAndPeriod(
    appId: string,
    periodKey: string,
  ): Promise<DeveloperUsageMeterRecord | null> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const compositeKey = `${safeAppId}::${periodKey.trim()}`;
    const found = this.usageMeters.get(compositeKey);
    return found ? deepCloneDeveloper(found) : null;
  }

  async listUsageMetersByApp(
    appId: string,
  ): Promise<DeveloperUsageMeterRecord[]> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    return Array.from(this.usageMeters.values())
      .filter((meter) => meter.appId === safeAppId)
      .sort((a, b) => a.periodKey.localeCompare(b.periodKey))
      .map((meter) => deepCloneDeveloper(meter));
  }

  async incrementRateLimitWindow(
    appId: string,
    windowKey: string,
  ): Promise<number> {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const key = `${safeAppId}::${windowKey}`;
    const next = (this.rateLimitWindows.get(key) ?? 0) + 1;
    this.rateLimitWindows.set(key, next);
    return next;
  }
}
