import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { randomBytes, randomUUID } from 'node:crypto';
import { getActiveAssessmentRepository } from '@/server/assessments/assessment-service';
import type { AssessmentRepository } from '@/server/assessments/types';
import { AuditEventLogger } from '@/server/audit/audit-service';
import type { AuditEventType } from '@/server/audit/types';
import {
  computeSha256Hex,
  constantTimeEqualHexOrString,
} from '@/server/developer-platform/crypto-utils';
import {
  buildAndEnqueueSignedWebhookEvent,
  getActiveDeveloperRepository,
  revokeTokensForAppAndSubject,
} from '@/server/developer-platform/developer-platform-service';
import type { DeveloperRepository } from '@/server/developer-platform/types';
import { getCandidateResultView } from '@/server/evaluation/evaluation-service';
import type { EvaluationRepository } from '@/server/evaluation/types';
import { getActiveEvaluationRepository } from '@/server/evaluation/evaluation-service';
import { getActiveAttemptRepository } from '@/server/exam-delivery/exam-delivery-service';
import type { AttemptRepository } from '@/server/exam-delivery/types';
import { getActiveInstitutionRepository } from '@/server/institutions/institution-service';
import type {
  InstitutionMembershipRecord,
  InstitutionRecord,
  InstitutionRepository,
  PersonalShareConsentScope,
} from '@/server/institutions/types';
import { FirestoreIntegrationRepository } from './firestore-integration-repository';
import {
  IntegrationRepositoryError,
  VALID_INTEGRATION_MODULES,
  VALID_PARTNER_KINDS,
  VALID_PARTNER_LINK_METHODS,
  VALID_TEACHER_REPORTING_SCOPES,
  assertValidIntegrationId,
  type CompletePartnerSsoLinkInput,
  type DispatchPartnerAssignmentOrAssessmentInput,
  type GetPartnerLearnerAttemptResultFlowInput,
  type GetPartnerTeacherScopedReportInput,
  type InitiatePartnerSsoLinkInput,
  type InitiatedPartnerSsoLinkResult,
  type InstitutionIntegrationConnectionRecord,
  type IntegrationConsumableModule,
  type IntegrationDistributionDispatchRecord,
  type IntegrationMonitoringEventKind,
  type IntegrationMonitoringEventRecord,
  type IntegrationMonitoringSeverity,
  type IntegrationMonitoringSummaryView,
  type IntegrationRepository,
  type PartnerAccountLinkRecord,
  type PartnerLearnerAttemptResultView,
  type PartnerLinkMethod,
  type PartnerSsoStateRecord,
  type PartnerTeacherReportLearnerRow,
  type PartnerTeacherScopedReportView,
  type RegisterInstitutionIntegrationConnectionInput,
  type RevokeInstitutionIntegrationConnectionInput,
  type RevokePartnerAccountLinkInput,
  type TeacherReportingScope,
} from './types';

export const defaultIntegrationRepository: IntegrationRepository =
  new FirestoreIntegrationRepository();

let testingIntegrationRepository: IntegrationRepository | null = null;

export function getActiveIntegrationRepository(): IntegrationRepository {
  if (testingIntegrationRepository) {
    return testingIntegrationRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().integrations;
  }
  return defaultIntegrationRepository;
}

export function setIntegrationRepositoryForTesting(
  repository: IntegrationRepository | null,
): void {
  testingIntegrationRepository = repository;
}

const PERSONAL_DATA_BOUNDARY_NOTE =
  'Partner teacher reports expose scoped institutional assignment submissions and explicitly consented personal summary scopes only. Private Study Buddy goals, notes, bookmarks, and personal study plans remain strictly isolated.';

const DEFAULT_SSO_TTL_SECONDS = 300;
const MAX_SSO_TTL_SECONDS = 600;
const MIN_SSO_TTL_SECONDS = 30;

function generateEntityId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

