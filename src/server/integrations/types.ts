import 'server-only';
import type { CandidateResultView } from '@/server/evaluation/types';
import type { PersonalShareConsentScope } from '@/server/institutions/types';

export type PartnerKind =
  | 'ddoodle'
  | 'coaching_lms'
  | 'external_institution_portal';

export type IntegrationConnectionStatus = 'active' | 'paused' | 'revoked';

export type IntegrationConsumableModule =
  | 'syllabuses'
  | 'assignments'
  | 'assessments'
  | 'question_banks'
  | 'online_examinations'
  | 'practice'
  | 'progress_analytics'
  | 'resources'
  | 'recommendations'
  | 'academic_schedules';

export type TeacherReportingScope =
  | 'assignment_submissions'
  | 'assessment_scores'
  | 'consented_topic_mastery'
  | 'consented_study_plan_progress';

export type PartnerLinkMethod =
  | 'sso_oauth'
  | 'lti_oidc_bridge'
  | 'signed_partner_assertion';

export type PartnerAccountLinkStatus = 'active' | 'revoked';

export type IntegrationMonitoringSeverity = 'info' | 'warning' | 'error';

export type IntegrationMonitoringEventKind =
  | 'connection_registered'
  | 'connection_revoked'
  | 'sso_initiated'
  | 'sso_linked'
  | 'sso_revoked'
  | 'sso_rejected'
  | 'distribution_dispatched'
  | 'webhook_enqueued'
  | 'webhook_error'
  | 'report_accessed';

export type IntegrationErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'PILOT_CONSENT_REQUIRED'
  | 'LEARNER_CONSENT_REQUIRED'
  | 'INTEGRATION_REVOKED';

export class IntegrationRepositoryError extends Error {
  constructor(
    public readonly code: IntegrationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'IntegrationRepositoryError';
  }
}

export const VALID_PARTNER_KINDS = new Set<PartnerKind>([
  'ddoodle',
  'coaching_lms',
  'external_institution_portal',
]);

export const VALID_CONNECTION_STATUSES = new Set<IntegrationConnectionStatus>([
  'active',
  'paused',
  'revoked',
]);

export const VALID_INTEGRATION_MODULES = new Set<IntegrationConsumableModule>([
  'syllabuses',
  'assignments',
  'assessments',
  'question_banks',
  'online_examinations',
  'practice',
  'progress_analytics',
  'resources',
  'recommendations',
  'academic_schedules',
]);

export const VALID_TEACHER_REPORTING_SCOPES = new Set<TeacherReportingScope>([
  'assignment_submissions',
  'assessment_scores',
  'consented_topic_mastery',
  'consented_study_plan_progress',
]);

export const VALID_PARTNER_LINK_METHODS = new Set<PartnerLinkMethod>([
  'sso_oauth',
  'lti_oidc_bridge',
  'signed_partner_assertion',
]);

export const VALID_MONITORING_SEVERITIES =
  new Set<IntegrationMonitoringSeverity>(['info', 'warning', 'error']);

export const VALID_MONITORING_EVENT_KINDS =
  new Set<IntegrationMonitoringEventKind>([
    'connection_registered',
    'connection_revoked',
    'sso_initiated',
    'sso_linked',
    'sso_revoked',
    'sso_rejected',
    'distribution_dispatched',
    'webhook_enqueued',
    'webhook_error',
    'report_accessed',
  ]);

