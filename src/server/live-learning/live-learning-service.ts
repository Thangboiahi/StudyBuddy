import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { randomUUID } from 'node:crypto';
import { AuditEventLogger } from '@/server/audit/audit-service';
import type { AuditEventType } from '@/server/audit/types';
import {
  EntitlementService,
  getActiveEntitlementRepository,
} from '@/server/entitlements/entitlement-service';
import type { EntitlementRepository } from '@/server/entitlements/types';
import { getActiveInstitutionRepository } from '@/server/institutions/institution-service';
import type { InstitutionRepository } from '@/server/institutions/types';
import { FirestoreLiveLearningRepository } from './firestore-live-learning-repository';
import {
  UnconfiguredLiveProviderAdapter,
  type LiveProviderAdapter,
} from './live-provider-adapter';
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
  VALID_LIVE_WORKSPACE_SCOPES,
  assertValidIsoTimestamp,
  assertValidLiveLearningId,
  assertValidSafeHttpsUrl,
  type AddLiveSessionAttachmentInput,
  type CreateLiveSessionInput,
  type GetLiveSessionAccessViewInput,
  type GetLiveSessionAttendanceSummaryInput,
  type ListLiveSessionsForActorInput,
  type LiveAttendanceRecord,
  type LiveLearningRepository,
  type LiveProviderKind,
  type LiveRecordingRecord,
  type LiveSessionAccessView,
  type LiveSessionAttachmentRecord,
  type LiveSessionAttendanceSummary,
  type LiveSessionRecord,
  type LiveSessionStatus,
  type MarkLiveSessionAttendanceInput,
  type PublishLiveRecordingInput,
  type RecordLearnerSessionJoinInput,
  type RevokeLiveRecordingInput,
  type TransitionLiveSessionStatusInput,
} from './types';

export const defaultLiveLearningRepository: LiveLearningRepository =
  new FirestoreLiveLearningRepository();

let testingLiveLearningRepository: LiveLearningRepository | null = null;

export function getActiveLiveLearningRepository(): LiveLearningRepository {
  if (testingLiveLearningRepository) {
    return testingLiveLearningRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().liveLearning;
  }
  return defaultLiveLearningRepository;
}

export function setLiveLearningRepositoryForTesting(
  repository: LiveLearningRepository | null,
): void {
  testingLiveLearningRepository = repository;
}

export const defaultLiveProviderAdapter: LiveProviderAdapter =
  new UnconfiguredLiveProviderAdapter();

let testingLiveProviderAdapter: LiveProviderAdapter | null = null;

export function getActiveLiveProviderAdapter(): LiveProviderAdapter {
  return testingLiveProviderAdapter ?? defaultLiveProviderAdapter;
}

export function setLiveProviderAdapterForTesting(
  adapter: LiveProviderAdapter | null,
): void {
  testingLiveProviderAdapter = adapter;
}

export interface LiveLearningServiceDependencies {
  readonly repository?: LiveLearningRepository;
  readonly liveProviderAdapter?: LiveProviderAdapter;
  readonly institutionRepository?: InstitutionRepository;
  readonly entitlementRepository?: EntitlementRepository;
}

const PERSONAL_SCHEDULE_BOUNDARY_NOTE =
  'Live sessions never silently modify learners\u2019 personal Study Buddy study plans or schedules. Join URLs and recordings are strictly gated by active targeting or ADR-0009 entitlements.';

const ATTENDANCE_SUMMARY_BOUNDARY_NOTE =
  'Attendance summaries expose live-session participation metrics only. Private personal study plans, notes, bookmarks, and personal exam attempts remain strictly isolated.';

function generateEntityId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
}

function dedupeIds(
  values: readonly string[] | undefined,
  label: string,
): string[] {
  if (!values || values.length === 0) return [];
  const unique = new Set<string>();
  for (const val of values) {
    unique.add(assertValidLiveLearningId(val, label));
  }
  return Array.from(unique);
}

type LiveAuditEventType = Extract<
  AuditEventType,
  | 'live.session.created'
  | 'live.session.started'
  | 'live.session.ended'
  | 'live.session.cancelled'
  | 'live.attendance.recorded'
  | 'live.recording.published'
  | 'live.recording.revoked'
>;

async function emitLiveAuditBestEffort(input: {
  eventType: LiveAuditEventType;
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
    requestId: generateEntityId('req_live'),
    metadata: input.metadata ?? {},
  });
}

function resolveDeps(deps?: LiveLearningServiceDependencies) {
  return {
    repository: deps?.repository ?? getActiveLiveLearningRepository(),
    liveProviderAdapter:
      deps?.liveProviderAdapter ?? getActiveLiveProviderAdapter(),
    institutionRepository:
      deps?.institutionRepository ?? getActiveInstitutionRepository(),
    entitlementRepository:
      deps?.entitlementRepository ?? getActiveEntitlementRepository(),
  };
}

async function hasActiveInstitutionRole(
  institutionId: string,
  userId: string,
  allowedRoles: readonly ('institution_admin' | 'teacher' | 'student')[],
  institutionRepo: InstitutionRepository,
): Promise<boolean> {
  const membership = await institutionRepo.getMembershipByInstitutionAndUser(
    institutionId,
    userId,
  );
  if (!membership || membership.status !== 'active') {
    return false;
  }
  return allowedRoles.some((r) => membership.roles.includes(r));
}

