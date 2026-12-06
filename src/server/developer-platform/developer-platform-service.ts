import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { randomUUID } from 'node:crypto';
import { AuditEventLogger } from '@/server/audit/audit-service';
import type { AuditEventType } from '@/server/audit/types';
import { getActiveInstitutionRepository } from '@/server/institutions/institution-service';
import type { InstitutionRepository } from '@/server/institutions/types';
import {
  computeSha256Hex,
  constantTimeEqualHexOrString,
  createWebhookSignatureHeader,
  generateDeveloperSecret,
  hashCanonicalJsonPayload,
  verifyPkceS256Challenge,
  verifyWebhookSignature,
  type VerifyWebhookSignatureInput,
  type VerifyWebhookSignatureResult,
} from './crypto-utils';
import { FirestoreDeveloperRepository } from './firestore-developer-repository';
import {
  DEFAULT_MONTHLY_QUOTA_BY_TIER,
  DEFAULT_OAUTH_CODE_TTL_SECONDS,
  DEFAULT_RATE_LIMIT_BY_TIER,
  DeveloperPlatformError,
  MAX_ACCESS_TOKEN_TTL_SECONDS,
  VALID_DEVELOPER_APP_STATUSES,
  VALID_DEVELOPER_ENVIRONMENTS,
  VALID_DEVELOPER_PLAN_TIERS,
  VALID_DEVELOPER_SCOPES,
  VALID_DEVELOPER_USAGE_UNITS,
  VALID_WEBHOOK_EVENT_NAMES,
  assertValidDeveloperId,
  assertValidDeveloperIsoTimestamp,
  createEmptyUsageCounts,
  type ApiIdempotencyRecord,
  type BuildAndEnqueueSignedWebhookEventInput,
  type CreateOAuthAuthorizationCodeInput,
  type CreatedOAuthAuthorizationCodeResult,
  type DeveloperAccessTokenRecord,
  type DeveloperAppRecord,
  type DeveloperCredentialRecord,
  type DeveloperEnvironment,
  type DeveloperRepository,
  type DeveloperScope,
  type DeveloperUsageMeterRecord,
  type DeveloperWebhookEndpointRecord,
  type ExchangeOAuthAuthorizationCodeInput,
  type ExecuteIdempotentApiOperationInput,
  type IdempotentApiOperationResult,
  type IssueClientCredentialsTokenInput,
  type IssueDeveloperCredentialInput,
  type IssuedAccessTokenResult,
  type IssuedDeveloperCredentialResult,
  type OAuthAuthorizationCodeRecord,
  type RateLimitCheckResult,
  type RecordDeveloperUsageInput,
  type RecordWebhookDeliveryAttemptInput,
  type RegisterDeveloperAppInput,
  type RegisterWebhookEndpointInput,
  type RegisteredWebhookEndpointResult,
  type RevokeAccessTokenInput,
  type RevokeDeveloperCredentialInput,
  type RotateDeveloperCredentialInput,
  type UpdateDeveloperAppStatusInput,
  type VerifiedApiPrincipal,
  type VerifyBearerAccessTokenInput,
  type WebhookDeliveryRecord,
  type WebhookEventName,
} from './types';

export const defaultDeveloperRepository: DeveloperRepository =
  new FirestoreDeveloperRepository();

let testingDeveloperRepository: DeveloperRepository | null = null;

export function getActiveDeveloperRepository(): DeveloperRepository {
  if (testingDeveloperRepository) {
    return testingDeveloperRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().developer;
  }
  return defaultDeveloperRepository;
}

export function setDeveloperRepositoryForTesting(
  repository: DeveloperRepository | null,
): void {
  testingDeveloperRepository = repository;
}

function generateEntityId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

async function emitDeveloperAuditBestEffort(input: {
  eventType: Extract<
    AuditEventType,
    | 'developer.app.registered'
    | 'developer.credential.issued'
    | 'developer.credential.rotated'
    | 'developer.credential.revoked'
    | 'developer.oauth.authorized'
    | 'developer.token.issued'
    | 'developer.token.revoked'
    | 'developer.webhook.registered'
    | 'developer.webhook.dead_lettered'
  >;
  actorUserId: string;
  actorRoleContext: string;
  tenantId: string | null;
  targetResourceType: string;
  targetResourceId: string;
  outcome: 'success' | 'denied' | 'failure';
  reasonCode: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  await AuditEventLogger.logEventBestEffort({
    eventType: input.eventType,
    actorUserId: input.actorUserId,
    actorRoleContext: input.actorRoleContext,
    tenantId: input.tenantId,
    targetResourceType: input.targetResourceType,
    targetResourceId: input.targetResourceId,
    outcome: input.outcome,
    reasonCode: input.reasonCode,
    requestId: `req_${randomUUID()}`,
    metadata: input.metadata ?? {},
  });
}

function validateAndDedupeScopes(
  scopes: readonly DeveloperScope[],
  allowedOnApp?: readonly DeveloperScope[],
): DeveloperScope[] {
  if (!Array.isArray(scopes) || scopes.length === 0) {
    throw new DeveloperPlatformError(
      'INVALID_SCOPE',
      'At least one developer scope must be specified.',
    );
  }
  const allowedSet = allowedOnApp ? new Set(allowedOnApp) : null;
  const unique = new Set<DeveloperScope>();
  for (const scope of scopes) {
    if (!VALID_DEVELOPER_SCOPES.has(scope)) {
      throw new DeveloperPlatformError(
        'INVALID_SCOPE',
        `Scope "${String(scope)}" is not in the restricted developer scope allowlist. Administrative or wildcard scopes are forbidden.`,
      );
    }
    if (allowedSet && !allowedSet.has(scope)) {
      throw new DeveloperPlatformError(
        'INVALID_SCOPE',
        `Scope "${scope}" is not permitted for this developer application.`,
      );
    }
    unique.add(scope);
  }
  return Array.from(unique);
}

function isDisallowedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === '169.254.169.254' ||
    lower === 'metadata.google.internal' ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  ) {
    return true;
  }
  return false;
}

