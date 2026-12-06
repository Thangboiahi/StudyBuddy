import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import {
  buildCandidateSafePreview,
  checkTestAccessWithEntitlement,
  getActiveAssessmentRepository,
} from '@/server/assessments/assessment-service';
import type {
  AssessmentRepository,
  PublishedTestSectionSnapshot,
  PublishedTestSnapshot,
} from '@/server/assessments/types';
import { AuditEventLogger } from '@/server/audit/audit-service';
import { getActiveEntitlementRepository } from '@/server/entitlements/entitlement-service';
import type { EntitlementRepository } from '@/server/entitlements/types';
import type { ImmutableQuestionSnapshot } from '@/server/question-bank/types';
import { FirestoreAttemptRepository } from './firestore-attempt-repository';
import {
  MemoryAttemptRepository,
  deepCloneAttempt,
} from './memory-attempt-repository';
import {
  ExamDeliveryRepositoryError,
  VALID_ATTEMPT_MODES,
  assertValidExamDeliveryId,
  type AttemptAnswerRecord,
  type AttemptAnswerValue,
  type AttemptListFilter,
  type AttemptMode,
  type AttemptRepository,
  type AttemptSectionRuntime,
  type AttemptWorkspaceScope,
  type CandidateAttemptView,
  type EnterWaitingLobbyInput,
  type ExamDeliveryActorContext,
  type GetPracticeImmediateFeedbackInput,
  type PracticeQuestionFeedback,
  type SaveAttemptAnswerInput,
  type ServerTimerView,
  type StartAttemptFromLobbyInput,
  type SubmitAttemptIdempotentInput,
  type SubmitAttemptResult,
  type SwitchAttemptSectionInput,
  type TestAttemptRecord,
} from './types';

export const defaultAttemptRepository: AttemptRepository =
  new FirestoreAttemptRepository();

let testingAttemptRepository: AttemptRepository | null = null;

export function getActiveAttemptRepository(): AttemptRepository {
  if (testingAttemptRepository) {
    return testingAttemptRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().examDelivery;
  }
  return defaultAttemptRepository;
}

export function setAttemptRepositoryForTesting(
  repository: AttemptRepository | null,
): void {
  testingAttemptRepository = repository;
}

function resolveActorContext(
  actorOrUserId: string | ExamDeliveryActorContext,
): ExamDeliveryActorContext {
  if (typeof actorOrUserId === 'string') {
    return {
      userId: assertValidExamDeliveryId(actorOrUserId, 'actorUserId'),
    };
  }
  return {
    userId: assertValidExamDeliveryId(actorOrUserId.userId, 'actorUserId'),
    tenantIds: actorOrUserId.tenantIds,
  };
}

function generateAttemptId(repository: AttemptRepository): string {
  if (repository instanceof MemoryAttemptRepository) {
    return repository.nextAttemptId();
  }
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  return `att-${Date.now()}-${randomSuffix}`;
}

function sanitizeAnswerValue(value: AttemptAnswerValue): AttemptAnswerValue {
  const sanitized: {
    selectedOptionIds?: string[];
    textAnswer?: string | null;
    numericAnswer?: number | null;
    orderedIds?: string[];
    matchedPairs?: Array<{ leftId: string; rightId: string }>;
    flaggedForReview?: boolean;
    bookmarked?: boolean;
  } = {};

  if (Array.isArray(value.selectedOptionIds)) {
    sanitized.selectedOptionIds = value.selectedOptionIds
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .map((id) => id.trim());
  }
  if (value.textAnswer !== undefined) {
    sanitized.textAnswer =
      typeof value.textAnswer === 'string' ? value.textAnswer : null;
  }
  if (value.numericAnswer !== undefined) {
    if (
      typeof value.numericAnswer === 'number' &&
      Number.isFinite(value.numericAnswer)
    ) {
      sanitized.numericAnswer = value.numericAnswer;
    } else if (value.numericAnswer === null) {
      sanitized.numericAnswer = null;
    } else {
      throw new ExamDeliveryRepositoryError(
        'VALIDATION_ERROR',
        'numericAnswer must be a finite number or null.',
      );
    }
  }
  if (Array.isArray(value.orderedIds)) {
    sanitized.orderedIds = value.orderedIds
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .map((id) => id.trim());
  }
  if (Array.isArray(value.matchedPairs)) {
    sanitized.matchedPairs = value.matchedPairs
      .filter(
        (pair) =>
          pair &&
          typeof pair.leftId === 'string' &&
          pair.leftId.trim().length > 0 &&
          typeof pair.rightId === 'string' &&
          pair.rightId.trim().length > 0,
      )
      .map((pair) => ({
        leftId: pair.leftId.trim(),
        rightId: pair.rightId.trim(),
      }));
  }
  if (typeof value.flaggedForReview === 'boolean') {
    sanitized.flaggedForReview = value.flaggedForReview;
  }
  if (typeof value.bookmarked === 'boolean') {
    sanitized.bookmarked = value.bookmarked;
  }

  return sanitized;
}

export function computeResultReleaseAllowed(
  attempt: TestAttemptRecord,
  snapshot: PublishedTestSnapshot,
): boolean {
  if (attempt.mode === 'practice' || attempt.mode === 'revision') {
    return true;
  }
  const isFinalized =
    attempt.status === 'submitted' ||
    attempt.status === 'auto_submitted_expired';
  return (
    isFinalized &&
    snapshot.resultReleasePolicy === 'immediate_after_submission'
  );
}

/**
 * Computes the server-authoritative timer state for an attempt at `now`.
 * Client timestamps or durations are NEVER trusted.
 */