async function emitIntegrationAuditBestEffort(input: {
  eventType: Extract<
    AuditEventType,
    | 'integration.connection.registered'
    | 'integration.connection.revoked'
    | 'integration.sso.linked'
    | 'integration.sso.revoked'
    | 'integration.distribution.dispatched'
  >;
  actorUserId: string;
  actorRoleContext: string;
  tenantId: string;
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

async function recordMonitoringEvent(
  repository: IntegrationRepository,
  input: {
    connectionId: string;
    institutionId: string;
    kind: IntegrationMonitoringEventKind;
    severity: IntegrationMonitoringSeverity;
    actorUserId: string | null;
    summary: string;
    metadata?: Record<string, string | number | boolean | null>;
    occurredAt: string;
  },
): Promise<IntegrationMonitoringEventRecord> {
  return repository.saveMonitoringEvent({
    id: generateEntityId('intmon'),
    schemaVersion: 1,
    connectionId: input.connectionId,
    institutionId: input.institutionId,
    kind: input.kind,
    severity: input.severity,
    actorUserId: input.actorUserId,
    summary: input.summary,
    metadata: input.metadata ?? {},
    occurredAt: input.occurredAt,
  });
}

async function requireInstitution(
  institutionId: string,
  institutionRepo: InstitutionRepository,
): Promise<InstitutionRecord> {
  const safeId = assertValidIntegrationId(institutionId, 'institutionId');
  const inst = await institutionRepo.getInstitutionById(safeId);
  if (!inst) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Institution "${safeId}" not found.`,
    );
  }
  return inst;
}

async function requireActiveMembership(
  institutionId: string,
  userId: string,
  institutionRepo: InstitutionRepository,
): Promise<InstitutionMembershipRecord> {
  const safeUserId = assertValidIntegrationId(userId, 'userId');
  const membership = await institutionRepo.getMembershipByInstitutionAndUser(
    institutionId,
    safeUserId,
  );
  if (!membership || membership.status !== 'active') {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      `User "${safeUserId}" does not hold an active membership in institution "${institutionId}".`,
    );
  }
  return membership;
}

function dedupeModules(
  modules: readonly IntegrationConsumableModule[],
): IntegrationConsumableModule[] {
  if (!Array.isArray(modules) || modules.length === 0) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'At least one enabled Study Buddy module must be selected.',
    );
  }
  const unique = new Set<IntegrationConsumableModule>();
  for (const mod of modules) {
    if (!VALID_INTEGRATION_MODULES.has(mod)) {
      throw new IntegrationRepositoryError(
        'VALIDATION_ERROR',
        `Unsupported Study Buddy integration module "${String(mod)}".`,
      );
    }
    unique.add(mod);
  }
  return Array.from(unique);
}

function dedupeReportingScopes(
  scopes: readonly TeacherReportingScope[],
): TeacherReportingScope[] {
  if (!Array.isArray(scopes)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'allowedReportingScopes must be an array.',
    );
  }
  const unique = new Set<TeacherReportingScope>();
  for (const scope of scopes) {
    if (!VALID_TEACHER_REPORTING_SCOPES.has(scope)) {
      throw new IntegrationRepositoryError(
        'VALIDATION_ERROR',
        `Unsupported teacher reporting scope "${String(scope)}".`,
      );
    }
    unique.add(scope);
  }
  return Array.from(unique);
}

function dedupeStringIds(
  values: readonly string[] | undefined,
  label: string,
): string[] {
  if (!values || values.length === 0) {
    return [];
  }
  const unique = new Set<string>();
  for (const val of values) {
    unique.add(assertValidIntegrationId(val, label));
  }
  return Array.from(unique);
}

export async function registerInstitutionIntegrationConnection(
  input: RegisterInstitutionIntegrationConnectionInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
  developerRepo: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<InstitutionIntegrationConnectionRecord> {
  const institution = await requireInstitution(
    input.institutionId,
    institutionRepo,
  );
  const safeActorId = assertValidIntegrationId(input.actorUserId, 'actorUserId');
  const actorMembership = await requireActiveMembership(
    institution.id,
    safeActorId,
    institutionRepo,
  );
  if (!actorMembership.roles.includes('institution_admin')) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Only an active institution_admin can register partner ecosystem integrations.',
    );
  }

  if (!VALID_PARTNER_KINDS.has(input.partnerKind)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Unsupported partnerKind "${String(input.partnerKind)}".`,
    );
  }

  const partnerDisplayName =
    typeof input.partnerDisplayName === 'string'
      ? input.partnerDisplayName.trim()
      : '';
  if (!partnerDisplayName || partnerDisplayName.length > 120) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'partnerDisplayName must be between 1 and 120 characters.',
    );
  }

  const safeExternalTenantId = assertValidIntegrationId(
    input.externalTenantId,
    'externalTenantId',
  );
  const safeDeveloperAppId = assertValidIntegrationId(
    input.developerAppId,
    'developerAppId',
  );

  if (
    input.pilotConsentAccepted !== true ||
    typeof input.pilotConsentPolicyVersion !== 'string' ||
    input.pilotConsentPolicyVersion.trim().length === 0
  ) {
    throw new IntegrationRepositoryError(
      'PILOT_CONSENT_REQUIRED',
      'Explicit institution pilot consent and policy version are required before registering a partner integration.',
    );
  }

  const enabledModules = dedupeModules(input.enabledModules);
  const allowedReportingScopes = dedupeReportingScopes(
    input.allowedReportingScopes,
  );

  const developerApp = await developerRepo.getAppById(safeDeveloperAppId);
  if (!developerApp) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Developer application "${safeDeveloperAppId}" not found.`,
    );
  }
  if (developerApp.tenantId !== institution.id) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Cross-tenant developer application binding is forbidden: developerAppId must be scoped to this institution.',
    );
  }
  if (developerApp.status === 'revoked') {
    throw new IntegrationRepositoryError(
      'INTEGRATION_REVOKED',
      'Cannot bind a revoked developer application.',
    );
  }
  if (developerApp.status !== 'active') {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Developer application status is "${developerApp.status}".`,
    );
  }

  let webhookEndpointId: string | null = null;
  if (
    typeof input.webhookEndpointId === 'string' &&
    input.webhookEndpointId.trim().length > 0
  ) {
    const safeEndpointId = assertValidIntegrationId(
      input.webhookEndpointId,
      'webhookEndpointId',
    );
    const endpoint = await developerRepo.getWebhookEndpointById(safeEndpointId);
    if (!endpoint) {
      throw new IntegrationRepositoryError(
        'NOT_FOUND',
        `Webhook endpoint "${safeEndpointId}" not found.`,
      );
    }
    if (endpoint.appId !== developerApp.id) {
      throw new IntegrationRepositoryError(
        'FORBIDDEN',
        'Webhook endpoint must belong to the bound developer application.',
      );
    }
    if (endpoint.status === 'revoked') {
      throw new IntegrationRepositoryError(
        'INTEGRATION_REVOKED',
        'Cannot attach a revoked webhook endpoint.',
      );
    }
    webhookEndpointId = endpoint.id;
  }

  const existingConnections = await repository.listConnectionsByInstitution(
    institution.id,
  );
  const duplicate = existingConnections.find(
    (conn) =>
      conn.status === 'active' &&
      conn.partnerKind === input.partnerKind &&
      conn.externalTenantId === safeExternalTenantId,
  );
  if (duplicate) {
    throw new IntegrationRepositoryError(
      'CONFLICT',
      `An active "${input.partnerKind}" integration already exists for external tenant "${safeExternalTenantId}".`,
    );
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const connection: InstitutionIntegrationConnectionRecord = {
    id: generateEntityId('intconn'),
    schemaVersion: 1,
    institutionId: institution.id,
    partnerKind: input.partnerKind,
    partnerDisplayName,
    externalTenantId: safeExternalTenantId,
    developerAppId: developerApp.id,
    webhookEndpointId,
    enabledModules,
    allowedReportingScopes,
    pilotMode: Boolean(input.pilotMode),
    pilotConsentAcceptedByUserId: safeActorId,
    pilotConsentAcceptedAt: nowIso,
    pilotConsentPolicyVersion: input.pilotConsentPolicyVersion.trim(),
    status: 'active',
    createdByUserId: safeActorId,
    createdAt: nowIso,
    updatedAt: nowIso,
    revokedAt: null,
    revokedByUserId: null,
    revocationReason: null,
  };

  const saved = await repository.saveConnection(connection);

  await recordMonitoringEvent(repository, {
    connectionId: saved.id,
    institutionId: saved.institutionId,
    kind: 'connection_registered',
    severity: 'info',
    actorUserId: safeActorId,
    summary: `Registered ${saved.partnerKind} integration "${saved.partnerDisplayName}" (${saved.pilotMode ? 'pilot' : 'standard'}).`,
    metadata: {
      partnerKind: saved.partnerKind,
      pilotMode: saved.pilotMode,
      moduleCount: saved.enabledModules.length,
      scopeCount: saved.allowedReportingScopes.length,
    },
    occurredAt: nowIso,
  });

  await emitIntegrationAuditBestEffort({
    eventType: 'integration.connection.registered',
    actorUserId: safeActorId,
    actorRoleContext: 'institution_admin',
    tenantId: saved.institutionId,
    targetResourceType: 'institution_integration_connection',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'INTEGRATION_CONNECTION_REGISTERED',
    metadata: {
      partnerKind: saved.partnerKind,
      pilotMode: saved.pilotMode,
      developerAppId: saved.developerAppId,
    },
  });

  return saved;
}

