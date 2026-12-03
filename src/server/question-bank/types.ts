import 'server-only';
import type { ResourceVisibility } from '@/server/syllabus-resources/types';

export type QuestionTypeKind =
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

export type QuestionDifficulty =
  | 'easy'
  | 'medium'
  | 'hard'
  | 'olympiad_advanced';

export type QuestionEvaluationMethod =
  | 'deterministic_auto'
  | 'ai_assisted_rubric'
  | 'manual_teacher'
  | 'hybrid';

export type QuestionBankScope =
  | 'personal'
  | 'institution'
  | 'community'
  | 'verified';

export type QuestionVerificationStatus =
  | 'draft'
  | 'imported_unverified'
  | 'user_reviewed'
  | 'community_reviewed'
  | 'officially_verified';

export type QuestionTypeCategory =
  | 'objective'
  | 'descriptive'
  | 'case_study'
  | 'media';

export interface QuestionTypeDescriptor {
  readonly kind: QuestionTypeKind;
  readonly label: string;
  readonly category: QuestionTypeCategory;
  readonly supportsOptions: boolean;
  readonly supportsRubric: boolean;
  readonly supportsMediaAttachments: boolean;
  readonly supportsPassageContext: boolean;
  readonly defaultEvaluationMethod: QuestionEvaluationMethod;
  readonly allowedEvaluationMethods: readonly QuestionEvaluationMethod[];
}

export const QUESTION_TYPE_REGISTRY: Readonly<
  Record<QuestionTypeKind, QuestionTypeDescriptor>