export function computeServerTimer(
  attempt: TestAttemptRecord,
  now: Date = new Date(),
): ServerTimerView {
  const nowMs = now.getTime();
  const serverNowIso = now.toISOString();

  const lobbyEndsMs = Date.parse(attempt.lobbyCountdownEndsAt);
  const lobbyRemainingSeconds =
    attempt.status === 'waiting_lobby' && Number.isFinite(lobbyEndsMs)
      ? Math.max(0, Math.ceil((lobbyEndsMs - nowMs) / 1000))
      : 0;

  if (attempt.status === 'waiting_lobby') {
    return {
      serverNowIso,
      status: attempt.status,
      lobbyRemainingSeconds,
      overallRemainingSeconds: null,
      activeSectionRemainingSeconds: null,
      inGraceWindow: false,
      expired: false,
    };
  }

  const officialDeadlineMs = attempt.officialDeadlineAt
    ? Date.parse(attempt.officialDeadlineAt)
    : null;
  const graceDeadlineMs = attempt.graceDeadlineAt
    ? Date.parse(attempt.graceDeadlineAt)
    : officialDeadlineMs;

  if (
    attempt.status === 'submitted' ||
    attempt.status === 'auto_submitted_expired'
  ) {
    return {
      serverNowIso,
      status: attempt.status,
      lobbyRemainingSeconds: 0,
      overallRemainingSeconds: 0,
      activeSectionRemainingSeconds: null,
      inGraceWindow: false,
      expired: attempt.status === 'auto_submitted_expired',
    };
  }

  const effectiveOverallDeadlineMs = graceDeadlineMs ?? officialDeadlineMs;
  const overallRemainingSeconds =
    effectiveOverallDeadlineMs !== null &&
    Number.isFinite(effectiveOverallDeadlineMs)
      ? Math.max(0, Math.ceil((effectiveOverallDeadlineMs - nowMs) / 1000))
      : null;

  const inGraceWindow =
    officialDeadlineMs !== null &&
    graceDeadlineMs !== null &&
    graceDeadlineMs > officialDeadlineMs &&
    nowMs > officialDeadlineMs &&
    nowMs <= graceDeadlineMs;

  const expired =
    effectiveOverallDeadlineMs !== null &&
    Number.isFinite(effectiveOverallDeadlineMs) &&
    nowMs > effectiveOverallDeadlineMs;

  let activeSectionRemainingSeconds: number | null = null;
  if (attempt.activeSectionId) {
    const activeRuntime = attempt.sectionRuntimes.find(
      (sec) => sec.sectionId === attempt.activeSectionId,
    );
    if (activeRuntime?.deadlineAt) {
      const secDeadlineMs = Date.parse(activeRuntime.deadlineAt);
      if (Number.isFinite(secDeadlineMs)) {
        activeSectionRemainingSeconds = Math.max(
          0,
          Math.ceil((secDeadlineMs - nowMs) / 1000),
        );
      }
    }
  }

  return {
    serverNowIso,
    status: expired ? 'auto_submitted_expired' : attempt.status,
    lobbyRemainingSeconds: 0,
    overallRemainingSeconds,
    activeSectionRemainingSeconds,
    inGraceWindow,
    expired,
  };
}

/**
 * Checks whether an `in_progress` attempt has exceeded its server-authoritative
 * `graceDeadlineAt` (or `officialDeadlineAt` when no grace window applies) and,
 * if so, automatically transitions it to `auto_submitted_expired`, locks all sections,
 * saves it to the repository, and emits `assessment.attempt.expired`.
 */
async function reconcileAttemptExpiryIfNeeded(
  attempt: TestAttemptRecord,
  now: Date,
  repository: AttemptRepository,
): Promise<{ attempt: TestAttemptRecord; autoExpiredNow: boolean }> {
  if (attempt.status !== 'in_progress') {
    return { attempt, autoExpiredNow: false };
  }

  const effectiveDeadlineIso =
    attempt.graceDeadlineAt ?? attempt.officialDeadlineAt;
  if (!effectiveDeadlineIso) {
    return { attempt, autoExpiredNow: false };
  }

  const deadlineMs = Date.parse(effectiveDeadlineIso);
  if (!Number.isFinite(deadlineMs) || now.getTime() <= deadlineMs) {
    return { attempt, autoExpiredNow: false };
  }

  const lockedSections: AttemptSectionRuntime[] = attempt.sectionRuntimes.map(
    (sec) => ({
      ...sec,
      status: 'locked',
      lockedAt: sec.lockedAt ?? effectiveDeadlineIso,
    }),
  );

  const expiredRecord: TestAttemptRecord = {
    ...attempt,
    status: 'auto_submitted_expired',
    submittedAt: effectiveDeadlineIso,
    activeSectionId: null,
    sectionRuntimes: lockedSections,
    updatedAt: now.toISOString(),
  };

  const saved = await repository.saveAttempt(expiredRecord);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.attempt.expired',
    actorUserId: saved.ownerUserId,
    actorRoleContext: 'learner',
    tenantId: saved.tenantId,
    targetResourceType: 'test_attempt',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'ATTEMPT_AUTO_EXPIRED_DEADLINE',
    requestId: `attempt-expire-${saved.id}`,
    metadata: {
      testId: saved.testId,
      publishedSnapshotId: saved.publishedSnapshotId,
      mode: saved.mode,
      attemptNumber: saved.attemptNumber,
      graceDeadlineAt: saved.graceDeadlineAt,
    },
  });

  return { attempt: saved, autoExpiredNow: true };
}