function validateEndpointOrRedirectUrl(
  rawUrl: string,
  environment: DeveloperEnvironment,
  label: 'redirectUri' | 'webhookUrl',
): string {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `${label} cannot be empty.`,
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Invalid URL for ${label}: "${trimmed}".`,
    );
  }

  const isLocalhost =
    parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';

  if (isDisallowedPrivateHost(parsed.hostname)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `${label} cannot target private or metadata network addresses.`,
    );
  }

  if (parsed.protocol === 'https:') {
    return trimmed;
  }

  if (
    parsed.protocol === 'http:' &&
    environment === 'sandbox' &&
    isLocalhost
  ) {
    return trimmed;
  }

  throw new DeveloperPlatformError(
    'VALIDATION_ERROR',
    `${label} must use https:// (http://localhost is permitted only in sandbox environment).`,
  );
}

async function assertTenantAdminIfScoped(
  tenantId: string | null,
  actorUserId: string,
  institutionRepository: InstitutionRepository,
): Promise<void> {
  if (!tenantId) {
    return;
  }
  const safeTenantId = assertValidDeveloperId(tenantId, 'tenantId');
  const membership =
    await institutionRepository.getMembershipByInstitutionAndUser(
      safeTenantId,
      actorUserId,
    );
  if (
    !membership ||
    membership.status !== 'active' ||
    !membership.roles.includes('institution_admin')
  ) {
    throw new DeveloperPlatformError(
      'FORBIDDEN',
      'Only an active institution_admin can manage developer applications scoped to this institution.',
    );
  }
}

async function assertAppOwnerOrTenantAdmin(
  app: DeveloperAppRecord,
  actorUserId: string,
  institutionRepository: InstitutionRepository,
): Promise<void> {
  const safeActorId = assertValidDeveloperId(actorUserId, 'actorUserId');
  if (app.ownerUserId === safeActorId) {
    if (app.tenantId) {
      await assertTenantAdminIfScoped(
        app.tenantId,
        safeActorId,
        institutionRepository,
      );
    }
    return;
  }
  if (app.tenantId) {
    await assertTenantAdminIfScoped(
      app.tenantId,
      safeActorId,
      institutionRepository,
    );
    return;
  }
  throw new DeveloperPlatformError(
    'FORBIDDEN',
    'Caller is not authorized to manage this developer application.',
  );
}

export async function registerDeveloperApp(
  input: RegisterDeveloperAppInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<DeveloperAppRecord> {
  const ownerUserId = assertValidDeveloperId(input.ownerUserId, 'ownerUserId');
  const tenantId =
    input.tenantId !== undefined && input.tenantId !== null
      ? assertValidDeveloperId(input.tenantId, 'tenantId')
      : null;

  await assertTenantAdminIfScoped(tenantId, ownerUserId, institutionRepository);

  const environment = input.environment ?? 'sandbox';
  if (!VALID_DEVELOPER_ENVIRONMENTS.has(environment)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Unsupported developer environment "${String(environment)}".`,
    );
  }

  const tier = input.tier ?? (tenantId ? 'institution' : 'developer_free');
  if (!VALID_DEVELOPER_PLAN_TIERS.has(tier)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Unsupported developer plan tier "${String(tier)}".`,
    );
  }

  const status = input.status ?? 'active';
  if (!VALID_DEVELOPER_APP_STATUSES.has(status)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Unsupported developer app status "${String(status)}".`,
    );
  }

  const allowedScopes = validateAndDedupeScopes(input.allowedScopes);

  const redirectUris = Array.from(
    new Set(
      (input.redirectUris ?? []).map((uri) =>
        validateEndpointOrRedirectUrl(uri, environment, 'redirectUri'),
      ),
    ),
  );

  const rateLimitPerMinute =
    input.rateLimitPerMinute ?? DEFAULT_RATE_LIMIT_BY_TIER[tier];
  const nowIso = (input.now ?? new Date()).toISOString();

  const record: DeveloperAppRecord = {
    id: generateEntityId('devapp'),
    schemaVersion: 1,
    ownerUserId,
    tenantId,
    name: typeof input.name === 'string' ? input.name.trim() : '',
    description:
      typeof input.description === 'string' ? input.description.trim() : '',
    environment,
    tier,
    redirectUris,
    allowedScopes,
    rateLimitPerMinute,
    status,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await repository.saveApp(record);

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.app.registered',
    actorUserId: ownerUserId,
    actorRoleContext: tenantId ? 'institution_admin' : 'developer',
    tenantId,
    targetResourceType: 'developer_app',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'APP_REGISTERED',
    metadata: {
      environment: saved.environment,
      tier: saved.tier,
      scopeCount: saved.allowedScopes.length,
    },
  });

  return saved;
}

export async function updateDeveloperAppStatus(
  input: UpdateDeveloperAppStatusInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<DeveloperAppRecord> {
  const appId = assertValidDeveloperId(input.appId, 'appId');
  const actorUserId = assertValidDeveloperId(input.actorUserId, 'actorUserId');
  if (!VALID_DEVELOPER_APP_STATUSES.has(input.status)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Invalid developer app status "${String(input.status)}".`,
    );
  }
  const app = await repository.getAppById(appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }
  await assertAppOwnerOrTenantAdmin(app, actorUserId, institutionRepository);

  const nowIso = (input.now ?? new Date()).toISOString();
  const updated = await repository.saveApp({
    ...app,
    status: input.status,
    updatedAt: nowIso,
  });

  if (input.status === 'revoked' || input.status === 'suspended') {
    const tokens = await repository.listAccessTokensByApp(app.id);
    for (const token of tokens) {
      if (token.status === 'active') {
        await repository.saveAccessToken({
          ...token,
          status: 'revoked',
          revokedAt: nowIso,
        });
      }
    }
  }

  return updated;
}

