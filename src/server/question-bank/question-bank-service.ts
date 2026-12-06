import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  EntitlementService,
  getActiveEntitlementRepository,
} from '@/server/entitlements/entitlement-service';
import type {
  EntitlementAction,
  EntitlementCheckResult,
  EntitlementRepository,
} from '@/server/entitlements/types';
import { FirestoreQuestionBankRepository } from './firestore-question-bank-repository';
import {
  validateAndNormalizeMedia,
  validateAndNormalizeOptions,
  validateNormalizedTags,
} from './memory-question-bank-repository';
import {
  QUESTION_TYPE_REGISTRY,
  QuestionBankRepositoryError,
  VALID_QUESTION_DIFFICULTIES,
  VALID_QUESTION_TYPES,
  assertValidQuestionBankId,
  normalizeQuestionVerificationStatus,
  type CreateQuestionBankInput,
  type CreateQuestionEntryInput,
  type ImmutableQuestionSnapshot,
  type QuestionBankActorContext,
  type QuestionBankFilter,
  type QuestionBankRecord,
  type QuestionBankRepository,
  type QuestionDifficulty,
  type QuestionEvaluationMethod,
  type QuestionListFilter,
  type QuestionMediaAttachment,
  type QuestionOptionItem,
  type QuestionRecord,
  type QuestionTypeKind,
  type QuestionVerificationStatus,
  type ReviseQuestionEntryPatch,
} from './types';

export const defaultQuestionBankRepository: QuestionBankRepository =
  new FirestoreQuestionBankRepository();

let testingQuestionBankRepository: QuestionBankRepository | null = null;

export function getActiveQuestionBankRepository(): QuestionBankRepository {
  if (testingQuestionBankRepository) {
    return testingQuestionBankRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().questionBank;
  }
  return defaultQuestionBankRepository;
}

export function setQuestionBankRepositoryForTesting(
  repository: QuestionBankRepository | null,
): void {
  testingQuestionBankRepository = repository;
}

function resolveActorContext(
  actorOrUserId: string | QuestionBankActorContext,
): QuestionBankActorContext {
  if (typeof actorOrUserId === 'string') {
    return { userId: assertValidQuestionBankId(actorOrUserId, 'actorUserId') };
  }
  return {
    userId: assertValidQuestionBankId(actorOrUserId.userId, 'actorUserId'),
    tenantIds: actorOrUserId.tenantIds,
    isVerifiedCurator: actorOrUserId.isVerifiedCurator,
  };
}

function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      deepFreeze(item);
    }
    return Object.freeze(value);
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    deepFreeze(record[key]);
  }
  return Object.freeze(value);
}

function assertBankWriteAuthorized(
  bank: QuestionBankRecord,
  actor: QuestionBankActorContext,
): void {
  if (bank.ownerUserId !== actor.userId) {
    throw new QuestionBankRepositoryError(
      'QUESTION_BANK_ACCESS_DENIED',
      `Access denied: user "${actor.userId}" does not own question bank "${bank.id}".`,
    );
  }
  if (bank.scope === 'institution' && actor.tenantIds !== undefined) {
    if (!bank.tenantId || !actor.tenantIds.includes(bank.tenantId)) {
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_ACCESS_DENIED',
        `Access denied: tenant boundary mismatch for institutional bank "${bank.id}".`,
      );
    }
  }
}

