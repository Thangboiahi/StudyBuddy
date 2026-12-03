import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  buildImmutableQuestionSnapshot,
  createQuestionEntry,
  importQuestionDraftFromPromptStudio,
  listQuestionsForBank,
  reviseQuestionEntry,
} from '@/server/question-bank/question-bank-service';
import {
  VALID_QUESTION_DIFFICULTIES,
  VALID_QUESTION_TYPES,
  VALID_QUESTION_VERIFICATION_STATUSES,
  type QuestionDifficulty,
  type QuestionListFilter,
  type QuestionTypeKind,
  type QuestionVerificationStatus,
} from '@/server/question-bank/types';
import {
  buildQuestionBankActorContext,
  mapQuestionBankErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '../_helpers';

const QuestionTypeEnum = z.enum([
  'single_choice_mcq',
  'multiple_choice_mcq',
  'true_false',
  'fill_in_blank',
  'numerical',
  'match_the_following',
  'assertion_reason',
  'ordering',
  'short_answer',
  'long_answer',
  'essay',
  'derivation',
  'case_study',
  'passage_based',
  'media_question',
]);

const QuestionDifficultyEnum = z.enum([
  'easy',
  'medium',
  'hard',
  'olympiad_advanced',
]);

const QuestionEvaluationMethodEnum = z.enum([
  'deterministic_auto',
  'ai_assisted_rubric',
  'manual_teacher',
  'hybrid',
]);

const QuestionVerificationStatusEnum = z.enum([
  'draft',
  'imported_unverified',
  'user_reviewed',
  'community_reviewed',
  'officially_verified',
]);

const QuestionOptionItemSchema = z.object({
  id: z.string().trim().min(1).max(128),
  label: z.string().trim().min(1).max(64),
  text: z.string().trim().min(1).max(2000),
  isCorrect: z.boolean().optional(),
  matchTarget: z.string().trim().max(500).nullable().optional(),
  orderIndex: z.number().int().min(0).max(100).nullable().optional(),
  mediaRefs: z.array(z.string().trim().min(1).max(128)).max(10).optional(),
});

const QuestionMediaAttachmentSchema = z.object({
  id: z.string().trim().min(1).max(128),
  filename: z.string().trim().min(1).max(255),
  mediaType: z.enum(['image', 'diagram', 'audio', 'video']),
  caption: z.string().trim().max(500).nullable().optional(),
  altText: z.string().trim().max(500).nullable().optional(),
  targetSlot: z.enum(['stem', 'option', 'explanation']),
  optionId: z.string().trim().max(128).nullable().optional(),
});

const CreateQuestionActionSchema = z.object({
  action: z.literal('create'),
  bankId: z.string().trim().min(1).max(128),
  questionType: QuestionTypeEnum,
  stemRichText: z.string().trim().min(1).max(8000),
  passageText: z.string().trim().max(12000).nullable().optional(),
  mediaAttachments: z.array(QuestionMediaAttachmentSchema).max(20).optional(),
  options: z.array(QuestionOptionItemSchema).max(20).optional(),
  answerKeySummary: z.string().trim().max(2000).nullable().optional(),
  explanationRichText: z.string().trim().max(8000).nullable().optional(),
  rubricText: z.string().trim().max(8000).nullable().optional(),
  marks: z.number().positive().max(1000),
  negativeMarks: z.number().min(0).max(1000).optional(),
  difficulty: QuestionDifficultyEnum,
  evaluationMethod: QuestionEvaluationMethodEnum.optional(),
  syllabusId: z.string().trim().min(1).max(128).nullable().optional(),
  subjectId: z.string().trim().min(1).max(128).nullable().optional(),
  topicId: z.string().trim().min(1).max(128).nullable().optional(),
  subtopicId: z.string().trim().min(1).max(128).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(64)).max(25).optional(),
  sourceAttribution: z.string().trim().max(500).optional(),
  verificationStatus: QuestionVerificationStatusEnum.optional(),
  isImported: z.boolean().optional(),
  isAiGenerated: z.boolean().optional(),
  hasOfficialEvidence: z.boolean().optional(),
});

