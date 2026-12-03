import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
import type { ResourceVisibility } from '@/server/syllabus-resources/types';
import {
  QUESTION_TYPE_REGISTRY,
  QuestionBankRepositoryError,
  VALID_BANK_SCOPES,
  VALID_EVALUATION_METHODS,
  VALID_MEDIA_SLOTS,
  VALID_MEDIA_TYPES,
  VALID_QUESTION_DIFFICULTIES,
  VALID_QUESTION_TYPES,
  VALID_QUESTION_VERIFICATION_STATUSES,
  assertValidQuestionBankId,
  defaultVisibilityForBankScope,
  normalizeQuestionVerificationStatus,
  type CreateQuestionBankInput,
  type CreateQuestionEntryInput,
  type QuestionBankFilter,
  type QuestionBankRecord,
  type QuestionBankRepository,
  type QuestionBankScope,
  type QuestionDifficulty,
  type QuestionEvaluationMethod,
  type QuestionListFilter,
  type QuestionMediaAttachment,
  type QuestionOptionItem,
  type QuestionRecord,
  type QuestionTypeKind,
  type QuestionVerificationStatus,
} from './types';
import {
  matchesQuestionFilter,
  validateAndNormalizeMedia,
  validateAndNormalizeOptions,
  validateNormalizedTags,
  validateQuestionDraftFields,
} from './memory-question-bank-repository';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

