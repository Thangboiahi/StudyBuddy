import type {
  ClientImmutableQuestionSnapshot,
  ClientQuestionBankRecord,
  ClientQuestionDifficulty,
  ClientQuestionEvaluationMethod,
  ClientQuestionMediaAttachment,
  ClientQuestionRecord,
  ClientQuestionTypeKind,
} from './questionBankClientTypes';

export type {
  ClientImmutableQuestionSnapshot,
  ClientQuestionBankRecord,
  ClientQuestionDifficulty,
  ClientQuestionEvaluationMethod,
  ClientQuestionMediaAttachment,
  ClientQuestionRecord,
  ClientQuestionTypeKind,
};

export type ClientTestScope = 'personal' | 'institution' | 'public';

export type ClientTestVisibility =
  | 'public_discoverable'
  | 'private'
  | 'invite_only'
  | 'unlisted'
  | 'institution_restricted';

export type ClientTestMonetizationKind =
  | 'free'
  | 'paid'
  | 'subscription'
  | 'institution_included';

export type ClientTestStatus = 'draft' | 'published' | 'archived';

export type ClientTestTimingMode = 'overall' | 'sectional' | 'combined';

export type ClientTestEvaluationMode =
  | 'deterministic_auto'
  | 'ai_assisted_rubric'
  | 'manual_teacher'
  | 'hybrid';

export type ClientResultReleasePolicy =
  | 'immediate_after_submission'
  | 'scheduled_release'
  | 'manual_after_review';

export type ClientRankingVisibility =
  | 'public'
  | 'private'
  | 'anonymous'
  | 'friends_only'
  | 'disabled';

export type ClientLateEntryPolicy =
  | 'disallow'
  | 'allow_without_extension'
  | 'grace_window';

export const CLIENT_TEST_SCOPE_LABELS: Readonly<
  Record<ClientTestScope, string>
> = {
  personal: 'Personal Test',
  institution: 'Institutional Test',
  public: 'Public Series Test',
};

export const CLIENT_TEST_VISIBILITY_LABELS: Readonly<
  Record<ClientTestVisibility, string>
> = {
  public_discoverable: 'Public Discoverable',
  private: 'Private',
  invite_only: 'Invite Only',
  unlisted: 'Unlisted Link',
  institution_restricted: 'Institution Restricted',
};

export const CLIENT_TEST_MONETIZATION_LABELS: Readonly<
  Record<ClientTestMonetizationKind, string>
> = {
  free: 'Free Access',
  paid: 'Paid Purchase',
  subscription: 'Subscription Required',
  institution_included: 'Institution Included',
};

export const CLIENT_TEST_STATUS_LABELS: Readonly<
  Record<ClientTestStatus, string>
> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
};

export const CLIENT_TEST_TIMING_MODE_LABELS: Readonly<
  Record<ClientTestTimingMode, string>
> = {
  overall: 'Overall Test Timer Only',
  sectional: 'Sectional Timers Only',
  combined: 'Combined (Overall + Sectional)',
};

export const CLIENT_TEST_EVALUATION_MODE_LABELS: Readonly<
  Record<ClientTestEvaluationMode, string>
> = {
  deterministic_auto: 'Deterministic Auto-Grading',
  ai_assisted_rubric: 'AI-Assisted Rubric',
  manual_teacher: 'Manual Teacher Grading',
  hybrid: 'Hybrid (Auto + Manual/AI Review)',
};

export const CLIENT_RESULT_RELEASE_POLICY_LABELS: Readonly<
  Record<ClientResultReleasePolicy, string>
> = {
  immediate_after_submission: 'Immediate After Submission',
  scheduled_release: 'Scheduled Release Window',
  manual_after_review: 'Manual Release After Review',
};

export const CLIENT_RANKING_VISIBILITY_LABELS: Readonly<
  Record<ClientRankingVisibility, string>
> = {
  public: 'Public Leaderboard',
  private: 'Private (Candidate Only)',
  anonymous: 'Anonymous Rank Handles',
  friends_only: 'Friends & Study Groups Only',
  disabled: 'Rankings Disabled',
};

export const CLIENT_LATE_ENTRY_POLICY_LABELS: Readonly<
  Record<ClientLateEntryPolicy, string>
> = {
  disallow: 'Disallow Late Entry',
  allow_without_extension: 'Allow Late Entry (No Extra Time)',
  grace_window: 'Allow Within Grace Window',
};

export interface ClientTestSectionQuestionRef {
  readonly bankId: string;
  readonly questionId: string;
  readonly mandatory: boolean;
  readonly marksOverride?: number | null;
  readonly negativeMarksOverride?: number | null;
}

export interface ClientTestSectionConfig {
  readonly id: string;
  readonly title: string;
  readonly instructions: string;
  readonly order: number;
  readonly questionRefs: ClientTestSectionQuestionRef[];
  readonly timeLimitMinutes: number | null;
  readonly marksPerQuestionDefault: number;
  readonly negativeMarksDefault: number;
  readonly shuffleQuestions: boolean;
  readonly shuffleOptions: boolean;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
}