export async function listDeveloperAppsForUser(
  actorUserId: string,
  tenantId?: string | null,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<DeveloperAppRecord[]> {
  const safeActorId = assertValidDeveloperId(actorUserId, 'actorUserId');
  if (tenantId) {
    const safeTenantId = assertValidDeveloperId(tenantId, 'tenantId');
    await assertTenantAdminIfScoped(
      safeTenantId,
      safeActorId,
      institutionRepository,
    );
    return repository.listAppsByTenant(safeTenantId);
  }
  return repository.listAppsByOwner(safeActorId);
}

export async function issueDeveloperCredential(
  input: IssueDeveloperCredentialInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<IssuedDeveloperCredentialResult> {
  const appId = assertValidDeveloperId(input.appId, 'appId');
  const actorUserId = assertValidDeveloperId(input.actorUserId, 'actorUserId');

  const app = await repository.getAppById(appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }

  await assertAppOwnerOrTenantAdmin(app, actorUserId, institutionRepository);

  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      'APP_SUSPENDED',
      `Cannot issue credentials while developer app status is "${app.status}".`,
    );
  }

  const scopes = validateAndDedupeScopes(
    input.scopes ?? app.allowedScopes,
    app.allowedScopes,
  );

  const expiresAt =
    input.expiresAt !== undefined && input.expiresAt !== null
      ? assertValidDeveloperIsoTimestamp(input.expiresAt, 'expiresAt')
      : null;

  const nowIso = (input.now ?? new Date()).toISOString();
  const generated = generateDeveloperSecret('key', app.environment);

  const credential: DeveloperCredentialRecord = {
    id: generateEntityId('devcred'),
    schemaVersion: 1,
    appId: app.id,
    ownerUserId: app.ownerUserId,
    tenantId: app.tenantId,
    keyPrefix: generated.prefix,
    secretHash: generated.sha256Hash,
    scopes,
    status: 'active',
    expiresAt,
    lastUsedAt: null,
    rotatedFromCredentialId: null,
    createdAt: nowIso,
    revokedAt: null,
  };

  const saved = await repository.saveCredential(credential);

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.credential.issued',
    actorUserId,
    actorRoleContext: app.tenantId ? 'institution_admin' : 'developer',
    tenantId: app.tenantId,
    targetResourceType: 'developer_credential',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'CREDENTIAL_ISSUED',
    metadata: {
      appId: app.id,
      keyPrefix: saved.keyPrefix,
      scopeCount: saved.scopes.length,
    },
  });

  return {
    credential: saved,
    clientSecretOnce: generated.plaintext,
  };
}

export async function rotateDeveloperCredential(
  input: RotateDeveloperCredentialInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<IssuedDeveloperCredentialResult> {
  const credentialId = assertValidDeveloperId(
    input.credentialId,
    'credentialId',
  );
  const actorUserId = assertValidDeveloperId(input.actorUserId, 'actorUserId');

  const existing = await repository.getCredentialById(credentialId);
  if (!existing) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer credential not found.',
    );
  }

  const app = await repository.getAppById(existing.appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }

  await assertAppOwnerOrTenantAdmin(app, actorUserId, institutionRepository);

  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      'APP_SUSPENDED',
      `Cannot rotate credentials while developer app status is "${app.status}".`,
    );
  }

  if (existing.status !== 'active') {
    throw new DeveloperPlatformError(
      'TOKEN_REVOKED',
      `Cannot rotate a credential with status "${existing.status}".`,
    );
  }

  const nowIso = (input.now ?? new Date()).toISOString();

  await repository.saveCredential({
    ...existing,
    status: 'rotated',
    revokedAt: nowIso,
  });

  const expiresAt =
    input.expiresAt !== undefined
      ? input.expiresAt !== null
        ? assertValidDeveloperIsoTimestamp(input.expiresAt, 'expiresAt')
        : null
      : existing.expiresAt;

  const generated = generateDeveloperSecret('key', app.environment);
  const nextCredential: DeveloperCredentialRecord = {
    id: generateEntityId('devcred'),
    schemaVersion: 1,
    appId: app.id,
    ownerUserId: app.ownerUserId,
    tenantId: app.tenantId,
    keyPrefix: generated.prefix,
    secretHash: generated.sha256Hash,
    scopes: existing.scopes,
    status: 'active',
    expiresAt,
    lastUsedAt: null,
    rotatedFromCredentialId: existing.id,
    createdAt: nowIso,
    revokedAt: null,
  };

  const saved = await repository.saveCredential(nextCredential);

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.credential.rotated',
    actorUserId,
    actorRoleContext: app.tenantId ? 'institution_admin' : 'developer',
    tenantId: app.tenantId,
    targetResourceType: 'developer_credential',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'CREDENTIAL_ROTATED',
    metadata: {
      appId: app.id,
      rotatedFromCredentialId: existing.id,
      keyPrefix: saved.keyPrefix,
    },
  });

  return {
    credential: saved,
    clientSecretOnce: generated.plaintext,
  };
}

export async function revokeDeveloperCredential(
  input: RevokeDeveloperCredentialInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<DeveloperCredentialRecord> {
  const credentialId = assertValidDeveloperId(
    input.credentialId,
    'credentialId',
  );
  const actorUserId = assertValidDeveloperId(input.actorUserId, 'actorUserId');

  const existing = await repository.getCredentialById(credentialId);
  if (!existing) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer credential not found.',
    );
  }

  const app = await repository.getAppById(existing.appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }

  await assertAppOwnerOrTenantAdmin(app, actorUserId, institutionRepository);

  const nowIso = (input.now ?? new Date()).toISOString();
  const updated = await repository.saveCredential({
    ...existing,
    status: 'revoked',
    revokedAt: existing.revokedAt ?? nowIso,
  });

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.credential.revoked',
    actorUserId,
    actorRoleContext: app.tenantId ? 'institution_admin' : 'developer',
    tenantId: app.tenantId,
    targetResourceType: 'developer_credential',
    targetResourceId: updated.id,
    outcome: 'success',
    reasonCode: 'CREDENTIAL_REVOKED',
    metadata: {
      appId: app.id,
    },
  });

  return updated;
}