> = {
  single_choice_mcq: {
    kind: 'single_choice_mcq',
    label: 'Single-Choice MCQ',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: ['deterministic_auto', 'manual_teacher'],
  },
  multiple_choice_mcq: {
    kind: 'multiple_choice_mcq',
    label: 'Multiple-Choice MCQ',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: ['deterministic_auto', 'manual_teacher'],
  },
  true_false: {
    kind: 'true_false',
    label: 'True / False',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: ['deterministic_auto', 'manual_teacher'],
  },
  fill_in_blank: {
    kind: 'fill_in_blank',
    label: 'Fill in the Blank',
    category: 'objective',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: [
      'deterministic_auto',
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
  numerical: {
    kind: 'numerical',
    label: 'Numerical Answer',
    category: 'objective',
    supportsOptions: false,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: ['deterministic_auto', 'manual_teacher'],
  },
  match_the_following: {
    kind: 'match_the_following',
    label: 'Match the Following',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: ['deterministic_auto', 'manual_teacher'],
  },
  assertion_reason: {
    kind: 'assertion_reason',
    label: 'Assertion & Reason',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: ['deterministic_auto', 'manual_teacher'],
  },
  ordering: {
    kind: 'ordering',
    label: 'Ordering / Sequencing',
    category: 'objective',
    supportsOptions: true,
    supportsRubric: false,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: ['deterministic_auto', 'manual_teacher'],
  },
  short_answer: {
    kind: 'short_answer',
    label: 'Short Descriptive Answer',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'ai_assisted_rubric',
    allowedEvaluationMethods: [
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
  long_answer: {
    kind: 'long_answer',
    label: 'Long Descriptive Answer',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'ai_assisted_rubric',
    allowedEvaluationMethods: [
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
  essay: {
    kind: 'essay',
    label: 'Essay',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'manual_teacher',
    allowedEvaluationMethods: [
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
  derivation: {
    kind: 'derivation',
    label: 'Mathematical / Scientific Derivation',
    category: 'descriptive',
    supportsOptions: false,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'manual_teacher',
    allowedEvaluationMethods: [
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
  case_study: {
    kind: 'case_study',
    label: 'Case Study Question',
    category: 'case_study',
    supportsOptions: true,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: true,
    defaultEvaluationMethod: 'hybrid',
    allowedEvaluationMethods: [
      'deterministic_auto',
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
  passage_based: {
    kind: 'passage_based',
    label: 'Passage-Based Question',
    category: 'case_study',
    supportsOptions: true,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: true,
    defaultEvaluationMethod: 'deterministic_auto',
    allowedEvaluationMethods: [
      'deterministic_auto',
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
  media_question: {
    kind: 'media_question',
    label: 'Image / Diagram / Audio / Video Question',
    category: 'media',
    supportsOptions: true,
    supportsRubric: true,
    supportsMediaAttachments: true,
    supportsPassageContext: false,
    defaultEvaluationMethod: 'hybrid',
    allowedEvaluationMethods: [
      'deterministic_auto',
      'ai_assisted_rubric',
      'manual_teacher',
      'hybrid',
    ],
  },
};

export const VALID_QUESTION_TYPES = new Set<QuestionTypeKind>(
  Object.keys(QUESTION_TYPE_REGISTRY) as QuestionTypeKind[],
);

export const VALID_QUESTION_DIFFICULTIES = new Set<QuestionDifficulty>([
  'easy',
  'medium',
  'hard',
  'olympiad_advanced',
]);

export const VALID_EVALUATION_METHODS = new Set<QuestionEvaluationMethod>([
  'deterministic_auto',
  'ai_assisted_rubric',
  'manual_teacher',
  'hybrid',
]);

export const VALID_BANK_SCOPES = new Set<QuestionBankScope>([
  'personal',
  'institution',
  'community',
  'verified',
]);

export const VALID_QUESTION_VERIFICATION_STATUSES =
  new Set<QuestionVerificationStatus>([
    'draft',
    'imported_unverified',
    'user_reviewed',
    'community_reviewed',
    'officially_verified',
  ]);

export const VALID_MEDIA_TYPES = new Set<
  QuestionMediaAttachment['mediaType']
>(['image', 'diagram', 'audio', 'video']);

export const VALID_MEDIA_SLOTS = new Set<
  QuestionMediaAttachment['targetSlot']
>(['stem', 'option', 'explanation']);

export interface QuestionBankRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly scope: QuestionBankScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly title: string;
  readonly description: string;
  readonly visibility: ResourceVisibility;
  readonly subjectId: string | null;
  readonly syllabusId: string | null;
  readonly licenceNote: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface QuestionOptionItem {
  readonly id: string;
  readonly label: string;
  readonly text: string;
  readonly isCorrect?: boolean;
  readonly matchTarget?: string | null;
  readonly orderIndex?: number | null;
  readonly mediaRefs?: string[];
}

export interface QuestionMediaAttachment {
  readonly id: string;
  readonly filename: string;
  readonly mediaType: 'image' | 'diagram' | 'audio' | 'video';
  readonly caption: string | null;
  readonly altText: string | null;
  readonly targetSlot: 'stem' | 'option' | 'explanation';
  readonly optionId?: string | null;
}

export interface QuestionRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly bankId: string;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly questionType: QuestionTypeKind;
  readonly stemRichText: string;
  readonly passageText: string | null;
  readonly mediaAttachments: QuestionMediaAttachment[];
  readonly options: QuestionOptionItem[];
  readonly answerKeySummary: string | null;
  readonly explanationRichText: string | null;
  readonly rubricText: string | null;
  readonly marks: number;
  readonly negativeMarks: number;
  readonly difficulty: QuestionDifficulty;
  readonly evaluationMethod: QuestionEvaluationMethod;
  readonly syllabusId: string | null;
  readonly subjectId: string | null;
  readonly topicId: string | null;
  readonly subtopicId: string | null;
  readonly tags: string[];
  readonly sourceAttribution: string;
  readonly verificationStatus: QuestionVerificationStatus;
  readonly versionNumber: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ImmutableQuestionSnapshot {
  readonly snapshotId: string;
  readonly sourceQuestionId: string;
  readonly sourceVersionNumber: number;
  readonly bankId: string;
  readonly questionType: QuestionTypeKind;
  readonly stemRichText: string;
  readonly passageText: string | null;
  readonly mediaAttachments: readonly QuestionMediaAttachment[];
  readonly options: readonly QuestionOptionItem[];
  readonly answerKeySummary: string | null;
  readonly explanationRichText: string | null;
  readonly rubricText: string | null;
  readonly marks: number;
  readonly negativeMarks: number;
  readonly difficulty: QuestionDifficulty;
  readonly evaluationMethod: QuestionEvaluationMethod;
  readonly sourceAttribution: string;
  readonly capturedAt: string;
}

export type QuestionBankErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'BANK_NOT_FOUND'
  | 'QUESTION_NOT_FOUND'
  | 'INVALID_QUESTION_BANK_INPUT'
  | 'QUESTION_BANK_ACCESS_DENIED'
  | 'QUESTION_BANK_STORAGE_ERROR';

export class QuestionBankRepositoryError extends Error {
  constructor(
    public readonly code: QuestionBankErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'QuestionBankRepositoryError';
  }
}

export function assertValidQuestionBankId(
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
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Invalid ${label}.`,
    );
  }
  return trimmed;
}

/**
 * Principle 15 anti-auto-verification guard:
 * Imported or AI-generated questions must NEVER receive 'officially_verified'
 * without explicit official evidence verification (`hasOfficialEvidence === true`).
 */
export function normalizeQuestionVerificationStatus(input: {
  requestedStatus?: QuestionVerificationStatus;
  isImported?: boolean;
  isAiGenerated?: boolean;
  hasOfficialEvidence?: boolean;
}): QuestionVerificationStatus {
  const { requestedStatus, isImported, isAiGenerated, hasOfficialEvidence } = input;

  if (requestedStatus === 'officially_verified') {
    if (hasOfficialEvidence === true) {
      return 'officially_verified';
    }
    if (isImported || isAiGenerated) {
      return 'imported_unverified';
    }
    return 'draft';
  }

  if (
    requestedStatus &&
    VALID_QUESTION_VERIFICATION_STATUSES.has(requestedStatus)
  ) {
    return requestedStatus;
  }

  if (isImported || isAiGenerated) {
    return 'imported_unverified';
  }

  return 'draft';
}

export function getQuestionTypeDescriptor(
  questionType: QuestionTypeKind,
): QuestionTypeDescriptor {
  const descriptor = QUESTION_TYPE_REGISTRY[questionType];
  if (!descriptor) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Unsupported questionType "${String(questionType)}".`,
    );
  }
  return descriptor;
}

export function defaultVisibilityForBankScope(
  scope: QuestionBankScope,
): ResourceVisibility {
  switch (scope) {
    case 'personal':
      return 'private';
    case 'institution':
      return 'institution_restricted';
    case 'community':
    case 'verified':
      return 'public_free';
  }
}

export interface CreateQuestionBankInput {
  readonly id?: string;
  readonly scope: QuestionBankScope;
  readonly ownerUserId: string;
  readonly tenantId?: string | null;
  readonly title: string;
  readonly description?: string;
  readonly visibility?: ResourceVisibility;
  readonly subjectId?: string | null;
  readonly syllabusId?: string | null;
  readonly licenceNote?: string | null;
}

export interface QuestionBankFilter {
  readonly ownerUserId?: string;
  readonly tenantId?: string | null;
  readonly scope?: QuestionBankScope;
  readonly visibility?: ResourceVisibility;
  readonly syllabusId?: string;
  readonly subjectId?: string;
}

export interface CreateQuestionEntryInput {
  readonly id?: string;
  readonly bankId: string;
  readonly ownerUserId: string;
  readonly tenantId?: string | null;
  readonly questionType: QuestionTypeKind;
  readonly stemRichText: string;
  readonly passageText?: string | null;
  readonly mediaAttachments?: QuestionMediaAttachment[];
  readonly options?: QuestionOptionItem[];
  readonly answerKeySummary?: string | null;
  readonly explanationRichText?: string | null;
  readonly rubricText?: string | null;
  readonly marks: number;
  readonly negativeMarks?: number;
  readonly difficulty: QuestionDifficulty;
  readonly evaluationMethod?: QuestionEvaluationMethod;
  readonly syllabusId?: string | null;
  readonly subjectId?: string | null;
  readonly topicId?: string | null;
  readonly subtopicId?: string | null;
  readonly tags?: string[];
  readonly sourceAttribution?: string;
  readonly verificationStatus?: QuestionVerificationStatus;
  readonly isImported?: boolean;
  readonly isAiGenerated?: boolean;
  readonly hasOfficialEvidence?: boolean;
}

export interface ReviseQuestionEntryPatch {
  readonly questionType?: QuestionTypeKind;
  readonly stemRichText?: string;
  readonly passageText?: string | null;
  readonly mediaAttachments?: QuestionMediaAttachment[];
  readonly options?: QuestionOptionItem[];
  readonly answerKeySummary?: string | null;
  readonly explanationRichText?: string | null;
  readonly rubricText?: string | null;
  readonly marks?: number;
  readonly negativeMarks?: number;
  readonly difficulty?: QuestionDifficulty;
  readonly evaluationMethod?: QuestionEvaluationMethod;
  readonly syllabusId?: string | null;
  readonly subjectId?: string | null;
  readonly topicId?: string | null;
  readonly subtopicId?: string | null;
  readonly tags?: string[];
  readonly sourceAttribution?: string;
  readonly verificationStatus?: QuestionVerificationStatus;
  readonly hasOfficialEvidence?: boolean;
}

export interface QuestionListFilter {
  readonly questionType?: QuestionTypeKind;
  readonly difficulty?: QuestionDifficulty;
  readonly evaluationMethod?: QuestionEvaluationMethod;
  readonly verificationStatus?: QuestionVerificationStatus;
  readonly syllabusId?: string;
  readonly subjectId?: string;
  readonly topicId?: string;
  readonly tag?: string;
  readonly search?: string;
}

export interface QuestionBankActorContext {
  readonly userId: string;
  readonly tenantIds?: readonly string[];
  readonly isVerifiedCurator?: boolean;
}

export interface QuestionBankRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createBank(input: CreateQuestionBankInput): Promise<QuestionBankRecord>;
  getBankById(bankId: string): Promise<QuestionBankRecord | null>;
  listBanks(filter?: QuestionBankFilter): Promise<QuestionBankRecord[]>;
  createQuestion(input: CreateQuestionEntryInput): Promise<QuestionRecord>;
  getQuestionById(questionId: string): Promise<QuestionRecord | null>;
  saveQuestion(question: QuestionRecord): Promise<QuestionRecord>;
  listQuestionsForBank(
    bankId: string,
    filter?: QuestionListFilter,
  ): Promise<QuestionRecord[]>;
}
