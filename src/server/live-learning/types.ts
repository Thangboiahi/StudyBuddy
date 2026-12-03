import 'server-only';
import type { EntitlementResourceType } from '@/server/entitlements/types';

export type LiveProviderKind =
  | 'unconfigured'
  | 'livekit_adapter'
  | 'zoom_adapter'
  | 'google_meet_adapter'
  | 'jitsi_adapter'
  | 'test_adapter';

export type LiveSessionProvisioningMode =
  | 'provider_managed'
  | 'external_https_link';

export type LiveSessionKind =
  | 'live_class'
  | 'doubt_clearing'
  | 'mentoring'
  | 'workshop'
  | 'revision_live';

export type LiveSessionStatus = 'scheduled' | 'live' | 'ended' | 'cancelled';

export type LiveSessionAccessModel =
  | 'institution_targeted'
  | 'entitlement_required'
  | 'invite_only'
  | 'free_open';

export type LiveWorkspaceScope = 'personal' | 'institution';

export interface LiveSessionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: LiveWorkspaceScope;
  readonly hostUserId: string;
  readonly coHostUserIds: string[];
  readonly institutionId: string | null;
  readonly cohortId: string | null;
  readonly title: string;
  readonly description: string;
  readonly sessionKind: LiveSessionKind;
  readonly status: LiveSessionStatus;
  readonly provisioningMode: LiveSessionProvisioningMode;
  readonly providerKind: LiveProviderKind;
  readonly externalRoomId: string | null;
  readonly joinUrl: string | null;
  readonly scheduledStartAt: string;
  readonly scheduledEndAt: string;
  readonly timezone: string;
  readonly maxParticipants: number | null;
  readonly accessModel: LiveSessionAccessModel;
  readonly linkedResourceType: EntitlementResourceType | null;
  readonly linkedResourceId: string | null;
  readonly targetCohortIds: string[];
  readonly targetLearnerUserIds: string[];
  readonly linkedAssignmentId: string | null;
  readonly linkedStudyPlanId: string | null;
  readonly linkedTopicIds: string[];
  readonly startedAt: string | null;
  readonly endedAt: string | null;
  readonly cancelledAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type LiveAttendanceStatus =
  | 'registered'
  | 'joined'
  | 'attended'
  | 'absent'
  | 'excused';

export type LiveAttendanceSource =
  | 'self_join'
  | 'host_marked'
  | 'provider_webhook';

export interface LiveAttendanceRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly learnerUserId: string;
  readonly status: LiveAttendanceStatus;
  readonly joinedAt: string | null;
  readonly leftAt: string | null;
  readonly durationSeconds: number;
  readonly markedByUserId: string | null;
  readonly source: LiveAttendanceSource;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type LiveRecordingVisibility =
  | 'session_participants_only'
  | 'institution_targeted'
  | 'entitlement_required'
  | 'revoked';

export interface LiveRecordingRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly title: string;
  readonly recordingUrl: string;
  readonly durationSeconds: number | null;
  readonly visibility: LiveRecordingVisibility;
  readonly publishedByUserId: string;
  readonly publishedAt: string;
  readonly revokedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type LiveSessionAttachmentKind =
  | 'note'
  | 'resource'
  | 'assignment_ref'
  | 'practice_ref';

export interface LiveSessionAttachmentRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly kind: LiveSessionAttachmentKind;
  readonly title: string;
  readonly referenceId: string | null;
  readonly externalUrl: string | null;
  readonly createdByUserId: string;
  readonly createdAt: string;
}

export interface LiveSessionAccessView {
  readonly session: Omit<LiveSessionRecord, 'joinUrl'>;
  readonly canJoin: boolean;
  readonly accessReason: string;
  readonly joinUrl: string | null;
  readonly recordings: LiveRecordingRecord[];
  readonly attachments: LiveSessionAttachmentRecord[];
  readonly myAttendance: LiveAttendanceRecord | null;
  readonly personalScheduleBoundaryNote: string;
}

export interface LiveSessionAttendanceSummary {
  readonly sessionId: string;
  readonly institutionId: string | null;
  readonly sessionTitle: string;
  readonly status: LiveSessionStatus;
  readonly targetedOrRegisteredCount: number;
  readonly joinedCount: number;
  readonly attendedCount: number;
  readonly absentCount: number;
  readonly excusedCount: number;
  readonly averageDurationSeconds: number;
  readonly records: LiveAttendanceRecord[];
  readonly boundaryNotice: string;
}