export async function createOAuthAuthorizationCode(
  input: CreateOAuthAuthorizationCodeInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<CreatedOAuthAuthorizationCodeResult> {
  const appId = assertValidDeveloperId(input.appId, 'appId');
  const userId = assertValidDeveloperId(input.userId, 'userId');

  const app = await repository.getAppById(appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }
  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      'APP_SUSPENDED',
      `Developer application is "${app.status}".`,
    );
  }

  const redirectUri =
    typeof input.redirectUri === 'string' ? input.redirectUri.trim() : '';
  if (!redirectUri || !app.redirectUris.includes(redirectUri)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'redirectUri does not match any registered redirect URI for this developer application.',
    );
  }

  const scopes = validateAndDedupeScopes(input.scopes, app.allowedScopes);

  const method = input.codeChallengeMethod ?? 'S256';
  const codeChallenge =
    typeof input.codeChallenge === 'string' ? input.codeChallenge.trim() : '';
  if (method !== 'S256' || codeChallenge.length < 16) {
    throw new DeveloperPlatformError(
      'INVALID_PKCE',
      'OAuth 2.0 authorization requires a valid PKCE S256 codeChallenge.',
    );
  }

  if (app.tenantId) {
    const membership =
      await institutionRepository.getMembershipByInstitutionAndUser(
        app.tenantId,
        userId,
      );
    if (!membership || membership.status !== 'active') {
      throw new DeveloperPlatformError(
        'FORBIDDEN',
        'User must be an active member of the tenant institution to authorize this application.',
      );
    }
  }

  const now = input.now ?? new Date();
  const ttlSeconds = Math.min(
    Math.max(30, input.ttlSeconds ?? DEFAULT_OAUTH_CODE_TTL_SECONDS),
    600,
  );
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();
  const generated = generateDeveloperSecret('oauth_code', app.environment);

  const record: OAuthAuthorizationCodeRecord = {
    id: generateEntityId('oauthcode'),
    schemaVersion: 1,
    codeHash: generated.sha256Hash,
    appId: app.id,
    userId,
    tenantId: app.tenantId,
    redirectUri,
    scopes,
    codeChallenge,
    codeChallengeMethod: 'S256',
    expiresAt,
    consumedAt: null,
    createdAt: now.toISOString(),
  };

  const saved = await repository.saveOAuthAuthorization(record);

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.oauth.authorized',
    actorUserId: userId,
    actorRoleContext: 'learner',
    tenantId: app.tenantId,
    targetResourceType: 'oauth_authorization',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'OAUTH_CODE_ISSUED',
    metadata: {
      appId: app.id,
      scopeCount: saved.scopes.length,
    },
  });

  return {
    authorization: saved,
    authorizationCodeOnce: generated.plaintext,
  };
}

async function verifyActiveClientCredential(
  appId: string | undefined,
  credentialId: string,
  clientSecret: string | undefined,
  now: Date,
  repository: DeveloperRepository,
  requireClientSecret = true,
): Promise<{
  app: DeveloperAppRecord;
  credential: DeveloperCredentialRecord;
}> {
  const safeCredId = assertValidDeveloperId(credentialId, 'credentialId');

  if (appId !== undefined && appId.trim().length > 0) {
    const safeAppId = assertValidDeveloperId(appId, 'appId');
    const app = await repository.getAppById(safeAppId);
    if (!app) {
      throw new DeveloperPlatformError(
        'NOT_FOUND',
        'Developer application not found.',
      );
    }
    if (app.status !== 'active') {
      throw new DeveloperPlatformError(
        'APP_SUSPENDED',
        `Developer application is "${app.status}".`,
      );
    }
    const credential = await repository.getCredentialById(safeCredId);
    if (!credential || credential.appId !== app.id) {
      throw new DeveloperPlatformError(
        'UNAUTHORIZED',
        'Invalid client credential.',
      );
    }
    if (credential.status !== 'active') {
      throw new DeveloperPlatformError(
        'TOKEN_REVOKED',
        `Developer credential has status "${credential.status}".`,
      );
    }
    if (
      credential.expiresAt !== null &&
      Date.parse(credential.expiresAt) <= now.getTime()
    ) {
      throw new DeveloperPlatformError(
        'TOKEN_EXPIRED',
        'Developer credential has expired.',
      );
    }
    if (requireClientSecret || typeof clientSecret === 'string') {
      const providedHash = computeSha256Hex(
        typeof clientSecret === 'string' ? clientSecret : '',
      );
      if (!constantTimeEqualHexOrString(providedHash, credential.secretHash)) {
        throw new DeveloperPlatformError(
          'UNAUTHORIZED',
          'Invalid client secret.',
        );
      }
    }
    return { app, credential };
  }

  const credential = await repository.getCredentialById(safeCredId);
  if (!credential) {
    throw new DeveloperPlatformError(
      'UNAUTHORIZED',
      'Invalid client credential.',
    );
  }
  const app = await repository.getAppById(credential.appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }
  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      'APP_SUSPENDED',
      `Developer application is "${app.status}".`,
    );
  }
  if (credential.status !== 'active') {
    throw new DeveloperPlatformError(
      'TOKEN_REVOKED',
      `Developer credential has status "${credential.status}".`,
    );
  }
  if (
    credential.expiresAt !== null &&
    Date.parse(credential.expiresAt) <= now.getTime()
  ) {
    throw new DeveloperPlatformError(
      'TOKEN_EXPIRED',
      'Developer credential has expired.',
    );
  }
  if (requireClientSecret || typeof clientSecret === 'string') {
    const providedHash = computeSha256Hex(
      typeof clientSecret === 'string' ? clientSecret : '',
    );
    if (!constantTimeEqualHexOrString(providedHash, credential.secretHash)) {
      throw new DeveloperPlatformError(
        'UNAUTHORIZED',
        'Invalid client secret.',
      );
    }
  }

  return { app, credential };
}