async function assertBankReadAuthorized(
  bank: QuestionBankRecord,
  actor: QuestionBankActorContext,
  entitlementRepo: EntitlementRepository,
): Promise<void> {
  if (bank.scope === 'institution') {
    if (!bank.tenantId) {
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_ACCESS_DENIED',
        `Institutional bank "${bank.id}" is missing tenant scope.`,
      );
    }
    if (actor.tenantIds !== undefined) {
      if (actor.tenantIds.includes(bank.tenantId)) {
        return;
      }
    } else if (bank.ownerUserId === actor.userId) {
      return;
    }

    const entCheck = await EntitlementService.evaluateAccess(
      {
        principalUserId: actor.userId,
        resourceType: 'question_bank',
        resourceId: bank.id,
        action: 'read',
        tenantId: bank.tenantId,
        resourceOwnerUserId: bank.ownerUserId,
        resourceVisibility: bank.visibility,
      },
      entitlementRepo,
    );
    if (!entCheck.allowed) {
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_ACCESS_DENIED',
        `Access denied (${entCheck.reasonCode}) for question bank "${bank.id}".`,
      );
    }
    return;
  }

  if (bank.visibility === 'public_free') {
    return;
  }

  if (bank.ownerUserId === actor.userId) {
    return;
  }

  const entCheck = await EntitlementService.evaluateAccess(
    {
      principalUserId: actor.userId,
      resourceType: 'question_bank',
      resourceId: bank.id,
      action: 'read',
      tenantId: bank.tenantId,
      resourceOwnerUserId: bank.ownerUserId,
      resourceVisibility: bank.visibility,
    },
    entitlementRepo,
  );
  if (!entCheck.allowed) {
    throw new QuestionBankRepositoryError(
      'QUESTION_BANK_ACCESS_DENIED',
      `Access denied (${entCheck.reasonCode}) for question bank "${bank.id}".`,
    );
  }
}

export async function createQuestionBank(
  input: CreateQuestionBankInput,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
  actorContext?: QuestionBankActorContext,
): Promise<QuestionBankRecord> {
  if (actorContext) {
    const safeActorId = assertValidQuestionBankId(
      actorContext.userId,
      'actorUserId',
    );
    if (safeActorId !== input.ownerUserId.trim()) {
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_ACCESS_DENIED',
        'Cannot create a question bank on behalf of another ownerUserId.',
      );
    }
    if (
      input.scope === 'institution' &&
      actorContext.tenantIds !== undefined &&
      (!input.tenantId || !actorContext.tenantIds.includes(input.tenantId.trim()))
    ) {
      throw new QuestionBankRepositoryError(
        'QUESTION_BANK_ACCESS_DENIED',
        'Actor is not scoped to the requested institutional tenantId.',
      );
    }
  }

  const bank = await repository.createBank(input);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'question_bank.bank_created',
    actorUserId: bank.ownerUserId,
    actorRoleContext: bank.scope === 'institution' ? 'teacher' : 'learner',
    tenantId: bank.tenantId,
    targetResourceType: 'question_bank',
    targetResourceId: bank.id,
    outcome: 'success',
    reasonCode: 'QUESTION_BANK_CREATED',
    requestId: `qbank-create-${bank.id}`,
    metadata: {
      scope: bank.scope,
      visibility: bank.visibility,
    },
  });

  return bank;
}