export async function listIntegrationConnectionsForInstitution(
  institutionId: string,
  actorUserId: string,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<InstitutionIntegrationConnectionRecord[]> {
  const institution = await requireInstitution(institutionId, institutionRepo);
  const safeActorId = assertValidIntegrationId(actorUserId, 'actorUserId');
  const membership = await requireActiveMembership(
    institution.id,
    safeActorId,
    institutionRepo,
  );
  if (
    !membership.roles.includes('institution_admin') &&
    !membership.roles.includes('teacher')
  ) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Only active institution administrators or teachers may inspect institution integration connections.',
    );
  }
  return repository.listConnectionsByInstitution(institution.id);
}

export async function initiatePartnerSsoLink(
  input: InitiatePartnerSsoLinkInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  developerRepo: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<InitiatedPartnerSsoLinkResult> {
  const safeConnectionId = assertValidIntegrationId(
    input.connectionId,
    'connectionId',
  );
  const safeExternalUserId = assertValidIntegrationId(
    input.partnerExternalUserId,
    'partnerExternalUserId',
  );
  const redirectUri =
    typeof input.redirectUri === 'string' ? input.redirectUri.trim() : '';
  if (!redirectUri) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'redirectUri is required.',
    );
  }

  const connection = await repository.getConnectionById(safeConnectionId);
  if (!connection) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnectionId}" not found.`,
    );
  }
  if (connection.status !== 'active') {
    throw new IntegrationRepositoryError(
      'INTEGRATION_REVOKED',
      `Integration connection status is "${connection.status}".`,
    );
  }

  const app = await developerRepo.getAppById(connection.developerAppId);
  if (!app) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      'Bound developer application not found.',
    );
  }
  if (app.status !== 'active') {
    throw new IntegrationRepositoryError(
      'INTEGRATION_REVOKED',
      `Bound developer application status is "${app.status}".`,
    );
  }

  if (!app.redirectUris.includes(redirectUri)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'redirectUri is not registered on the bound developer application.',
    );
  }

  const ttlSeconds = input.ttlSeconds ?? DEFAULT_SSO_TTL_SECONDS;
  if (
    typeof ttlSeconds !== 'number' ||
    !Number.isInteger(ttlSeconds) ||
    ttlSeconds < MIN_SSO_TTL_SECONDS ||
    ttlSeconds > MAX_SSO_TTL_SECONDS
  ) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `SSO state ttlSeconds must be an integer between ${MIN_SSO_TTL_SECONDS} and ${MAX_SSO_TTL_SECONDS}.`,
    );
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();

  const stateOnce = randomBytes(24).toString('hex');
  const nonceOnce = randomBytes(24).toString('hex');

  const ssoStateRecord: PartnerSsoStateRecord = {
    id: generateEntityId('intsso'),
    schemaVersion: 1,
    connectionId: connection.id,
    institutionId: connection.institutionId,
    partnerExternalUserId: safeExternalUserId,
    redirectUri,
    stateHash: computeSha256Hex(stateOnce),
    nonceHash: computeSha256Hex(nonceOnce),
    expiresAt,
    consumedAt: null,
    createdAt: nowIso,
  };

  const saved = await repository.saveSsoState(ssoStateRecord);

  await recordMonitoringEvent(repository, {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    kind: 'sso_initiated',
    severity: 'info',
    actorUserId: null,
    summary: 'Initiated partner SSO account-linking handshake.',
    metadata: {
      ttlSeconds,
    },
    occurredAt: nowIso,
  });

  return {
    ssoStateRecord: saved,
    stateOnce,
    nonceOnce,
  };
}