export async function exchangeOAuthAuthorizationCode(
  input: ExchangeOAuthAuthorizationCodeInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<IssuedAccessTokenResult> {
  const now = input.now ?? new Date();
  const { app, credential } = await verifyActiveClientCredential(
    input.appId,
    input.credentialId,
    input.clientSecret,
    now,
    repository,
    false,
  );

  const rawCode =
    typeof input.authorizationCode === 'string'
      ? input.authorizationCode.trim()
      : '';
  if (!rawCode) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'authorizationCode is required.',
    );
  }

  const codeHash = computeSha256Hex(rawCode);
  const authRecord = await repository.getOAuthAuthorizationByCodeHash(codeHash);
  if (!authRecord || authRecord.appId !== app.id) {
    throw new DeveloperPlatformError(
      'UNAUTHORIZED',
      'Invalid OAuth authorization code.',
    );
  }

  if (authRecord.consumedAt !== null) {
    throw new DeveloperPlatformError(
      'CODE_ALREADY_USED',
      'OAuth authorization code has already been consumed.',
    );
  }

  if (Date.parse(authRecord.expiresAt) <= now.getTime()) {
    throw new DeveloperPlatformError(
      'CODE_EXPIRED',
      'OAuth authorization code has expired.',
    );
  }

  if (authRecord.redirectUri !== input.redirectUri.trim()) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'redirectUri does not match the authorization request.',
    );
  }

  if (
    !verifyPkceS256Challenge(input.codeVerifier, authRecord.codeChallenge)
  ) {
    throw new DeveloperPlatformError(
      'INVALID_PKCE',
      'PKCE codeVerifier failed S256 verification against codeChallenge.',
    );
  }

  const nowIso = now.toISOString();
  await repository.saveOAuthAuthorization({
    ...authRecord,
    consumedAt: nowIso,
  });

  await repository.saveCredential({
    ...credential,
    lastUsedAt: nowIso,
  });

  const expiresInSeconds = Math.min(
    Math.max(60, input.tokenTtlSeconds ?? MAX_ACCESS_TOKEN_TTL_SECONDS),
    MAX_ACCESS_TOKEN_TTL_SECONDS,
  );
  const expiresAt = new Date(
    now.getTime() + expiresInSeconds * 1000,
  ).toISOString();
  const generatedToken = generateDeveloperSecret('token', app.environment);

  const tokenRecord: DeveloperAccessTokenRecord = {
    id: generateEntityId('devtok'),
    schemaVersion: 1,
    tokenHash: generatedToken.sha256Hash,
    tokenPrefix: generatedToken.prefix,
    appId: app.id,
    grantType: 'authorization_code',
    subjectUserId: authRecord.userId,
    tenantId: authRecord.tenantId,
    environment: app.environment,
    scopes: authRecord.scopes,
    status: 'active',
    expiresAt,
    createdAt: nowIso,
    revokedAt: null,
  };

  const savedToken = await repository.saveAccessToken(tokenRecord);

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.token.issued',
    actorUserId: authRecord.userId,
    actorRoleContext: 'oauth_authorization_code',
    tenantId: app.tenantId,
    targetResourceType: 'developer_access_token',
    targetResourceId: savedToken.id,
    outcome: 'success',
    reasonCode: 'ACCESS_TOKEN_ISSUED',
    metadata: {
      appId: app.id,
      grantType: 'authorization_code',
      expiresInSeconds,
    },
  });

  return {
    tokenRecord: savedToken,
    accessTokenOnce: generatedToken.plaintext,
    tokenType: 'Bearer',
    expiresInSeconds,
  };
}

export async function issueClientCredentialsToken(
  input: IssueClientCredentialsTokenInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<IssuedAccessTokenResult> {
  const now = input.now ?? new Date();
  const { app, credential } = await verifyActiveClientCredential(
    input.appId,
    input.credentialId,
    input.clientSecret,
    now,
    repository,
  );

  const scopes = validateAndDedupeScopes(
    input.scopes ?? credential.scopes,
    credential.scopes,
  );

  const nowIso = now.toISOString();
  await repository.saveCredential({
    ...credential,
    lastUsedAt: nowIso,
  });

  const expiresInSeconds = Math.min(
    Math.max(60, input.tokenTtlSeconds ?? MAX_ACCESS_TOKEN_TTL_SECONDS),
    MAX_ACCESS_TOKEN_TTL_SECONDS,
  );
  const expiresAt = new Date(
    now.getTime() + expiresInSeconds * 1000,
  ).toISOString();
  const generatedToken = generateDeveloperSecret('token', app.environment);

  const tokenRecord: DeveloperAccessTokenRecord = {
    id: generateEntityId('devtok'),
    schemaVersion: 1,
    tokenHash: generatedToken.sha256Hash,
    tokenPrefix: generatedToken.prefix,
    appId: app.id,
    grantType: 'client_credentials',
    subjectUserId: null,
    tenantId: app.tenantId,
    environment: app.environment,
    scopes,
    status: 'active',
    expiresAt,
    createdAt: nowIso,
    revokedAt: null,
  };

  const savedToken = await repository.saveAccessToken(tokenRecord);

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.token.issued',
    actorUserId: app.ownerUserId,
    actorRoleContext: 'client_credentials',
    tenantId: app.tenantId,
    targetResourceType: 'developer_access_token',
    targetResourceId: savedToken.id,
    outcome: 'success',
    reasonCode: 'ACCESS_TOKEN_ISSUED',
    metadata: {
      appId: app.id,
      grantType: 'client_credentials',
      expiresInSeconds,
    },
  });

  return {
    tokenRecord: savedToken,
    accessTokenOnce: generatedToken.plaintext,
    tokenType: 'Bearer',
    expiresInSeconds,
  };
}

function getMinuteWindowInfo(now: Date): {
  windowKey: string;
  resetAt: string;
} {
  const windowStartMs = Math.floor(now.getTime() / 60000) * 60000;
  const windowKey = new Date(windowStartMs).toISOString().slice(0, 16);
  const resetAt = new Date(windowStartMs + 60000).toISOString();
  return { windowKey, resetAt };
}

export async function checkAndConsumeRateLimit(
  appId: string,
  now: Date = new Date(),
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<RateLimitCheckResult> {
  const safeAppId = assertValidDeveloperId(appId, 'appId');
  const app = await repository.getAppById(safeAppId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }
  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      'APP_SUSPENDED',
      `Developer application is "${app.status}".`,
    );
  }

  const { windowKey, resetAt } = getMinuteWindowInfo(now);
  const currentCount = await repository.incrementRateLimitWindow(
    app.id,
    windowKey,
  );

  if (currentCount > app.rateLimitPerMinute) {
    throw new DeveloperPlatformError(
      'RATE_LIMIT_EXCEEDED',
      `Rate limit of ${app.rateLimitPerMinute} requests per minute exceeded for app "${app.id}".`,
      {
        limitPerMinute: app.rateLimitPerMinute,
        remaining: 0,
        resetAt,
      },
    );
  }

  return {
    allowed: true,
    limitPerMinute: app.rateLimitPerMinute,
    remaining: Math.max(0, app.rateLimitPerMinute - currentCount),
    resetAt,
  };
}