function assertAttemptOwnerAccess(
  attempt: TestAttemptRecord | null,
  actorUserId: string,
): TestAttemptRecord {
  const safeActorId = assertValidExamDeliveryId(actorUserId, 'actorUserId');
  if (!attempt || attempt.ownerUserId !== safeActorId) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      'Attempt not found.',
    );
  }
  return attempt;
}

export async function enterWaitingLobby(
  input: EnterWaitingLobbyInput,
  repository: AttemptRepository = getActiveAttemptRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<TestAttemptRecord> {
  const safeOwnerId = assertValidExamDeliveryId(
    input.ownerUserId,
    'ownerUserId',
  );
  const safeSnapshotId = assertValidExamDeliveryId(
    input.publishedSnapshotId,
    'publishedSnapshotId',
  );
  const mode: AttemptMode = input.mode ?? 'examination';
  if (!VALID_ATTEMPT_MODES.has(mode)) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Invalid attempt mode "${String(mode)}".`,
    );
  }

  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    safeSnapshotId,
  );
  if (!snapshot) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${safeSnapshotId}" not found.`,
    );
  }

  const workspaceScope: AttemptWorkspaceScope =
    input.workspaceScope ??
    (snapshot.workspaceScope === 'institution' ? 'institution' : 'personal');
  const tenantId =
    workspaceScope === 'institution'
      ? (input.tenantId ?? snapshot.tenantId ?? null)
      : null;

  if (workspaceScope === 'institution' && !tenantId) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      'Institutional test attempt requires a tenantId.',
    );
  }

  const access = await checkTestAccessWithEntitlement(
    {
      principalUserId: safeOwnerId,
      testId: snapshot.testId,
      action: 'attempt',
      tenantId: tenantId ?? snapshot.tenantId,
      testOverride: snapshot,
      now,
    },
    assessmentRepo,
    entitlementRepo,
  );

  if (!access.allowed) {
    throw new ExamDeliveryRepositoryError(
      'FORBIDDEN',
      `Access denied (${access.reasonCode}) to attempt test "${snapshot.testId}".`,
    );
  }

  const priorAttempts = await repository.findByOwnerAndTest(
    safeOwnerId,
    snapshot.testId,
  );
  const priorExamAttempts = priorAttempts.filter(
    (candidate) => candidate.mode === 'examination',
  );

  if (
    mode === 'examination' &&
    priorExamAttempts.length >= snapshot.maxAttempts
  ) {
    throw new ExamDeliveryRepositoryError(
      'MAX_ATTEMPTS_REACHED',
      `Maximum official examination attempts (${snapshot.maxAttempts}) reached for test "${snapshot.testId}".`,
    );
  }

  const attemptNumber =
    mode === 'examination'
      ? priorExamAttempts.length + 1
      : priorAttempts.length + 1;

  const isFirstEligibleRankingAttempt =
    mode === 'examination' && priorExamAttempts.length === 0;

  const sortedSections = [...snapshot.sections].sort(
    (a, b) => a.order - b.order,
  );
  if (sortedSections.length === 0) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      'Published test snapshot has no sections.',
    );
  }

  const sectionRuntimes: AttemptSectionRuntime[] = sortedSections.map(
    (sec) => ({
      sectionId: sec.id,
      order: sec.order,
      status: 'not_started',
      startedAt: null,
      deadlineAt: null,
      lockedAt: null,
      allowRevisit: sec.allowRevisit,
      lockOnExit: sec.lockOnExit,
    }),
  );

  const countdownMs = Math.max(0, snapshot.preTestCountdownSeconds) * 1000;
  const lobbyCountdownEndsAt = new Date(
    now.getTime() + countdownMs,
  ).toISOString();

  const attemptId = input.id
    ? assertValidExamDeliveryId(input.id, 'attemptId')
    : generateAttemptId(repository);

  const record: TestAttemptRecord = {
    id: attemptId,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId: safeOwnerId,
    tenantId,
    testId: snapshot.testId,
    publishedSnapshotId: snapshot.id,
    snapshotVersionNumber: snapshot.versionNumber,
    mode,
    attemptNumber,
    isFirstEligibleRankingAttempt,
    status: 'waiting_lobby',
    waitingLobbyEnteredAt: nowIso,
    lobbyCountdownEndsAt,
    startedAt: null,
    officialDeadlineAt: null,
    graceDeadlineAt: null,
    submittedAt: null,
    activeSectionId: null,
    sectionRuntimes,
    answersByQuestionSnapshotId: {},
    submissionIdempotencyKey: null,
    clientDisconnectEvents: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const created = await repository.createAttempt(record);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.attempt.lobby_entered',
    actorUserId: created.ownerUserId,
    actorRoleContext: 'learner',
    tenantId: created.tenantId,
    targetResourceType: 'test_attempt',
    targetResourceId: created.id,
    outcome: 'success',
    reasonCode: 'ATTEMPT_LOBBY_ENTERED',
    requestId: `attempt-lobby-${created.id}`,
    metadata: {
      testId: created.testId,
      publishedSnapshotId: created.publishedSnapshotId,
      snapshotVersionNumber: created.snapshotVersionNumber,
      mode: created.mode,
      attemptNumber: created.attemptNumber,
      isFirstEligibleRankingAttempt: created.isFirstEligibleRankingAttempt,
    },
  });

  return created;
}