export async function completePartnerSsoLink(
  input: CompletePartnerSsoLinkInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<PartnerAccountLinkRecord> {
  const safeConnectionId = assertValidIntegrationId(
    input.connectionId,
    'connectionId',
  );
  const safeUserId = assertValidIntegrationId(input.userId, 'userId');
  const rawState = typeof input.state === 'string' ? input.state.trim() : '';
  const rawNonce = typeof input.nonce === 'string' ? input.nonce.trim() : '';
  if (!rawState || !rawNonce) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'SSO state and nonce are required.',
    );
  }

  const linkMethod: PartnerLinkMethod = input.linkMethod ?? 'sso_oauth';
  if (!VALID_PARTNER_LINK_METHODS.has(linkMethod)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Unsupported linkMethod "${String(linkMethod)}".`,
    );
  }

  const connection = await repository.getConnectionById(safeConnectionId);
  if (!connection) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnectionId}" not found.`,
    );
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  if (connection.status !== 'active') {
    await recordMonitoringEvent(repository, {
      connectionId: connection.id,
      institutionId: connection.institutionId,
      kind: 'sso_rejected',
      severity: 'warning',
      actorUserId: safeUserId,
      summary: 'Rejected partner SSO completion because integration is not active.',
      metadata: { reason: 'INTEGRATION_REVOKED' },
      occurredAt: nowIso,
    });
    throw new IntegrationRepositoryError(
      'INTEGRATION_REVOKED',
      `Integration connection status is "${connection.status}".`,
    );
  }

  const ssoState = await repository.getSsoStateByHash(computeSha256Hex(rawState));
  if (!ssoState || ssoState.connectionId !== connection.id) {
    await recordMonitoringEvent(repository, {
      connectionId: connection.id,
      institutionId: connection.institutionId,
      kind: 'sso_rejected',
      severity: 'warning',
      actorUserId: safeUserId,
      summary: 'Rejected unknown or mismatched partner SSO state.',
      metadata: { reason: 'INVALID_SSO_STATE' },
      occurredAt: nowIso,
    });
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Invalid partner SSO state token.',
    );
  }

  if (ssoState.consumedAt !== null) {
    await recordMonitoringEvent(repository, {
      connectionId: connection.id,
      institutionId: connection.institutionId,
      kind: 'sso_rejected',
      severity: 'warning',
      actorUserId: safeUserId,
      summary: 'Rejected replay of consumed partner SSO state.',
      metadata: { reason: 'SSO_STATE_CONSUMED' },
      occurredAt: nowIso,
    });
    throw new IntegrationRepositoryError(
      'CONFLICT',
      'Partner SSO state has already been consumed.',
    );
  }

  if (Date.parse(ssoState.expiresAt) <= now.getTime()) {
    await recordMonitoringEvent(repository, {
      connectionId: connection.id,
      institutionId: connection.institutionId,
      kind: 'sso_rejected',
      severity: 'warning',
      actorUserId: safeUserId,
      summary: 'Rejected expired partner SSO state.',
      metadata: { reason: 'SSO_STATE_EXPIRED' },
      occurredAt: nowIso,
    });
    throw new IntegrationRepositoryError(
      'CONFLICT',
      'Partner SSO state has expired.',
    );
  }

  const providedNonceHash = computeSha256Hex(rawNonce);
  if (!constantTimeEqualHexOrString(providedNonceHash, ssoState.nonceHash)) {
    await recordMonitoringEvent(repository, {
      connectionId: connection.id,
      institutionId: connection.institutionId,
      kind: 'sso_rejected',
      severity: 'warning',
      actorUserId: safeUserId,
      summary: 'Rejected partner SSO nonce mismatch.',
      metadata: { reason: 'SSO_NONCE_MISMATCH' },
      occurredAt: nowIso,
    });
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Partner SSO nonce verification failed.',
    );
  }

  await requireActiveMembership(
    connection.institutionId,
    safeUserId,
    institutionRepo,
  );

  if (
    input.learnerConsentAccepted !== true ||
    typeof input.learnerConsentPolicyVersion !== 'string' ||
    input.learnerConsentPolicyVersion.trim().length === 0
  ) {
    await recordMonitoringEvent(repository, {
      connectionId: connection.id,
      institutionId: connection.institutionId,
      kind: 'sso_rejected',
      severity: 'warning',
      actorUserId: safeUserId,
      summary: 'Rejected partner SSO linking because learner consent was not accepted.',
      metadata: { reason: 'LEARNER_CONSENT_REQUIRED' },
      occurredAt: nowIso,
    });
    throw new IntegrationRepositoryError(
      'LEARNER_CONSENT_REQUIRED',
      'Explicit learner consent and policy version are required to link a partner account.',
    );
  }

  const existingByExternal =
    await repository.getActiveAccountLinkByExternalUser(
      connection.id,
      ssoState.partnerExternalUserId,
    );
  if (existingByExternal && existingByExternal.userId !== safeUserId) {
    throw new IntegrationRepositoryError(
      'CONFLICT',
      `External partner user "${ssoState.partnerExternalUserId}" is already actively linked to another Study Buddy account.`,
    );
  }

  const existingByUser =
    await repository.getActiveAccountLinkByConnectionAndUser(
      connection.id,
      safeUserId,
    );
  if (
    existingByUser &&
    existingByUser.partnerExternalUserId !== ssoState.partnerExternalUserId
  ) {
    throw new IntegrationRepositoryError(
      'CONFLICT',
      'Your universal Study Buddy account is already linked to a different external partner ID on this connection.',
    );
  }

  await repository.saveSsoState({
    ...ssoState,
    consumedAt: nowIso,
  });

  const linkRecord: PartnerAccountLinkRecord = {
    id: existingByUser?.id ?? generateEntityId('intlink'),
    schemaVersion: 1,
    connectionId: connection.id,
    institutionId: connection.institutionId,
    userId: safeUserId,
    partnerKind: connection.partnerKind,
    externalTenantId: connection.externalTenantId,
    partnerExternalUserId: ssoState.partnerExternalUserId,
    linkMethod,
    learnerConsentAccepted: true,
    learnerConsentGrantedAt: nowIso,
    learnerConsentPolicyVersion: input.learnerConsentPolicyVersion.trim(),
    status: 'active',
    linkedAt: existingByUser?.linkedAt ?? nowIso,
    revokedAt: null,
    revokedByUserId: null,
    updatedAt: nowIso,
  };

  const savedLink = await repository.saveAccountLink(linkRecord);

  await recordMonitoringEvent(repository, {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    kind: 'sso_linked',
    severity: 'info',
    actorUserId: safeUserId,
    summary: `Linked universal user "${safeUserId}" to ${connection.partnerKind} partner identity.`,
    metadata: {
      linkId: savedLink.id,
      linkMethod: savedLink.linkMethod,
    },
    occurredAt: nowIso,
  });

  await emitIntegrationAuditBestEffort({
    eventType: 'integration.sso.linked',
    actorUserId: safeUserId,
    actorRoleContext: 'learner',
    tenantId: connection.institutionId,
    targetResourceType: 'partner_account_link',
    targetResourceId: savedLink.id,
    outcome: 'success',
    reasonCode: 'PARTNER_SSO_ACCOUNT_LINKED',
    metadata: {
      connectionId: connection.id,
      partnerKind: connection.partnerKind,
      linkMethod: savedLink.linkMethod,
    },
  });

  return savedLink;
}

export async function listPartnerAccountLinksForUser(
  userId: string,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
): Promise<PartnerAccountLinkRecord[]> {
  const safeUserId = assertValidIntegrationId(userId, 'userId');
  return repository.listAccountLinksByUser(safeUserId);
}