async function resolveSessionStaffPermissions(
  session: LiveSessionRecord,
  actorUserId: string,
  institutionRepo: InstitutionRepository,
): Promise<{
  isStaff: boolean;
  canManageLifecycle: boolean;
  roleContext: string;
}> {
  const isHostOrCoHost =
    session.hostUserId === actorUserId ||
    session.coHostUserIds.includes(actorUserId);

  if (session.workspaceScope === 'institution') {
    if (!session.institutionId) {
      return { isStaff: false, canManageLifecycle: false, roleContext: 'none' };
    }
    const membership = await institutionRepo.getMembershipByInstitutionAndUser(
      session.institutionId,
      actorUserId,
    );
    if (!membership || membership.status !== 'active') {
      return { isStaff: false, canManageLifecycle: false, roleContext: 'none' };
    }
    const isAdmin = membership.roles.includes('institution_admin');
    const isTeacher = membership.roles.includes('teacher');
    const isStaff = isAdmin || isTeacher;
    const canManageLifecycle = isAdmin || (isHostOrCoHost && isTeacher);
    return {
      isStaff,
      canManageLifecycle,
      roleContext: isAdmin
        ? 'institution_admin'
        : isTeacher
          ? 'teacher'
          : 'student',
    };
  }

  if (isHostOrCoHost) {
    return {
      isStaff: true,
      canManageLifecycle: true,
      roleContext: session.hostUserId === actorUserId ? 'host' : 'co_host',
    };
  }

  return { isStaff: false, canManageLifecycle: false, roleContext: 'learner' };
}

async function resolveTargetedInstitutionLearners(
  session: LiveSessionRecord,
  institutionRepo: InstitutionRepository,
): Promise<Set<string>> {
  const targeted = new Set<string>(session.targetLearnerUserIds);
  if (session.workspaceScope !== 'institution' || !session.institutionId) {
    return targeted;
  }
  for (const cohortId of session.targetCohortIds) {
    const cohort = await institutionRepo.getCohortById(cohortId);
    if (cohort && cohort.institutionId === session.institutionId) {
      for (const studentId of cohort.studentUserIds) {
        targeted.add(studentId);
      }
    }
  }
  return targeted;
}

interface EvaluatedSessionAccess {
  readonly isStaff: boolean;
  readonly hasContentAccess: boolean;
  readonly canJoin: boolean;
  readonly accessReason: string;
}