export async function startAttemptFromLobby(
  inputOrAttemptId: StartAttemptFromLobbyInput | string,
  actorOrRepository?: string | ExamDeliveryActorContext | AttemptRepository,
  nowOrAssessmentRepo?: Date | AssessmentRepository,
  repositoryArg?: AttemptRepository,
  assessmentRepoArg?: AssessmentRepository,
): Promise<TestAttemptRecord> {
  let attemptId: string;
  let actorUserId: string;
  let now: Date;
  let repository: AttemptRepository = getActiveAttemptRepository();
  let assessmentRepo: AssessmentRepository = getActiveAssessmentRepository();

  if (typeof inputOrAttemptId === 'string') {
    attemptId = inputOrAttemptId;
    if (
      typeof actorOrRepository === 'string' ||
      (actorOrRepository && 'userId' in actorOrRepository)
    ) {
      actorUserId = resolveActorContext(actorOrRepository).userId;
    } else {
      throw new ExamDeliveryRepositoryError(
        'VALIDATION_ERROR',
        'actorUserId is required.',
      );
    }
    now = nowOrAssessmentRepo instanceof Date ? nowOrAssessmentRepo : new Date();
    if (repositoryArg) repository = repositoryArg;
    if (assessmentRepoArg) assessmentRepo = assessmentRepoArg;
  } else {
    attemptId = inputOrAttemptId.attemptId;
    actorUserId = inputOrAttemptId.actorUserId;
    now = inputOrAttemptId.now ?? new Date();
    if (
      typeof actorOrRepository === 'object' &&
      actorOrRepository !== null &&
      'providerName' in actorOrRepository
    ) {
      repository = actorOrRepository;
    }
    if (
      typeof nowOrAssessmentRepo === 'object' &&
      nowOrAssessmentRepo !== null &&
      'providerName' in nowOrAssessmentRepo
    ) {
      assessmentRepo = nowOrAssessmentRepo;
    }
  }

  const safeAttemptId = assertValidExamDeliveryId(attemptId, 'attemptId');
  const existing = assertAttemptOwnerAccess(
    await repository.getAttemptById(safeAttemptId),
    actorUserId,
  );

  if (existing.status === 'in_progress') {
    const reconciled = await reconcileAttemptExpiryIfNeeded(
      existing,
      now,
      repository,
    );
    if (reconciled.attempt.status === 'auto_submitted_expired') {
      throw new ExamDeliveryRepositoryError(
        'ATTEMPT_EXPIRED',
        'Attempt has expired past the server-authoritative deadline.',
      );
    }
    return reconciled.attempt;
  }

  if (
    existing.status === 'submitted' ||
    existing.status === 'auto_submitted_expired'
  ) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Cannot start attempt "${safeAttemptId}" because it is already ${existing.status}.`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    existing.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${existing.publishedSnapshotId}" not found.`,
    );
  }

  const lobbyEndsMs = Date.parse(existing.lobbyCountdownEndsAt);
  if (
    snapshot.preTestCountdownSeconds > 0 &&
    Number.isFinite(lobbyEndsMs) &&
    now.getTime() < lobbyEndsMs
  ) {
    throw new ExamDeliveryRepositoryError(
      'LOBBY_COUNTDOWN_ACTIVE',
      'Waiting lobby countdown has not completed yet.',
    );
  }

  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const officialDeadlineMs =
    nowMs + snapshot.overallDurationMinutes * 60 * 1000;
  const officialDeadlineAt = new Date(officialDeadlineMs).toISOString();

  const graceWindowMinutes =
    snapshot.lateEntryPolicy === 'grace_window'
      ? Math.max(0, snapshot.graceWindowMinutes)
      : 0;
  const graceDeadlineAt = new Date(
    officialDeadlineMs + graceWindowMinutes * 60 * 1000,
  ).toISOString();

  const sortedSections = [...snapshot.sections].sort(
    (a, b) => a.order - b.order,
  );
  const firstSection = sortedSections[0];
  if (!firstSection) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      'Published snapshot contains no sections.',
    );
  }

  const usesSectionalTimers =
    snapshot.timingMode === 'sectional' || snapshot.timingMode === 'combined';

  const updatedSectionRuntimes: AttemptSectionRuntime[] =
    existing.sectionRuntimes.map((sec, idx) => {
      if (idx !== 0 && sec.sectionId !== firstSection.id) {
        return sec;
      }
      const sectionSpec = sortedSections.find((s) => s.id === sec.sectionId);
      const sectionDeadlineAt =
        usesSectionalTimers &&
        sectionSpec?.timeLimitMinutes &&
        sectionSpec.timeLimitMinutes > 0
          ? new Date(
              nowMs + sectionSpec.timeLimitMinutes * 60 * 1000,
            ).toISOString()
          : null;

      return {
        ...sec,
        status: 'active',
        startedAt: nowIso,
        deadlineAt: sectionDeadlineAt,
        lockedAt: null,
      };
    });

  const startedAttempt: TestAttemptRecord = {
    ...existing,
    status: 'in_progress',
    startedAt: nowIso,
    officialDeadlineAt,
    graceDeadlineAt,
    activeSectionId: firstSection.id,
    sectionRuntimes: updatedSectionRuntimes,
    updatedAt: nowIso,
  };

  const saved = await repository.saveAttempt(startedAttempt);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.attempt.started',
    actorUserId: saved.ownerUserId,
    actorRoleContext: 'learner',
    tenantId: saved.tenantId,
    targetResourceType: 'test_attempt',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'ATTEMPT_STARTED_FROM_LOBBY',
    requestId: `attempt-start-${saved.id}`,
    metadata: {
      testId: saved.testId,
      publishedSnapshotId: saved.publishedSnapshotId,
      mode: saved.mode,
      attemptNumber: saved.attemptNumber,
      officialDeadlineAt: saved.officialDeadlineAt,
      graceDeadlineAt: saved.graceDeadlineAt,
      activeSectionId: saved.activeSectionId,
    },
  });

  return saved;
}

