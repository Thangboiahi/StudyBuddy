import 'server-only';
import {
  LiveLearningError,
  VALID_LIVE_ACCESS_MODELS,
  VALID_LIVE_ATTACHMENT_KINDS,
  VALID_LIVE_ATTENDANCE_SOURCES,
  VALID_LIVE_ATTENDANCE_STATUSES,
  VALID_LIVE_PROVIDER_KINDS,
  VALID_LIVE_PROVISIONING_MODES,
  VALID_LIVE_RECORDING_VISIBILITIES,
  VALID_LIVE_SESSION_KINDS,
  VALID_LIVE_SESSION_STATUSES,
  VALID_LIVE_WORKSPACE_SCOPES,
  assertValidIsoTimestamp,
  assertValidLiveLearningId,
  assertValidSafeHttpsUrl,
  type LiveAttendanceRecord,
  type LiveLearningRepository,
  type LiveRecordingRecord,
  type LiveSessionAttachmentRecord,
  type LiveSessionRecord,
} from './types';

export function deepCloneLive<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function validateLiveSessionRecord(record: LiveSessionRecord): void {
  assertValidLiveLearningId(record.id, 'sessionId');
  assertValidLiveLearningId(record.hostUserId, 'hostUserId');
  if (record.schemaVersion !== 1) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'LiveSessionRecord schemaVersion must be 1.',
    );
  }
  if (!VALID_LIVE_WORKSPACE_SCOPES.has(record.workspaceScope)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid workspaceScope: "${String(record.workspaceScope)}".`,
    );
  }
  if (!VALID_LIVE_SESSION_KINDS.has(record.sessionKind)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid sessionKind: "${String(record.sessionKind)}".`,
    );
  }
  if (!VALID_LIVE_SESSION_STATUSES.has(record.status)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid session status: "${String(record.status)}".`,
    );
  }
  if (!VALID_LIVE_PROVISIONING_MODES.has(record.provisioningMode)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid provisioningMode: "${String(record.provisioningMode)}".`,
    );
  }
  if (!VALID_LIVE_PROVIDER_KINDS.has(record.providerKind)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid providerKind: "${String(record.providerKind)}".`,
    );
  }
  if (!VALID_LIVE_ACCESS_MODELS.has(record.accessModel)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid accessModel: "${String(record.accessModel)}".`,
    );
  }
  if (!record.title.trim()) {
    throw new LiveLearningError('VALIDATION_ERROR', 'Session title is required.');
  }
  if (!record.timezone.trim()) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Session timezone is required.',
    );
  }
  assertValidIsoTimestamp(record.scheduledStartAt, 'scheduledStartAt');
  assertValidIsoTimestamp(record.scheduledEndAt, 'scheduledEndAt');
  if (Date.parse(record.scheduledEndAt) <= Date.parse(record.scheduledStartAt)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'scheduledEndAt must be strictly after scheduledStartAt.',
    );
  }
  if (record.joinUrl !== null) {
    assertValidSafeHttpsUrl(record.joinUrl, 'joinUrl');
  }
}

export function validateLiveAttendanceRecord(
  record: LiveAttendanceRecord,
): void {
  assertValidLiveLearningId(record.id, 'attendanceId');
  assertValidLiveLearningId(record.sessionId, 'sessionId');
  assertValidLiveLearningId(record.learnerUserId, 'learnerUserId');
  if (!VALID_LIVE_ATTENDANCE_STATUSES.has(record.status)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid attendance status: "${String(record.status)}".`,
    );
  }
  if (!VALID_LIVE_ATTENDANCE_SOURCES.has(record.source)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid attendance source: "${String(record.source)}".`,
    );
  }
  if (
    typeof record.durationSeconds !== 'number' ||
    !Number.isFinite(record.durationSeconds) ||
    record.durationSeconds < 0
  ) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'durationSeconds must be a non-negative number.',
    );
  }
}

export function validateLiveRecordingRecord(record: LiveRecordingRecord): void {
  assertValidLiveLearningId(record.id, 'recordingId');
  assertValidLiveLearningId(record.sessionId, 'sessionId');
  assertValidLiveLearningId(record.publishedByUserId, 'publishedByUserId');
  if (!record.title.trim()) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Recording title is required.',
    );
  }
  assertValidSafeHttpsUrl(record.recordingUrl, 'recordingUrl');
  if (!VALID_LIVE_RECORDING_VISIBILITIES.has(record.visibility)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid recording visibility: "${String(record.visibility)}".`,
    );
  }
}

export function validateLiveAttachmentRecord(
  record: LiveSessionAttachmentRecord,
): void {
  assertValidLiveLearningId(record.id, 'attachmentId');
  assertValidLiveLearningId(record.sessionId, 'sessionId');
  assertValidLiveLearningId(record.createdByUserId, 'createdByUserId');
  if (!VALID_LIVE_ATTACHMENT_KINDS.has(record.kind)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid attachment kind: "${String(record.kind)}".`,
    );
  }
  if (!record.title.trim()) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Attachment title is required.',
    );
  }
  if (record.externalUrl !== null) {
    assertValidSafeHttpsUrl(record.externalUrl, 'externalUrl');
  }
}