async function evaluateSessionAccessForActor(
  session: LiveSessionRecord,
  actorUserId: string,
  deps: ReturnType<typeof resolveDeps>,
  now: Date,
): Promise<EvaluatedSessionAccess> {
  const safeActor = actorUserId.trim();
  if (!safeActor) {
    return {
      isStaff: false,
      hasContentAccess: false,
      canJoin: false,
      accessReason: 'DENIED_UNAUTHENTICATED',
    };
  }

  const staff = await resolveSessionStaffPermissions(
    session,
    safeActor,
    deps.institutionRepository,
  );

  const isJoinableStatus =
    session.status === 'scheduled' || session.status === 'live';

  if (staff.isStaff) {
    return {
      isStaff: true,
      hasContentAccess: true,
      canJoin: isJoinableStatus,
      accessReason:
        session.status === 'ended'
          ? 'SESSION_ENDED'
          : session.status === 'cancelled'
            ? 'SESSION_CANCELLED'
            : 'GRANTED_HOST_OR_STAFF',
    };
  }

  if (session.workspaceScope === 'institution') {
    if (!session.institutionId) {
      return {
        isStaff: false,
        hasContentAccess: false,
        canJoin: false,
        accessReason: 'DENIED_INVALID_INSTITUTION',
      };
    }

    const membership =
      await deps.institutionRepository.getMembershipByInstitutionAndUser(
        session.institutionId,
        safeActor,
      );
    if (!membership || membership.status !== 'active') {
      return {
        isStaff: false,
        hasContentAccess: false,
        canJoin: false,
        accessReason: 'DENIED_NOT_INSTITUTION_MEMBER',
      };
    }

    const targetedLearners = await resolveTargetedInstitutionLearners(
      session,
      deps.institutionRepository,
    );
    if (!targetedLearners.has(safeActor)) {
      return {
        isStaff: false,
        hasContentAccess: false,
        canJoin: false,
        accessReason: 'DENIED_NOT_TARGETED',
      };
    }

    // If an institutional session ALSO specifies a linked paid/entitled resource, enforce ADR-0009 too.
    if (session.linkedResourceType && session.linkedResourceId) {
      const entResult = await EntitlementService.evaluateAccess(
        {
          principalUserId: safeActor,
          resourceType: session.linkedResourceType,
          resourceId: session.linkedResourceId,
          action: 'join',
          tenantId: session.institutionId,
          resourceVisibility: 'institution_restricted',
          now,
        },
        deps.entitlementRepository,
      );
      if (!entResult.allowed) {
        return {
          isStaff: false,
          hasContentAccess: false,
          canJoin: false,
          accessReason: entResult.reasonCode,
        };
      }
    }

    return {
      isStaff: false,
      hasContentAccess: true,
      canJoin: isJoinableStatus,
      accessReason:
        session.status === 'ended'
          ? 'SESSION_ENDED'
          : session.status === 'cancelled'
            ? 'SESSION_CANCELLED'
            : 'GRANTED_INSTITUTION_TARGET',
    };
  }

  // Personal-scoped sessions
  if (session.accessModel === 'free_open') {
    return {
      isStaff: false,
      hasContentAccess: true,
      canJoin: isJoinableStatus,
      accessReason:
        session.status === 'ended'
          ? 'SESSION_ENDED'
          : session.status === 'cancelled'
            ? 'SESSION_CANCELLED'
            : 'GRANTED_FREE_OPEN',
    };
  }

  if (session.accessModel === 'invite_only') {
    if (session.targetLearnerUserIds.includes(safeActor)) {
      return {
        isStaff: false,
        hasContentAccess: true,
        canJoin: isJoinableStatus,
        accessReason:
          session.status === 'ended'
            ? 'SESSION_ENDED'
            : session.status === 'cancelled'
              ? 'SESSION_CANCELLED'
              : 'GRANTED_INVITE',
      };
    }
    const entResult = await EntitlementService.evaluateAccess(
      {
        principalUserId: safeActor,
        resourceType: session.linkedResourceType ?? 'live_session',
        resourceId: session.linkedResourceId ?? session.id,
        action: 'join',
        tenantId: null,
        resourceVisibility: 'invite_only',
        now,
      },
      deps.entitlementRepository,
    );
    if (entResult.allowed) {
      return {
        isStaff: false,
        hasContentAccess: true,
        canJoin: isJoinableStatus,
        accessReason:
          session.status === 'ended'
            ? 'SESSION_ENDED'
            : session.status === 'cancelled'
              ? 'SESSION_CANCELLED'
              : 'GRANTED_ENTITLEMENT',
      };
    }
    return {
      isStaff: false,
      hasContentAccess: false,
      canJoin: false,
      accessReason: 'DENIED_INVITE_REQUIRED',
    };
  }

  // accessModel === 'entitlement_required' (ADR-0009 dynamic evaluation — strict non-transitivity)
  const entResult = await EntitlementService.evaluateAccess(
    {
      principalUserId: safeActor,
      resourceType: session.linkedResourceType ?? 'live_session',
      resourceId: session.linkedResourceId ?? session.id,
      action: 'join',
      tenantId: session.institutionId,
      resourceVisibility: 'public_paid',
      now,
    },
    deps.entitlementRepository,
  );
  if (!entResult.allowed) {
    return {
      isStaff: false,
      hasContentAccess: false,
      canJoin: false,
      accessReason: entResult.reasonCode,
    };
  }

  return {
    isStaff: false,
    hasContentAccess: true,
    canJoin: isJoinableStatus,
    accessReason:
      session.status === 'ended'
        ? 'SESSION_ENDED'
        : session.status === 'cancelled'
          ? 'SESSION_CANCELLED'
          : 'GRANTED_ENTITLEMENT',
  };
}

function buildSanitizedAccessView(params: {
  session: LiveSessionRecord;
  access: EvaluatedSessionAccess;
  allRecordings: LiveRecordingRecord[];
  allAttachments: LiveSessionAttachmentRecord[];
  myAttendance: LiveAttendanceRecord | null;
}): LiveSessionAccessView {
  const { session, access, allRecordings, allAttachments, myAttendance } =
    params;
  const { joinUrl: rawJoinUrl, ...sessionWithoutJoinUrl } = session;

  const canExposeJoinUrl =
    access.canJoin &&
    (session.status === 'scheduled' || session.status === 'live');
  const exposedJoinUrl = canExposeJoinUrl ? rawJoinUrl : null;

  const visibleRecordings: LiveRecordingRecord[] = [];
  if (access.hasContentAccess) {
    for (const rec of allRecordings) {
      if (rec.visibility === 'revoked' || rec.revokedAt !== null) {
        continue;
      }
      if (access.isStaff) {
        visibleRecordings.push(rec);
        continue;
      }
      if (rec.visibility === 'session_participants_only') {
        const participated =
          myAttendance !== null &&
          (myAttendance.status === 'joined' ||
            myAttendance.status === 'attended' ||
            myAttendance.status === 'registered');
        if (participated) {
          visibleRecordings.push(rec);
        }
        continue;
      }
      // 'institution_targeted' and 'entitlement_required' are already verified via access.hasContentAccess
      visibleRecordings.push(rec);
    }
  }

  const visibleAttachments = access.hasContentAccess ? allAttachments : [];

  return {
    session: sessionWithoutJoinUrl,
    canJoin: canExposeJoinUrl,
    accessReason: access.accessReason,
    joinUrl: exposedJoinUrl,
    recordings: visibleRecordings,
    attachments: visibleAttachments,
    myAttendance,
    personalScheduleBoundaryNote: PERSONAL_SCHEDULE_BOUNDARY_NOTE,
  };
}

// --- Public Service Operations ---