export interface GetCandidateAttemptViewInput {
  readonly attemptId: string;
  readonly actorUserId: string;
  readonly now?: Date;
}

export async function getCandidateAttemptView(
  inputOrAttemptId: GetCandidateAttemptViewInput | string,
  actorOrRepository?: string | ExamDeliveryActorContext | AttemptRepository,
  nowOrAssessmentRepo?: Date | AssessmentRepository,
  repositoryArg?: AttemptRepository,
  assessmentRepoArg?: AssessmentRepository,
): Promise<CandidateAttemptView> {
  let attemptId: string;
  let actorUserId: string;
  let now: Date;
  let repository: AttemptRepository = getActiveAttemptRepository();
  let assessmentRepo: AssessmentRepository = getActiveAssessmentRepository();

  if (typeof inputOrAttemptId === 'string') {
    attemptId = inputOrAttemptId;
    if (
      typeof actorOrRepository === 'string' ||
      (actorOrRepository && 'userId' in actorOrRepository)
    ) {
      actorUserId = resolveActorContext(actorOrRepository).userId;
    } else {
      throw new ExamDeliveryRepositoryError(
        'VALIDATION_ERROR',
        'actorUserId is required.',
      );
    }
    now = nowOrAssessmentRepo instanceof Date ? nowOrAssessmentRepo : new Date();
    if (repositoryArg) repository = repositoryArg;
    if (assessmentRepoArg) assessmentRepo = assessmentRepoArg;
  } else {
    attemptId = inputOrAttemptId.attemptId;
    actorUserId = inputOrAttemptId.actorUserId;
    now = inputOrAttemptId.now ?? new Date();
    if (
      typeof actorOrRepository === 'object' &&
      actorOrRepository !== null &&
      'providerName' in actorOrRepository
    ) {
      repository = actorOrRepository;
    }
    if (
      typeof nowOrAssessmentRepo === 'object' &&
      nowOrAssessmentRepo !== null &&
      'providerName' in nowOrAssessmentRepo
    ) {
      assessmentRepo = nowOrAssessmentRepo;
    }
  }

  const safeAttemptId = assertValidExamDeliveryId(attemptId, 'attemptId');
  const existing = assertAttemptOwnerAccess(
    await repository.getAttemptById(safeAttemptId),
    actorUserId,
  );

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    existing.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${existing.publishedSnapshotId}" not found.`,
    );
  }

  const { attempt } = await reconcileAttemptExpiryIfNeeded(
    existing,
    now,
    repository,
  );

  const candidatePreview = buildCandidateSafePreview(snapshot);
  const timer = computeServerTimer(attempt, now);
  const resultReleaseAllowed = computeResultReleaseAllowed(attempt, snapshot);

  return {
    attempt,
    timer,
    candidatePreview,
    answersByQuestionSnapshotId: deepCloneAttempt(
      attempt.answersByQuestionSnapshotId,
    ),
    resultReleaseAllowed,
  };
}

function findQuestionAndSectionInSnapshot(
  snapshot: PublishedTestSnapshot,
  questionSnapshotId: string,
): {
  section: PublishedTestSectionSnapshot;
  question: ImmutableQuestionSnapshot;
} | null {
  for (const section of snapshot.sections) {
    for (const item of section.questions) {
      if (item.snapshot.snapshotId === questionSnapshotId) {
        return { section, question: item.snapshot };
      }
    }
  }
  return null;
}