export async function revokePartnerAccountLink(
  input: RevokePartnerAccountLinkInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
  developerRepo: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<PartnerAccountLinkRecord> {
  const safeLinkId = assertValidIntegrationId(input.linkId, 'linkId');
  const safeActorId = assertValidIntegrationId(input.actorUserId, 'actorUserId');

  const existing = await repository.getAccountLinkById(safeLinkId);
  if (!existing) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Partner account link "${safeLinkId}" not found.`,
    );
  }

  if (existing.userId !== safeActorId) {
    const membership = await requireActiveMembership(
      existing.institutionId,
      safeActorId,
      institutionRepo,
    );
    if (!membership.roles.includes('institution_admin')) {
      throw new IntegrationRepositoryError(
        'FORBIDDEN',
        'Only the linked user or an active institution_admin can revoke this partner link.',
      );
    }
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const updated =
    existing.status === 'revoked'
      ? existing
      : await repository.saveAccountLink({
          ...existing,
          status: 'revoked',
          revokedAt: existing.revokedAt ?? nowIso,
          revokedByUserId: existing.revokedByUserId ?? safeActorId,
          updatedAt: nowIso,
        });

  const connection = await repository.getConnectionById(existing.connectionId);
  if (connection) {
    await revokeTokensForAppAndSubject(
      {
        appId: connection.developerAppId,
        subjectUserId: existing.userId,
        actorUserId: safeActorId,
        reasonCode: 'PARTNER_LINK_REVOKED',
        now,
      },
      developerRepo,
    );

    if (existing.status !== 'revoked') {
      await recordMonitoringEvent(repository, {
        connectionId: connection.id,
        institutionId: connection.institutionId,
        kind: 'sso_revoked',
        severity: 'info',
        actorUserId: safeActorId,
        summary: `Revoked partner account link "${updated.id}" and invalidated subject-scoped partner tokens.`,
        metadata: {
          linkId: updated.id,
          revokedBySelf: existing.userId === safeActorId,
        },
        occurredAt: nowIso,
      });

      await emitIntegrationAuditBestEffort({
        eventType: 'integration.sso.revoked',
        actorUserId: safeActorId,
        actorRoleContext:
          existing.userId === safeActorId ? 'learner' : 'institution_admin',
        tenantId: connection.institutionId,
        targetResourceType: 'partner_account_link',
        targetResourceId: updated.id,
        outcome: 'success',
        reasonCode: 'PARTNER_SSO_LINK_REVOKED',
        metadata: {
          connectionId: connection.id,
          revokedBySelf: existing.userId === safeActorId,
        },
      });
    }
  }

  return updated;
}

export async function revokeInstitutionIntegrationConnection(
  input: RevokeInstitutionIntegrationConnectionInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
  developerRepo: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<{
  readonly connection: InstitutionIntegrationConnectionRecord;
  readonly revokedLinkCount: number;
  readonly revokedTokenCount: number;
}> {
  const safeConnId = assertValidIntegrationId(
    input.connectionId,
    'connectionId',
  );
  const safeActorId = assertValidIntegrationId(input.actorUserId, 'actorUserId');

  const existing = await repository.getConnectionById(safeConnId);
  if (!existing) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnId}" not found.`,
    );
  }

  const membership = await requireActiveMembership(
    existing.institutionId,
    safeActorId,
    institutionRepo,
  );
  if (!membership.roles.includes('institution_admin')) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Only an active institution_admin can revoke an institution integration connection.',
    );
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const reason =
    typeof input.revocationReason === 'string' &&
    input.revocationReason.trim().length > 0
      ? input.revocationReason.trim()
      : 'Revoked by institution administrator.';

  const savedConnection =
    existing.status === 'revoked'
      ? existing
      : await repository.saveConnection({
          ...existing,
          status: 'revoked',
          revokedAt: existing.revokedAt ?? nowIso,
          revokedByUserId: existing.revokedByUserId ?? safeActorId,
          revocationReason: existing.revocationReason ?? reason,
          updatedAt: nowIso,
        });

  const links = await repository.listAccountLinksByConnection(savedConnection.id);
  let revokedLinkCount = 0;
  for (const link of links) {
    if (link.status !== 'active') continue;
    await repository.saveAccountLink({
      ...link,
      status: 'revoked',
      revokedAt: nowIso,
      revokedByUserId: safeActorId,
      updatedAt: nowIso,
    });
    revokedLinkCount += 1;
  }

  const revokedTokens = await revokeTokensForAppAndSubject(
    {
      appId: savedConnection.developerAppId,
      actorUserId: safeActorId,
      reasonCode: 'INTEGRATION_CONNECTION_REVOKED',
      now,
    },
    developerRepo,
  );

  await recordMonitoringEvent(repository, {
    connectionId: savedConnection.id,
    institutionId: savedConnection.institutionId,
    kind: 'connection_revoked',
    severity: 'warning',
    actorUserId: safeActorId,
    summary: `Revoked ${savedConnection.partnerKind} integration; invalidated ${revokedLinkCount} partner links and ${revokedTokens.length} developer tokens.`,
    metadata: {
      revokedLinkCount,
      revokedTokenCount: revokedTokens.length,
    },
    occurredAt: nowIso,
  });

  await emitIntegrationAuditBestEffort({
    eventType: 'integration.connection.revoked',
    actorUserId: safeActorId,
    actorRoleContext: 'institution_admin',
    tenantId: savedConnection.institutionId,
    targetResourceType: 'institution_integration_connection',
    targetResourceId: savedConnection.id,
    outcome: 'success',
    reasonCode: 'INTEGRATION_CONNECTION_REVOKED',
    metadata: {
      revokedLinkCount,
      revokedTokenCount: revokedTokens.length,
    },
  });

  return {
    connection: savedConnection,
    revokedLinkCount,
    revokedTokenCount: revokedTokens.length,
  };
}