export async function createLiveSession(
  input: CreateLiveSessionInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveSessionRecord> {
  const resolved = resolveDeps(deps);
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );

  if (!VALID_LIVE_WORKSPACE_SCOPES.has(input.workspaceScope)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid workspaceScope: "${String(input.workspaceScope)}".`,
    );
  }
  if (!VALID_LIVE_SESSION_KINDS.has(input.sessionKind)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid sessionKind: "${String(input.sessionKind)}".`,
    );
  }
  if (!VALID_LIVE_PROVISIONING_MODES.has(input.provisioningMode)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid provisioningMode: "${String(input.provisioningMode)}".`,
    );
  }
  if (!VALID_LIVE_ACCESS_MODELS.has(input.accessModel)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid accessModel: "${String(input.accessModel)}".`,
    );
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 200) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Session title is required (max 200 characters).',
    );
  }
  const description =
    typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length > 2000) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Session description cannot exceed 2000 characters.',
    );
  }
  const timezone =
    typeof input.timezone === 'string' ? input.timezone.trim() : '';
  if (!timezone || timezone.length > 100) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Session timezone is required (max 100 characters).',
    );
  }

  const scheduledStartAt = assertValidIsoTimestamp(
    input.scheduledStartAt,
    'scheduledStartAt',
  );
  const scheduledEndAt = assertValidIsoTimestamp(
    input.scheduledEndAt,
    'scheduledEndAt',
  );
  if (Date.parse(scheduledEndAt) <= Date.parse(scheduledStartAt)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'scheduledEndAt must be strictly after scheduledStartAt.',
    );
  }

  const maxParticipants =
    input.maxParticipants === undefined ? null : input.maxParticipants;
  if (
    maxParticipants !== null &&
    (!Number.isInteger(maxParticipants) || maxParticipants < 1)
  ) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'maxParticipants must be null or a positive integer.',
    );
  }

  const coHostUserIds = dedupeIds(input.coHostUserIds, 'coHostUserId').filter(
    (id) => id !== actorUserId,
  );
  const targetCohortIds = dedupeIds(input.targetCohortIds, 'targetCohortId');
  const targetLearnerUserIds = dedupeIds(
    input.targetLearnerUserIds,
    'targetLearnerUserId',
  );
  const linkedTopicIds = dedupeIds(input.linkedTopicIds, 'linkedTopicId');

  let institutionId: string | null = null;
  let cohortId: string | null = null;
  let actorRoleContext = 'host';

  if (input.workspaceScope === 'institution') {
    if (!input.institutionId) {
      throw new LiveLearningError(
        'VALIDATION_ERROR',
        'institutionId is required for institutional live sessions.',
      );
    }
    institutionId = assertValidLiveLearningId(
      input.institutionId,
      'institutionId',
    );

    const institution =
      await resolved.institutionRepository.getInstitutionById(institutionId);
    if (!institution) {
      throw new LiveLearningError(
        'NOT_FOUND',
        `Institution "${institutionId}" not found.`,
      );
    }

    const membership =
      await resolved.institutionRepository.getMembershipByInstitutionAndUser(
        institutionId,
        actorUserId,
      );
    if (
      !membership ||
      membership.status !== 'active' ||
      (!membership.roles.includes('institution_admin') &&
        !membership.roles.includes('teacher'))
    ) {
      throw new LiveLearningError(
        'FORBIDDEN',
        'Only active institution_admin or teacher members may create institutional live sessions.',
      );
    }
    actorRoleContext = membership.roles.includes('institution_admin')
      ? 'institution_admin'
      : 'teacher';

    if (input.accessModel !== 'institution_targeted') {
      throw new LiveLearningError(
        'VALIDATION_ERROR',
        'Institutional live sessions must use accessModel "institution_targeted".',
      );
    }

    if (targetCohortIds.length === 0 && targetLearnerUserIds.length === 0) {
      throw new LiveLearningError(
        'VALIDATION_ERROR',
        'Institutional live sessions require explicit selective targetCohortIds or targetLearnerUserIds (indiscriminate broadcast is forbidden).',
      );
    }

    if (input.cohortId) {
      const safeCohortId = assertValidLiveLearningId(
        input.cohortId,
        'cohortId',
      );
      const primaryCohort =
        await resolved.institutionRepository.getCohortById(safeCohortId);
      if (!primaryCohort || primaryCohort.institutionId !== institutionId) {
        throw new LiveLearningError(
          'VALIDATION_ERROR',
          `Cohort "${safeCohortId}" does not belong to institution "${institutionId}".`,
        );
      }
      cohortId = safeCohortId;
    }

    for (const cid of targetCohortIds) {
      const cohort = await resolved.institutionRepository.getCohortById(cid);
      if (!cohort || cohort.institutionId !== institutionId) {
        throw new LiveLearningError(
          'VALIDATION_ERROR',
          `Target cohort "${cid}" does not belong to institution "${institutionId}".`,
        );
      }
    }

    for (const lid of targetLearnerUserIds) {
      const learnerMembership =
        await resolved.institutionRepository.getMembershipByInstitutionAndUser(
          institutionId,
          lid,
        );
      if (!learnerMembership || learnerMembership.status !== 'active') {
        throw new LiveLearningError(
          'VALIDATION_ERROR',
          `Target learner "${lid}" is not an active member of institution "${institutionId}".`,
        );
      }
    }
  } else {
    if (input.institutionId) {
      throw new LiveLearningError(
        'VALIDATION_ERROR',
        'Personal live sessions cannot set institutionId.',
      );
    }
    if (input.accessModel === 'institution_targeted') {
      throw new LiveLearningError(
        'VALIDATION_ERROR',
        'Personal live sessions cannot use accessModel "institution_targeted".',
      );
    }
    if (targetCohortIds.length > 0 || input.cohortId) {
      throw new LiveLearningError(
        'VALIDATION_ERROR',
        'Personal live sessions cannot target institutional cohorts.',
      );
    }
  }

  const sessionId = generateEntityId('live');
  let providerKind: LiveProviderKind = 'unconfigured';
  let externalRoomId: string | null = null;
  let joinUrl: string | null = null;

  if (input.provisioningMode === 'provider_managed') {
    const provisioned = await resolved.liveProviderAdapter.provisionRoom({
      sessionId,
      title,
      scheduledStartAt,
      scheduledEndAt,
      maxParticipants,
      institutionId,
    });
    providerKind = provisioned.providerKind;
    externalRoomId = provisioned.externalRoomId;
    joinUrl = assertValidSafeHttpsUrl(provisioned.joinUrl, 'joinUrl');
  } else {
    if (!input.joinUrl) {
      throw new LiveLearningError(
        'VALIDATION_ERROR',
        'joinUrl is required when provisioningMode is "external_https_link".',
      );
    }
    joinUrl = assertValidSafeHttpsUrl(input.joinUrl, 'joinUrl');
    if (input.providerKind !== undefined) {
      if (!VALID_LIVE_PROVIDER_KINDS.has(input.providerKind)) {
        throw new LiveLearningError(
          'VALIDATION_ERROR',
          `Invalid providerKind: "${String(input.providerKind)}".`,
        );
      }
      providerKind = input.providerKind;
    }
  }

  const nowIso = (input.now ?? new Date()).toISOString();

  const record: LiveSessionRecord = {
    id: sessionId,
    schemaVersion: 1,
    workspaceScope: input.workspaceScope,
    hostUserId: actorUserId,
    coHostUserIds,
    institutionId,
    cohortId,
    title,
    description,
    sessionKind: input.sessionKind,
    status: 'scheduled',
    provisioningMode: input.provisioningMode,
    providerKind,
    externalRoomId,
    joinUrl,
    scheduledStartAt,
    scheduledEndAt,
    timezone,
    maxParticipants,
    accessModel: input.accessModel,
    linkedResourceType: input.linkedResourceType ?? null,
    linkedResourceId: input.linkedResourceId
      ? assertValidLiveLearningId(input.linkedResourceId, 'linkedResourceId')
      : null,
    targetCohortIds,
    targetLearnerUserIds,
    linkedAssignmentId: input.linkedAssignmentId
      ? assertValidLiveLearningId(
          input.linkedAssignmentId,
          'linkedAssignmentId',
        )
      : null,
    linkedStudyPlanId: input.linkedStudyPlanId
      ? assertValidLiveLearningId(input.linkedStudyPlanId, 'linkedStudyPlanId')
      : null,
    linkedTopicIds,
    startedAt: null,
    endedAt: null,
    cancelledAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await resolved.repository.saveSession(record);

  await emitLiveAuditBestEffort({
    eventType: 'live.session.created',
    actorUserId,
    actorRoleContext,
    tenantId: institutionId,
    targetResourceType: 'live_session',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'CREATED',
    metadata: {
      workspaceScope: saved.workspaceScope,
      sessionKind: saved.sessionKind,
      provisioningMode: saved.provisioningMode,
      providerKind: saved.providerKind,
      accessModel: saved.accessModel,
      targetCohortCount: saved.targetCohortIds.length,
      targetLearnerCount: saved.targetLearnerUserIds.length,
    },
  });

  return saved;
}