const ReviseQuestionActionSchema = z.object({
  action: z.literal('revise'),
  questionId: z.string().trim().min(1).max(128),
  questionType: QuestionTypeEnum.optional(),
  stemRichText: z.string().trim().min(1).max(8000).optional(),
  passageText: z.string().trim().max(12000).nullable().optional(),
  mediaAttachments: z.array(QuestionMediaAttachmentSchema).max(20).optional(),
  options: z.array(QuestionOptionItemSchema).max(20).optional(),
  answerKeySummary: z.string().trim().max(2000).nullable().optional(),
  explanationRichText: z.string().trim().max(8000).nullable().optional(),
  rubricText: z.string().trim().max(8000).nullable().optional(),
  marks: z.number().positive().max(1000).optional(),
  negativeMarks: z.number().min(0).max(1000).optional(),
  difficulty: QuestionDifficultyEnum.optional(),
  evaluationMethod: QuestionEvaluationMethodEnum.optional(),
  syllabusId: z.string().trim().min(1).max(128).nullable().optional(),
  subjectId: z.string().trim().min(1).max(128).nullable().optional(),
  topicId: z.string().trim().min(1).max(128).nullable().optional(),
  subtopicId: z.string().trim().min(1).max(128).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(64)).max(25).optional(),
  sourceAttribution: z.string().trim().max(500).optional(),
  verificationStatus: QuestionVerificationStatusEnum.optional(),
  hasOfficialEvidence: z.boolean().optional(),
});

const ImportDraftQuestionActionSchema = z.object({
  action: z.literal('import_draft'),
  bankId: z.string().trim().min(1).max(128),
  rawPayload: z.union([
    z.string().min(1).max(250_000),
    z.record(z.string(), z.unknown()),
    z.array(z.unknown()).min(1).max(200),
  ]),
  sourceLabel: z.string().trim().max(300).optional(),
});

