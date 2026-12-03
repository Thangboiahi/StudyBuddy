import 'server-only';
import {
  QUESTION_TYPE_REGISTRY,
  QuestionBankRepositoryError,
  VALID_BANK_SCOPES,
  VALID_EVALUATION_METHODS,
  VALID_MEDIA_SLOTS,
  VALID_MEDIA_TYPES,
  VALID_QUESTION_DIFFICULTIES,
  VALID_QUESTION_TYPES,
  assertValidQuestionBankId,
  defaultVisibilityForBankScope,
  normalizeQuestionVerificationStatus,
  type CreateQuestionBankInput,
  type CreateQuestionEntryInput,
  type QuestionBankFilter,
  type QuestionBankRecord,
  type QuestionBankRepository,
  type QuestionListFilter,
  type QuestionMediaAttachment,
  type QuestionOptionItem,
  type QuestionRecord,
} from './types';
import type { ResourceVisibility } from '@/server/syllabus-resources/types';

const VALID_VISIBILITIES = new Set<ResourceVisibility>([
  'private',
  'public_free',
  'public_paid',
  'unlisted',
  'invite_only',
  'institution_restricted',
]);

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalizeOptionalId(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function validateAndNormalizeOptions(
  rawOptions: readonly QuestionOptionItem[] | undefined,
): QuestionOptionItem[] {
  if (!rawOptions || rawOptions.length === 0) return [];
  return rawOptions.map((opt, idx) => {
    const id = opt.id?.trim() || `opt-${idx + 1}`;
    const label = opt.label?.trim() || String.fromCharCode(65 + (idx % 26));
    const text = typeof opt.text === 'string' ? opt.text.trim() : '';
    if (!text) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Option "${id}" must have non-empty text.`,
      );
    }
    return {
      id,
      label,
      text,
      ...(opt.isCorrect !== undefined ? { isCorrect: Boolean(opt.isCorrect) } : {}),
      ...(opt.matchTarget !== undefined
        ? { matchTarget: normalizeOptionalId(opt.matchTarget) }
        : {}),
      ...(opt.orderIndex !== undefined && opt.orderIndex !== null
        ? { orderIndex: Math.round(opt.orderIndex) }
        : {}),
      ...(opt.mediaRefs && opt.mediaRefs.length > 0
        ? {
            mediaRefs: opt.mediaRefs
              .map((ref) => ref.trim())
              .filter((ref) => ref.length > 0),
          }
        : {}),
    };
  });
}

export function validateAndNormalizeMedia(
  rawMedia: readonly QuestionMediaAttachment[] | undefined,
): QuestionMediaAttachment[] {
  if (!rawMedia || rawMedia.length === 0) return [];
  return rawMedia.map((item, idx) => {
    const id = item.id?.trim() || `media-${idx + 1}`;
    const filename = item.filename?.trim();
    if (!filename || filename.length > 260) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Media attachment "${id}" requires a valid filename.`,
      );
    }
    if (filename.startsWith('data:') && filename.length > 260) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        'Inline base64 payloads are disallowed in Question Bank media attachments; reference media by filename.',
      );
    }
    if (!VALID_MEDIA_TYPES.has(item.mediaType)) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Unsupported mediaType "${String(item.mediaType)}" on media "${id}".`,
      );
    }
    if (!VALID_MEDIA_SLOTS.has(item.targetSlot)) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Unsupported targetSlot "${String(item.targetSlot)}" on media "${id}".`,
      );
    }
    return {
      id,
      filename,
      mediaType: item.mediaType,
      caption: normalizeOptionalId(item.caption),
      altText: normalizeOptionalId(item.altText),
      targetSlot: item.targetSlot,
      ...(item.optionId !== undefined
        ? { optionId: normalizeOptionalId(item.optionId) }
        : {}),
    };
  });
}

export function validateNormalizedTags(
  rawTags: readonly string[] | undefined,
): string[] {
  if (!rawTags || rawTags.length === 0) return [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const tag of rawTags) {
    const clean = typeof tag === 'string' ? tag.trim() : '';
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(clean);
    }
  }
  return tags;
}