export class MemoryLiveLearningRepository implements LiveLearningRepository {
  readonly providerName = 'memory';

  private readonly sessions = new Map<string, LiveSessionRecord>();
  private readonly attendance = new Map<string, LiveAttendanceRecord>();
  private readonly attendanceBySessionLearner = new Map<string, string>();
  private readonly recordings = new Map<string, LiveRecordingRecord>();
  private readonly attachments = new Map<string, LiveSessionAttachmentRecord>();

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.sessions.clear();
    this.attendance.clear();
    this.attendanceBySessionLearner.clear();
    this.recordings.clear();
    this.attachments.clear();
  }

  async saveSession(record: LiveSessionRecord): Promise<LiveSessionRecord> {
    validateLiveSessionRecord(record);
    const cloned = deepCloneLive(record);
    this.sessions.set(cloned.id, cloned);
    return deepCloneLive(cloned);
  }

  async getSessionById(sessionId: string): Promise<LiveSessionRecord | null> {
    const safeId = assertValidLiveLearningId(sessionId, 'sessionId');
    const found = this.sessions.get(safeId);
    return found ? deepCloneLive(found) : null;
  }

  async listAllSessions(): Promise<LiveSessionRecord[]> {
    return Array.from(this.sessions.values())
      .map((s) => deepCloneLive(s))
      .sort((a, b) => a.scheduledStartAt.localeCompare(b.scheduledStartAt));
  }

  async listSessionsByInstitution(
    institutionId: string,
  ): Promise<LiveSessionRecord[]> {
    const safeInstId = assertValidLiveLearningId(
      institutionId,
      'institutionId',
    );
    return Array.from(this.sessions.values())
      .filter((s) => s.institutionId === safeInstId)
      .map((s) => deepCloneLive(s))
      .sort((a, b) => a.scheduledStartAt.localeCompare(b.scheduledStartAt));
  }

  async saveAttendance(
    record: LiveAttendanceRecord,
  ): Promise<LiveAttendanceRecord> {
    validateLiveAttendanceRecord(record);
    const compositeKey = `${record.sessionId}::${record.learnerUserId}`;
    const existingId = this.attendanceBySessionLearner.get(compositeKey);
    if (existingId && existingId !== record.id) {
      throw new LiveLearningError(
        'CONFLICT',
        `Attendance record already exists for session "${record.sessionId}" and learner "${record.learnerUserId}".`,
      );
    }
    const cloned = deepCloneLive(record);
    this.attendance.set(cloned.id, cloned);
    this.attendanceBySessionLearner.set(compositeKey, cloned.id);
    return deepCloneLive(cloned);
  }

  async getAttendanceBySessionAndLearner(
    sessionId: string,
    learnerUserId: string,
  ): Promise<LiveAttendanceRecord | null> {
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    const safeLearnerId = assertValidLiveLearningId(
      learnerUserId,
      'learnerUserId',
    );
    const id = this.attendanceBySessionLearner.get(
      `${safeSessionId}::${safeLearnerId}`,
    );
    if (!id) return null;
    const found = this.attendance.get(id);
    return found ? deepCloneLive(found) : null;
  }

  async listAttendanceBySession(
    sessionId: string,
  ): Promise<LiveAttendanceRecord[]> {
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    return Array.from(this.attendance.values())
      .filter((a) => a.sessionId === safeSessionId)
      .map((a) => deepCloneLive(a))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveRecording(
    record: LiveRecordingRecord,
  ): Promise<LiveRecordingRecord> {
    validateLiveRecordingRecord(record);
    const cloned = deepCloneLive(record);
    this.recordings.set(cloned.id, cloned);
    return deepCloneLive(cloned);
  }

  async getRecordingById(
    recordingId: string,
  ): Promise<LiveRecordingRecord | null> {
    const safeId = assertValidLiveLearningId(recordingId, 'recordingId');
    const found = this.recordings.get(safeId);
    return found ? deepCloneLive(found) : null;
  }

  async listRecordingsBySession(
    sessionId: string,
  ): Promise<LiveRecordingRecord[]> {
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    return Array.from(this.recordings.values())
      .filter((r) => r.sessionId === safeSessionId)
      .map((r) => deepCloneLive(r))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }

  async saveAttachment(
    record: LiveSessionAttachmentRecord,
  ): Promise<LiveSessionAttachmentRecord> {
    validateLiveAttachmentRecord(record);
    const cloned = deepCloneLive(record);
    this.attachments.set(cloned.id, cloned);
    return deepCloneLive(cloned);
  }

  async listAttachmentsBySession(
    sessionId: string,
  ): Promise<LiveSessionAttachmentRecord[]> {
    const safeSessionId = assertValidLiveLearningId(sessionId, 'sessionId');
    return Array.from(this.attachments.values())
      .filter((a) => a.sessionId === safeSessionId)
      .map((a) => deepCloneLive(a))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
}
