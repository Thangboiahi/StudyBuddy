import type {
  ClientCandidateSafeOptionPreview,
  ClientCandidateSafeQuestionPreview,
  ClientCandidateSafeSectionPreview,
  ClientCandidateSafeTestPreview,
  ClientResultReleasePolicy,
  ClientTestMonetizationKind,
  ClientTestScope,
  ClientTestTimingMode,
  ClientTestVisibility,
} from './testBuilderClientTypes';

export type {
  ClientCandidateSafeOptionPreview,
  ClientCandidateSafeQuestionPreview,
  ClientCandidateSafeSectionPreview,
  ClientCandidateSafeTestPreview,
  ClientResultReleasePolicy,
  ClientTestMonetizationKind,
  ClientTestScope,
  ClientTestTimingMode,
  ClientTestVisibility,
};

export type ClientAttemptMode = 'examination' | 'practice' | 'revision';

export type ClientAttemptStatus =
  | 'waiting_lobby'
  | 'in_progress'
  | 'submitted'
  | 'auto_submitted_expired';

export type ClientAttemptWorkspaceScope = 'personal' | 'institution';

export type ClientAttemptSectionRuntimeStatus =
  | 'not_started'
  | 'active'
  | 'locked';

export const CLIENT_ATTEMPT_MODE_LABELS: Readonly<
  Record<ClientAttemptMode, string>
> = {
  examination: 'Examination Mode (Official Timed)',
  practice: 'Practice Mode (Immediate Feedback)',
  revision: 'Revision Mode (Guided Study)',
};

export const CLIENT_ATTEMPT_STATUS_LABELS: Readonly<
  Record<ClientAttemptStatus, string>
> = {
  waiting_lobby: 'Waiting Lobby',
  in_progress: 'In Progress',
  submitted: 'Submitted',
  auto_submitted_expired: 'Auto-Submitted (Expired)',
};

export const CLIENT_SECTION_RUNTIME_STATUS_LABELS: Readonly<
  Record<ClientAttemptSectionRuntimeStatus, string>
> = {
  not_started: 'Not Started',
  active: 'Active Section',
  locked: 'Locked',
};

export interface ClientAttemptAnswerValue {
  readonly selectedOptionIds?: string[];
  readonly textAnswer?: string | null;
  readonly numericAnswer?: number | null;
  readonly orderedIds?: string[];
  readonly matchedPairs?: Array<{ leftId: string; rightId: string }>;
  readonly flaggedForReview?: boolean;
  readonly bookmarked?: boolean;
}

export interface ClientAttemptAnswerRecord {
  readonly questionSnapshotId: string;
  readonly sectionId: string;
  readonly value: ClientAttemptAnswerValue;
  readonly savedAt: string;
  readonly saveRevision: number;
}

export interface ClientAttemptSectionRuntime {
  readonly sectionId: string;
  readonly order: number;
  readonly status: ClientAttemptSectionRuntimeStatus;
  readonly startedAt: string | null;
  readonly deadlineAt: string | null;
  readonly lockedAt: string | null;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
}

export interface ClientTestAttemptRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: ClientAttemptWorkspaceScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly testId: string;
  readonly publishedSnapshotId: string;
  readonly snapshotVersionNumber: number;
  readonly mode: ClientAttemptMode;
  readonly attemptNumber: number;
  readonly isFirstEligibleRankingAttempt: boolean;
  readonly status: ClientAttemptStatus;
  readonly waitingLobbyEnteredAt: string;
  readonly lobbyCountdownEndsAt: string;
  readonly startedAt: string | null;
  readonly officialDeadlineAt: string | null;
  readonly graceDeadlineAt: string | null;
  readonly submittedAt: string | null;
  readonly activeSectionId: string | null;
  readonly sectionRuntimes: readonly ClientAttemptSectionRuntime[];
  readonly answersByQuestionSnapshotId: Readonly<
    Record<string, ClientAttemptAnswerRecord>
  >;
  readonly submissionIdempotencyKey: string | null;
  readonly clientDisconnectEvents: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ClientServerTimerView {
  readonly serverNowIso: string;
  readonly status: ClientAttemptStatus;
  readonly lobbyRemainingSeconds: number;
  readonly overallRemainingSeconds: number | null;
  readonly activeSectionRemainingSeconds: number | null;
  readonly inGraceWindow: boolean;
  readonly expired: boolean;
}

export interface ClientPracticeQuestionFeedback {
  readonly questionSnapshotId: string;
  readonly isCorrect: boolean | null;
  readonly acceptedAnswers: readonly string[];
  readonly explanation: string;
  readonly sourceAttribution?: string;
}

export interface ClientCandidateAttemptView {
  readonly attempt: ClientTestAttemptRecord;
  readonly timer: ClientServerTimerView;
  readonly candidatePreview: ClientCandidateSafeTestPreview;
  readonly answersByQuestionSnapshotId: Readonly<
    Record<string, ClientAttemptAnswerRecord>
  >;
  readonly resultReleaseAllowed: boolean;
}

export interface ClientAccessiblePublishedTestSummary {
  readonly snapshotId: string;
  readonly testId: string;
  readonly versionNumber: number;
  readonly publishedAt: string;
  readonly workspaceScope: ClientTestScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly visibility: ClientTestVisibility;
  readonly monetizationKind: ClientTestMonetizationKind;
  readonly candidatePreview: ClientCandidateSafeTestPreview;
}