export async function saveAttemptAnswer(
  input: SaveAttemptAnswerInput,
  repository: AttemptRepository = getActiveAttemptRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<TestAttemptRecord> {
  const safeAttemptId = assertValidExamDeliveryId(input.attemptId, 'attemptId');
  const safeQuestionSnapshotId = assertValidExamDeliveryId(
    input.questionSnapshotId,
    'questionSnapshotId',
  );
  const safeSectionId = assertValidExamDeliveryId(input.sectionId, 'sectionId');
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();

  const existing = assertAttemptOwnerAccess(
    await repository.getAttemptById(safeAttemptId),
    input.actorUserId,
  );

  const { attempt } = await reconcileAttemptExpiryIfNeeded(
    existing,
    now,
    repository,
  );

  if (attempt.status === 'auto_submitted_expired') {
    throw new ExamDeliveryRepositoryError(
      'ATTEMPT_EXPIRED',
      'Attempt has expired past the server-authoritative deadline.',
    );
  }

  if (attempt.status !== 'in_progress') {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Cannot save answer when attempt status is "${attempt.status}".`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    attempt.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${attempt.publishedSnapshotId}" not found.`,
    );
  }

  const located = findQuestionAndSectionInSnapshot(
    snapshot,
    safeQuestionSnapshotId,
  );
  if (!located) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Question snapshot "${safeQuestionSnapshotId}" does not exist in published snapshot "${snapshot.id}".`,
    );
  }

  if (located.section.id !== safeSectionId) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Question snapshot "${safeQuestionSnapshotId}" belongs to section "${located.section.id}", not "${safeSectionId}".`,
    );
  }

  const sectionRuntime = attempt.sectionRuntimes.find(
    (sec) => sec.sectionId === safeSectionId,
  );
  if (!sectionRuntime) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Section "${safeSectionId}" not found in attempt.`,
    );
  }

  if (sectionRuntime.deadlineAt) {
    const secDeadlineMs = Date.parse(sectionRuntime.deadlineAt);
    if (Number.isFinite(secDeadlineMs) && now.getTime() > secDeadlineMs) {
      const updatedRuntimes: AttemptSectionRuntime[] =
        attempt.sectionRuntimes.map((sec) =>
          sec.sectionId === safeSectionId
            ? {
                ...sec,
                status: 'locked',
                lockedAt: sec.lockedAt ?? sectionRuntime.deadlineAt,
              }
            : sec,
        );
      await repository.saveAttempt({
        ...attempt,
        sectionRuntimes: updatedRuntimes,
        updatedAt: nowIso,
      });
      throw new ExamDeliveryRepositoryError(
        'SECTION_LOCKED',
        `Section "${safeSectionId}" time limit has expired and the section is locked.`,
      );
    }
  }

  if (sectionRuntime.status === 'locked') {
    throw new ExamDeliveryRepositoryError(
      'SECTION_LOCKED',
      `Section "${safeSectionId}" is locked and cannot accept answer updates.`,
    );
  }

  if (attempt.activeSectionId !== safeSectionId) {
    throw new ExamDeliveryRepositoryError(
      'SECTION_LOCKED',
      `Section "${safeSectionId}" is not the active section.`,
    );
  }

  const sanitizedValue = sanitizeAnswerValue(input.value);
  const priorAnswer =
    attempt.answersByQuestionSnapshotId[safeQuestionSnapshotId];
  const answerRecord: AttemptAnswerRecord = {
    questionSnapshotId: safeQuestionSnapshotId,
    sectionId: safeSectionId,
    value: sanitizedValue,
    savedAt: nowIso,
    saveRevision: (priorAnswer?.saveRevision ?? 0) + 1,
  };

  const nextAnswers: Record<string, AttemptAnswerRecord> = {
    ...attempt.answersByQuestionSnapshotId,
    [safeQuestionSnapshotId]: answerRecord,
  };

  const updatedAttempt: TestAttemptRecord = {
    ...attempt,
    answersByQuestionSnapshotId: nextAnswers,
    clientDisconnectEvents:
      attempt.clientDisconnectEvents +
      (input.clientDisconnectedSinceLastSave ? 1 : 0),
    updatedAt: nowIso,
  };

  return repository.saveAttempt(updatedAttempt);
}

export async function switchAttemptSection(
  input: SwitchAttemptSectionInput,
  repository: AttemptRepository = getActiveAttemptRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<TestAttemptRecord> {
  const safeAttemptId = assertValidExamDeliveryId(input.attemptId, 'attemptId');
  const safeTargetSectionId = assertValidExamDeliveryId(
    input.targetSectionId,
    'targetSectionId',
  );
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const existing = assertAttemptOwnerAccess(
    await repository.getAttemptById(safeAttemptId),
    input.actorUserId,
  );

  const { attempt } = await reconcileAttemptExpiryIfNeeded(
    existing,
    now,
    repository,
  );

  if (attempt.status === 'auto_submitted_expired') {
    throw new ExamDeliveryRepositoryError(
      'ATTEMPT_EXPIRED',
      'Attempt has expired past the server-authoritative deadline.',
    );
  }

  if (attempt.status !== 'in_progress') {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Cannot switch sections when attempt status is "${attempt.status}".`,
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    attempt.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${attempt.publishedSnapshotId}" not found.`,
    );
  }

  const targetSectionSpec = snapshot.sections.find(
    (sec) => sec.id === safeTargetSectionId,
  );
  const targetRuntime = attempt.sectionRuntimes.find(
    (sec) => sec.sectionId === safeTargetSectionId,
  );

  if (!targetSectionSpec || !targetRuntime) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Target section "${safeTargetSectionId}" does not exist in attempt.`,
    );
  }

  if (attempt.activeSectionId === safeTargetSectionId) {
    if (targetRuntime.deadlineAt) {
      const deadlineMs = Date.parse(targetRuntime.deadlineAt);
      if (Number.isFinite(deadlineMs) && nowMs > deadlineMs) {
        const updatedRuntimes: AttemptSectionRuntime[] =
          attempt.sectionRuntimes.map((sec) =>
            sec.sectionId === safeTargetSectionId
              ? {
                  ...sec,
                  status: 'locked',
                  lockedAt: sec.lockedAt ?? targetRuntime.deadlineAt,
                }
              : sec,
          );
        await repository.saveAttempt({
          ...attempt,
          sectionRuntimes: updatedRuntimes,
          updatedAt: nowIso,
        });
        throw new ExamDeliveryRepositoryError(
          'SECTION_LOCKED',
          `Section "${safeTargetSectionId}" timer has expired.`,
        );
      }
    }
    return attempt;
  }

  // Check if target section is already locked, disallowed for revisit, or expired
  if (targetRuntime.status === 'locked') {
    throw new ExamDeliveryRepositoryError(
      'SECTION_LOCKED',
      `Section "${safeTargetSectionId}" is locked and cannot be revisited.`,
    );
  }

  if (targetRuntime.startedAt !== null && !targetRuntime.allowRevisit) {
    throw new ExamDeliveryRepositoryError(
      'SECTION_LOCKED',
      `Section "${safeTargetSectionId}" does not allow revisiting.`,
    );
  }

  if (targetRuntime.deadlineAt) {
    const targetDeadlineMs = Date.parse(targetRuntime.deadlineAt);
    if (Number.isFinite(targetDeadlineMs) && nowMs > targetDeadlineMs) {
      throw new ExamDeliveryRepositoryError(
        'SECTION_LOCKED',
        `Section "${safeTargetSectionId}" sectional timer has already expired.`,
      );
    }
  }

  const usesSectionalTimers =
    snapshot.timingMode === 'sectional' || snapshot.timingMode === 'combined';

  const updatedRuntimes: AttemptSectionRuntime[] = attempt.sectionRuntimes.map(
    (sec) => {
      if (sec.sectionId === attempt.activeSectionId) {
        const currentExpired =
          sec.deadlineAt !== null &&
          Number.isFinite(Date.parse(sec.deadlineAt)) &&
          nowMs > Date.parse(sec.deadlineAt);

        if (currentExpired) {
          return {
            ...sec,
            status: 'locked',
            lockedAt: sec.lockedAt ?? sec.deadlineAt,
          };
        }

        if (sec.lockOnExit || !sec.allowRevisit) {
          return {
            ...sec,
            status: 'locked',
            lockedAt: sec.lockedAt ?? nowIso,
          };
        }

        return {
          ...sec,
          status: 'not_started',
        };
      }

      if (sec.sectionId === safeTargetSectionId) {
        const nextDeadlineAt =
          sec.deadlineAt ??
          (usesSectionalTimers &&
          targetSectionSpec.timeLimitMinutes &&
          targetSectionSpec.timeLimitMinutes > 0
            ? new Date(
                nowMs + targetSectionSpec.timeLimitMinutes * 60 * 1000,
              ).toISOString()
            : null);

        return {
          ...sec,
          status: 'active',
          startedAt: sec.startedAt ?? nowIso,
          deadlineAt: nextDeadlineAt,
        };
      }

      return sec;
    },
  );

  const updatedAttempt: TestAttemptRecord = {
    ...attempt,
    activeSectionId: safeTargetSectionId,
    sectionRuntimes: updatedRuntimes,
    updatedAt: nowIso,
  };

  return repository.saveAttempt(updatedAttempt);
}

export async function submitAttemptIdempotent(
  input: SubmitAttemptIdempotentInput,
  repository: AttemptRepository = getActiveAttemptRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<SubmitAttemptResult> {
  const safeAttemptId = assertValidExamDeliveryId(input.attemptId, 'attemptId');
  const safeActorId = assertValidExamDeliveryId(
    input.actorUserId,
    'actorUserId',
  );
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const normalizedIdempotencyKey =
    typeof input.idempotencyKey === 'string' &&
    input.idempotencyKey.trim().length > 0
      ? input.idempotencyKey.trim()
      : null;

  if (normalizedIdempotencyKey) {
    const byKey = await repository.findByOwnerAndIdempotencyKey(
      safeActorId,
      normalizedIdempotencyKey,
    );
    if (byKey && byKey.id === safeAttemptId) {
      const snapshot = await assessmentRepo.getPublishedSnapshotById(
        byKey.publishedSnapshotId,
      );
      if (!snapshot) {
        throw new ExamDeliveryRepositoryError(
          'NOT_FOUND',
          `Published test snapshot "${byKey.publishedSnapshotId}" not found.`,
        );
      }
      return {
        attempt: byKey,
        timer: computeServerTimer(byKey, now),
        alreadySubmitted: true,
        resultReleaseAllowed: computeResultReleaseAllowed(byKey, snapshot),
      };
    }
  }

  const existing = assertAttemptOwnerAccess(
    await repository.getAttemptById(safeAttemptId),
    safeActorId,
  );

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    existing.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${existing.publishedSnapshotId}" not found.`,
    );
  }

  if (
    existing.status === 'submitted' ||
    existing.status === 'auto_submitted_expired'
  ) {
    return {
      attempt: existing,
      timer: computeServerTimer(existing, now),
      alreadySubmitted: true,
      resultReleaseAllowed: computeResultReleaseAllowed(existing, snapshot),
    };
  }

  const { attempt, autoExpiredNow } = await reconcileAttemptExpiryIfNeeded(
    existing,
    now,
    repository,
  );

  if (autoExpiredNow || attempt.status === 'auto_submitted_expired') {
    return {
      attempt,
      timer: computeServerTimer(attempt, now),
      alreadySubmitted: true,
      resultReleaseAllowed: computeResultReleaseAllowed(attempt, snapshot),
    };
  }

  if (attempt.status === 'waiting_lobby') {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      'Cannot submit an attempt while it is still in the waiting lobby.',
    );
  }

  const lockedSections: AttemptSectionRuntime[] = attempt.sectionRuntimes.map(
    (sec) => ({
      ...sec,
      status: 'locked',
      lockedAt: sec.lockedAt ?? nowIso,
    }),
  );

  const submittedAttempt: TestAttemptRecord = {
    ...attempt,
    status: 'submitted',
    submittedAt: nowIso,
    activeSectionId: null,
    sectionRuntimes: lockedSections,
    submissionIdempotencyKey:
      normalizedIdempotencyKey ?? attempt.submissionIdempotencyKey,
    updatedAt: nowIso,
  };

  const saved = await repository.saveAttempt(submittedAttempt);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'assessment.attempt.submitted',
    actorUserId: saved.ownerUserId,
    actorRoleContext: 'learner',
    tenantId: saved.tenantId,
    targetResourceType: 'test_attempt',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'ATTEMPT_SUBMITTED',
    requestId: `attempt-submit-${saved.id}`,
    metadata: {
      testId: saved.testId,
      publishedSnapshotId: saved.publishedSnapshotId,
      mode: saved.mode,
      attemptNumber: saved.attemptNumber,
      isFirstEligibleRankingAttempt: saved.isFirstEligibleRankingAttempt,
      answeredQuestionCount: Object.keys(saved.answersByQuestionSnapshotId)
        .length,
    },
  });

  return {
    attempt: saved,
    timer: computeServerTimer(saved, now),
    alreadySubmitted: false,
    resultReleaseAllowed: computeResultReleaseAllowed(saved, snapshot),
  };
}