export async function verifyBearerAccessToken(
  rawTokenOrInput: string | VerifyBearerAccessTokenInput,
  requiredScopesArg: readonly DeveloperScope[] = [],
  nowArg?: Date,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<VerifiedApiPrincipal> {
  const rawInput =
    typeof rawTokenOrInput === 'string'
      ? {
          rawToken: rawTokenOrInput,
          requiredScopes: requiredScopesArg,
          consumeRateLimit: false,
          now: nowArg,
        }
      : rawTokenOrInput;

  const now = rawInput.now ?? new Date();
  const stripped =
    typeof rawInput.rawToken === 'string'
      ? rawInput.rawToken.replace(/^Bearer\s+/i, '').trim()
      : '';
  if (!stripped) {
    throw new DeveloperPlatformError(
      'UNAUTHORIZED',
      'Missing Bearer access token.',
    );
  }

  const tokenHash = computeSha256Hex(stripped);
  const tokenRecord = await repository.getAccessTokenByHash(tokenHash);
  if (!tokenRecord) {
    throw new DeveloperPlatformError(
      'UNAUTHORIZED',
      'Invalid Bearer access token.',
    );
  }

  if (tokenRecord.status !== 'active') {
    throw new DeveloperPlatformError(
      'TOKEN_REVOKED',
      'Access token has been revoked.',
    );
  }

  if (Date.parse(tokenRecord.expiresAt) <= now.getTime()) {
    throw new DeveloperPlatformError(
      'TOKEN_EXPIRED',
      'Access token has expired.',
    );
  }

  const app = await repository.getAppById(tokenRecord.appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'UNAUTHORIZED',
      'Developer application for token no longer exists.',
    );
  }
  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      app.status === 'suspended' ? 'APP_SUSPENDED' : 'TOKEN_REVOKED',
      `Developer application status is "${app.status}".`,
    );
  }

  const requiredScopes = rawInput.requiredScopes ?? [];
  const tokenScopes = new Set(tokenRecord.scopes);
  for (const reqScope of requiredScopes) {
    if (!tokenScopes.has(reqScope)) {
      throw new DeveloperPlatformError(
        'INSUFFICIENT_SCOPE',
        `Access token lacks required scope "${reqScope}".`,
      );
    }
  }

  let rateLimitRemaining = app.rateLimitPerMinute;
  let rateLimitResetAt = getMinuteWindowInfo(now).resetAt;

  if (rawInput.consumeRateLimit) {
    const rateCheck = await checkAndConsumeRateLimit(app.id, now, repository);
    rateLimitRemaining = rateCheck.remaining;
    rateLimitResetAt = rateCheck.resetAt;
  }

  return {
    tokenId: tokenRecord.id,
    appId: app.id,
    grantType: tokenRecord.grantType,
    subjectUserId: tokenRecord.subjectUserId,
    tenantId: tokenRecord.tenantId,
    environment: tokenRecord.environment,
    scopes: [...tokenRecord.scopes],
    rateLimitRemaining,
    rateLimitResetAt,
  };
}

export async function revokeAccessToken(
  input: RevokeAccessTokenInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<DeveloperAccessTokenRecord> {
  const tokenId = assertValidDeveloperId(input.tokenId, 'tokenId');
  const actorUserId = assertValidDeveloperId(input.actorUserId, 'actorUserId');

  const token = await repository.getAccessTokenById(tokenId);
  if (!token) {
    throw new DeveloperPlatformError('NOT_FOUND', 'Access token not found.');
  }

  const app = await repository.getAppById(token.appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }

  if (token.subjectUserId !== actorUserId) {
    await assertAppOwnerOrTenantAdmin(app, actorUserId, institutionRepository);
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const updated = await repository.saveAccessToken({
    ...token,
    status: 'revoked',
    revokedAt: token.revokedAt ?? nowIso,
  });

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.token.revoked',
    actorUserId,
    actorRoleContext: 'developer',
    tenantId: app.tenantId,
    targetResourceType: 'developer_access_token',
    targetResourceId: updated.id,
    outcome: 'success',
    reasonCode: 'ACCESS_TOKEN_REVOKED',
    metadata: {
      appId: app.id,
    },
  });

  return updated;
}

export async function revokeTokensForAppAndSubject(
  input: {
    readonly appId: string;
    readonly subjectUserId?: string | null;
    readonly actorUserId: string;
    readonly reasonCode?: string;
    readonly now?: Date;
  },
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<DeveloperAccessTokenRecord[]> {
  const safeAppId = assertValidDeveloperId(input.appId, 'appId');
  const safeActorId = assertValidDeveloperId(input.actorUserId, 'actorUserId');
  const safeSubjectId =
    input.subjectUserId !== undefined && input.subjectUserId !== null
      ? assertValidDeveloperId(input.subjectUserId, 'subjectUserId')
      : null;

  const nowIso = (input.now ?? new Date()).toISOString();
  const tokens = await repository.listAccessTokensByApp(safeAppId);
  const revoked: DeveloperAccessTokenRecord[] = [];

  for (const token of tokens) {
    if (token.status !== 'active') {
      continue;
    }
    if (safeSubjectId !== null && token.subjectUserId !== safeSubjectId) {
      continue;
    }
    const updated = await repository.saveAccessToken({
      ...token,
      status: 'revoked',
      revokedAt: token.revokedAt ?? nowIso,
    });
    revoked.push(updated);

    await emitDeveloperAuditBestEffort({
      eventType: 'developer.token.revoked',
      actorUserId: safeActorId,
      actorRoleContext:
        safeSubjectId !== null ? 'learner_integration' : 'institution_admin',
      tenantId: token.tenantId,
      targetResourceType: 'developer_access_token',
      targetResourceId: updated.id,
      outcome: 'success',
      reasonCode: input.reasonCode ?? 'INTEGRATION_CASCADE_TOKEN_REVOKED',
      metadata: {
        appId: safeAppId,
        subjectScoped: safeSubjectId !== null,
      },
    });
  }

  return revoked;
}

export async function executeIdempotentApiOperation<T>(
  input: ExecuteIdempotentApiOperationInput<T>,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<IdempotentApiOperationResult<T>> {
  const appId = assertValidDeveloperId(input.appId, 'appId');
  const routeKey =
    typeof input.routeKey === 'string' ? input.routeKey.trim() : '';
  const idempotencyKey =
    typeof input.idempotencyKey === 'string'
      ? input.idempotencyKey.trim()
      : '';
  if (!routeKey || !idempotencyKey || idempotencyKey.length > 256) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Valid routeKey and idempotencyKey (1-256 chars) are required.',
    );
  }

  const now = input.now ?? new Date();
  const requestHash = hashCanonicalJsonPayload(input.requestPayload);

  const existing = await repository.getIdempotencyRecord(
    appId,
    routeKey,
    idempotencyKey,
  );
  if (existing && Date.parse(existing.expiresAt) > now.getTime()) {
    if (existing.requestHash !== requestHash) {
      throw new DeveloperPlatformError(
        'IDEMPOTENCY_CONFLICT',
        `Idempotency key "${idempotencyKey}" was already used with a different request payload on "${routeKey}".`,
      );
    }
    return {
      replayed: true,
      statusCode: existing.statusCode,
      body: JSON.parse(existing.responseJson) as T,
      record: existing,
    };
  }

  const outcome = await input.execute();
  const ttlSeconds = Math.max(60, input.ttlSeconds ?? 86400);
  const record: ApiIdempotencyRecord = {
    id: existing?.id ?? generateEntityId('idem'),
    schemaVersion: 1,
    appId,
    routeKey,
    idempotencyKey,
    requestHash,
    statusCode: outcome.statusCode,
    responseJson: JSON.stringify(outcome.body),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlSeconds * 1000).toISOString(),
  };

  const saved = await repository.saveIdempotencyRecord(record);

  return {
    replayed: false,
    statusCode: outcome.statusCode,
    body: outcome.body,
    record: saved,
  };
}