const ALLOWED_STATUS_TRANSITIONS: Record<
  LiveSessionStatus,
  readonly LiveSessionStatus[]
> = {
  scheduled: ['live', 'cancelled'],
  live: ['ended', 'cancelled'],
  ended: [],
  cancelled: [],
};

export async function transitionLiveSessionStatus(
  input: TransitionLiveSessionStatusInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveSessionRecord> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  const perms = await resolveSessionStaffPermissions(
    session,
    actorUserId,
    resolved.institutionRepository,
  );
  if (!perms.canManageLifecycle) {
    throw new LiveLearningError(
      'FORBIDDEN',
      'Only the host, co-host, or an active institution_admin may change live session status.',
    );
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[session.status];
  if (!allowedNext.includes(input.targetStatus)) {
    throw new LiveLearningError(
      'INVALID_STATE_TRANSITION',
      `Cannot transition live session from "${session.status}" to "${input.targetStatus}".`,
    );
  }

  if (
    (input.targetStatus === 'ended' || input.targetStatus === 'cancelled') &&
    session.provisioningMode === 'provider_managed' &&
    session.externalRoomId
  ) {
    await resolved.liveProviderAdapter.endRoom({
      sessionId: session.id,
      externalRoomId: session.externalRoomId,
    });
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const updated: LiveSessionRecord = {
    ...session,
    status: input.targetStatus,
    startedAt:
      input.targetStatus === 'live'
        ? (session.startedAt ?? nowIso)
        : session.startedAt,
    endedAt:
      input.targetStatus === 'ended' ? nowIso : session.endedAt,
    cancelledAt:
      input.targetStatus === 'cancelled' ? nowIso : session.cancelledAt,
    updatedAt: nowIso,
  };

  const saved = await resolved.repository.saveSession(updated);

  const eventType: LiveAuditEventType =
    input.targetStatus === 'live'
      ? 'live.session.started'
      : input.targetStatus === 'ended'
        ? 'live.session.ended'
        : 'live.session.cancelled';

  await emitLiveAuditBestEffort({
    eventType,
    actorUserId,
    actorRoleContext: perms.roleContext,
    tenantId: saved.institutionId,
    targetResourceType: 'live_session',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: `TRANSITIONED_${input.targetStatus.toUpperCase()}`,
    metadata: {
      previousStatus: session.status,
      newStatus: saved.status,
    },
  });

  return saved;
}

export async function getLiveSessionAccessView(
  input: GetLiveSessionAccessViewInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveSessionAccessView> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );
  const now = input.now ?? new Date();

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  const access = await evaluateSessionAccessForActor(
    session,
    actorUserId,
    resolved,
    now,
  );

  const [allRecordings, allAttachments, myAttendance] = await Promise.all([
    resolved.repository.listRecordingsBySession(session.id),
    resolved.repository.listAttachmentsBySession(session.id),
    resolved.repository.getAttendanceBySessionAndLearner(
      session.id,
      actorUserId,
    ),
  ]);

  return buildSanitizedAccessView({
    session,
    access,
    allRecordings,
    allAttachments,
    myAttendance,
  });
}

export async function listLiveSessionsForActor(
  input: ListLiveSessionsForActorInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveSessionAccessView[]> {
  const resolved = resolveDeps(deps);
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );
  const now = input.now ?? new Date();

  let candidates: LiveSessionRecord[];
  if (input.institutionId) {
    const safeInstId = assertValidLiveLearningId(
      input.institutionId,
      'institutionId',
    );
    const isMember = await hasActiveInstitutionRole(
      safeInstId,
      actorUserId,
      ['institution_admin', 'teacher', 'student'],
      resolved.institutionRepository,
    );
    if (!isMember) {
      return [];
    }
    candidates =
      await resolved.repository.listSessionsByInstitution(safeInstId);
  } else {
    candidates = await resolved.repository.listAllSessions();
  }

  if (input.status) {
    candidates = candidates.filter((s) => s.status === input.status);
  }

  const views: LiveSessionAccessView[] = [];
  for (const session of candidates) {
    const access = await evaluateSessionAccessForActor(
      session,
      actorUserId,
      resolved,
      now,
    );

    // Strictly hide cross-tenant or untargeted institutional sessions and uninvited invite_only sessions
    if (!access.hasContentAccess) {
      continue;
    }

    const [allRecordings, allAttachments, myAttendance] = await Promise.all([
      resolved.repository.listRecordingsBySession(session.id),
      resolved.repository.listAttachmentsBySession(session.id),
      resolved.repository.getAttendanceBySessionAndLearner(
        session.id,
        actorUserId,
      ),
    ]);

    views.push(
      buildSanitizedAccessView({
        session,
        access,
        allRecordings,
        allAttachments,
        myAttendance,
      }),
    );
  }

  return views;
}

export async function recordLearnerSessionJoin(
  input: RecordLearnerSessionJoinInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveAttendanceRecord> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const learnerUserId = assertValidLiveLearningId(
    input.learnerUserId,
    'learnerUserId',
  );
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  if (session.status === 'ended' || session.status === 'cancelled') {
    throw new LiveLearningError(
      'INVALID_STATE_TRANSITION',
      `Cannot join a live session with status "${session.status}".`,
    );
  }

  if (session.status === 'scheduled' && input.allowEarlyJoin !== true) {
    throw new LiveLearningError(
      'INVALID_STATE_TRANSITION',
      'Live session has not started yet.',
    );
  }

  const access = await evaluateSessionAccessForActor(
    session,
    learnerUserId,
    resolved,
    now,
  );
  if (!access.canJoin) {
    throw new LiveLearningError(
      'FORBIDDEN',
      `Learner is not authorised to join this live session (${access.accessReason}).`,
    );
  }

  const existing = await resolved.repository.getAttendanceBySessionAndLearner(
    session.id,
    learnerUserId,
  );

  if (session.maxParticipants !== null) {
    const alreadyCounted =
      existing !== null &&
      (existing.status === 'joined' || existing.status === 'attended');
    if (!alreadyCounted) {
      const allAttendance =
        await resolved.repository.listAttendanceBySession(session.id);
      const activeCount = allAttendance.filter(
        (r) => r.status === 'joined' || r.status === 'attended',
      ).length;
      if (activeCount >= session.maxParticipants) {
        throw new LiveLearningError(
          'SESSION_FULL',
          `Live session has reached its maximum capacity of ${session.maxParticipants} participants.`,
        );
      }
    }
  }

  const record: LiveAttendanceRecord = {
    id: existing?.id ?? generateEntityId('att'),
    schemaVersion: 1,
    sessionId: session.id,
    institutionId: session.institutionId,
    learnerUserId,
    status: 'joined',
    joinedAt: existing?.joinedAt ?? nowIso,
    leftAt: existing?.leftAt ?? null,
    durationSeconds: existing?.durationSeconds ?? 0,
    markedByUserId: existing?.markedByUserId ?? null,
    source: 'self_join',
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const saved = await resolved.repository.saveAttendance(record);

  await emitLiveAuditBestEffort({
    eventType: 'live.attendance.recorded',
    actorUserId: learnerUserId,
    actorRoleContext: access.isStaff ? 'staff' : 'learner',
    tenantId: session.institutionId,
    targetResourceType: 'live_session_attendance',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'SELF_JOIN',
    metadata: {
      sessionId: session.id,
      status: saved.status,
      source: saved.source,
    },
  });

  return saved;
}

export async function markLiveSessionAttendance(
  input: MarkLiveSessionAttendanceInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveAttendanceRecord> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );
  const learnerUserId = assertValidLiveLearningId(
    input.learnerUserId,
    'learnerUserId',
  );

  if (!VALID_LIVE_ATTENDANCE_STATUSES.has(input.status)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid attendance status: "${String(input.status)}".`,
    );
  }
  const source = input.source ?? 'host_marked';
  if (!VALID_LIVE_ATTENDANCE_SOURCES.has(source)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid attendance source: "${String(source)}".`,
    );
  }

  const durationSeconds = input.durationSeconds ?? 0;
  if (
    typeof durationSeconds !== 'number' ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds < 0
  ) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'durationSeconds must be a non-negative finite number.',
    );
  }

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  const perms = await resolveSessionStaffPermissions(
    session,
    actorUserId,
    resolved.institutionRepository,
  );
  if (!perms.isStaff) {
    throw new LiveLearningError(
      'FORBIDDEN',
      'Only the host, co-host, or authorised institutional staff may mark attendance.',
    );
  }

  if (input.joinedAt) {
    assertValidIsoTimestamp(input.joinedAt, 'joinedAt');
  }
  if (input.leftAt) {
    assertValidIsoTimestamp(input.leftAt, 'leftAt');
  }

  const existing = await resolved.repository.getAttendanceBySessionAndLearner(
    session.id,
    learnerUserId,
  );
  const nowIso = (input.now ?? new Date()).toISOString();

  const record: LiveAttendanceRecord = {
    id: existing?.id ?? generateEntityId('att'),
    schemaVersion: 1,
    sessionId: session.id,
    institutionId: session.institutionId,
    learnerUserId,
    status: input.status,
    joinedAt:
      input.joinedAt !== undefined
        ? input.joinedAt
        : (existing?.joinedAt ?? null),
    leftAt:
      input.leftAt !== undefined ? input.leftAt : (existing?.leftAt ?? null),
    durationSeconds: Math.round(durationSeconds),
    markedByUserId: actorUserId,
    source,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  const saved = await resolved.repository.saveAttendance(record);

  await emitLiveAuditBestEffort({
    eventType: 'live.attendance.recorded',
    actorUserId,
    actorRoleContext: perms.roleContext,
    tenantId: session.institutionId,
    targetResourceType: 'live_session_attendance',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'HOST_MARKED',
    metadata: {
      sessionId: session.id,
      status: saved.status,
      durationSeconds: saved.durationSeconds,
      source: saved.source,
    },
  });

  return saved;
}