export function validateQuestionDraftFields(input: {
  questionType: CreateQuestionEntryInput['questionType'];
  stemRichText: string;
  marks: number;
  negativeMarks: number;
  difficulty: CreateQuestionEntryInput['difficulty'];
  evaluationMethod: CreateQuestionEntryInput['evaluationMethod'];
  options: readonly QuestionOptionItem[];
  mediaAttachments: readonly QuestionMediaAttachment[];
  passageText: string | null;
}): void {
  if (!VALID_QUESTION_TYPES.has(input.questionType)) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Unsupported questionType "${String(input.questionType)}".`,
    );
  }
  if (!VALID_QUESTION_DIFFICULTIES.has(input.difficulty)) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Unsupported difficulty "${String(input.difficulty)}".`,
    );
  }

  const descriptor = QUESTION_TYPE_REGISTRY[input.questionType];
  const evaluationMethod =
    input.evaluationMethod ?? descriptor.defaultEvaluationMethod;

  if (!VALID_EVALUATION_METHODS.has(evaluationMethod)) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Unsupported evaluationMethod "${String(evaluationMethod)}".`,
    );
  }
  if (!descriptor.allowedEvaluationMethods.includes(evaluationMethod)) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Question type "${input.questionType}" does not allow evaluationMethod "${evaluationMethod}".`,
    );
  }

  const stem = input.stemRichText.trim();
  if (stem.length === 0 || stem.length > 10000) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      'Question stemRichText must be between 1 and 10000 characters.',
    );
  }

  if (
    typeof input.marks !== 'number' ||
    !Number.isFinite(input.marks) ||
    input.marks <= 0 ||
    input.marks > 1000
  ) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      'Question marks must be a positive number between 0 and 1000.',
    );
  }

  if (
    typeof input.negativeMarks !== 'number' ||
    !Number.isFinite(input.negativeMarks) ||
    input.negativeMarks < 0 ||
    input.negativeMarks > input.marks
  ) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      'Question negativeMarks must be between 0 and the positive marks value.',
    );
  }

  if (
    (input.questionType === 'single_choice_mcq' ||
      input.questionType === 'multiple_choice_mcq' ||
      input.questionType === 'true_false' ||
      input.questionType === 'assertion_reason' ||
      input.questionType === 'match_the_following' ||
      input.questionType === 'ordering') &&
    input.options.length < 2
  ) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Question type "${input.questionType}" requires at least 2 options.`,
    );
  }

  if (
    input.questionType === 'media_question' &&
    input.mediaAttachments.length === 0
  ) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      'Media questions require at least one mediaAttachment.',
    );
  }

  if (
    (input.questionType === 'case_study' ||
      input.questionType === 'passage_based') &&
    (!input.passageText || input.passageText.trim().length === 0)
  ) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `Question type "${input.questionType}" requires passageText context.`,
    );
  }
}

export function matchesQuestionFilter(
  question: QuestionRecord,
  filter?: QuestionListFilter,
): boolean {
  if (!filter) return true;
  if (filter.questionType && question.questionType !== filter.questionType) {
    return false;
  }
  if (filter.difficulty && question.difficulty !== filter.difficulty) {
    return false;
  }
  if (
    filter.evaluationMethod &&
    question.evaluationMethod !== filter.evaluationMethod
  ) {
    return false;
  }
  if (
    filter.verificationStatus &&
    question.verificationStatus !== filter.verificationStatus
  ) {
    return false;
  }
  if (filter.syllabusId && question.syllabusId !== filter.syllabusId) {
    return false;
  }
  if (filter.subjectId && question.subjectId !== filter.subjectId) {
    return false;
  }
  if (filter.topicId && question.topicId !== filter.topicId) {
    return false;
  }
  if (filter.tag) {
    const wantedTag = filter.tag.trim().toLowerCase();
    if (!question.tags.some((t) => t.toLowerCase() === wantedTag)) {
      return false;
    }
  }
  if (filter.search) {
    const needle = filter.search.trim().toLowerCase();
    if (needle.length > 0) {
      const haystack = [
        question.stemRichText,
        question.passageText ?? '',
        question.sourceAttribution,
        ...question.tags,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(needle)) {
        return false;
      }
    }
  }
  return true;
}

export class InMemoryQuestionBankRepository implements QuestionBankRepository {
  readonly providerName = 'in-memory-question-bank';

  private readonly banks = new Map<string, QuestionBankRecord>();
  private readonly questions = new Map<string, QuestionRecord>();
  private nextBankSeq = 1;
  private nextQuestionSeq = 1;

  isConfigured(): boolean {
    return true;
  }

  async createBank(
    input: CreateQuestionBankInput,
  ): Promise<QuestionBankRecord> {
    if (!VALID_BANK_SCOPES.has(input.scope)) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Unsupported question bank scope "${String(input.scope)}".`,
      );
    }

    const ownerUserId = assertValidQuestionBankId(
      input.ownerUserId,
      'ownerUserId',
    );
    const tenantId = normalizeOptionalId(input.tenantId);

    if (input.scope === 'institution' && !tenantId) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        'tenantId is required for institution-scoped question banks.',
      );
    }
    if (input.scope === 'personal' && tenantId !== null) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        'Personal question banks must not carry an institutional tenantId.',
      );
    }

    const visibility =
      input.visibility ?? defaultVisibilityForBankScope(input.scope);
    if (!VALID_VISIBILITIES.has(visibility)) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Unsupported visibility "${String(visibility)}".`,
      );
    }
    if (input.scope === 'personal' && visibility === 'institution_restricted') {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        'Personal question banks cannot use institution_restricted visibility.',
      );
    }

    const title = input.title?.trim();
    if (!title || title.length > 160) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        'Question bank title must be between 1 and 160 characters.',
      );
    }

    const id = input.id
      ? assertValidQuestionBankId(input.id, 'bankId')
      : `qbank-${this.nextBankSeq++}`;

    if (this.banks.has(id)) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Question bank "${id}" already exists.`,
      );
    }

    const nowIso = new Date().toISOString();
    const record: QuestionBankRecord = {
      id,
      schemaVersion: 1,
      scope: input.scope,
      ownerUserId,
      tenantId,
      title,
      description: input.description?.trim() ?? '',
      visibility,
      subjectId: normalizeOptionalId(input.subjectId),
      syllabusId: normalizeOptionalId(input.syllabusId),
      licenceNote: normalizeOptionalId(input.licenceNote),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.banks.set(id, deepClone(record));
    return deepClone(record);
  }

  async getBankById(bankId: string): Promise<QuestionBankRecord | null> {
    const safeId = assertValidQuestionBankId(bankId, 'bankId');
    const found = this.banks.get(safeId);
    return found ? deepClone(found) : null;
  }

  async listBanks(
    filter?: QuestionBankFilter,
  ): Promise<QuestionBankRecord[]> {
    const results: QuestionBankRecord[] = [];
    for (const bank of this.banks.values()) {
      if (filter?.ownerUserId && bank.ownerUserId !== filter.ownerUserId) {
        continue;
      }
      if (filter?.tenantId !== undefined && bank.tenantId !== filter.tenantId) {
        continue;
      }
      if (filter?.scope && bank.scope !== filter.scope) {
        continue;
      }
      if (filter?.visibility && bank.visibility !== filter.visibility) {
        continue;
      }
      if (filter?.syllabusId && bank.syllabusId !== filter.syllabusId) {
        continue;
      }
      if (filter?.subjectId && bank.subjectId !== filter.subjectId) {
        continue;
      }
      results.push(deepClone(bank));
    }
    return results;
  }

  async createQuestion(
    input: CreateQuestionEntryInput,
  ): Promise<QuestionRecord> {
    const bankId = assertValidQuestionBankId(input.bankId, 'bankId');
    const bank = this.banks.get(bankId);
    if (!bank) {
      throw new QuestionBankRepositoryError(
        'BANK_NOT_FOUND',
        `Question bank "${bankId}" not found.`,
      );
    }

    const ownerUserId = assertValidQuestionBankId(
      input.ownerUserId,
      'ownerUserId',
    );
    const tenantId =
      input.tenantId !== undefined
        ? normalizeOptionalId(input.tenantId)
        : bank.tenantId;

    const options = validateAndNormalizeOptions(input.options);
    const mediaAttachments = validateAndNormalizeMedia(input.mediaAttachments);
    const passageText = normalizeOptionalId(input.passageText);
    const negativeMarks = input.negativeMarks ?? 0;
    const descriptor = QUESTION_TYPE_REGISTRY[input.questionType];
    const evaluationMethod =
      input.evaluationMethod ??
      descriptor?.defaultEvaluationMethod ??
      'deterministic_auto';

    validateQuestionDraftFields({
      questionType: input.questionType,
      stemRichText: input.stemRichText,
      marks: input.marks,
      negativeMarks,
      difficulty: input.difficulty,
      evaluationMethod,
      options,
      mediaAttachments,
      passageText,
    });

    const id = input.id
      ? assertValidQuestionBankId(input.id, 'questionId')
      : `q-${this.nextQuestionSeq++}`;

    if (this.questions.has(id)) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        `Question "${id}" already exists.`,
      );
    }

    const nowIso = new Date().toISOString();
    const record: QuestionRecord = {
      id,
      schemaVersion: 1,
      bankId,
      ownerUserId,
      tenantId,
      questionType: input.questionType,
      stemRichText: input.stemRichText.trim(),
      passageText,
      mediaAttachments,
      options,
      answerKeySummary: normalizeOptionalId(input.answerKeySummary),
      explanationRichText: normalizeOptionalId(input.explanationRichText),
      rubricText: normalizeOptionalId(input.rubricText),
      marks: Math.round(input.marks * 100) / 100,
      negativeMarks: Math.round(negativeMarks * 100) / 100,
      difficulty: input.difficulty,
      evaluationMethod,
      syllabusId: normalizeOptionalId(input.syllabusId) ?? bank.syllabusId,
      subjectId: normalizeOptionalId(input.subjectId) ?? bank.subjectId,
      topicId: normalizeOptionalId(input.topicId),
      subtopicId: normalizeOptionalId(input.subtopicId),
      tags: validateNormalizedTags(input.tags),
      sourceAttribution:
        input.sourceAttribution?.trim() || 'Author original question',
      verificationStatus: normalizeQuestionVerificationStatus({
        requestedStatus: input.verificationStatus,
        isImported: input.isImported,
        isAiGenerated: input.isAiGenerated,
        hasOfficialEvidence: input.hasOfficialEvidence,
      }),
      versionNumber: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.questions.set(id, deepClone(record));
    return deepClone(record);
  }

  async getQuestionById(questionId: string): Promise<QuestionRecord | null> {
    const safeId = assertValidQuestionBankId(questionId, 'questionId');
    const found = this.questions.get(safeId);
    return found ? deepClone(found) : null;
  }

  async saveQuestion(question: QuestionRecord): Promise<QuestionRecord> {
    const safeId = assertValidQuestionBankId(question.id, 'questionId');
    if (!this.questions.has(safeId)) {
      throw new QuestionBankRepositoryError(
        'QUESTION_NOT_FOUND',
        `Question "${safeId}" not found.`,
      );
    }
    validateQuestionDraftFields({
      questionType: question.questionType,
      stemRichText: question.stemRichText,
      marks: question.marks,
      negativeMarks: question.negativeMarks,
      difficulty: question.difficulty,
      evaluationMethod: question.evaluationMethod,
      options: question.options,
      mediaAttachments: question.mediaAttachments,
      passageText: question.passageText,
    });
    const cloned = deepClone(question);
    this.questions.set(safeId, cloned);
    return deepClone(cloned);
  }

  async listQuestionsForBank(
    bankId: string,
    filter?: QuestionListFilter,
  ): Promise<QuestionRecord[]> {
    const safeBankId = assertValidQuestionBankId(bankId, 'bankId');
    const items: QuestionRecord[] = [];
    for (const q of this.questions.values()) {
      if (q.bankId !== safeBankId) continue;
      if (!matchesQuestionFilter(q, filter)) continue;
      items.push(deepClone(q));
    }
    return items;
  }
}