export interface ClientTestDefinitionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: ClientTestScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly title: string;
  readonly description: string;
  readonly categoryTag: string;
  readonly subjectTag: string;
  readonly language: string;
  readonly instructions: string;
  readonly waitingLobbyMessage: string;
  readonly preTestCountdownSeconds: number;
  readonly timingMode: ClientTestTimingMode;
  readonly overallDurationMinutes: number;
  readonly availabilityStartAt: string | null;
  readonly availabilityEndAt: string | null;
  readonly timezone: string;
  readonly registrationDeadlineAt: string | null;
  readonly lateEntryPolicy: ClientLateEntryPolicy;
  readonly graceWindowMinutes: number;
  readonly maxAttempts: number;
  readonly officialRankingFirstAttemptOnly: boolean;
  readonly visibility: ClientTestVisibility;
  readonly monetizationKind: ClientTestMonetizationKind;
  readonly evaluationMode: ClientTestEvaluationMode;
  readonly resultReleasePolicy: ClientResultReleasePolicy;
  readonly rankingVisibility: ClientRankingVisibility;
  readonly status: ClientTestStatus;
  readonly currentVersionNumber: number;
  readonly latestPublishedSnapshotId: string | null;
  readonly sections: ClientTestSectionConfig[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ClientPublishedTestSectionSnapshot {
  readonly id: string;
  readonly title: string;
  readonly instructions: string;
  readonly order: number;
  readonly timeLimitMinutes: number | null;
  readonly shuffleQuestions: boolean;
  readonly shuffleOptions: boolean;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
  readonly questions: ReadonlyArray<{
    readonly mandatory: boolean;
    readonly snapshot: ClientImmutableQuestionSnapshot;
  }>;
}

export interface ClientPublishedTestSnapshot {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly testId: string;
  readonly versionNumber: number;
  readonly publishedAt: string;
  readonly publishedByUserId: string;
  readonly workspaceScope: ClientTestScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly title: string;
  readonly description: string;
  readonly instructions: string;
  readonly waitingLobbyMessage: string;
  readonly preTestCountdownSeconds: number;
  readonly timingMode: ClientTestTimingMode;
  readonly overallDurationMinutes: number;
  readonly lateEntryPolicy: ClientLateEntryPolicy;
  readonly graceWindowMinutes: number;
  readonly maxAttempts: number;
  readonly officialRankingFirstAttemptOnly: boolean;
  readonly visibility: ClientTestVisibility;
  readonly monetizationKind: ClientTestMonetizationKind;
  readonly evaluationMode: ClientTestEvaluationMode;
  readonly resultReleasePolicy: ClientResultReleasePolicy;
  readonly rankingVisibility: ClientRankingVisibility;
  readonly totalMarks: number;
  readonly totalQuestions: number;
  readonly sections: readonly ClientPublishedTestSectionSnapshot[];
}

export type ClientPublishedTestVersion = ClientPublishedTestSnapshot;


export interface ClientCandidateSafeOptionPreview {
  readonly id: string;
  readonly label: string;
  readonly text: string;
  readonly matchTarget?: string | null;
  readonly orderIndex?: number | null;
  readonly mediaRefs?: string[];
}

export interface ClientCandidateSafeQuestionPreview {
  readonly snapshotId: string;
  readonly sourceQuestionId: string;
  readonly sourceVersionNumber: number;
  readonly bankId: string;
  readonly questionType: ClientQuestionTypeKind;
  readonly stemRichText: string;
  readonly passageText: string | null;
  readonly mediaAttachments: readonly ClientQuestionMediaAttachment[];
  readonly options: readonly ClientCandidateSafeOptionPreview[];
  readonly marks: number;
  readonly negativeMarks: number;
  readonly difficulty: ClientQuestionDifficulty;
  readonly evaluationMethod: ClientQuestionEvaluationMethod;
  readonly mandatory: boolean;
}

export interface ClientCandidateSafeSectionPreview {
  readonly id: string;
  readonly title: string;
  readonly instructions: string;
  readonly order: number;
  readonly timeLimitMinutes: number | null;
  readonly shuffleQuestions: boolean;
  readonly shuffleOptions: boolean;
  readonly allowRevisit: boolean;
  readonly lockOnExit: boolean;
  readonly questions: readonly ClientCandidateSafeQuestionPreview[];
}

export interface ClientCandidateSafeTestPreview {
  readonly snapshotId: string;
  readonly testId: string;
  readonly versionNumber: number;
  readonly publishedAt: string;
  readonly title: string;
  readonly description: string;
  readonly instructions: string;
  readonly waitingLobbyMessage: string;
  readonly preTestCountdownSeconds: number;
  readonly timingMode: ClientTestTimingMode;
  readonly overallDurationMinutes: number;
  readonly lateEntryPolicy: ClientLateEntryPolicy;
  readonly graceWindowMinutes: number;
  readonly maxAttempts: number;
  readonly officialRankingFirstAttemptOnly: boolean;
  readonly evaluationMode: ClientTestEvaluationMode;
  readonly resultReleasePolicy: ClientResultReleasePolicy;
  readonly rankingVisibility: ClientRankingVisibility;
  readonly totalMarks: number;
  readonly totalQuestions: number;
  readonly sections: readonly ClientCandidateSafeSectionPreview[];
}