export async function listAttemptsForUser(
  ownerUserId: string,
  filter?: Omit<AttemptListFilter, 'ownerUserId'>,
  repository: AttemptRepository = getActiveAttemptRepository(),
): Promise<TestAttemptRecord[]> {
  const safeOwnerId = assertValidExamDeliveryId(ownerUserId, 'ownerUserId');
  return repository.listAttempts({
    ...filter,
    ownerUserId: safeOwnerId,
  });
}

function evaluatePracticeCorrectness(
  question: ImmutableQuestionSnapshot,
  answerRecord: AttemptAnswerRecord | undefined,
): { isCorrect: boolean | null; acceptedAnswers: string[] } {
  const correctOptions = question.options.filter((opt) => opt.isCorrect);
  const acceptedAnswers: string[] = [];

  for (const opt of correctOptions) {
    acceptedAnswers.push(`${opt.label}: ${opt.text}`);
  }
  if (
    question.answerKeySummary &&
    question.answerKeySummary.trim().length > 0 &&
    !acceptedAnswers.includes(question.answerKeySummary.trim())
  ) {
    acceptedAnswers.push(question.answerKeySummary.trim());
  }

  // Descriptive or rubric-evaluated items without objective options must never fabricate a boolean score
  const isDescriptiveOrRubricOnly =
    question.questionType === 'short_answer' ||
    question.questionType === 'long_answer' ||
    question.questionType === 'essay' ||
    question.questionType === 'derivation' ||
    (question.evaluationMethod !== 'deterministic_auto' &&
      correctOptions.length === 0);

  if (isDescriptiveOrRubricOnly) {
    return {
      isCorrect: null,
      acceptedAnswers,
    };
  }

  if (!answerRecord) {
    return {
      isCorrect: null,
      acceptedAnswers,
    };
  }

  if (correctOptions.length > 0) {
    const selectedIds = answerRecord.value.selectedOptionIds ?? [];
    if (selectedIds.length === 0) {
      return { isCorrect: null, acceptedAnswers };
    }
    const correctIdSet = new Set(correctOptions.map((opt) => opt.id));
    const isExactMatch =
      selectedIds.length === correctIdSet.size &&
      selectedIds.every((id) => correctIdSet.has(id));
    return {
      isCorrect: isExactMatch,
      acceptedAnswers,
    };
  }

  if (
    question.questionType === 'numerical' &&
    typeof answerRecord.value.numericAnswer === 'number' &&
    question.answerKeySummary
  ) {
    const parsedNumber = Number.parseFloat(question.answerKeySummary);
    if (Number.isFinite(parsedNumber)) {
      const isMatch =
        Math.abs(answerRecord.value.numericAnswer - parsedNumber) <= 1e-6;
      return {
        isCorrect: isMatch,
        acceptedAnswers,
      };
    }
  }

  return {
    isCorrect: null,
    acceptedAnswers,
  };
}

