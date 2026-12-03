export type PartnerKindClient =
  | 'ddoodle'
  | 'coaching_lms'
  | 'external_institution_portal';

export type IntegrationConnectionStatusClient = 'active' | 'paused' | 'revoked';

export type IntegrationConsumableModuleClient =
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

export type TeacherReportingScopeClient =
  | 'assignment_submissions'
  | 'assessment_scores'
  | 'consented_topic_mastery'
  | 'consented_study_plan_progress';

export type PartnerLinkMethodClient =
  | 'sso_oauth'
  | 'lti_oidc_bridge'
  | 'signed_partner_assertion';

export type PartnerAccountLinkStatusClient = 'active' | 'revoked';

export type IntegrationMonitoringSeverityClient = 'info' | 'warning' | 'error';

export type IntegrationMonitoringEventKindClient =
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

export type PersonalShareConsentScopeClient =
  | 'topic_mastery_summary'
  | 'study_plan_progress'
  | 'practice_summary';

export interface InstitutionIntegrationConnectionClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly institutionId: string;
  readonly partnerKind: PartnerKindClient;
  readonly partnerDisplayName: string;
  readonly externalTenantId: string;
  readonly developerAppId: string;
  readonly webhookEndpointId: string | null;
  readonly enabledModules: readonly IntegrationConsumableModuleClient[];
  readonly allowedReportingScopes: readonly TeacherReportingScopeClient[];
  readonly pilotMode: boolean;
  readonly pilotConsentAcceptedByUserId: string;
  readonly pilotConsentAcceptedAt: string;
  readonly pilotConsentPolicyVersion: string;
  readonly status: IntegrationConnectionStatusClient;
  readonly createdByUserId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly revokedAt: string | null;
  readonly revokedByUserId: string | null;
  readonly revocationReason: string | null;
}

export interface PartnerAccountLinkClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly connectionId: string;
  readonly institutionId: string;
  readonly userId: string;
  readonly partnerKind: PartnerKindClient;
  readonly externalTenantId: string;
  readonly partnerExternalUserId: string;
  readonly linkMethod: PartnerLinkMethodClient;
  readonly learnerConsentAccepted: boolean;
  readonly learnerConsentGrantedAt: string;
  readonly learnerConsentPolicyVersion: string;
  readonly status: PartnerAccountLinkStatusClient;
  readonly linkedAt: string;
  readonly revokedAt: string | null;
  readonly revokedByUserId: string | null;
  readonly updatedAt: string;
}

export interface IntegrationDistributionDispatchClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly connectionId: string;
  readonly institutionId: string;
  readonly kind: 'assignment' | 'assessment';
  readonly sourceAssignmentId: string | null;
  readonly sourceTestId: string | null;
  readonly publishedSnapshotId: string | null;
  readonly targetCohortIds: readonly string[];
  readonly targetLearnerUserIds: readonly string[];
  readonly targetedLearnerCount: number;
  readonly webhookDeliveryId: string | null;
  readonly dispatchedByUserId: string;
  readonly dispatchedAt: string;
  readonly notes: string;
}

export interface IntegrationMonitoringEventClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly connectionId: string;
  readonly institutionId: string;
  readonly kind: IntegrationMonitoringEventKindClient;
  readonly severity: IntegrationMonitoringSeverityClient;
  readonly actorUserId: string | null;
  readonly summary: string;
  readonly metadata: Readonly<Record<string, string | number | boolean | null>>;
  readonly occurredAt: string;
}

export interface IntegrationMonitoringSummaryClient {
  readonly connectionId: string;
  readonly institutionId: string;
  readonly partnerKind: PartnerKindClient;
  readonly status: IntegrationConnectionStatusClient;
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
  readonly recentEvents: readonly IntegrationMonitoringEventClient[];
}

export interface PartnerLearnerCandidateResultClient {
  readonly evaluationId: string;
  readonly attemptId: string;
  readonly testId: string;
  readonly releaseStatus: 'unreleased' | 'released';
  readonly totalMaxMarks: number;
  readonly totalObtainedMarks?: number;
  readonly totalNegativeMarks?: number;
  readonly accuracyPercent?: number;
  readonly completionPercent: number;
  readonly releasedAt: string | null;
}

export interface PartnerLearnerAttemptResultViewClient {
  readonly connectionId: string;
  readonly institutionId: string;
  readonly learnerUserId: string;
  readonly partnerExternalUserId: string;
  readonly attemptId: string;
  readonly testId: string;
  readonly attemptStatus: string;
  readonly resultView: PartnerLearnerCandidateResultClient;
  readonly personalRecordsIsolated: true;
}

export interface PartnerTeacherReportLearnerRowClient {
  readonly learnerUserId: string;
  readonly partnerExternalUserId: string | null;
  readonly submissionId: string | null;
  readonly completionMethod: string | null;
  readonly submissionStatus:
    | 'in_progress'
    | 'submitted'
    | 'evaluated'
    | 'returned'
    | 'not_submitted';
  readonly submittedAt: string | null;
  readonly awardedPoints: number | null;
  readonly evaluatedAt: string | null;
  readonly consentedPersonalScopes: readonly PersonalShareConsentScopeClient[];
  readonly privatePersonalDataExposed: false;
}

export interface PartnerTeacherScopedReportViewClient {
  readonly connectionId: string;
  readonly institutionId: string;
  readonly assignmentId: string;
  readonly assignmentTitle: string;
  readonly allowedReportingScopes: readonly TeacherReportingScopeClient[];
  readonly targetedLearnerCount: number;
  readonly submittedCount: number;
  readonly evaluatedCount: number;
  readonly rows: readonly PartnerTeacherReportLearnerRowClient[];
  readonly personalDataBoundaryNote: string;
}

export interface IntegrationInstitutionOptionClient {
  readonly id: string;
  readonly name: string;
  readonly roles: readonly string[];
}

export const ALL_PARTNER_KINDS_CLIENT: readonly PartnerKindClient[] = [
  'ddoodle',
  'coaching_lms',
  'external_institution_portal',
] as const;

export const ALL_INTEGRATION_MODULES_CLIENT: readonly IntegrationConsumableModuleClient[] =
  [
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
  ] as const;

export const ALL_TEACHER_REPORTING_SCOPES_CLIENT: readonly TeacherReportingScopeClient[] =
  [
    'assignment_submissions',
    'assessment_scores',
    'consented_topic_mastery',
    'consented_study_plan_progress',
  ] as const;