export async function dispatchPartnerAssignmentOrAssessment(
  input: DispatchPartnerAssignmentOrAssessmentInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
  developerRepo: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<IntegrationDistributionDispatchRecord> {
  const safeConnId = assertValidIntegrationId(
    input.connectionId,
    'connectionId',
  );
  const safeActorId = assertValidIntegrationId(input.actorUserId, 'actorUserId');
  if (input.kind !== 'assignment' && input.kind !== 'assessment') {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid dispatch kind "${String(input.kind)}".`,
    );
  }

  const connection = await repository.getConnectionById(safeConnId);
  if (!connection) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnId}" not found.`,
    );
  }
  if (connection.status !== 'active') {
    throw new IntegrationRepositoryError(
      'INTEGRATION_REVOKED',
      `Integration connection status is "${connection.status}".`,
    );
  }

  const actorMembership = await requireActiveMembership(
    connection.institutionId,
    safeActorId,
    institutionRepo,
  );
  if (
    !actorMembership.roles.includes('institution_admin') &&
    !actorMembership.roles.includes('teacher')
  ) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Only active institution administrators or teachers can dispatch selective partner assignments or assessments.',
    );
  }

  if (input.kind === 'assignment') {
    if (!connection.enabledModules.includes('assignments')) {
      throw new IntegrationRepositoryError(
        'FORBIDDEN',
        'The "assignments" module is not enabled on this partner integration connection.',
      );
    }
  } else {
    if (
      !connection.enabledModules.includes('assessments') &&
      !connection.enabledModules.includes('online_examinations')
    ) {
      throw new IntegrationRepositoryError(
        'FORBIDDEN',
        'Neither "assessments" nor "online_examinations" is enabled on this partner integration connection.',
      );
    }
  }

  const targetCohortIds = dedupeStringIds(input.targetCohortIds, 'cohortId');
  const targetLearnerUserIds = dedupeStringIds(
    input.targetLearnerUserIds,
    'learnerUserId',
  );
  if (targetCohortIds.length === 0 && targetLearnerUserIds.length === 0) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      'Selective distribution requires at least one targetCohortId or targetLearnerUserId; indiscriminate broadcast is forbidden.',
    );
  }

  const targetedLearners = new Set<string>();
  for (const cohortId of targetCohortIds) {
    const cohort = await institutionRepo.getCohortById(cohortId);
    if (!cohort || cohort.institutionId !== connection.institutionId) {
      throw new IntegrationRepositoryError(
        'NOT_FOUND',
        `Cohort "${cohortId}" not found in institution "${connection.institutionId}".`,
      );
    }
    for (const studentId of cohort.studentUserIds) {
      targetedLearners.add(studentId);
    }
  }
  for (const learnerUserId of targetLearnerUserIds) {
    await requireActiveMembership(
      connection.institutionId,
      learnerUserId,
      institutionRepo,
    );
    targetedLearners.add(learnerUserId);
  }

  let sourceAssignmentId: string | null = null;
  let sourceTestId: string | null = null;
  let publishedSnapshotId: string | null = null;

  if (input.kind === 'assignment') {
    if (!input.sourceAssignmentId || !input.sourceAssignmentId.trim()) {
      throw new IntegrationRepositoryError(
        'VALIDATION_ERROR',
        'sourceAssignmentId is required for assignment dispatches.',
      );
    }
    sourceAssignmentId = assertValidIntegrationId(
      input.sourceAssignmentId,
      'sourceAssignmentId',
    );
    const assignment = await institutionRepo.getAssignmentById(sourceAssignmentId);
    if (!assignment || assignment.institutionId !== connection.institutionId) {
      throw new IntegrationRepositoryError(
        'NOT_FOUND',
        `Assignment "${sourceAssignmentId}" not found in institution "${connection.institutionId}".`,
      );
    }
    if (input.sourceTestId?.trim()) {
      sourceTestId = assertValidIntegrationId(
        input.sourceTestId,
        'sourceTestId',
      );
    }
    if (input.publishedSnapshotId?.trim()) {
      publishedSnapshotId = assertValidIntegrationId(
        input.publishedSnapshotId,
        'publishedSnapshotId',
      );
    }
  } else {
    if (!input.sourceTestId || !input.sourceTestId.trim()) {
      throw new IntegrationRepositoryError(
        'VALIDATION_ERROR',
        'sourceTestId is required for assessment dispatches.',
      );
    }
    sourceTestId = assertValidIntegrationId(input.sourceTestId, 'sourceTestId');
    const test = await assessmentRepo.getTestById(sourceTestId);
    if (!test) {
      throw new IntegrationRepositoryError(
        'NOT_FOUND',
        `Test "${sourceTestId}" not found.`,
      );
    }
    if (
      test.workspaceScope === 'institution' &&
      test.tenantId !== connection.institutionId
    ) {
      throw new IntegrationRepositoryError(
        'FORBIDDEN',
        `Test "${sourceTestId}" belongs to a different institutional tenant.`,
      );
    }
    publishedSnapshotId = input.publishedSnapshotId?.trim()
      ? assertValidIntegrationId(input.publishedSnapshotId, 'publishedSnapshotId')
      : test.latestPublishedSnapshotId;
    if (publishedSnapshotId) {
      const snapshot =
        await assessmentRepo.getPublishedSnapshotById(publishedSnapshotId);
      if (!snapshot || snapshot.testId !== test.id) {
        throw new IntegrationRepositoryError(
          'NOT_FOUND',
          `Published snapshot "${publishedSnapshotId}" not found for test "${test.id}".`,
        );
      }
    }
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const dispatchId = generateEntityId('intdisp');

  let webhookDeliveryId: string | null = null;
  if (connection.webhookEndpointId) {
    const eventName =
      input.kind === 'assignment'
        ? 'institution.assignment.created'
        : 'test.published';
    try {
      const delivery = await buildAndEnqueueSignedWebhookEvent(
        {
          appId: connection.developerAppId,
          endpointId: connection.webhookEndpointId,
          eventName,
          data: {
            dispatchId,
            connectionId: connection.id,
            institutionId: connection.institutionId,
            kind: input.kind,
            sourceAssignmentId,
            sourceTestId,
            publishedSnapshotId,
            targetCohortIds,
            targetedLearnerCount: targetedLearners.size,
          },
          now,
        },
        developerRepo,
      );
      webhookDeliveryId = delivery.id;

      await recordMonitoringEvent(repository, {
        connectionId: connection.id,
        institutionId: connection.institutionId,
        kind: 'webhook_enqueued',
        severity: 'info',
        actorUserId: safeActorId,
        summary: `Enqueued signed "${eventName}" webhook delivery "${delivery.id}".`,
        metadata: {
          deliveryId: delivery.id,
          eventName,
          dispatchId,
        },
        occurredAt: nowIso,
      });
    } catch (error) {
      await recordMonitoringEvent(repository, {
        connectionId: connection.id,
        institutionId: connection.institutionId,
        kind: 'webhook_error',
        severity: 'warning',
        actorUserId: safeActorId,
        summary:
          error instanceof Error
            ? `Webhook notification skipped: ${error.message}`
            : 'Webhook notification failed.',
        metadata: {
          eventName,
          dispatchId,
        },
        occurredAt: nowIso,
      });
    }
  }

  const dispatch: IntegrationDistributionDispatchRecord = {
    id: dispatchId,
    schemaVersion: 1,
    connectionId: connection.id,
    institutionId: connection.institutionId,
    kind: input.kind,
    sourceAssignmentId,
    sourceTestId,
    publishedSnapshotId,
    targetCohortIds,
    targetLearnerUserIds,
    targetedLearnerCount: targetedLearners.size,
    webhookDeliveryId,
    dispatchedByUserId: safeActorId,
    dispatchedAt: nowIso,
    notes: typeof input.notes === 'string' ? input.notes.trim() : '',
  };

  const saved = await repository.saveDispatch(dispatch);

  await recordMonitoringEvent(repository, {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    kind: 'distribution_dispatched',
    severity: 'info',
    actorUserId: safeActorId,
    summary: `Dispatched ${saved.kind} selectively to ${saved.targetedLearnerCount} institution learner(s).`,
    metadata: {
      dispatchId: saved.id,
      kind: saved.kind,
      targetedLearnerCount: saved.targetedLearnerCount,
      webhookDeliveryId: saved.webhookDeliveryId,
    },
    occurredAt: nowIso,
  });

  await emitIntegrationAuditBestEffort({
    eventType: 'integration.distribution.dispatched',
    actorUserId: safeActorId,
    actorRoleContext: actorMembership.roles.includes('institution_admin')
      ? 'institution_admin'
      : 'teacher',
    tenantId: connection.institutionId,
    targetResourceType: 'integration_distribution_dispatch',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'PARTNER_SELECTIVE_DISTRIBUTION_DISPATCHED',
    metadata: {
      connectionId: connection.id,
      kind: saved.kind,
      targetedLearnerCount: saved.targetedLearnerCount,
      webhookEnqueued: saved.webhookDeliveryId !== null,
    },
  });

  return saved;
}