// --- Service Inputs ---

export interface CreateLiveSessionInput {
  readonly actorUserId: string;
  readonly workspaceScope: LiveWorkspaceScope;
  readonly coHostUserIds?: readonly string[];
  readonly institutionId?: string | null;
  readonly cohortId?: string | null;
  readonly title: string;
  readonly description?: string;
  readonly sessionKind: LiveSessionKind;
  readonly provisioningMode: LiveSessionProvisioningMode;
  readonly providerKind?: LiveProviderKind;
  readonly joinUrl?: string | null;
  readonly scheduledStartAt: string;
  readonly scheduledEndAt: string;
  readonly timezone: string;
  readonly maxParticipants?: number | null;
  readonly accessModel: LiveSessionAccessModel;
  readonly linkedResourceType?: EntitlementResourceType | null;
  readonly linkedResourceId?: string | null;
  readonly targetCohortIds?: readonly string[];
  readonly targetLearnerUserIds?: readonly string[];
  readonly linkedAssignmentId?: string | null;
  readonly linkedStudyPlanId?: string | null;
  readonly linkedTopicIds?: readonly string[];
  readonly now?: Date;
}

export interface TransitionLiveSessionStatusInput {
  readonly sessionId: string;
  readonly actorUserId: string;
  readonly targetStatus: Exclude<LiveSessionStatus, 'scheduled'>;
  readonly now?: Date;
}

export interface ListLiveSessionsForActorInput {
  readonly actorUserId: string;
  readonly institutionId?: string | null;
  readonly status?: LiveSessionStatus;
  readonly now?: Date;
}

export interface GetLiveSessionAccessViewInput {
  readonly sessionId: string;
  readonly actorUserId: string;
  readonly now?: Date;
}

export interface RecordLearnerSessionJoinInput {
  readonly sessionId: string;
  readonly learnerUserId: string;
  readonly allowEarlyJoin?: boolean;
  readonly now?: Date;
}

export interface MarkLiveSessionAttendanceInput {
  readonly sessionId: string;
  readonly actorUserId: string;
  readonly learnerUserId: string;
  readonly status: LiveAttendanceStatus;
  readonly durationSeconds?: number;
  readonly joinedAt?: string | null;
  readonly leftAt?: string | null;
  readonly source?: LiveAttendanceSource;
  readonly now?: Date;
}

export interface PublishLiveRecordingInput {
  readonly sessionId: string;
  readonly actorUserId: string;
  readonly title: string;
  readonly recordingUrl: string;
  readonly durationSeconds?: number | null;
  readonly visibility: Exclude<LiveRecordingVisibility, 'revoked'>;
  readonly now?: Date;
}

export interface RevokeLiveRecordingInput {
  readonly sessionId: string;
  readonly recordingId: string;
  readonly actorUserId: string;
  readonly now?: Date;
}

export interface AddLiveSessionAttachmentInput {
  readonly sessionId: string;
  readonly actorUserId: string;
  readonly kind: LiveSessionAttachmentKind;
  readonly title: string;
  readonly referenceId?: string | null;
  readonly externalUrl?: string | null;
  readonly now?: Date;
}

export interface GetLiveSessionAttendanceSummaryInput {
  readonly sessionId: string;
  readonly actorUserId: string;
}

// --- Validation Constants & Error Type ---

export const VALID_LIVE_PROVIDER_KINDS = new Set<LiveProviderKind>([
  'unconfigured',
  'livekit_adapter',
  'zoom_adapter',
  'google_meet_adapter',
  'jitsi_adapter',
  'test_adapter',
]);

export const VALID_LIVE_PROVISIONING_MODES =
  new Set<LiveSessionProvisioningMode>([
    'provider_managed',
    'external_https_link',
  ]);

export const VALID_LIVE_SESSION_KINDS = new Set<LiveSessionKind>([
  'live_class',
  'doubt_clearing',
  'mentoring',
  'workshop',
  'revision_live',
]);

export const VALID_LIVE_SESSION_STATUSES = new Set<LiveSessionStatus>([
  'scheduled',
  'live',
  'ended',
  'cancelled',
]);

export const VALID_LIVE_ACCESS_MODELS = new Set<LiveSessionAccessModel>([
  'institution_targeted',
  'entitlement_required',
  'invite_only',
  'free_open',
]);

export const VALID_LIVE_WORKSPACE_SCOPES = new Set<LiveWorkspaceScope>([
  'personal',
  'institution',
]);

