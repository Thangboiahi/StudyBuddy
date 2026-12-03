export type LiveProviderKindClient =
  | 'unconfigured'
  | 'livekit_adapter'
  | 'zoom_adapter'
  | 'google_meet_adapter'
  | 'jitsi_adapter'
  | 'test_adapter';

export type LiveSessionProvisioningModeClient =
  | 'provider_managed'
  | 'external_https_link';

export type LiveSessionKindClient =
  | 'live_class'
  | 'doubt_clearing'
  | 'mentoring'
  | 'workshop'
  | 'revision_live';

export type LiveSessionStatusClient =
  | 'scheduled'
  | 'live'
  | 'ended'
  | 'cancelled';

export type LiveSessionAccessModelClient =
  | 'institution_targeted'
  | 'entitlement_required'
  | 'invite_only'
  | 'free_open';

export type LiveWorkspaceScopeClient = 'personal' | 'institution';

export type LiveAttendanceStatusClient =
  | 'registered'
  | 'joined'
  | 'attended'
  | 'absent'
  | 'excused';

export type LiveAttendanceSourceClient =
  | 'self_join'
  | 'host_marked'
  | 'provider_webhook';

export type LiveRecordingVisibilityClient =
  | 'session_participants_only'
  | 'institution_targeted'
  | 'entitlement_required'
  | 'revoked';

export type LiveSessionAttachmentKindClient =
  | 'note'
  | 'resource'
  | 'assignment_ref'
  | 'practice_ref';

export type EntitlementResourceTypeClient =
  | 'study_plan'
  | 'syllabus'
  | 'resource'
  | 'question_bank'
  | 'test'
  | 'test_series'
  | 'revision_package'
  | 'course'
  | 'live_class'
  | 'live_session'
  | 'file';

export interface LiveSessionSummaryClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: LiveWorkspaceScopeClient;
  readonly hostUserId: string;
  readonly coHostUserIds: readonly string[];
  readonly institutionId: string | null;
  readonly cohortId: string | null;
  readonly title: string;
  readonly description: string;
  readonly sessionKind: LiveSessionKindClient;
  readonly status: LiveSessionStatusClient;
  readonly provisioningMode: LiveSessionProvisioningModeClient;
  readonly providerKind: LiveProviderKindClient;
  readonly externalRoomId: string | null;
  readonly scheduledStartAt: string;
  readonly scheduledEndAt: string;
  readonly timezone: string;
  readonly maxParticipants: number | null;
  readonly accessModel: LiveSessionAccessModelClient;
  readonly linkedResourceType: EntitlementResourceTypeClient | null;
  readonly linkedResourceId: string | null;
  readonly targetCohortIds: readonly string[];
  readonly targetLearnerUserIds: readonly string[];
  readonly linkedAssignmentId: string | null;
  readonly linkedStudyPlanId: string | null;
  readonly linkedTopicIds: readonly string[];
  readonly startedAt: string | null;
  readonly endedAt: string | null;
  readonly cancelledAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface LiveAttendanceRecordClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly learnerUserId: string;
  readonly status: LiveAttendanceStatusClient;
  readonly joinedAt: string | null;
  readonly leftAt: string | null;
  readonly durationSeconds: number;
  readonly markedByUserId: string | null;
  readonly source: LiveAttendanceSourceClient;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface LiveRecordingRecordClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly title: string;
  readonly recordingUrl: string;
  readonly durationSeconds: number | null;
  readonly visibility: LiveRecordingVisibilityClient;
  readonly publishedByUserId: string;
  readonly publishedAt: string;
  readonly revokedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface LiveSessionAttachmentRecordClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly kind: LiveSessionAttachmentKindClient;
  readonly title: string;
  readonly referenceId: string | null;
  readonly externalUrl: string | null;
  readonly createdByUserId: string;
  readonly createdAt: string;
}

export interface LiveSessionDirectoryItemClient {
  readonly session: LiveSessionSummaryClient;
  readonly canJoin: boolean;
  readonly accessReason: string;
  readonly recordingsCount: number;
  readonly attachmentsCount: number;
  readonly myAttendance: LiveAttendanceRecordClient | null;
  readonly personalScheduleBoundaryNote: string;
}

export interface LiveSessionAccessViewClient {
  readonly session: LiveSessionSummaryClient;
  readonly canJoin: boolean;
  readonly accessReason: string;
  readonly joinUrl: string | null;
  readonly recordings: readonly LiveRecordingRecordClient[];
  readonly attachments: readonly LiveSessionAttachmentRecordClient[];
  readonly myAttendance: LiveAttendanceRecordClient | null;
  readonly personalScheduleBoundaryNote: string;
}

export interface LiveSessionAttendanceSummaryClient {
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly sessionTitle: string;
  readonly status: LiveSessionStatusClient;
  readonly targetedOrRegisteredCount: number;
  readonly joinedCount: number;
  readonly attendedCount: number;
  readonly absentCount: number;
  readonly excusedCount: number;
  readonly averageDurationSeconds: number;
  readonly records: readonly LiveAttendanceRecordClient[];
  readonly boundaryNotice: string;
}

export interface LiveInstitutionOptionClient {
  readonly id: string;
  readonly name: string;
  readonly roles: readonly string[];
}

export const LIVE_SESSION_KIND_LABELS: Record<LiveSessionKindClient, string> = {
  live_class: 'Live Class',
  doubt_clearing: 'Doubt Clearing',
  mentoring: 'Mentoring',
  workshop: 'Workshop',
  revision_live: 'Live Revision',
};

export const LIVE_SESSION_STATUS_LABELS: Record<
  LiveSessionStatusClient,
  string
> = {
  scheduled: 'Scheduled',
  live: 'Live Now',
  ended: 'Ended',
  cancelled: 'Cancelled',
};

export const LIVE_ACCESS_MODEL_LABELS: Record<
  LiveSessionAccessModelClient,
  string
> = {
  institution_targeted: 'Institution Targeted',
  entitlement_required: 'Entitlement Required',
  invite_only: 'Invite Only',
  free_open: 'Free Open',
};

export const LIVE_ATTACHMENT_KIND_LABELS: Record<
  LiveSessionAttachmentKindClient,
  string
> = {
  note: 'Study Note',
  resource: 'Resource',
  assignment_ref: 'Assignment Reference',
  practice_ref: 'Practice Reference',
};

export const LIVE_ATTENDANCE_STATUS_LABELS: Record<
  LiveAttendanceStatusClient,
  string
> = {
  registered: 'Registered',
  joined: 'Joined',
  attended: 'Attended',
  absent: 'Absent',
  excused: 'Excused',
};

export const LIVE_RECORDING_VISIBILITY_LABELS: Record<
  Exclude<LiveRecordingVisibilityClient, 'revoked'>,
  string
> = {
  session_participants_only: 'Session Participants Only',
  institution_targeted: 'Institution Targeted',
  entitlement_required: 'Entitlement Required',
};