/**
 * Returns immediate per-question feedback ONLY when `attempt.mode === "practice"`
 * or `attempt.mode === "revision"`.
 * Strictly forbidden during `examination` mode attempts.
 */
export async function getPracticeImmediateFeedback(
  input: GetPracticeImmediateFeedbackInput,
  repository: AttemptRepository = getActiveAttemptRepository(),
  assessmentRepo: AssessmentRepository = getActiveAssessmentRepository(),
): Promise<PracticeQuestionFeedback> {
  const safeAttemptId = assertValidExamDeliveryId(input.attemptId, 'attemptId');
  const safeQuestionSnapshotId = assertValidExamDeliveryId(
    input.questionSnapshotId,
    'questionSnapshotId',
  );

  const attempt = assertAttemptOwnerAccess(
    await repository.getAttemptById(safeAttemptId),
    input.actorUserId,
  );

  if (attempt.mode === 'examination') {
    throw new ExamDeliveryRepositoryError(
      'FORBIDDEN',
      'Immediate question feedback is not permitted in examination mode.',
    );
  }

  const snapshot = await assessmentRepo.getPublishedSnapshotById(
    attempt.publishedSnapshotId,
  );
  if (!snapshot) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Published test snapshot "${attempt.publishedSnapshotId}" not found.`,
    );
  }

  const located = findQuestionAndSectionInSnapshot(
    snapshot,
    safeQuestionSnapshotId,
  );
  if (!located) {
    throw new ExamDeliveryRepositoryError(
      'NOT_FOUND',
      `Question snapshot "${safeQuestionSnapshotId}" not found in published snapshot "${snapshot.id}".`,
    );
  }

  const savedAnswer =
    attempt.answersByQuestionSnapshotId[safeQuestionSnapshotId];
  const { isCorrect, acceptedAnswers } = evaluatePracticeCorrectness(
    located.question,
    savedAnswer,
  );

  const explanationParts: string[] = [];
  if (
    located.question.explanationRichText &&
    located.question.explanationRichText.trim().length > 0
  ) {
    explanationParts.push(located.question.explanationRichText.trim());
  }
  if (
    located.question.rubricText &&
    located.question.rubricText.trim().length > 0
  ) {
    explanationParts.push(`Rubric: ${located.question.rubricText.trim()}`);
  }

  return {
    questionSnapshotId: located.question.snapshotId,
    isCorrect,
    acceptedAnswers,
    explanation:
      explanationParts.join('\n\n') ||
      'Review the explanation and reference material for this question.',
    sourceAttribution: located.question.sourceAttribution,
  };
}

export const ExamDeliveryService = {
  computeServerTimer,
  computeResultReleaseAllowed,
  enterWaitingLobby,
  startAttemptFromLobby,
  getCandidateAttemptView,
  saveAttemptAnswer,
  switchAttemptSection,
  submitAttemptIdempotent,
  listAttemptsForUser,
  getPracticeImmediateFeedback,
} as const;