export async function getQuestionBankById(
  bankId: string,
  actorOrUserId?: string | QuestionBankActorContext,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<QuestionBankRecord | null> {
  const bank = await repository.getBankById(bankId);
  if (!bank) return null;
  if (actorOrUserId !== undefined) {
    const actor = resolveActorContext(actorOrUserId);
    await assertBankReadAuthorized(bank, actor, entitlementRepo);
  }
  return bank;
}

export async function listQuestionBanks(
  filter: QuestionBankFilter = {},
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
): Promise<QuestionBankRecord[]> {
  return repository.listBanks(filter);
}

export async function createQuestionEntry(
  input: CreateQuestionEntryInput,
  actorOrUserId?: string | QuestionBankActorContext,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
): Promise<QuestionRecord> {
  const bank = await repository.getBankById(input.bankId);
  if (!bank) {
    throw new QuestionBankRepositoryError(
      'BANK_NOT_FOUND',
      `Question bank "${input.bankId}" not found.`,
    );
  }

  const actor = resolveActorContext(actorOrUserId ?? input.ownerUserId);
  assertBankWriteAuthorized(bank, actor);

  if (
    input.tenantId !== undefined &&
    (input.tenantId?.trim() || null) !== bank.tenantId
  ) {
    throw new QuestionBankRepositoryError(
      'QUESTION_BANK_ACCESS_DENIED',
      'Question tenantId must match its owning question bank tenantId.',
    );
  }

  const question = await repository.createQuestion({
    ...input,
    ownerUserId: actor.userId,
    tenantId: bank.tenantId,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'question_bank.question_created',
    actorUserId: actor.userId,
    actorRoleContext: bank.scope === 'institution' ? 'teacher' : 'learner',
    tenantId: bank.tenantId,
    targetResourceType: 'question',
    targetResourceId: question.id,
    outcome: 'success',
    reasonCode: 'QUESTION_CREATED',
    requestId: `q-create-${question.id}`,
    metadata: {
      bankId: bank.id,
      questionType: question.questionType,
      verificationStatus: question.verificationStatus,
      versionNumber: question.versionNumber,
    },
  });

  return question;
}

export async function getQuestionEntryById(
  questionId: string,
  actorOrUserId?: string | QuestionBankActorContext,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<QuestionRecord | null> {
  const question = await repository.getQuestionById(questionId);
  if (!question) return null;

  if (actorOrUserId !== undefined) {
    const bank = await repository.getBankById(question.bankId);
    if (!bank) {
      throw new QuestionBankRepositoryError(
        'BANK_NOT_FOUND',
        `Question bank "${question.bankId}" not found.`,
      );
    }
    const actor = resolveActorContext(actorOrUserId);
    await assertBankReadAuthorized(bank, actor, entitlementRepo);
  }

  return question;
}

/**
 * Captures a frozen, deep-cloned point-in-time snapshot of a QuestionRecord
 * for future published tests (Master Blueprint §14.8). Revising the source
 * question afterward MUST NOT alter this snapshot.
 */
export function buildImmutableQuestionSnapshot(
  question: QuestionRecord,
  snapshotId?: string,
): ImmutableQuestionSnapshot {
  const resolvedSnapshotId =
    snapshotId && snapshotId.trim().length > 0
      ? assertValidQuestionBankId(snapshotId, 'snapshotId')
      : `qsnap-${question.id}-v${question.versionNumber}`;

  const snapshot: ImmutableQuestionSnapshot = {
    snapshotId: resolvedSnapshotId,
    sourceQuestionId: question.id,
    sourceVersionNumber: question.versionNumber,
    bankId: question.bankId,
    questionType: question.questionType,
    stemRichText: question.stemRichText,
    passageText: question.passageText,
    mediaAttachments: JSON.parse(
      JSON.stringify(question.mediaAttachments),
    ) as QuestionMediaAttachment[],
    options: JSON.parse(
      JSON.stringify(question.options),
    ) as QuestionOptionItem[],
    answerKeySummary: question.answerKeySummary,
    explanationRichText: question.explanationRichText,
    rubricText: question.rubricText,
    marks: question.marks,
    negativeMarks: question.negativeMarks,
    difficulty: question.difficulty,
    evaluationMethod: question.evaluationMethod,
    sourceAttribution: question.sourceAttribution,
    capturedAt: new Date().toISOString(),
  };

  return deepFreeze(snapshot);
}

/**
 * Updates an authorized author's question and increments `versionNumber`.
 * Previously captured `ImmutableQuestionSnapshot` objects remain completely unaffected.
 */
export async function reviseQuestionEntry(
  questionId: string,
  actorOrUserId: string | QuestionBankActorContext,
  patch: ReviseQuestionEntryPatch,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
): Promise<QuestionRecord> {
  const safeQuestionId = assertValidQuestionBankId(questionId, 'questionId');
  const actor = resolveActorContext(actorOrUserId);

  const existing = await repository.getQuestionById(safeQuestionId);
  if (!existing) {
    throw new QuestionBankRepositoryError(
      'QUESTION_NOT_FOUND',
      `Question "${safeQuestionId}" not found.`,
    );
  }

  const bank = await repository.getBankById(existing.bankId);
  if (!bank) {
    throw new QuestionBankRepositoryError(
      'BANK_NOT_FOUND',
      `Question bank "${existing.bankId}" not found.`,
    );
  }

  assertBankWriteAuthorized(bank, actor);
  if (existing.ownerUserId !== actor.userId) {
    throw new QuestionBankRepositoryError(
      'QUESTION_BANK_ACCESS_DENIED',
      `Access denied: question "${safeQuestionId}" belongs to another owner.`,
    );
  }

  const nextVerificationStatus =
    patch.verificationStatus !== undefined
      ? normalizeQuestionVerificationStatus({
          requestedStatus: patch.verificationStatus,
          isImported: existing.verificationStatus === 'imported_unverified',
          hasOfficialEvidence: patch.hasOfficialEvidence,
        })
      : existing.verificationStatus;

  const updated: QuestionRecord = {
    ...existing,
    questionType: patch.questionType ?? existing.questionType,
    stemRichText:
      patch.stemRichText !== undefined
        ? patch.stemRichText.trim()
        : existing.stemRichText,
    passageText:
      patch.passageText !== undefined
        ? patch.passageText?.trim() || null
        : existing.passageText,
    mediaAttachments:
      patch.mediaAttachments !== undefined
        ? validateAndNormalizeMedia(patch.mediaAttachments)
        : existing.mediaAttachments,
    options:
      patch.options !== undefined
        ? validateAndNormalizeOptions(patch.options)
        : existing.options,
    answerKeySummary:
      patch.answerKeySummary !== undefined
        ? patch.answerKeySummary?.trim() || null
        : existing.answerKeySummary,
    explanationRichText:
      patch.explanationRichText !== undefined
        ? patch.explanationRichText?.trim() || null
        : existing.explanationRichText,
    rubricText:
      patch.rubricText !== undefined
        ? patch.rubricText?.trim() || null
        : existing.rubricText,
    marks:
      patch.marks !== undefined
        ? Math.round(patch.marks * 100) / 100
        : existing.marks,
    negativeMarks:
      patch.negativeMarks !== undefined
        ? Math.round(patch.negativeMarks * 100) / 100
        : existing.negativeMarks,
    difficulty: patch.difficulty ?? existing.difficulty,
    evaluationMethod: patch.evaluationMethod ?? existing.evaluationMethod,
    syllabusId:
      patch.syllabusId !== undefined
        ? patch.syllabusId?.trim() || null
        : existing.syllabusId,
    subjectId:
      patch.subjectId !== undefined
        ? patch.subjectId?.trim() || null
        : existing.subjectId,
    topicId:
      patch.topicId !== undefined
        ? patch.topicId?.trim() || null
        : existing.topicId,
    subtopicId:
      patch.subtopicId !== undefined
        ? patch.subtopicId?.trim() || null
        : existing.subtopicId,
    tags:
      patch.tags !== undefined
        ? validateNormalizedTags(patch.tags)
        : existing.tags,
    sourceAttribution:
      patch.sourceAttribution !== undefined
        ? patch.sourceAttribution.trim() || existing.sourceAttribution
        : existing.sourceAttribution,
    verificationStatus: nextVerificationStatus,
    versionNumber: existing.versionNumber + 1,
    updatedAt: new Date().toISOString(),
  };

  const saved = await repository.saveQuestion(updated);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'question_bank.question_revised',
    actorUserId: actor.userId,
    actorRoleContext: bank.scope === 'institution' ? 'teacher' : 'learner',
    tenantId: bank.tenantId,
    targetResourceType: 'question',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'QUESTION_REVISED',
    requestId: `q-revise-${saved.id}-v${saved.versionNumber}`,
    metadata: {
      bankId: bank.id,
      versionNumber: saved.versionNumber,
      verificationStatus: saved.verificationStatus,
    },
  });

  return saved;
}