export async function listDispatchesForConnection(
  connectionId: string,
  actorUserId: string,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<IntegrationDistributionDispatchRecord[]> {
  const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
  const safeActorId = assertValidIntegrationId(actorUserId, 'actorUserId');
  const connection = await repository.getConnectionById(safeConnId);
  if (!connection) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnId}" not found.`,
    );
  }
  const membership = await requireActiveMembership(
    connection.institutionId,
    safeActorId,
    institutionRepo,
  );
  if (
    !membership.roles.includes('institution_admin') &&
    !membership.roles.includes('teacher')
  ) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Only active institution administrators or teachers can inspect connection dispatches.',
    );
  }
  return repository.listDispatchesByConnection(connection.id);
}

export async function getPartnerLearnerAttemptResultFlow(
  input: GetPartnerLearnerAttemptResultFlowInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
  attemptRepo: AttemptRepository = getActiveAttemptRepository(),
  evaluationRepo: EvaluationRepository = getActiveEvaluationRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<PartnerLearnerAttemptResultView> {
  const safeConnId = assertValidIntegrationId(
    input.connectionId,
    'connectionId',
  );
  const safeActorId = assertValidIntegrationId(input.actorUserId, 'actorUserId');
  const safeLearnerId = assertValidIntegrationId(
    input.learnerUserId,
    'learnerUserId',
  );
  const safeAttemptId = assertValidIntegrationId(input.attemptId, 'attemptId');

  const connection = await repository.getConnectionById(safeConnId);
  if (!connection) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnId}" not found.`,
    );
  }
  if (connection.status !== 'active') {
    throw new IntegrationRepositoryError(
      'INTEGRATION_REVOKED',
      `Integration connection status is "${connection.status}".`,
    );
  }

  if (
    !connection.enabledModules.includes('online_examinations') &&
    !connection.enabledModules.includes('assessments')
  ) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Neither "online_examinations" nor "assessments" is enabled on this partner integration connection.',
    );
  }

  if (safeActorId !== safeLearnerId) {
    const membership = await requireActiveMembership(
      connection.institutionId,
      safeActorId,
      institutionRepo,
    );
    if (
      !membership.roles.includes('institution_admin') &&
      !membership.roles.includes('teacher')
    ) {
      throw new IntegrationRepositoryError(
        'FORBIDDEN',
        'Actor is not authorized to retrieve this learner partner result flow.',
      );
    }
  }

  const activeLink = await repository.getActiveAccountLinkByConnectionAndUser(
    connection.id,
    safeLearnerId,
  );
  if (!activeLink) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      `Learner "${safeLearnerId}" does not hold an active partner account link on connection "${connection.id}".`,
    );
  }

  const attempt = await attemptRepo.getAttemptById(safeAttemptId);
  if (!attempt || attempt.ownerUserId !== safeLearnerId) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Attempt "${safeAttemptId}" not found for learner "${safeLearnerId}".`,
    );
  }
  if (
    attempt.workspaceScope === 'institution' &&
    attempt.tenantId !== connection.institutionId
  ) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Attempt belongs to a different institutional tenant.',
    );
  }

  let resultView;
  try {
    resultView = await getCandidateResultView(
      {
        attemptId: attempt.id,
        actorUserId: safeLearnerId,
      },
      evaluationRepo,
      assessmentRepo,
    );
  } catch (error) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      error instanceof Error
        ? error.message
        : `Evaluation result not found for attempt "${attempt.id}".`,
    );
  }

  await recordMonitoringEvent(repository, {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    kind: 'report_accessed',
    severity: 'info',
    actorUserId: safeActorId,
    summary: `Served candidate-safe partner attempt result view (${resultView.releaseStatus}).`,
    metadata: {
      attemptId: attempt.id,
      releaseStatus: resultView.releaseStatus,
    },
    occurredAt: new Date().toISOString(),
  });

  return {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    learnerUserId: safeLearnerId,
    partnerExternalUserId: activeLink.partnerExternalUserId,
    attemptId: attempt.id,
    testId: attempt.testId,
    attemptStatus: attempt.status,
    resultView,
    personalRecordsIsolated: true,
  };
}

export async function getPartnerTeacherScopedReport(
  input: GetPartnerTeacherScopedReportInput,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
): Promise<PartnerTeacherScopedReportView> {
  const safeConnId = assertValidIntegrationId(
    input.connectionId,
    'connectionId',
  );
  const safeActorId = assertValidIntegrationId(input.actorUserId, 'actorUserId');
  const safeAssignmentId = assertValidIntegrationId(
    input.assignmentId,
    'assignmentId',
  );

  const connection = await repository.getConnectionById(safeConnId);
  if (!connection) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnId}" not found.`,
    );
  }
  if (connection.status !== 'active') {
    throw new IntegrationRepositoryError(
      'INTEGRATION_REVOKED',
      `Integration connection status is "${connection.status}".`,
    );
  }

  const membership = await requireActiveMembership(
    connection.institutionId,
    safeActorId,
    institutionRepo,
  );
  if (
    !membership.roles.includes('institution_admin') &&
    !membership.roles.includes('teacher')
  ) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Only active institution administrators or teachers can access partner teacher reports.',
    );
  }

  if (!connection.allowedReportingScopes.includes('assignment_submissions')) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Teacher reporting scope "assignment_submissions" is not granted on this integration connection.',
    );
  }

  const assignment = await institutionRepo.getAssignmentById(safeAssignmentId);
  if (!assignment || assignment.institutionId !== connection.institutionId) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Assignment "${safeAssignmentId}" not found in institution "${connection.institutionId}".`,
    );
  }

  const [submissions, consents, cohorts, links] = await Promise.all([
    institutionRepo.listSubmissionsByAssignment(assignment.id),
    institutionRepo.listConsentsByInstitution(connection.institutionId),
    institutionRepo.listCohortsByInstitution(connection.institutionId),
    repository.listAccountLinksByConnection(connection.id),
  ]);

  const targetedLearners = new Set<string>(
    assignment.distributionTarget.learnerUserIds,
  );
  for (const cohortId of assignment.distributionTarget.cohortIds) {
    const cohort = cohorts.find(
      (c) => c.id === cohortId && c.institutionId === connection.institutionId,
    );
    if (cohort) {
      for (const studentId of cohort.studentUserIds) {
        targetedLearners.add(studentId);
      }
    }
  }

  const submissionByLearner = new Map(
    submissions.map((sub) => [sub.learnerUserId, sub]),
  );
  const orderedLearnerIds = new Set<string>(targetedLearners);
  for (const sub of submissions) {
    orderedLearnerIds.add(sub.learnerUserId);
  }

  const activeLinkByUser = new Map<string, PartnerAccountLinkRecord>();
  for (const link of links) {
    if (link.status === 'active') {
      activeLinkByUser.set(link.userId, link);
    }
  }

  const allowTopicMastery = connection.allowedReportingScopes.includes(
    'consented_topic_mastery',
  );
  const allowStudyPlanProgress = connection.allowedReportingScopes.includes(
    'consented_study_plan_progress',
  );
  const allowAssessmentSummary =
    connection.allowedReportingScopes.includes('assessment_scores');

  const activeConsentsByLearner = new Map<
    string,
    PersonalShareConsentScope[]
  >();
  for (const consent of consents) {
    if (consent.status !== 'active') continue;
    const permitted =
      (consent.scope === 'topic_mastery_summary' && allowTopicMastery) ||
      (consent.scope === 'study_plan_progress' && allowStudyPlanProgress) ||
      (consent.scope === 'practice_summary' && allowAssessmentSummary);
    if (!permitted) continue;
    const list = activeConsentsByLearner.get(consent.learnerUserId) ?? [];
    if (!list.includes(consent.scope)) {
      list.push(consent.scope);
    }
    activeConsentsByLearner.set(consent.learnerUserId, list);
  }

  const rows: PartnerTeacherReportLearnerRow[] = Array.from(
    orderedLearnerIds,
  ).map((learnerUserId) => {
    const sub = submissionByLearner.get(learnerUserId);
    const link = activeLinkByUser.get(learnerUserId);
    return {
      learnerUserId,
      partnerExternalUserId: link?.partnerExternalUserId ?? null,
      submissionId: sub?.id ?? null,
      completionMethod: sub?.completionMethod ?? null,
      submissionStatus: sub?.status ?? 'not_submitted',
      submittedAt: sub?.submittedAt ?? null,
      awardedPoints: sub?.awardedPoints ?? null,
      evaluatedAt: sub?.evaluatedAt ?? null,
      consentedPersonalScopes: [
        ...(activeConsentsByLearner.get(learnerUserId) ?? []),
      ],
      privatePersonalDataExposed: false,
    };
  });

  const submittedCount = submissions.filter(
    (s) =>
      s.status === 'submitted' ||
      s.status === 'evaluated' ||
      s.status === 'returned',
  ).length;
  const evaluatedCount = submissions.filter(
    (s) => s.status === 'evaluated' || s.status === 'returned',
  ).length;

  await recordMonitoringEvent(repository, {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    kind: 'report_accessed',
    severity: 'info',
    actorUserId: safeActorId,
    summary: `Generated scoped partner teacher report for assignment "${assignment.id}".`,
    metadata: {
      assignmentId: assignment.id,
      rowCount: rows.length,
    },
    occurredAt: new Date().toISOString(),
  });

  return {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    assignmentId: assignment.id,
    assignmentTitle: assignment.title,
    allowedReportingScopes: [...connection.allowedReportingScopes],
    targetedLearnerCount: targetedLearners.size,
    submittedCount,
    evaluatedCount,
    rows,
    personalDataBoundaryNote: PERSONAL_DATA_BOUNDARY_NOTE,
  };
}

export async function getIntegrationMonitoringSummary(
  connectionId: string,
  actorUserId: string,
  repository: IntegrationRepository = getActiveIntegrationRepository(),
  institutionRepo: InstitutionRepository = getActiveInstitutionRepository(),
  developerRepo: DeveloperRepository = getActiveDeveloperRepository(),
): Promise<IntegrationMonitoringSummaryView> {
  const safeConnId = assertValidIntegrationId(connectionId, 'connectionId');
  const safeActorId = assertValidIntegrationId(actorUserId, 'actorUserId');

  const connection = await repository.getConnectionById(safeConnId);
  if (!connection) {
    throw new IntegrationRepositoryError(
      'NOT_FOUND',
      `Integration connection "${safeConnId}" not found.`,
    );
  }

  const membership = await requireActiveMembership(
    connection.institutionId,
    safeActorId,
    institutionRepo,
  );
  if (
    !membership.roles.includes('institution_admin') &&
    !membership.roles.includes('teacher')
  ) {
    throw new IntegrationRepositoryError(
      'FORBIDDEN',
      'Only active institution administrators or teachers may view integration monitoring summaries.',
    );
  }

  const [links, dispatches, deliveries, recentEvents] = await Promise.all([
    repository.listAccountLinksByConnection(connection.id),
    repository.listDispatchesByConnection(connection.id),
    developerRepo.listWebhookDeliveriesByApp(connection.developerAppId),
    repository.listMonitoringEventsByConnection(connection.id, 50),
  ]);

  const relevantDeliveries = connection.webhookEndpointId
    ? deliveries.filter((d) => d.endpointId === connection.webhookEndpointId)
    : deliveries;

  let pending = 0;
  let retrying = 0;
  let delivered = 0;
  let deadLetter = 0;
  for (const delivery of relevantDeliveries) {
    if (delivery.status === 'pending') pending += 1;
    else if (delivery.status === 'retrying') retrying += 1;
    else if (delivery.status === 'delivered') delivered += 1;
    else if (delivery.status === 'dead_letter') deadLetter += 1;
  }

  const activeAccountLinksCount = links.filter(
    (l) => l.status === 'active',
  ).length;
  const revokedAccountLinksCount = links.filter(
    (l) => l.status === 'revoked',
  ).length;

  return {
    connectionId: connection.id,
    institutionId: connection.institutionId,
    partnerKind: connection.partnerKind,
    status: connection.status,
    pilotMode: connection.pilotMode,
    activeAccountLinksCount,
    revokedAccountLinksCount,
    dispatchesCount: dispatches.length,
    webhookDeliveryCounts: {
      pending,
      retrying,
      delivered,
      deadLetter,
    },
    recentEvents,
  };
}