export const VALID_LIVE_ATTENDANCE_STATUSES = new Set<LiveAttendanceStatus>([
  'registered',
  'joined',
  'attended',
  'absent',
  'excused',
]);

export const VALID_LIVE_ATTENDANCE_SOURCES = new Set<LiveAttendanceSource>([
  'self_join',
  'host_marked',
  'provider_webhook',
]);

export const VALID_LIVE_RECORDING_VISIBILITIES =
  new Set<LiveRecordingVisibility>([
    'session_participants_only',
    'institution_targeted',
    'entitlement_required',
    'revoked',
  ]);

export const VALID_LIVE_ATTACHMENT_KINDS = new Set<LiveSessionAttachmentKind>([
  'note',
  'resource',
  'assignment_ref',
  'practice_ref',
]);

export type LiveLearningErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'INVALID_STATE_TRANSITION'
  | 'SESSION_FULL'
  | 'LIVE_PROVIDER_NOT_CONFIGURED'
  | 'PERSISTENCE_NOT_CONFIGURED';

export class LiveLearningError extends Error {
  readonly code: LiveLearningErrorCode;

  constructor(code: LiveLearningErrorCode, message: string) {
    super(message);
    this.name = 'LiveLearningError';
    this.code = code;
  }
}

export function assertValidLiveLearningId(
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
    throw new LiveLearningError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

export function assertValidIsoTimestamp(
  value: string,
  label = 'timestamp',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) {
    throw new LiveLearningError('VALIDATION_ERROR', `Invalid ${label}.`);
  }
  return trimmed;
}

function isDisallowedNetworkHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !normalized ||
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized === '0.0.0.0' ||
    normalized === '::' ||
    normalized === '::1' ||
    normalized === '0:0:0:0:0:0:0:1' ||
    normalized === '169.254.169.254' ||
    normalized === 'metadata.google.internal' ||
    normalized.endsWith('.internal') ||
    normalized.endsWith('.local') ||
    normalized.startsWith('127.') ||
    normalized.startsWith('10.') ||
    normalized.startsWith('192.168.') ||
    normalized.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(normalized) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(normalized) ||
    /^(fc|fd)[0-9a-f]{2}:/.test(normalized) ||
    /^fe[89ab][0-9a-f]:/.test(normalized) ||
    /^::ffff:(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(
      normalized,
    )
  ) {
    return true;
  }
  return false;
}

export function assertValidSafeHttpsUrl(
  rawUrl: string,
  label = 'url',
): string {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed || trimmed.length > 2048) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `${label} must be a non-empty HTTPS URL (max 2048 characters).`,
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid URL for ${label}.`,
    );
  }

  if (parsed.protocol !== 'https:') {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `${label} must strictly use the https:// protocol.`,
    );
  }

  if (parsed.username || parsed.password) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `${label} must not embed credentials in the URL.`,
    );
  }

  if (isDisallowedNetworkHost(parsed.hostname)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `${label} cannot target localhost, loopback, private, or cloud metadata network addresses.`,
    );
  }

  return trimmed;
}

// --- Repository Port ---

export interface LiveLearningRepository {
  readonly providerName: string;
  isConfigured(): boolean;

  // Sessions
  saveSession(record: LiveSessionRecord): Promise<LiveSessionRecord>;
  getSessionById(sessionId: string): Promise<LiveSessionRecord | null>;
  listAllSessions(): Promise<LiveSessionRecord[]>;
  listSessionsByInstitution(institutionId: string): Promise<LiveSessionRecord[]>;

  // Attendance
  saveAttendance(record: LiveAttendanceRecord): Promise<LiveAttendanceRecord>;
  getAttendanceBySessionAndLearner(
    sessionId: string,
    learnerUserId: string,
  ): Promise<LiveAttendanceRecord | null>;
  listAttendanceBySession(sessionId: string): Promise<LiveAttendanceRecord[]>;

  // Recordings
  saveRecording(record: LiveRecordingRecord): Promise<LiveRecordingRecord>;
  getRecordingById(recordingId: string): Promise<LiveRecordingRecord | null>;
  listRecordingsBySession(sessionId: string): Promise<LiveRecordingRecord[]>;

  // Attachments
  saveAttachment(
    record: LiveSessionAttachmentRecord,
  ): Promise<LiveSessionAttachmentRecord>;
  listAttachmentsBySession(
    sessionId: string,
  ): Promise<LiveSessionAttachmentRecord[]>;
}
