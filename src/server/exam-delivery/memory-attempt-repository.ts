import 'server-only';
import {
  ExamDeliveryRepositoryError,
  VALID_ATTEMPT_MODES,
  VALID_ATTEMPT_SECTION_STATUSES,
  VALID_ATTEMPT_STATUSES,
  VALID_ATTEMPT_WORKSPACE_SCOPES,
  assertValidExamDeliveryId,
  type AttemptAnswerRecord,
  type AttemptListFilter,
  type AttemptRepository,
  type AttemptSectionRuntime,
  type TestAttemptRecord,
} from './types';

export function deepCloneAttempt<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function validateAttemptRecordFields(record: TestAttemptRecord): void {
  assertValidExamDeliveryId(record.id, 'attemptId');
  assertValidExamDeliveryId(record.ownerUserId, 'ownerUserId');
  assertValidExamDeliveryId(record.testId, 'testId');
  assertValidExamDeliveryId(
    record.publishedSnapshotId,
    'publishedSnapshotId',
  );

  if (record.schemaVersion !== 1) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      'Attempt schemaVersion must be 1.',
    );
  }

  if (!VALID_ATTEMPT_WORKSPACE_SCOPES.has(record.workspaceScope)) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Invalid attempt workspaceScope "${String(record.workspaceScope)}".`,
    );
  }

  if (record.workspaceScope === 'institution') {
    if (!record.tenantId || record.tenantId.trim().length === 0) {
      throw new ExamDeliveryRepositoryError(
        'VALIDATION_ERROR',
        'Institutional attempts require a non-empty tenantId.',
      );
    }
    assertValidExamDeliveryId(record.tenantId, 'tenantId');
  }

  if (!VALID_ATTEMPT_MODES.has(record.mode)) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Invalid attempt mode "${String(record.mode)}".`,
    );
  }

  if (!VALID_ATTEMPT_STATUSES.has(record.status)) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      `Invalid attempt status "${String(record.status)}".`,
    );
  }

  if (
    typeof record.attemptNumber !== 'number' ||
    !Number.isInteger(record.attemptNumber) ||
    record.attemptNumber < 1
  ) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      'attemptNumber must be a positive integer.',
    );
  }

  if (
    !Array.isArray(record.sectionRuntimes) ||
    record.sectionRuntimes.length === 0
  ) {
    throw new ExamDeliveryRepositoryError(
      'VALIDATION_ERROR',
      'Attempt must contain at least one sectionRuntime.',
    );
  }

  for (const sec of record.sectionRuntimes) {
    assertValidExamDeliveryId(sec.sectionId, 'sectionId');
    if (!VALID_ATTEMPT_SECTION_STATUSES.has(sec.status)) {
      throw new ExamDeliveryRepositoryError(
        'VALIDATION_ERROR',
        `Invalid sectionRuntime status "${String(sec.status)}".`,
      );
    }
  }
}

export class MemoryAttemptRepository implements AttemptRepository {
  readonly providerName = 'memory-exam-delivery';
  private readonly attempts = new Map<string, TestAttemptRecord>();
  private sequence = 0;

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.attempts.clear();
    this.sequence = 0;
  }

  nextAttemptId(): string {
    this.sequence += 1;
    return `att-${this.sequence}`;
  }

  async createAttempt(record: TestAttemptRecord): Promise<TestAttemptRecord> {
    validateAttemptRecordFields(record);
    if (this.attempts.has(record.id)) {
      throw new ExamDeliveryRepositoryError(
        'VALIDATION_ERROR',
        `Attempt "${record.id}" already exists.`,
      );
    }
    const cloned = deepCloneAttempt(record);
    this.attempts.set(cloned.id, cloned);
    return deepCloneAttempt(cloned);
  }

  async getAttemptById(attemptId: string): Promise<TestAttemptRecord | null> {
    const safeId = assertValidExamDeliveryId(attemptId, 'attemptId');
    const found = this.attempts.get(safeId);
    return found ? deepCloneAttempt(found) : null;
  }

  async saveAttempt(record: TestAttemptRecord): Promise<TestAttemptRecord> {
    validateAttemptRecordFields(record);
    if (!this.attempts.has(record.id)) {
      throw new ExamDeliveryRepositoryError(
        'NOT_FOUND',
        `Attempt "${record.id}" not found.`,
      );
    }
    const cloned: TestAttemptRecord = {
      ...deepCloneAttempt(record),
      sectionRuntimes: deepCloneAttempt<AttemptSectionRuntime[]>(
        record.sectionRuntimes,
      ),
      answersByQuestionSnapshotId: deepCloneAttempt<
        Record<string, AttemptAnswerRecord>
      >(record.answersByQuestionSnapshotId),
    };
    this.attempts.set(cloned.id, cloned);
    return deepCloneAttempt(cloned);
  }

  async listAttempts(filter?: AttemptListFilter): Promise<TestAttemptRecord[]> {
    const results: TestAttemptRecord[] = [];
    for (const attempt of this.attempts.values()) {
      if (
        filter?.ownerUserId !== undefined &&
        attempt.ownerUserId !== filter.ownerUserId
      ) {
        continue;
      }
      if (filter?.testId !== undefined && attempt.testId !== filter.testId) {
        continue;
      }
      if (
        filter?.publishedSnapshotId !== undefined &&
        attempt.publishedSnapshotId !== filter.publishedSnapshotId
      ) {
        continue;
      }
      if (filter?.mode !== undefined && attempt.mode !== filter.mode) {
        continue;
      }
      if (filter?.status !== undefined && attempt.status !== filter.status) {
        continue;
      }
      if (
        filter?.tenantId !== undefined &&
        attempt.tenantId !== filter.tenantId
      ) {
        continue;
      }
      results.push(deepCloneAttempt(attempt));
    }

    results.sort((a, b) => {
      if (a.attemptNumber !== b.attemptNumber) {
        return a.attemptNumber - b.attemptNumber;
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
    return results;
  }

  async findByOwnerAndTest(
    ownerUserId: string,
    testId: string,
  ): Promise<TestAttemptRecord[]> {
    const safeOwnerId = assertValidExamDeliveryId(ownerUserId, 'ownerUserId');
    const safeTestId = assertValidExamDeliveryId(testId, 'testId');
    return this.listAttempts({
      ownerUserId: safeOwnerId,
      testId: safeTestId,
    });
  }

  async findByOwnerAndIdempotencyKey(
    ownerUserId: string,
    submissionIdempotencyKey: string,
  ): Promise<TestAttemptRecord | null> {
    const safeOwnerId = assertValidExamDeliveryId(ownerUserId, 'ownerUserId');
    const trimmedKey = submissionIdempotencyKey.trim();
    if (!trimmedKey) return null;

    for (const attempt of this.attempts.values()) {
      if (
        attempt.ownerUserId === safeOwnerId &&
        attempt.submissionIdempotencyKey === trimmedKey
      ) {
        return deepCloneAttempt(attempt);
      }
    }
    return null;
  }
}