export async function listQuestionsForBank(
  bankId: string,
  actorOrUserId: string | QuestionBankActorContext,
  filters?: QuestionListFilter,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<QuestionRecord[]> {
  const safeBankId = assertValidQuestionBankId(bankId, 'bankId');
  const actor = resolveActorContext(actorOrUserId);
  const bank = await repository.getBankById(safeBankId);
  if (!bank) {
    throw new QuestionBankRepositoryError(
      'BANK_NOT_FOUND',
      `Question bank "${safeBankId}" not found.`,
    );
  }

  await assertBankReadAuthorized(bank, actor, entitlementRepo);
  return repository.listQuestionsForBank(safeBankId, filters);
}

export interface ImportQuestionDraftInput {
  readonly bankId: string;
  readonly rawPayload:
    | string
    | Record<string, unknown>
    | ReadonlyArray<unknown>;
  readonly sourceLabel?: string;
}

export interface ImportQuestionDraftResult {
  readonly bankId: string;
  readonly importedQuestions: QuestionRecord[];
  readonly stagedCount: number;
  readonly autoPublished: false;
  readonly publishedTestId: null;
  readonly warnings: string[];
  readonly skippedItems: Array<{ index: number; reason: string }>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

/**
 * Stages Prompt Studio / external JSON question batches into a target Question Bank
 * with mandatory `verificationStatus: 'imported_unverified'`.
 * Never auto-verifies official claims and NEVER auto-publishes any test (Blueprint §19.4).
 */
export async function importQuestionDraftFromPromptStudio(
  input: ImportQuestionDraftInput,
  actorOrUserId: string | QuestionBankActorContext,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
): Promise<ImportQuestionDraftResult> {
  const safeBankId = assertValidQuestionBankId(input.bankId, 'bankId');
  const actor = resolveActorContext(actorOrUserId);

  const bank = await repository.getBankById(safeBankId);
  if (!bank) {
    throw new QuestionBankRepositoryError(
      'BANK_NOT_FOUND',
      `Question bank "${safeBankId}" not found.`,
    );
  }
  assertBankWriteAuthorized(bank, actor);

  let parsedPayload: Record<string, unknown>;
  if (typeof input.rawPayload === 'string') {
    const trimmed = input.rawPayload.trim();
    if (!trimmed) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        'Prompt Studio question import payload is empty.',
      );
    }
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        parsedPayload = { questions: parsed };
      } else if (isPlainObject(parsed)) {
        parsedPayload = parsed;
      } else {
        throw new Error('Root must be a JSON object or array of questions.');
      }
    } catch (err) {
      throw new QuestionBankRepositoryError(
        'INVALID_QUESTION_BANK_INPUT',
        err instanceof Error
          ? `Invalid question import JSON: ${err.message}`
          : 'Invalid question import JSON.',
      );
    }
  } else if (Array.isArray(input.rawPayload)) {
    parsedPayload = { questions: input.rawPayload };
  } else if (isPlainObject(input.rawPayload)) {
    parsedPayload = input.rawPayload;
  } else {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      'Prompt Studio question import payload must be a JSON string, object, or array.',
    );
  }

  const warnings: string[] = [];
  if (
    parsedPayload.publishTest === true ||
    parsedPayload.auto_publish === true ||
    parsedPayload.autoPublish === true
  ) {
    warnings.push(
      'Auto-publish directive was blocked: Prompt Studio imports stage questions as Question Bank drafts only and never publish tests automatically.',
    );
  }

  const rawQuestions = Array.isArray(parsedPayload.questions)
    ? parsedPayload.questions
    : null;
  if (!rawQuestions || rawQuestions.length === 0) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      'Question import payload must include a non-empty "questions" array.',
    );
  }

  const sourceLabel =
    asTrimmedString(input.sourceLabel) ??
    asTrimmedString(parsedPayload.source_attribution) ??
    asTrimmedString(parsedPayload.sourceAttribution) ??
    'Prompt Studio external JSON draft import';

  const importedQuestions: QuestionRecord[] = [];
  const skippedItems: Array<{ index: number; reason: string }> = [];
  const seenStems = new Set<string>();

  for (let i = 0; i < rawQuestions.length; i++) {
    const rawItem = rawQuestions[i];
    if (!isPlainObject(rawItem)) {
      skippedItems.push({ index: i, reason: 'Entry is not a JSON object.' });
      continue;
    }

    const stemRichText =
      asTrimmedString(rawItem.stemRichText) ??
      asTrimmedString(rawItem.stem_rich_text) ??
      asTrimmedString(rawItem.stem);

    if (!stemRichText) {
      skippedItems.push({
        index: i,
        reason: 'Missing required non-empty question stem.',
      });
      continue;
    }

    const stemKey = stemRichText.toLowerCase();
    if (seenStems.has(stemKey)) {
      warnings.push(
        `Duplicate question stem detected at index ${i}; skipped duplicate entry.`,
      );
      skippedItems.push({
        index: i,
        reason: 'Duplicate question stem within import batch.',
      });
      continue;
    }
    seenStems.add(stemKey);

    const rawType =
      asTrimmedString(rawItem.questionType) ??
      asTrimmedString(rawItem.question_type) ??
      'single_choice_mcq';
    if (!VALID_QUESTION_TYPES.has(rawType as QuestionTypeKind)) {
      skippedItems.push({
        index: i,
        reason: `Unsupported questionType "${rawType}".`,
      });
      continue;
    }
    const questionType = rawType as QuestionTypeKind;

    const rawDifficulty =
      asTrimmedString(rawItem.difficulty) ?? 'medium';
    const difficulty: QuestionDifficulty = VALID_QUESTION_DIFFICULTIES.has(
      rawDifficulty as QuestionDifficulty,
    )
      ? (rawDifficulty as QuestionDifficulty)
      : 'medium';

    const marks =
      typeof rawItem.marks === 'number' &&
      Number.isFinite(rawItem.marks) &&
      rawItem.marks > 0
        ? rawItem.marks
        : 1;
    const negativeMarks =
      typeof rawItem.negativeMarks === 'number' &&
      Number.isFinite(rawItem.negativeMarks) &&
      rawItem.negativeMarks >= 0
        ? rawItem.negativeMarks
        : typeof rawItem.negative_marks === 'number' &&
            Number.isFinite(rawItem.negative_marks) &&
            rawItem.negative_marks >= 0
          ? rawItem.negative_marks
          : 0;

    const requestedStatus = (asTrimmedString(rawItem.verificationStatus) ??
      asTrimmedString(rawItem.verification_status)) as
      | QuestionVerificationStatus
      | null;
    if (requestedStatus === 'officially_verified') {
      warnings.push(
        `Question at index ${i} attempted to claim "officially_verified"; forced to "imported_unverified" per Principle 15.`,
      );
    }

    const rawOptions = Array.isArray(rawItem.options)
      ? (rawItem.options as QuestionOptionItem[])
      : undefined;
    const rawMedia = Array.isArray(rawItem.mediaAttachments)
      ? (rawItem.mediaAttachments as QuestionMediaAttachment[])
      : Array.isArray(rawItem.media_attachments)
        ? (rawItem.media_attachments as QuestionMediaAttachment[])
        : undefined;

    const rawEvaluation = (asTrimmedString(rawItem.evaluationMethod) ??
      asTrimmedString(rawItem.evaluation_method) ??
      QUESTION_TYPE_REGISTRY[questionType].defaultEvaluationMethod) as QuestionEvaluationMethod;

    const rawTags = Array.isArray(rawItem.tags)
      ? rawItem.tags.filter((t): t is string => typeof t === 'string')
      : undefined;

    try {
      const created = await repository.createQuestion({
        bankId: bank.id,
        ownerUserId: actor.userId,
        tenantId: bank.tenantId,
        questionType,
        stemRichText,
        passageText:
          asTrimmedString(rawItem.passageText) ??
          asTrimmedString(rawItem.passage_text),
        mediaAttachments: rawMedia,
        options: rawOptions,
        answerKeySummary:
          asTrimmedString(rawItem.answerKeySummary) ??
          asTrimmedString(rawItem.answer_key_summary) ??
          asTrimmedString(rawItem.answer),
        explanationRichText:
          asTrimmedString(rawItem.explanationRichText) ??
          asTrimmedString(rawItem.explanation_rich_text) ??
          asTrimmedString(rawItem.explanation),
        rubricText:
          asTrimmedString(rawItem.rubricText) ??
          asTrimmedString(rawItem.rubric_text),
        marks,
        negativeMarks,
        difficulty,
        evaluationMethod: rawEvaluation,
        syllabusId:
          asTrimmedString(rawItem.syllabusId) ??
          asTrimmedString(rawItem.syllabus_id) ??
          bank.syllabusId,
        subjectId:
          asTrimmedString(rawItem.subjectId) ??
          asTrimmedString(rawItem.subject_id) ??
          bank.subjectId,
        topicId:
          asTrimmedString(rawItem.topicId) ??
          asTrimmedString(rawItem.topic_id),
        subtopicId:
          asTrimmedString(rawItem.subtopicId) ??
          asTrimmedString(rawItem.subtopic_id),
        tags: rawTags,
        sourceAttribution:
          asTrimmedString(rawItem.sourceAttribution) ??
          asTrimmedString(rawItem.source_attribution) ??
          sourceLabel,
        // Force imported drafts to imported_unverified (never auto-verify)
        verificationStatus: 'imported_unverified',
        isImported: true,
        isAiGenerated: true,
        hasOfficialEvidence: false,
      });
      importedQuestions.push(created);
    } catch (err) {
      skippedItems.push({
        index: i,
        reason:
          err instanceof Error
            ? err.message
            : 'Invalid question entry in import batch.',
      });
    }
  }

  if (importedQuestions.length === 0) {
    throw new QuestionBankRepositoryError(
      'INVALID_QUESTION_BANK_INPUT',
      `No valid questions could be staged from import batch (${skippedItems.map((s) => `#${s.index}: ${s.reason}`).join('; ')}).`,
    );
  }

  await AuditEventLogger.logEventBestEffort({
    eventType: 'question_bank.draft_imported',
    actorUserId: actor.userId,
    actorRoleContext: bank.scope === 'institution' ? 'teacher' : 'learner',
    tenantId: bank.tenantId,
    targetResourceType: 'question_bank',
    targetResourceId: bank.id,
    outcome: 'success',
    reasonCode: 'QUESTION_BANK_DRAFT_IMPORTED',
    requestId: `qbank-import-${bank.id}-${Date.now()}`,
    metadata: {
      stagedCount: importedQuestions.length,
      skippedCount: skippedItems.length,
      autoPublished: false,
      verificationStatus: 'imported_unverified',
    },
  });

  return {
    bankId: bank.id,
    importedQuestions,
    stagedCount: importedQuestions.length,
    autoPublished: false,
    publishedTestId: null,
    warnings,
    skippedItems,
  };
}