const QuestionMutationSchema = z.discriminatedUnion('action', [
  CreateQuestionActionSchema,
  ReviseQuestionActionSchema,
  ImportDraftQuestionActionSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const bankId = request.nextUrl.searchParams.get('bankId')?.trim();
  if (!bankId) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Query parameter "bankId" is required.',
        },
      },
      400,
    );
  }

  const rawType = request.nextUrl.searchParams.get('questionType')?.trim();
  if (rawType && !VALID_QUESTION_TYPES.has(rawType as QuestionTypeKind)) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid questionType filter.',
        },
      },
      400,
    );
  }

  const rawDifficulty = request.nextUrl.searchParams.get('difficulty')?.trim();
  if (
    rawDifficulty &&
    !VALID_QUESTION_DIFFICULTIES.has(rawDifficulty as QuestionDifficulty)
  ) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid difficulty filter.',
        },
      },
      400,
    );
  }

  const rawStatus = request.nextUrl
    .searchParams.get('verificationStatus')
    ?.trim();
  if (
    rawStatus &&
    !VALID_QUESTION_VERIFICATION_STATUSES.has(
      rawStatus as QuestionVerificationStatus,
    )
  ) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid verificationStatus filter.',
        },
      },
      400,
    );
  }

  const tag = request.nextUrl.searchParams.get('tag')?.trim() || undefined;
  const topicId =
    request.nextUrl.searchParams.get('topicId')?.trim() || undefined;
  const syllabusId =
    request.nextUrl.searchParams.get('syllabusId')?.trim() || undefined;
  const searchQuery =
    request.nextUrl.searchParams.get('query')?.trim() ||
    request.nextUrl.searchParams.get('search')?.trim() ||
    undefined;

  const filters: QuestionListFilter = {
    questionType: (rawType as QuestionTypeKind | undefined) || undefined,
    difficulty: (rawDifficulty as QuestionDifficulty | undefined) || undefined,
    verificationStatus:
      (rawStatus as QuestionVerificationStatus | undefined) || undefined,
    tag,
    topicId,
    syllabusId,
    search: searchQuery,
  };

  try {
    const questions = await listQuestionsForBank(
      bankId,
      buildQuestionBankActorContext(auth.session),
      filters,
    );
    return noStoreJson({ questions }, 200);
  } catch (error) {
    return mapQuestionBankErrorToResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
      },
      400,
    );
  }

  const parsed = QuestionMutationSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Invalid question mutation payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  const actor = buildQuestionBankActorContext(auth.session);

  try {
    if (parsed.data.action === 'create') {
      const question = await createQuestionEntry(
        {
          bankId: parsed.data.bankId,
          ownerUserId: auth.session.userId,
          questionType: parsed.data.questionType,
          stemRichText: parsed.data.stemRichText,
          passageText: parsed.data.passageText ?? null,
          mediaAttachments: parsed.data.mediaAttachments?.map((m) => ({
            ...m,
            caption: m.caption ?? null,
            altText: m.altText ?? null,
            optionId: m.optionId ?? null,
          })),
          options: parsed.data.options?.map((o) => ({
            ...o,
            matchTarget: o.matchTarget ?? null,
            orderIndex: o.orderIndex ?? null,
          })),
          answerKeySummary: parsed.data.answerKeySummary ?? null,
          explanationRichText: parsed.data.explanationRichText ?? null,
          rubricText: parsed.data.rubricText ?? null,
          marks: parsed.data.marks,
          negativeMarks: parsed.data.negativeMarks,
          difficulty: parsed.data.difficulty,
          evaluationMethod: parsed.data.evaluationMethod,
          syllabusId: parsed.data.syllabusId ?? null,
          subjectId: parsed.data.subjectId ?? null,
          topicId: parsed.data.topicId ?? null,
          subtopicId: parsed.data.subtopicId ?? null,
          tags: parsed.data.tags,
          sourceAttribution: parsed.data.sourceAttribution,
          verificationStatus: parsed.data.verificationStatus,
          isImported: parsed.data.isImported,
          isAiGenerated: parsed.data.isAiGenerated,
          hasOfficialEvidence:
            actor.isVerifiedCurator === true &&
            parsed.data.hasOfficialEvidence === true,
        },
        actor,
      );
      return noStoreJson({ question }, 201);
    }

    if (parsed.data.action === 'revise') {
      const question = await reviseQuestionEntry(
        parsed.data.questionId,
        actor,
        {
          questionType: parsed.data.questionType,
          stemRichText: parsed.data.stemRichText,
          passageText: parsed.data.passageText,
          mediaAttachments: parsed.data.mediaAttachments?.map((m) => ({
            ...m,
            caption: m.caption ?? null,
            altText: m.altText ?? null,
            optionId: m.optionId ?? null,
          })),
          options: parsed.data.options?.map((o) => ({
            ...o,
            matchTarget: o.matchTarget ?? null,
            orderIndex: o.orderIndex ?? null,
          })),
          answerKeySummary: parsed.data.answerKeySummary,
          explanationRichText: parsed.data.explanationRichText,
          rubricText: parsed.data.rubricText,
          marks: parsed.data.marks,
          negativeMarks: parsed.data.negativeMarks,
          difficulty: parsed.data.difficulty,
          evaluationMethod: parsed.data.evaluationMethod,
          syllabusId: parsed.data.syllabusId,
          subjectId: parsed.data.subjectId,
          topicId: parsed.data.topicId,
          subtopicId: parsed.data.subtopicId,
          tags: parsed.data.tags,
          sourceAttribution: parsed.data.sourceAttribution,
          verificationStatus: parsed.data.verificationStatus,
          hasOfficialEvidence:
            actor.isVerifiedCurator === true &&
            parsed.data.hasOfficialEvidence === true,
        },
      );
      const snapshot = buildImmutableQuestionSnapshot(question);
      return noStoreJson({ question, snapshot }, 200);
    }

    // action === 'import_draft'
    const result = await importQuestionDraftFromPromptStudio(
      {
        bankId: parsed.data.bankId,
        rawPayload: parsed.data.rawPayload,
        sourceLabel: parsed.data.sourceLabel,
      },
      actor,
    );

    return noStoreJson(
      {
        questions: result.importedQuestions,
        importedCount: result.stagedCount,
        stagedCount: result.stagedCount,
        autoPublished: result.autoPublished,
        publishedTestId: result.publishedTestId,
        warnings: result.warnings,
        skippedItems: result.skippedItems,
        creditsConsumed: 0,
      },
      201,
    );
  } catch (error) {
    return mapQuestionBankErrorToResponse(error);
  }
}