export async function publishLiveRecording(
  input: PublishLiveRecordingInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveRecordingRecord> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 200) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Recording title is required (max 200 characters).',
    );
  }
  const recordingUrl = assertValidSafeHttpsUrl(
    input.recordingUrl,
    'recordingUrl',
  );
  if (
    !VALID_LIVE_RECORDING_VISIBILITIES.has(input.visibility) ||
    (input.visibility as string) === 'revoked'
  ) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid recording visibility for publish: "${String(input.visibility)}".`,
    );
  }

  const durationSeconds =
    input.durationSeconds === undefined ? null : input.durationSeconds;
  if (
    durationSeconds !== null &&
    (typeof durationSeconds !== 'number' ||
      !Number.isFinite(durationSeconds) ||
      durationSeconds < 0)
  ) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'durationSeconds must be null or a non-negative finite number.',
    );
  }

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  const perms = await resolveSessionStaffPermissions(
    session,
    actorUserId,
    resolved.institutionRepository,
  );
  if (!perms.isStaff) {
    throw new LiveLearningError(
      'FORBIDDEN',
      'Only the host, co-host, or authorised institutional staff may publish recordings.',
    );
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const record: LiveRecordingRecord = {
    id: generateEntityId('rec'),
    schemaVersion: 1,
    sessionId: session.id,
    institutionId: session.institutionId,
    title,
    recordingUrl,
    durationSeconds:
      durationSeconds !== null ? Math.round(durationSeconds) : null,
    visibility: input.visibility,
    publishedByUserId: actorUserId,
    publishedAt: nowIso,
    revokedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await resolved.repository.saveRecording(record);

  await emitLiveAuditBestEffort({
    eventType: 'live.recording.published',
    actorUserId,
    actorRoleContext: perms.roleContext,
    tenantId: session.institutionId,
    targetResourceType: 'live_session_recording',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'PUBLISHED',
    metadata: {
      sessionId: session.id,
      visibility: saved.visibility,
    },
  });

  return saved;
}

export async function revokeLiveRecording(
  input: RevokeLiveRecordingInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveRecordingRecord> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const recordingId = assertValidLiveLearningId(
    input.recordingId,
    'recordingId',
  );
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  const perms = await resolveSessionStaffPermissions(
    session,
    actorUserId,
    resolved.institutionRepository,
  );
  if (!perms.isStaff) {
    throw new LiveLearningError(
      'FORBIDDEN',
      'Only the host, co-host, or authorised institutional staff may revoke recordings.',
    );
  }

  const existing = await resolved.repository.getRecordingById(recordingId);
  if (!existing || existing.sessionId !== session.id) {
    throw new LiveLearningError('NOT_FOUND', 'Live recording not found.');
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const updated: LiveRecordingRecord = {
    ...existing,
    visibility: 'revoked',
    revokedAt: existing.revokedAt ?? nowIso,
    updatedAt: nowIso,
  };

  const saved = await resolved.repository.saveRecording(updated);

  await emitLiveAuditBestEffort({
    eventType: 'live.recording.revoked',
    actorUserId,
    actorRoleContext: perms.roleContext,
    tenantId: session.institutionId,
    targetResourceType: 'live_session_recording',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'REVOKED',
    metadata: {
      sessionId: session.id,
    },
  });

  return saved;
}

export async function addLiveSessionAttachment(
  input: AddLiveSessionAttachmentInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveSessionAttachmentRecord> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );

  if (!VALID_LIVE_ATTACHMENT_KINDS.has(input.kind)) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      `Invalid attachment kind: "${String(input.kind)}".`,
    );
  }
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 200) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Attachment title is required (max 200 characters).',
    );
  }

  const externalUrl = input.externalUrl
    ? assertValidSafeHttpsUrl(input.externalUrl, 'externalUrl')
    : null;
  const referenceId = input.referenceId
    ? assertValidLiveLearningId(input.referenceId, 'referenceId')
    : null;

  if (!externalUrl && !referenceId) {
    throw new LiveLearningError(
      'VALIDATION_ERROR',
      'Attachment must provide either referenceId or externalUrl.',
    );
  }

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  const perms = await resolveSessionStaffPermissions(
    session,
    actorUserId,
    resolved.institutionRepository,
  );
  if (!perms.isStaff) {
    throw new LiveLearningError(
      'FORBIDDEN',
      'Only the host, co-host, or authorised institutional staff may attach session materials.',
    );
  }

  const nowIso = (input.now ?? new Date()).toISOString();
  const record: LiveSessionAttachmentRecord = {
    id: generateEntityId('attm'),
    schemaVersion: 1,
    sessionId: session.id,
    institutionId: session.institutionId,
    kind: input.kind,
    title,
    referenceId,
    externalUrl,
    createdByUserId: actorUserId,
    createdAt: nowIso,
  };

  return resolved.repository.saveAttachment(record);
}

export async function getLiveSessionAttendanceSummary(
  input: GetLiveSessionAttendanceSummaryInput,
  deps?: LiveLearningServiceDependencies,
): Promise<LiveSessionAttendanceSummary> {
  const resolved = resolveDeps(deps);
  const sessionId = assertValidLiveLearningId(input.sessionId, 'sessionId');
  const actorUserId = assertValidLiveLearningId(
    input.actorUserId,
    'actorUserId',
  );

  const session = await resolved.repository.getSessionById(sessionId);
  if (!session) {
    throw new LiveLearningError('NOT_FOUND', 'Live session not found.');
  }

  const perms = await resolveSessionStaffPermissions(
    session,
    actorUserId,
    resolved.institutionRepository,
  );
  if (!perms.isStaff) {
    throw new LiveLearningError(
      'FORBIDDEN',
      'Only the host, co-host, or authorised institutional staff may inspect live session attendance summaries.',
    );
  }

  const records = await resolved.repository.listAttendanceBySession(session.id);
  const targetedLearners = await resolveTargetedInstitutionLearners(
    session,
    resolved.institutionRepository,
  );
  const uniqueIds = new Set<string>(targetedLearners);
  for (const r of records) {
    uniqueIds.add(r.learnerUserId);
  }

  let joinedCount = 0;
  let attendedCount = 0;
  let absentCount = 0;
  let excusedCount = 0;
  let durationSum = 0;
  let durationDenominator = 0;

  for (const r of records) {
    if (r.status === 'joined') joinedCount++;
    if (r.status === 'attended') attendedCount++;
    if (r.status === 'absent') absentCount++;
    if (r.status === 'excused') excusedCount++;
    if (r.status === 'joined' || r.status === 'attended') {
      durationSum += r.durationSeconds;
      durationDenominator++;
    }
  }

  return {
    sessionId: session.id,
    institutionId: session.institutionId,
    sessionTitle: session.title,
    status: session.status,
    targetedOrRegisteredCount: uniqueIds.size,
    joinedCount,
    attendedCount,
    absentCount,
    excusedCount,
    averageDurationSeconds:
      durationDenominator > 0
        ? Math.round(durationSum / durationDenominator)
        : 0,
    records,
    boundaryNotice: ATTENDANCE_SUMMARY_BOUNDARY_NOTE,
  };
}