export interface CheckQuestionBankAccessInput {
  readonly principalUserId: string | null;
  readonly bankId: string;
  readonly action?: EntitlementAction;
  readonly tenantId?: string | null;
  readonly bankOverride?: QuestionBankRecord;
  readonly now?: Date;
}

export async function checkQuestionBankAccessWithEntitlement(
  input: CheckQuestionBankAccessInput,
  repository: QuestionBankRepository = getActiveQuestionBankRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<EntitlementCheckResult> {
  const bank =
    input.bankOverride ?? (await repository.getBankById(input.bankId));

  if (!bank) {
    if (!input.principalUserId || input.principalUserId.trim().length === 0) {
      return { allowed: false, reasonCode: 'DENIED_UNAUTHENTICATED' };
    }
    return { allowed: false, reasonCode: 'DENIED_NO_ENTITLEMENT' };
  }

  return EntitlementService.evaluateAccess(
    {
      principalUserId: input.principalUserId,
      resourceType: 'question_bank',
      resourceId: bank.id,
      action: input.action ?? 'read',
      tenantId: input.tenantId !== undefined ? input.tenantId : bank.tenantId,
      resourceOwnerUserId: bank.ownerUserId,
      resourceVisibility: bank.visibility,
      now: input.now,
    },
    entitlementRepo,
  );
}

export const QuestionBankService = {
  createQuestionBank,
  getQuestionBankById,
  listQuestionBanks,
  createQuestionEntry,
  getQuestionEntryById,
  reviseQuestionEntry,
  buildImmutableQuestionSnapshot,
  listQuestionsForBank,
  importQuestionDraftFromPromptStudio,
  checkQuestionBankAccessWithEntitlement,
} as const;
