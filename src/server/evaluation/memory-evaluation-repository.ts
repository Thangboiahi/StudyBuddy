import 'server-only';
import { VALID_ATTEMPT_MODES } from '@/server/exam-delivery/types';
import {
  VALID_EVALUATION_METHODS,
  VALID_QUESTION_TYPES,
} from '@/server/question-bank/types';
import {
  EvaluationRepositoryError,
  VALID_EVALUATION_RELEASE_STATUSES,
  VALID_EVALUATION_STATUSES,
  VALID_EVALUATION_WORKSPACE_SCOPES,
  VALID_QUESTION_EVALUATION_FINAL_SOURCES,
  assertValidEvaluationId,
  type AttemptEvaluationRecord,
  type EvaluationListFilter,
  type EvaluationRepository,
  type QuestionEvaluationEntry,
  type RecalculationRecord,
} from './types';

export function deepCloneEvaluation<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function validateEvaluationRecordFields(
  record: AttemptEvaluationRecord,
): void {
  assertValidEvaluationId(record.id, 'evaluationId');
  assertValidEvaluationId(record.ownerUserId, 'ownerUserId');
  assertValidEvaluationId(record.attemptId, 'attemptId');
  assertValidEvaluationId(record.testId, 'testId');
  assertValidEvaluationId(
    record.publishedSnapshotId,
    'publishedSnapshotId',
  );

  if (record.schemaVersion !== 1) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      'AttemptEvaluationRecord schemaVersion must be 1.',
    );
  }

  if (!VALID_EVALUATION_WORKSPACE_SCOPES.has(record.workspaceScope)) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid evaluation workspaceScope "${String(record.workspaceScope)}".`,
    );
  }

  if (record.workspaceScope === 'institution') {
    if (!record.tenantId || record.tenantId.trim().length === 0) {
      throw new EvaluationRepositoryError(
        'VALIDATION_ERROR',
        'Institutional evaluations require a non-empty tenantId.',
      );
    }
    assertValidEvaluationId(record.tenantId, 'tenantId');
  }

  if (!VALID_ATTEMPT_MODES.has(record.mode)) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid evaluation attempt mode "${String(record.mode)}".`,
    );
  }

  if (!VALID_EVALUATION_STATUSES.has(record.evaluationStatus)) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid evaluationStatus "${String(record.evaluationStatus)}".`,
    );
  }

  if (!VALID_EVALUATION_RELEASE_STATUSES.has(record.releaseStatus)) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      `Invalid releaseStatus "${String(record.releaseStatus)}".`,
    );
  }

  if (
    !Array.isArray(record.questionEvaluations) ||
    record.questionEvaluations.length === 0
  ) {
    throw new EvaluationRepositoryError(
      'VALIDATION_ERROR',
      'AttemptEvaluationRecord must contain at least one questionEvaluation.',
    );
  }

  for (const qEval of record.questionEvaluations) {
    assertValidEvaluationId(qEval.questionSnapshotId, 'questionSnapshotId');
    assertValidEvaluationId(qEval.sectionId, 'sectionId');
    if (!VALID_QUESTION_TYPES.has(qEval.questionType)) {
      throw new EvaluationRepositoryError(
        'VALIDATION_ERROR',
        `Invalid questionType "${String(qEval.questionType)}".`,
      );
    }
    if (!VALID_EVALUATION_METHODS.has(qEval.evaluationMethod)) {
      throw new EvaluationRepositoryError(
        'VALIDATION_ERROR',
        `Invalid evaluationMethod "${String(qEval.evaluationMethod)}".`,
      );
    }
    if (!VALID_QUESTION_EVALUATION_FINAL_SOURCES.has(qEval.finalSource)) {
      throw new EvaluationRepositoryError(
        'VALIDATION_ERROR',
        `Invalid finalSource "${String(qEval.finalSource)}".`,
      );
    }
  }
}

export class MemoryEvaluationRepository implements EvaluationRepository {
  readonly providerName = 'memory-evaluation';
  private readonly evaluations = new Map<string, AttemptEvaluationRecord>();
  private sequence = 0;

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.evaluations.clear();
    this.sequence = 0;
  }

  nextEvaluationId(): string {
    this.sequence += 1;
    return `eval-${this.sequence}`;
  }

  async createEvaluation(
    record: AttemptEvaluationRecord,
  ): Promise<AttemptEvaluationRecord> {
    validateEvaluationRecordFields(record);
    if (this.evaluations.has(record.id)) {
      throw new EvaluationRepositoryError(
        'VALIDATION_ERROR',
        `Evaluation "${record.id}" already exists.`,
      );
    }
    const existingForAttempt = await this.getEvaluationByAttemptId(
      record.attemptId,
    );
    if (existingForAttempt) {
      throw new EvaluationRepositoryError(
        'VALIDATION_ERROR',
        `Evaluation for attempt "${record.attemptId}" already exists.`,
      );
    }
    const cloned = deepCloneEvaluation(record);
    this.evaluations.set(cloned.id, cloned);
    return deepCloneEvaluation(cloned);
  }

  async getEvaluationById(
    evaluationId: string,
  ): Promise<AttemptEvaluationRecord | null> {
    const safeId = assertValidEvaluationId(evaluationId, 'evaluationId');
    const found = this.evaluations.get(safeId);
    return found ? deepCloneEvaluation(found) : null;
  }

  async getEvaluationByAttemptId(
    attemptId: string,
  ): Promise<AttemptEvaluationRecord | null> {
    const safeAttemptId = assertValidEvaluationId(attemptId, 'attemptId');
    for (const evaluation of this.evaluations.values()) {
      if (evaluation.attemptId === safeAttemptId) {
        return deepCloneEvaluation(evaluation);
      }
    }
    return null;
  }

  async saveEvaluation(
    record: AttemptEvaluationRecord,
  ): Promise<AttemptEvaluationRecord> {
    validateEvaluationRecordFields(record);
    if (!this.evaluations.has(record.id)) {
      throw new EvaluationRepositoryError(
        'NOT_FOUND',
        `Evaluation "${record.id}" not found.`,
      );
    }
    const cloned: AttemptEvaluationRecord = {
      ...deepCloneEvaluation(record),
      questionEvaluations: deepCloneEvaluation<QuestionEvaluationEntry[]>(
        record.questionEvaluations,
      ),
      recalculationHistory: deepCloneEvaluation<RecalculationRecord[]>(
        record.recalculationHistory,
      ),
    };
    this.evaluations.set(cloned.id, cloned);
    return deepCloneEvaluation(cloned);
  }

  async listEvaluations(
    filter?: EvaluationListFilter,
  ): Promise<AttemptEvaluationRecord[]> {
    const results: AttemptEvaluationRecord[] = [];
    for (const evaluation of this.evaluations.values()) {
      if (
        filter?.ownerUserId !== undefined &&
        evaluation.ownerUserId !== filter.ownerUserId
      ) {
        continue;
      }
      if (filter?.testId !== undefined && evaluation.testId !== filter.testId) {
        continue;
      }
      if (
        filter?.attemptId !== undefined &&
        evaluation.attemptId !== filter.attemptId
      ) {
        continue;
      }
      if (
        filter?.publishedSnapshotId !== undefined &&
        evaluation.publishedSnapshotId !== filter.publishedSnapshotId
      ) {
        continue;
      }
      if (filter?.mode !== undefined && evaluation.mode !== filter.mode) {
        continue;
      }
      if (
        filter?.releaseStatus !== undefined &&
        evaluation.releaseStatus !== filter.releaseStatus
      ) {
        continue;
      }
      if (
        filter?.evaluationStatus !== undefined &&
        evaluation.evaluationStatus !== filter.evaluationStatus
      ) {
        continue;
      }
      if (
        filter?.tenantId !== undefined &&
        evaluation.tenantId !== filter.tenantId
      ) {
        continue;
      }
      results.push(deepCloneEvaluation(evaluation));
    }

    results.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return results;
  }
}
