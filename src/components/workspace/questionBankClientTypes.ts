export type ClientQuestionTypeKind =
  | 'single_choice_mcq'
  | 'multiple_choice_mcq'
  | 'true_false'
  | 'fill_in_blank'
  | 'numerical'
  | 'match_the_following'
  | 'assertion_reason'
  | 'ordering'
  | 'short_answer'
  | 'long_answer'
  | 'essay'
  | 'derivation'
  | 'case_study'
  | 'passage_based'
  | 'media_question';

export type ClientQuestionDifficulty =
  | 'easy'
  | 'medium'
  | 'hard'
  | 'olympiad_advanced';

export type ClientQuestionEvaluationMethod =
  | 'deterministic_auto'
  | 'ai_assisted_rubric'
  | 'manual_teacher'
  | 'hybrid';

export type ClientQuestionBankScope =
  | 'personal'
  | 'institution'
  | 'community'
  | 'verified';

export type ClientQuestionVerificationStatus =
  | 'draft'
  | 'imported_unverified'
  | 'user_reviewed'
  | 'community_reviewed'
  | 'officially_verified';

export type ClientResourceVisibility =
  | 'private'
  | 'public_free'
  | 'public_paid'
  | 'unlisted'
  | 'invite_only'
  | 'institution_restricted';

export type ClientQuestionCategory =
  | 'objective'
  | 'descriptive'
  | 'case_study'
  | 'media';

export interface ClientQuestionTypeOption {
  readonly kind: ClientQuestionTypeKind;
  readonly label: string;
  readonly category: ClientQuestionCategory;
  readonly supportsOptions: boolean;
  readonly supportsRubric: boolean;
  readonly supportsMediaAttachments: boolean;
  readonly supportsPassageContext: boolean;
  readonly defaultEvaluationMethod: ClientQuestionEvaluationMethod;
}

export const CLIENT_QUESTION_TYPE_OPTIONS: readonly ClientQuestionTypeOption[] = [
  {
    kind: 'single_choice_mcq',
    label: 'Single-Choice MCQ',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'multiple_choice_mcq',
    label: 'Multiple-Choice MCQ',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'true_false',
    label: 'True / False',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'fill_in_blank',
    label: 'Fill in the Blank',
    category: 'objective',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'numerical',
    label: 'Numerical Answer',
    category: 'objective',
    supportsOptions: false,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'match_the_following',
    label: 'Match the Following',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'assertion_reason',
    label: 'Assertion & Reason',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'ordering',
    label: 'Ordering / Sequencing',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'short_answer',
    label: 'Short Descriptive Answer',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'ai_assisted_rubric',
  },
  {
    kind: 'long_answer',
    label: 'Long Descriptive Answer',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'ai_assisted_rubric',
  },
  {
    kind: 'essay',
    label: 'Essay',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'manual_teacher',
  },
  {
    kind: 'derivation',
    label: 'Mathematical / Scientific Derivation',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'manual_teacher',
  },
  {
    kind: 'case_study',
    label: 'Case Study Question',
    category: 'case_study',
    supportsOptions: true,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: true,
    defaultEvaluationMethod: 'hybrid',
  },
  {
    kind: 'passage_based',
    label: 'Passage-Based Question',
    category: 'case_study',
    supportsOptions: true,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: true,
    defaultEvaluationMethod: 'deterministic_auto',
  },
  {
    kind: 'media_question',
    label: 'Image / Diagram / Audio / Video Question',
    category: 'media',
    supportsOptions: true,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'hybrid',
  },
];

export const CLIENT_BANK_SCOPE_LABELS: Readonly<
  Record<ClientQuestionBankScope, string>
> = {
  personal: 'Personal Bank',
  institution: 'Institutional Bank',
  community: 'Community Bank',
  verified: 'Verified Archive',
};

export const CLIENT_DIFFICULTY_LABELS: Readonly<
  Record<ClientQuestionDifficulty, string>
> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  olympiad_advanced: 'Olympiad / Advanced',
};

export const CLIENT_VERIFICATION_STATUS_LABELS: Readonly<
  Record<ClientQuestionVerificationStatus, string>
> = {
  draft: 'Draft',
  imported_unverified: 'Imported · Unverified',
  user_reviewed: 'User Reviewed',
  community_reviewed: 'Community Reviewed',
  officially_verified: 'Officially Verified',
};

export const CLIENT_EVALUATION_METHOD_LABELS: Readonly<
  Record<ClientQuestionEvaluationMethod, string>
> = {
  deterministic_auto: 'Deterministic Auto-Grading',
  ai_assisted_rubric: 'AI-Assisted Rubric',
  manual_teacher: 'Manual Teacher Grading',
  hybrid: 'Hybrid (Auto + Manual/AI Review)',
};

export interface ClientQuestionBankRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly scope: ClientQuestionBankScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly title: string;
  readonly description: string;
  readonly visibility: ClientResourceVisibility;
  readonly subjectId: string | null;
  readonly syllabusId: string | null;
  readonly licenceNote: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ClientQuestionOptionItem {
  readonly id: string;
  readonly label: string;
  readonly text: string;
  readonly isCorrect?: boolean;
  readonly matchTarget?: string | null;
  readonly orderIndex?: number | null;
  readonly mediaRefs?: string[];
}

export interface ClientQuestionMediaAttachment {
  readonly id: string;
  readonly filename: string;
  readonly mediaType: 'image' | 'diagram' | 'audio' | 'video';
  readonly caption: string | null;
  readonly altText: string | null;
  readonly targetSlot: 'stem' | 'option' | 'explanation';
  readonly optionId?: string | null;
}

export interface ClientQuestionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly bankId: string;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly questionType: ClientQuestionTypeKind;
  readonly stemRichText: string;
  readonly passageText: string | null;
  readonly mediaAttachments: ClientQuestionMediaAttachment[];
  readonly options: ClientQuestionOptionItem[];
  readonly answerKeySummary: string | null;
  readonly explanationRichText: string | null;
  readonly rubricText: string | null;
  readonly marks: number;
  readonly negativeMarks: number;
  readonly difficulty: ClientQuestionDifficulty;
  readonly evaluationMethod: ClientQuestionEvaluationMethod;
  readonly syllabusId: string | null;
  readonly subjectId: string | null;
  readonly topicId: string | null;
  readonly subtopicId: string | null;
  readonly tags: string[];
  readonly sourceAttribution: string;
  readonly verificationStatus: ClientQuestionVerificationStatus;
  readonly versionNumber: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ClientImmutableQuestionSnapshot {
  readonly snapshotId: string;
  readonly sourceQuestionId: string;
  readonly sourceVersionNumber: number;
  readonly bankId: string;
  readonly questionType: ClientQuestionTypeKind;
  readonly stemRichText: string;
  readonly passageText: string | null;
  readonly mediaAttachments: readonly ClientQuestionMediaAttachment[];
  readonly options: readonly ClientQuestionOptionItem[];
  readonly answerKeySummary: string | null;
  readonly explanationRichText: string | null;
  readonly rubricText: string | null;
  readonly marks: number;
  readonly negativeMarks: number;
  readonly difficulty: ClientQuestionDifficulty;
  readonly evaluationMethod: ClientQuestionEvaluationMethod;
  readonly sourceAttribution: string;
  readonly capturedAt: string;
}

export type ClientLockedQuestionVersion = ClientImmutableQuestionSnapshot;

