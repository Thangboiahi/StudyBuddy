import 'server-only';
import type { CandidateSafeTestPreview } from '@/server/assessments/types';

export type AttemptMode = 'examination' | 'practice' | 'revision';

export type AttemptStatus =
  | 'waiting_lobby'
  | 'in_progress'
  | 'submitted'
  | 'auto_submitted_expired';

export type AttemptWorkspaceScope = 'personal' | 'institution';

export type AttemptSectionRuntimeStatus = 'not_started' | 'active' | 'locked';

export const VALID_ATTEMPT_MODES = new Set<AttemptMode>([
  'examination',
  'practice',
  'revision',
]);

export const VALID_ATTEMPT_STATUSES = new Set<AttemptStatus>([
  'waiting_lobby',
  'in_progress',
  'submitted',
  'auto_submitted_expired',
]);

export const VALID_ATTEMPT_WORKSPACE_SCOPES = new Set<AttemptWorkspaceScope>([
  'personal',
  'institution',
]);

export const VALID_ATTEMPT_SECTION_STATUSES =
  new Set<AttemptSectionRuntimeStatus>(['not_started', 'active', 'locked']);

export interface AttemptAnswerValue {
  readonly selectedOptionIds?: string[];
  readonly textAnswer?: string | null;
  readonly numericAnswer?: number | null;
  readonly orderedIds?: string[];
  readonly matchedPairs?: Array<{ leftId: string; rightId: string }>;
  readonly flaggedForReview?: boolean;
  readonly bookmarked?: boolean;
}

export interface AttemptAnswerRecord {
  readonly questionSnapshotId: string;
  readonly sectionId: string;
  readonly value: AttemptAnswerValue;
  readonly savedAt: string;
  readonly saveRevision: number;
}

export interface AttemptSectionRuntime {
  readonly sectionId: string;
  readonly order: number;
  readonly status: AttemptSectionRuntimeStatus;
  readonly startedAt: string | null;
  readonly deadlineAt: string | null;
  readonly lockedAt: string | null;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
}

export interface TestAttemptRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: AttemptWorkspaceScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: AttemptMode;
  readonly attemptNumber: number;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly status: AttemptStatus;
  readonly waitingLobbyEnteredAt: string;
  readonly lobbyCountdownEndsAt: string;
  readonly startedAt: string | null;
  readonly officialDeadlineAt: string | null;
  readonly graceDeadlineAt: string | null;
  readonly submittedAt: string | null;
  readonly activeSectionId: string | null;
  readonly sectionRuntimes: AttemptSectionRuntime[];
  readonly answersByQuestionSnapshotId: Record<string, AttemptAnswerRecord>;
  readonly submissionIdempotencyKey: string | null;
  readonly clientDisconnectEvents: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ServerTimerView {
  readonly serverNowIso: string;
  readonly status: AttemptStatus;
  readonly lobbyRemainingSeconds: number;
  readonly overallRemainingSeconds: number | null;
  readonly activeSectionRemainingSeconds: number | null;
  readonly inGraceWindow: boolean;
  readonly expired: boolean;
}

/**
 * Per-question immediate feedback returned ONLY when `mode === "practice"` or `mode === "revision"`.
 * NEVER returned during active or unreleased `examination` attempts.
 */
export interface PracticeQuestionFeedback {
  readonly questionSnapshotId: string;
  readonly isCorrect: boolean | null;
  readonly acceptedAnswers: string[];
  readonly explanation: string;
  readonly sourceAttribution?: string;
}

/**
 * Candidate-safe projection combining attempt metadata, server-authoritative timer view,
 * candidate-safe test preview (stripped of answer keys/rubrics), saved answers,
 * and result release eligibility.
 */
export interface CandidateAttemptView {
  readonly attempt: TestAttemptRecord;
  readonly timer: ServerTimerView;
  readonly candidatePreview: CandidateSafeTestPreview;
  readonly answersByQuestionSnapshotId: Record<string, AttemptAnswerRecord>;
  readonly resultReleaseAllowed: boolean;
}

export interface SubmitAttemptResult {
  readonly attempt: TestAttemptRecord;
  readonly timer: ServerTimerView;
  readonly alreadySubmitted: boolean;
  readonly resultReleaseAllowed: boolean;
}

export type ExamDeliveryErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'MAX_ATTEMPTS_REACHED'
  | 'LOBBY_COUNTDOWN_ACTIVE'
  | 'ATTEMPT_EXPIRED'
  | 'SECTION_LOCKED'
  | 'EXAM_DELIVERY_STORAGE_ERROR';

export class ExamDeliveryRepositoryError extends Error {
  constructor(
    public readonly code: ExamDeliveryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ExamDeliveryRepositoryError';
  }
}

export function assertValidExamDeliveryId(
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
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

export interface ExamDeliveryActorContext {
  readonly userId: string;
  readonly tenantIds?: readonly string[];
}

export interface EnterWaitingLobbyInput {
  readonly id?: string;
  readonly publishedSnapshotId: string;
  readonly ownerUserId: string;
  readonly workspaceScope?: AttemptWorkspaceScope;
  readonly tenantId?: string | null;
  readonly mode?: AttemptMode;
  readonly now?: Date;
}

export interface StartAttemptFromLobbyInput {
  readonly attemptId: string;
  readonly actorUserId: string;
  readonly now?: Date;
}

export interface SaveAttemptAnswerInput {
  readonly attemptId: string;
  readonly actorUserId: string;
  readonly sectionId: string;
  readonly questionSnapshotId: string;
  readonly value: AttemptAnswerValue;
  readonly clientDisconnectedSinceLastSave?: boolean;
  readonly now?: Date;
}

export interface SwitchAttemptSectionInput {
  readonly attemptId: string;
  readonly actorUserId: string;
  readonly targetSectionId: string;
  readonly now?: Date;
}

export interface SubmitAttemptIdempotentInput {
  readonly attemptId: string;
  readonly actorUserId: string;
  readonly idempotencyKey?: string | null;
  readonly now?: Date;
}

export interface GetPracticeImmediateFeedbackInput {
  readonly attemptId: string;
  readonly actorUserId: string;
  readonly questionSnapshotId: string;
  readonly now?: Date;
}

export interface AttemptListFilter {
  readonly ownerUserId?: string;
  readonly testId?: string;
  readonly publishedSnapshotId?: string;
  readonly mode?: AttemptMode;
  readonly status?: AttemptStatus;
  readonly tenantId?: string | null;
}

export interface AttemptRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createAttempt(record: TestAttemptRecord): Promise<TestAttemptRecord>;
  getAttemptById(attemptId: string): Promise<TestAttemptRecord | null>;
  saveAttempt(record: TestAttemptRecord): Promise<TestAttemptRecord>;
  listAttempts(filter?: AttemptListFilter): Promise<TestAttemptRecord[]>;
  findByOwnerAndTest(
    ownerUserId: string,
    testId: string,
  ): Promise<TestAttemptRecord[]>;
  findByOwnerAndIdempotencyKey(
    ownerUserId: string,
    submissionIdempotencyKey: string,
  ): Promise<TestAttemptRecord | null>;
}