export function assertValidIntegrationId(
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
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

export function assertValidIntegrationIsoTimestamp(
  value: string,
  label = 'timestamp',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  const parsed = Date.parse(trimmed);
  if (!trimmed || !Number.isFinite(parsed)) {
    throw new IntegrationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid ISO-8601 timestamp for ${label}.`,
    );
  }
  return new Date(parsed).toISOString();
}

export interface InstitutionIntegrationConnectionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly partnerKind: PartnerKind;
  readonly partnerDisplayName: string;
  readonly externalTenantId: string;
  readonly developerAppId: string;
  readonly webhookEndpointId: string | null;
  readonly enabledModules: IntegrationConsumableModule[];
  readonly allowedReportingScopes: TeacherReportingScope[];
  readonly pilotMode: boolean;
  readonly pilotConsentAcceptedByUserId: string;
  readonly pilotConsentAcceptedAt: string;
  readonly pilotConsentPolicyVersion: string;
  readonly status: IntegrationConnectionStatus;
  readonly createdByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly revokedAt: string | null;
  readonly revokedByUserId: string | null;
  readonly revocationReason: string | null;
}

export interface PartnerSsoStateRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly connectionId: string;
  readonly institutionId: string;
  readonly partnerExternalUserId: string;
  readonly redirectUri: string;
  readonly stateHash: string;
  readonly nonceHash: string;
  readonly expiresAt: string;
  readonly consumedAt: string | null;
  readonly createdAt: string;
}

export interface PartnerAccountLinkRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly connectionId: string;
  readonly institutionId: string;
  readonly userId: string;
  readonly partnerKind: PartnerKind;
  readonly externalTenantId: string;
  readonly partnerExternalUserId: string;
  readonly linkMethod: PartnerLinkMethod;
  readonly learnerConsentAccepted: boolean;
  readonly learnerConsentGrantedAt: string;
  readonly learnerConsentPolicyVersion: string;
  readonly status: PartnerAccountLinkStatus;
  readonly linkedAt: string;
  readonly revokedAt: string | null;
  readonly revokedByUserId: string | null;
  readonly updatedAt: string;
}

export interface IntegrationDistributionDispatchRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly connectionId: string;
  readonly institutionId: string;
  readonly kind: 'assignment' | 'assessment';
  readonly sourceAssignmentId: string | null;
  readonly sourceTestId: string | null;
  readonly publishedSnapshotId: string | null;
  readonly targetCohortIds: string[];
  readonly targetLearnerUserIds: string[];
  readonly targetedLearnerCount: number;
  readonly webhookDeliveryId: string | null;
  readonly dispatchedByUserId: string;
  readonly dispatchedAt: string;
  readonly notes: string;
}

export interface IntegrationMonitoringEventRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly connectionId: string;
  readonly institutionId: string;
  readonly kind: IntegrationMonitoringEventKind;
  readonly severity: IntegrationMonitoringSeverity;
  readonly actorUserId: string | null;
  readonly summary: string;
  readonly metadata: Record<string, string | number | boolean | null>;
  readonly occurredAt: string;
}

export interface PartnerLearnerAttemptResultView {
  readonly connectionId: string;
  readonly institutionId: string;
  readonly learnerUserId: string;
  readonly partnerExternalUserId: string;
  readonly attemptId: string;
  readonly testId: string;
  readonly attemptStatus: string;
  readonly resultView: CandidateResultView;
  readonly personalRecordsIsolated: true;
}

export interface PartnerTeacherReportLearnerRow {
  readonly learnerUserId: string;
  readonly partnerExternalUserId: string | null;
  readonly submissionId: string | null;
  readonly completionMethod: string | null;
  readonly submissionStatus: string;
  readonly submittedAt: string | null;
  readonly awardedPoints: number | null;
  readonly evaluatedAt: string | null;
  readonly consentedPersonalScopes: PersonalShareConsentScope[];
  readonly privatePersonalDataExposed: false;
}

export interface PartnerTeacherScopedReportView {
  readonly connectionId: string;
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly assignmentTitle: string;
  readonly allowedReportingScopes: TeacherReportingScope[];
  readonly targetedLearnerCount: number;
  readonly submittedCount: number;
  readonly evaluatedCount: number;
  readonly rows: PartnerTeacherReportLearnerRow[];
  readonly personalDataBoundaryNote: string;
}

export interface IntegrationMonitoringSummaryView {
  readonly connectionId: string;
  readonly institutionId: string;
  readonly partnerKind: PartnerKind;
  readonly status: IntegrationConnectionStatus;
  readonly pilotMode: boolean;
  readonly activeAccountLinksCount: number;
  readonly revokedAccountLinksCount: number;
  readonly dispatchesCount: number;
  readonly webhookDeliveryCounts: {
    readonly pending: number;
    readonly retrying: number;
    readonly delivered: number;
    readonly deadLetter: number;
  };
  readonly recentEvents: IntegrationMonitoringEventRecord[];
}

export interface RegisterInstitutionIntegrationConnectionInput {
  readonly institutionId: string;
  readonly actorUserId: string;
  readonly partnerKind: PartnerKind;
  readonly partnerDisplayName: string;
  readonly externalTenantId: string;
  readonly developerAppId: string;
  readonly webhookEndpointId?: string | null;
  readonly enabledModules: readonly IntegrationConsumableModule[];
  readonly allowedReportingScopes: readonly TeacherReportingScope[];
  readonly pilotMode: boolean;
  readonly pilotConsentAccepted: boolean;
  readonly pilotConsentPolicyVersion: string;
  readonly now?: Date;
}

export interface InitiatePartnerSsoLinkInput {
  readonly connectionId: string;
  readonly partnerExternalUserId: string;
  readonly redirectUri: string;
  readonly ttlSeconds?: number;
  readonly now?: Date;
}

export interface InitiatedPartnerSsoLinkResult {
  readonly ssoStateRecord: PartnerSsoStateRecord;
  readonly stateOnce: string;
  readonly nonceOnce: string;
}

export interface CompletePartnerSsoLinkInput {
  readonly connectionId: string;
  readonly state: string;
  readonly nonce: string;
  readonly userId: string;
  readonly linkMethod?: PartnerLinkMethod;
  readonly learnerConsentAccepted: boolean;
  readonly learnerConsentPolicyVersion: string;
  readonly now?: Date;
}

export interface RevokePartnerAccountLinkInput {
  readonly linkId: string;
  readonly actorUserId: string;
  readonly now?: Date;
}

export interface RevokeInstitutionIntegrationConnectionInput {
  readonly connectionId: string;
  readonly actorUserId: string;
  readonly revocationReason?: string;
  readonly now?: Date;
}

export interface DispatchPartnerAssignmentOrAssessmentInput {
  readonly connectionId: string;
  readonly actorUserId: string;
  readonly kind: 'assignment' | 'assessment';
  readonly sourceAssignmentId?: string | null;
  readonly sourceTestId?: string | null;
  readonly publishedSnapshotId?: string | null;
  readonly targetCohortIds?: readonly string[];
  readonly targetLearnerUserIds?: readonly string[];
  readonly notes?: string;
  readonly now?: Date;
}

export interface GetPartnerLearnerAttemptResultFlowInput {
  readonly connectionId: string;
  readonly actorUserId: string;
  readonly learnerUserId: string;
  readonly attemptId: string;
}

export interface GetPartnerTeacherScopedReportInput {
  readonly connectionId: string;
  readonly actorUserId: string;
  readonly assignmentId: string;
}

export interface IntegrationRepository {
  readonly providerName: string;
  isConfigured(): boolean;

  saveConnection(
    record: InstitutionIntegrationConnectionRecord,
  ): Promise<InstitutionIntegrationConnectionRecord>;
  getConnectionById(
    id: string,
  ): Promise<InstitutionIntegrationConnectionRecord | null>;
  listConnectionsByInstitution(
    institutionId: string,
  ): Promise<InstitutionIntegrationConnectionRecord[]>;

  saveSsoState(record: PartnerSsoStateRecord): Promise<PartnerSsoStateRecord>;
  getSsoStateByHash(stateHash: string): Promise<PartnerSsoStateRecord | null>;

  saveAccountLink(
    record: PartnerAccountLinkRecord,
  ): Promise<PartnerAccountLinkRecord>;
  getAccountLinkById(id: string): Promise<PartnerAccountLinkRecord | null>;
  getActiveAccountLinkByConnectionAndUser(
    connectionId: string,
    userId: string,
  ): Promise<PartnerAccountLinkRecord | null>;
  getActiveAccountLinkByExternalUser(
    connectionId: string,
    partnerExternalUserId: string,
  ): Promise<PartnerAccountLinkRecord | null>;
  listAccountLinksByUser(userId: string): Promise<PartnerAccountLinkRecord[]>;
  listAccountLinksByConnection(
    connectionId: string,
  ): Promise<PartnerAccountLinkRecord[]>;

  saveDispatch(
    record: IntegrationDistributionDispatchRecord,
  ): Promise<IntegrationDistributionDispatchRecord>;
  listDispatchesByConnection(
    connectionId: string,
  ): Promise<IntegrationDistributionDispatchRecord[]>;

  saveMonitoringEvent(
    record: IntegrationMonitoringEventRecord,
  ): Promise<IntegrationMonitoringEventRecord>;
  listMonitoringEventsByConnection(
    connectionId: string,
    limit?: number,
  ): Promise<IntegrationMonitoringEventRecord[]>;
}