const VALID_VISIBILITIES = new Set<ResourceVisibility>([
  'private',
  'public_free',
  'public_paid',
  'unlisted',
  'invite_only',
  'institution_restricted',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function normalizeQuestionOptionsFromStore(raw: unknown): QuestionOptionItem[] {
  if (!Array.isArray(raw)) return [];
  const result: QuestionOptionItem[] = [];
  raw.forEach((entry, idx) => {
    if (!isRecord(entry)) return;
    const text = asNonEmptyString(entry.text, '');
    if (!text) return;
    const id = asNonEmptyString(entry.id, `opt-${idx + 1}`);
    const label = asNonEmptyString(
      entry.label,
      String.fromCharCode(65 + (idx % 26)),
    );
    const mediaRefs = Array.isArray(entry.mediaRefs)
      ? entry.mediaRefs
          .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
          .map((r) => r.trim())
      : undefined;

    result.push({
      id,
      label,
      text,
      ...(typeof entry.isCorrect === 'boolean'
        ? { isCorrect: entry.isCorrect }
        : {}),
      ...(entry.matchTarget !== undefined
        ? { matchTarget: asNullableString(entry.matchTarget) }
        : {}),
      ...(typeof entry.orderIndex === 'number' &&
      Number.isFinite(entry.orderIndex)
        ? { orderIndex: Math.round(entry.orderIndex) }
        : {}),
      ...(mediaRefs && mediaRefs.length > 0 ? { mediaRefs } : {}),
    });
  });
  return result;
}

function normalizeMediaAttachmentsFromStore(
  raw: unknown,
): QuestionMediaAttachment[] {
  if (!Array.isArray(raw)) return [];
  const result: QuestionMediaAttachment[] = [];
  raw.forEach((entry, idx) => {
    if (!isRecord(entry)) return;
    const filename = asNonEmptyString(entry.filename, '');
    if (!filename) return;
    const mediaType: QuestionMediaAttachment['mediaType'] =
      typeof entry.mediaType === 'string' &&
      VALID_MEDIA_TYPES.has(
        entry.mediaType as QuestionMediaAttachment['mediaType'],
      )
        ? (entry.mediaType as QuestionMediaAttachment['mediaType'])
        : 'image';
    const targetSlot: QuestionMediaAttachment['targetSlot'] =
      typeof entry.targetSlot === 'string' &&
      VALID_MEDIA_SLOTS.has(
        entry.targetSlot as QuestionMediaAttachment['targetSlot'],
      )
        ? (entry.targetSlot as QuestionMediaAttachment['targetSlot'])
        : 'stem';

    result.push({
      id: asNonEmptyString(entry.id, `media-${idx + 1}`),
      filename,
      mediaType,
      caption: asNullableString(entry.caption),
      altText: asNullableString(entry.altText),
      targetSlot,
      ...(entry.optionId !== undefined
        ? { optionId: asNullableString(entry.optionId) }
        : {}),
    });
  });
  return result;
}

function normalizeQuestionBankRecord(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): QuestionBankRecord | null {
  const title = asNonEmptyString(data.title, '');
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  if (!title || !ownerUserId) return null;

  const scope: QuestionBankScope =
    typeof data.scope === 'string' &&
    VALID_BANK_SCOPES.has(data.scope as QuestionBankScope)
      ? (data.scope as QuestionBankScope)
      : 'personal';

  const visibility: ResourceVisibility =
    typeof data.visibility === 'string' &&
    VALID_VISIBILITIES.has(data.visibility as ResourceVisibility)
      ? (data.visibility as ResourceVisibility)
      : defaultVisibilityForBankScope(scope);

  return {
    id,
    schemaVersion: 1,
    scope,
    ownerUserId,
    tenantId: asNullableString(data.tenantId),
    title,
    description: typeof data.description === 'string' ? data.description : '',
    visibility,
    subjectId: asNullableString(data.subjectId),
    syllabusId: asNullableString(data.syllabusId),
    licenceNote: asNullableString(data.licenceNote),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeQuestionRecord(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): QuestionRecord | null {
  const bankId = asNonEmptyString(data.bankId, '');
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const stemRichText = asNonEmptyString(data.stemRichText, '');
  if (!bankId || !ownerUserId || !stemRichText) return null;

  const questionType: QuestionTypeKind =
    typeof data.questionType === 'string' &&
    VALID_QUESTION_TYPES.has(data.questionType as QuestionTypeKind)
      ? (data.questionType as QuestionTypeKind)
      : 'single_choice_mcq';

  const difficulty: QuestionDifficulty =
    typeof data.difficulty === 'string' &&
    VALID_QUESTION_DIFFICULTIES.has(data.difficulty as QuestionDifficulty)
      ? (data.difficulty as QuestionDifficulty)
      : 'medium';

  const evaluationMethod: QuestionEvaluationMethod =
    typeof data.evaluationMethod === 'string' &&
    VALID_EVALUATION_METHODS.has(
      data.evaluationMethod as QuestionEvaluationMethod,
    )
      ? (data.evaluationMethod as QuestionEvaluationMethod)
      : QUESTION_TYPE_REGISTRY[questionType].defaultEvaluationMethod;

  const verificationStatus: QuestionVerificationStatus =
    typeof data.verificationStatus === 'string' &&
    VALID_QUESTION_VERIFICATION_STATUSES.has(
      data.verificationStatus as QuestionVerificationStatus,
    )
      ? (data.verificationStatus as QuestionVerificationStatus)
      : 'draft';

  const marks =
    typeof data.marks === 'number' &&
    Number.isFinite(data.marks) &&
    data.marks > 0
      ? Math.round(data.marks * 100) / 100
      : 1;

  const negativeMarks =
    typeof data.negativeMarks === 'number' &&
    Number.isFinite(data.negativeMarks) &&
    data.negativeMarks >= 0
      ? Math.round(data.negativeMarks * 100) / 100
      : 0;

  const versionNumber =
    typeof data.versionNumber === 'number' &&
    Number.isFinite(data.versionNumber) &&
    data.versionNumber >= 1
      ? Math.round(data.versionNumber)
      : 1;

  const tags = Array.isArray(data.tags)
    ? data.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim())
    : [];

  return {
    id,
    schemaVersion: 1,
    bankId,
    ownerUserId,
    tenantId: asNullableString(data.tenantId),
    questionType,
    stemRichText,
    passageText: asNullableString(data.passageText),
    mediaAttachments: normalizeMediaAttachmentsFromStore(data.mediaAttachments),
    options: normalizeQuestionOptionsFromStore(data.options),
    answerKeySummary: asNullableString(data.answerKeySummary),
    explanationRichText: asNullableString(data.explanationRichText),
    rubricText: asNullableString(data.rubricText),
    marks,
    negativeMarks,
    difficulty,
    evaluationMethod,
    syllabusId: asNullableString(data.syllabusId),
    subjectId: asNullableString(data.subjectId),
    topicId: asNullableString(data.topicId),
    subtopicId: asNullableString(data.subtopicId),
    tags,
    sourceAttribution: asNonEmptyString(
      data.sourceAttribution,
      'Author original question',
    ),
    verificationStatus,
    versionNumber,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

export class FirestoreQuestionBankRepository implements QuestionBankRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new QuestionBankRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Question bank persistence is not configured.',
      );
    }

    let app: App | undefined = getApps().find(
      (candidate) => candidate.name === FIREBASE_ADMIN_APP_NAME,
    );

    if (!app) {
      app = initializeApp(
        {
          credential: cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey,
          }),
          projectId: config.projectId,
        },
        FIREBASE_ADMIN_APP_NAME,
      );
    }

    return getFirestore(app);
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

    const db = this.getFirestoreOrThrow();
    const ownerUserId = assertValidQuestionBankId(
      input.ownerUserId,
      'ownerUserId',
    );
    const tenantId = input.tenantId?.trim() || null;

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

    const docRef = input.id
      ? db
          .collection('questionBanks')
          .doc(assertValidQuestionBankId(input.id, 'bankId'))
      : db.collection('questionBanks').doc();
    const nowIso = new Date().toISOString();

    const record: QuestionBankRecord = {
      id: docRef.id,
      schemaVersion: 1,
      scope: input.scope,
      ownerUserId,
      tenantId,
      title,
      description: input.description?.trim() ?? '',
      visibility,
      subjectId: input.subjectId?.trim() || null,
      syllabusId: input.syllabusId?.trim() || null,
      licenceNote: input.licenceNote?.trim() || null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await docRef.set(record);
      return JSON.parse(JSON.stringify(record)) as QuestionBankRecord;
    } catch (error) {
      if (error instanceof QuestionBankRepositoryError) throw error;
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_STORAGE_ERROR',
        `Failed to create question bank "${docRef.id}".`,
      );
    }
  }

  async getBankById(bankId: string): Promise<QuestionBankRecord | null> {
    const safeId = assertValidQuestionBankId(bankId, 'bankId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('questionBanks').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeQuestionBankRecord(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof QuestionBankRepositoryError) throw error;
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_STORAGE_ERROR',
        `Failed to retrieve question bank "${safeId}".`,
      );
    }
  }

  async listBanks(
    filter?: QuestionBankFilter,
  ): Promise<QuestionBankRecord[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db.collection('questionBanks');
      if (filter?.ownerUserId !== undefined) {
        query = query.where('ownerUserId', '==', filter.ownerUserId);
      }
      if (filter?.tenantId !== undefined) {
        query = query.where('tenantId', '==', filter.tenantId);
      }
      if (filter?.scope !== undefined) {
        query = query.where('scope', '==', filter.scope);
      }
      if (filter?.visibility !== undefined) {
        query = query.where('visibility', '==', filter.visibility);
      }
      if (filter?.syllabusId !== undefined) {
        query = query.where('syllabusId', '==', filter.syllabusId);
      }
      if (filter?.subjectId !== undefined) {
        query = query.where('subjectId', '==', filter.subjectId);
      }

      const snapshot = await query.get();
      const banks: QuestionBankRecord[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeQuestionBankRecord(doc.id, data, nowIso);
          if (item) banks.push(item);
        }
      }
      return banks;
    } catch (error) {
      if (error instanceof QuestionBankRepositoryError) throw error;
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_STORAGE_ERROR',
        'Failed to query question banks.',
      );
    }
  }

  async createQuestion(
    input: CreateQuestionEntryInput,
  ): Promise<QuestionRecord> {
    const db = this.getFirestoreOrThrow();
    const bankId = assertValidQuestionBankId(input.bankId, 'bankId');
    const ownerUserId = assertValidQuestionBankId(
      input.ownerUserId,
      'ownerUserId',
    );

    const bank = await this.getBankById(bankId);
    if (!bank) {
      throw new QuestionBankRepositoryError(
        'BANK_NOT_FOUND',
        `Question bank "${bankId}" not found.`,
      );
    }

    const options = validateAndNormalizeOptions(input.options);
    const mediaAttachments = validateAndNormalizeMedia(input.mediaAttachments);
    const passageText = input.passageText?.trim() || null;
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

    const docRef = input.id
      ? db
          .collection('questions')
          .doc(assertValidQuestionBankId(input.id, 'questionId'))
      : db.collection('questions').doc();
    const nowIso = new Date().toISOString();

    const record: QuestionRecord = {
      id: docRef.id,
      schemaVersion: 1,
      bankId,
      ownerUserId,
      tenantId:
        input.tenantId !== undefined
          ? input.tenantId?.trim() || null
          : bank.tenantId,
      questionType: input.questionType,
      stemRichText: input.stemRichText.trim(),
      passageText,
      mediaAttachments,
      options,
      answerKeySummary: input.answerKeySummary?.trim() || null,
      explanationRichText: input.explanationRichText?.trim() || null,
      rubricText: input.rubricText?.trim() || null,
      marks: Math.round(input.marks * 100) / 100,
      negativeMarks: Math.round(negativeMarks * 100) / 100,
      difficulty: input.difficulty,
      evaluationMethod,
      syllabusId: input.syllabusId?.trim() || bank.syllabusId,
      subjectId: input.subjectId?.trim() || bank.subjectId,
      topicId: input.topicId?.trim() || null,
      subtopicId: input.subtopicId?.trim() || null,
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

    try {
      await docRef.set(record);
      return JSON.parse(JSON.stringify(record)) as QuestionRecord;
    } catch (error) {
      if (error instanceof QuestionBankRepositoryError) throw error;
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_STORAGE_ERROR',
        `Failed to create question "${docRef.id}".`,
      );
    }
  }

  async getQuestionById(questionId: string): Promise<QuestionRecord | null> {
    const safeId = assertValidQuestionBankId(questionId, 'questionId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('questions').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeQuestionRecord(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof QuestionBankRepositoryError) throw error;
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_STORAGE_ERROR',
        `Failed to retrieve question "${safeId}".`,
      );
    }
  }

  async saveQuestion(question: QuestionRecord): Promise<QuestionRecord> {
    const safeId = assertValidQuestionBankId(question.id, 'questionId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('questions').doc(safeId);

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

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new QuestionBankRepositoryError(
          'QUESTION_NOT_FOUND',
          `Question "${safeId}" not found.`,
        );
      }
      await docRef.set(question);
      return JSON.parse(JSON.stringify(question)) as QuestionRecord;
    } catch (error) {
      if (error instanceof QuestionBankRepositoryError) throw error;
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_STORAGE_ERROR',
        `Failed to save question "${safeId}".`,
      );
    }
  }

  async listQuestionsForBank(
    bankId: string,
    filter?: QuestionListFilter,
  ): Promise<QuestionRecord[]> {
    const safeBankId = assertValidQuestionBankId(bankId, 'bankId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('questions')
        .where('bankId', '==', safeBankId)
        .get();
      const results: QuestionRecord[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const record = normalizeQuestionRecord(doc.id, data, nowIso);
          if (record && matchesQuestionFilter(record, filter)) {
            results.push(record);
          }
        }
      }
      return results;
    } catch (error) {
      if (error instanceof QuestionBankRepositoryError) throw error;
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_STORAGE_ERROR',
        `Failed to query questions for bank "${safeBankId}".`,
      );
    }
  }
}