export async function registerWebhookEndpoint(
  input: RegisterWebhookEndpointInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
  institutionRepository: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<RegisteredWebhookEndpointResult> {
  const appId = assertValidDeveloperId(input.appId, 'appId');
  const actorUserId = assertValidDeveloperId(input.actorUserId, 'actorUserId');

  const app = await repository.getAppById(appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }

  await assertAppOwnerOrTenantAdmin(app, actorUserId, institutionRepository);

  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      'APP_SUSPENDED',
      `Cannot register webhooks while developer app status is "${app.status}".`,
    );
  }

  const safeUrl = validateEndpointOrRedirectUrl(
    input.url,
    app.environment,
    'webhookUrl',
  );

  if (
    !Array.isArray(input.subscribedEvents) ||
    input.subscribedEvents.length === 0
  ) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'At least one subscribed webhook event is required.',
    );
  }
  const uniqueEvents = new Set<WebhookEventName>();
  for (const ev of input.subscribedEvents) {
    if (!VALID_WEBHOOK_EVENT_NAMES.has(ev)) {
      throw new DeveloperPlatformError(
        'VALIDATION_ERROR',
        `Unsupported webhook event "${String(ev)}".`,
      );
    }
    uniqueEvents.add(ev);
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const secret = generateDeveloperSecret('webhook_secret', app.environment);

  const endpoint: DeveloperWebhookEndpointRecord = {
    id: generateEntityId('whook'),
    schemaVersion: 1,
    appId: app.id,
    ownerUserId: app.ownerUserId,
    tenantId: app.tenantId,
    url: safeUrl,
    subscribedEvents: Array.from(uniqueEvents),
    signingSecretHash: secret.sha256Hash,
    signingSecretLast4: secret.last4,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await repository.saveWebhookEndpoint(endpoint);

  await emitDeveloperAuditBestEffort({
    eventType: 'developer.webhook.registered',
    actorUserId,
    actorRoleContext: app.tenantId ? 'institution_admin' : 'developer',
    tenantId: app.tenantId,
    targetResourceType: 'developer_webhook',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'WEBHOOK_REGISTERED',
    metadata: {
      appId: app.id,
      eventCount: saved.subscribedEvents.length,
    },
  });

  return {
    endpoint: saved,
    signingSecretOnce: secret.plaintext,
  };
}

export async function buildAndEnqueueSignedWebhookEvent(
  input: BuildAndEnqueueSignedWebhookEventInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<WebhookDeliveryRecord> {
  const appId = assertValidDeveloperId(input.appId, 'appId');
  const endpointId = assertValidDeveloperId(input.endpointId, 'endpointId');

  const app = await repository.getAppById(appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }
  const endpoint = await repository.getWebhookEndpointById(endpointId);
  if (!endpoint || endpoint.appId !== app.id) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Webhook endpoint not found for this application.',
    );
  }
  if (endpoint.status !== 'active') {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Webhook endpoint status is "${endpoint.status}".`,
    );
  }
  if (!VALID_WEBHOOK_EVENT_NAMES.has(input.eventName)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Unsupported webhook event "${String(input.eventName)}".`,
    );
  }
  if (!endpoint.subscribedEvents.includes(input.eventName)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Webhook endpoint is not subscribed to event "${input.eventName}".`,
    );
  }

  let effectiveSigningKey: string;
  if (typeof input.signingSecret === 'string' && input.signingSecret.length > 0) {
    const secretHash = computeSha256Hex(input.signingSecret);
    if (!constantTimeEqualHexOrString(secretHash, endpoint.signingSecretHash)) {
      throw new DeveloperPlatformError(
        'FORBIDDEN',
        'Provided webhook signing secret does not match endpoint signingSecretHash.',
      );
    }
    effectiveSigningKey = input.signingSecret;
  } else {
    effectiveSigningKey = endpoint.signingSecretHash;
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const unixSeconds = Math.floor(now.getTime() / 1000);
  const eventId = input.eventId?.trim() || generateEntityId('evt');

  const payloadObject = {
    eventId,
    schemaVersion: '1.0.0' as const,
    eventName: input.eventName,
    appId: app.id,
    tenantId: app.tenantId,
    timestamp: nowIso,
    data: input.data,
  };
  const payloadJson = JSON.stringify(payloadObject);
  const signatureHeader = createWebhookSignatureHeader(
    effectiveSigningKey,
    payloadJson,
    unixSeconds,
  );

  const delivery: WebhookDeliveryRecord = {
    id: generateEntityId('whdel'),
    schemaVersion: 1,
    eventId,
    endpointId: endpoint.id,
    appId: app.id,
    tenantId: app.tenantId,
    eventName: input.eventName,
    schemaVersionPayload: '1.0.0',
    timestamp: nowIso,
    signatureHeader,
    payloadJson,
    attemptCount: 0,
    maxAttempts: Math.min(Math.max(1, input.maxAttempts ?? 3), 10),
    status: 'pending',
    lastError: null,
    nextRetryAt: null,
    deliveredAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return repository.saveWebhookDelivery(delivery);
}

export async function recordWebhookDeliveryAttempt(
  input: RecordWebhookDeliveryAttemptInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<WebhookDeliveryRecord> {
  const deliveryId = assertValidDeveloperId(input.deliveryId, 'deliveryId');
  const existing = await repository.getWebhookDeliveryById(deliveryId);
  if (!existing) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Webhook delivery record not found.',
    );
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const attemptCount = existing.attemptCount + 1;

  if (input.succeeded) {
    const delivered: WebhookDeliveryRecord = {
      ...existing,
      attemptCount,
      status: 'delivered',
      lastError: null,
      nextRetryAt: null,
      deliveredAt: nowIso,
      updatedAt: nowIso,
    };
    return repository.saveWebhookDelivery(delivered);
  }

  const errorMessage =
    typeof input.errorMessage === 'string' && input.errorMessage.trim()
      ? input.errorMessage.trim()
      : 'Webhook delivery attempt failed.';

  if (attemptCount >= existing.maxAttempts) {
    const deadLettered: WebhookDeliveryRecord = {
      ...existing,
      attemptCount,
      status: 'dead_letter',
      lastError: errorMessage,
      nextRetryAt: null,
      updatedAt: nowIso,
    };
    const saved = await repository.saveWebhookDelivery(deadLettered);

    await emitDeveloperAuditBestEffort({
      eventType: 'developer.webhook.dead_lettered',
      actorUserId: 'system_webhook_dispatcher',
      actorRoleContext: 'system',
      tenantId: saved.tenantId,
      targetResourceType: 'webhook_delivery',
      targetResourceId: saved.id,
      outcome: 'failure',
      reasonCode: 'WEBHOOK_DEAD_LETTERED',
      metadata: {
        appId: saved.appId,
        endpointId: saved.endpointId,
        eventName: saved.eventName,
        attemptCount: saved.attemptCount,
      },
    });

    return saved;
  }

  const delaySeconds =
    input.retryDelaySeconds ?? Math.pow(2, attemptCount) * 30;
  const nextRetryAt = new Date(
    now.getTime() + delaySeconds * 1000,
  ).toISOString();

  const retrying: WebhookDeliveryRecord = {
    ...existing,
    attemptCount,
    status: 'retrying',
    lastError: errorMessage,
    nextRetryAt,
    updatedAt: nowIso,
  };

  return repository.saveWebhookDelivery(retrying);
}

export function verifyWebhookSignatureHeader(
  input: VerifyWebhookSignatureInput,
): VerifyWebhookSignatureResult {
  const result = verifyWebhookSignature(input);
  if (!result.valid) {
    throw new DeveloperPlatformError(
      'WEBHOOK_SIGNATURE_INVALID',
      `Webhook signature verification failed (${result.reason}).`,
      { reason: result.reason, timestampSeconds: result.timestampSeconds },
    );
  }
  return result;
}

export async function recordDeveloperUsage(
  input: RecordDeveloperUsageInput,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<DeveloperUsageMeterRecord> {
  const appId = assertValidDeveloperId(input.appId, 'appId');
  if (!VALID_DEVELOPER_USAGE_UNITS.has(input.unit)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      `Unsupported usage unit "${String(input.unit)}".`,
    );
  }
  const quantity = input.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'Usage quantity must be a positive integer.',
    );
  }

  const app = await repository.getAppById(appId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }
  if (app.status !== 'active') {
    throw new DeveloperPlatformError(
      'APP_SUSPENDED',
      `Developer application status is "${app.status}".`,
    );
  }

  const now = input.now ?? new Date();
  const periodKey = input.periodKey ?? now.toISOString().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(periodKey)) {
    throw new DeveloperPlatformError(
      'VALIDATION_ERROR',
      'periodKey must be in YYYY-MM format.',
    );
  }

  const existing = await repository.getUsageMeterByAppAndPeriod(
    app.id,
    periodKey,
  );
  const monthlyRequestQuota =
    input.monthlyRequestQuotaOverride ??
    existing?.monthlyRequestQuota ??
    DEFAULT_MONTHLY_QUOTA_BY_TIER[app.tier];

  const currentCounts = existing
    ? { ...existing.counts }
    : createEmptyUsageCounts();
  const nextUnitCount = (currentCounts[input.unit] ?? 0) + quantity;

  if (nextUnitCount > monthlyRequestQuota) {
    throw new DeveloperPlatformError(
      'QUOTA_EXCEEDED',
      `Monthly quota of ${monthlyRequestQuota} exceeded for unit "${input.unit}" on app "${app.id}" (${periodKey}).`,
      {
        appId: app.id,
        periodKey,
        unit: input.unit,
        currentCount: currentCounts[input.unit] ?? 0,
        monthlyRequestQuota,
      },
    );
  }

  currentCounts[input.unit] = nextUnitCount;

  const meter: DeveloperUsageMeterRecord = {
    id: existing?.id ?? `${app.id}_${periodKey}`,
    schemaVersion: 1,
    appId: app.id,
    tenantId: app.tenantId,
    periodKey,
    environment: app.environment,
    counts: currentCounts,
    monthlyRequestQuota,
    updatedAt: now.toISOString(),
  };

  return repository.saveUsageMeter(meter);
}

export async function getDeveloperUsageSummary(
  appId: string,
  periodKey?: string,
  repository: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<DeveloperUsageMeterRecord> {
  const safeAppId = assertValidDeveloperId(appId, 'appId');
  const app = await repository.getAppById(safeAppId);
  if (!app) {
    throw new DeveloperPlatformError(
      'NOT_FOUND',
      'Developer application not found.',
    );
  }

  const effectivePeriod = periodKey ?? new Date().toISOString().slice(0, 7);
  const existing = await repository.getUsageMeterByAppAndPeriod(
    app.id,
    effectivePeriod,
  );
  if (existing) {
    return existing;
  }

  return {
    id: `${app.id}_${effectivePeriod}`,
    schemaVersion: 1,
    appId: app.id,
    tenantId: app.tenantId,
    periodKey: effectivePeriod,
    environment: app.environment,
    counts: createEmptyUsageCounts(),
    monthlyRequestQuota: DEFAULT_MONTHLY_QUOTA_BY_TIER[app.tier],
    updatedAt: app.updatedAt,
  };
}
