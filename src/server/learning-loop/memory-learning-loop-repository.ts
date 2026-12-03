import 'server-only';
import {
  LearningLoopRepositoryError,
  VALID_LINKED_ACTIVITY_KINDS,
  assertValidLearningLoopId,
  assertValidTopicKey,
  type LearningLoopRepository,
  type PlanActivityAssessmentLink,
  type TopicMasteryRecord,
} from './types';

export function deepCloneLearningLoop<T>(value: T): T {
  return structuredClone(value);
}

export function validateLinkFields(link: PlanActivityAssessmentLink): void {
  assertValidLearningLoopId(link.id, 'linkId');
  assertValidLearningLoopId(link.ownerUserId, 'ownerUserId');
  assertValidLearningLoopId(link.instanceId, 'instanceId');
  assertValidLearningLoopId(link.scheduleItemId, 'scheduleItemId');

  if (!VALID_LINKED_ACTIVITY_KINDS.has(link.kind)) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      `Invalid linked activity kind "${String(link.kind)}".`,
    );
  }
  if (link.workspaceScope !== 'personal') {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'PlanActivityAssessmentLink workspaceScope must be "personal".',
    );
  }
  if (link.testId !== null) {
    assertValidLearningLoopId(link.testId, 'testId');
  }
  if (link.publishedSnapshotId !== null) {
    assertValidLearningLoopId(link.publishedSnapshotId, 'publishedSnapshotId');
  }
  const title = link.titleSnapshot.trim();
  if (title.length === 0 || title.length > 200) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'Link titleSnapshot must be between 1 and 200 characters.',
    );
  }
}

export function validateTopicMasteryFields(record: TopicMasteryRecord): void {
  assertValidLearningLoopId(record.id, 'topicMasteryRecordId');
  assertValidLearningLoopId(record.ownerUserId, 'ownerUserId');
  assertValidTopicKey(record.topicKey);

  if (record.workspaceScope !== 'personal') {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'TopicMasteryRecord workspaceScope must be "personal".',
    );
  }
  if (
    !Number.isFinite(record.selfReportedCoveragePercent) ||
    record.selfReportedCoveragePercent < 0 ||
    record.selfReportedCoveragePercent > 100
  ) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'selfReportedCoveragePercent must be between 0 and 100.',
    );
  }
  if (
    !Number.isFinite(record.measuredAssessmentMasteryPercent) ||
    record.measuredAssessmentMasteryPercent < 0 ||
    record.measuredAssessmentMasteryPercent > 100
  ) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'measuredAssessmentMasteryPercent must be between 0 and 100.',
    );
  }
  if (
    !Number.isInteger(record.assessedQuestionCount) ||
    record.assessedQuestionCount < 0
  ) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'assessedQuestionCount must be a non-negative integer.',
    );
  }
  if (
    !Number.isInteger(record.correctQuestionCount) ||
    record.correctQuestionCount < 0 ||
    record.correctQuestionCount > record.assessedQuestionCount
  ) {
    throw new LearningLoopRepositoryError(
      'VALIDATION_ERROR',
      'correctQuestionCount must be between 0 and assessedQuestionCount.',
    );
  }
}

export class MemoryLearningLoopRepository implements LearningLoopRepository {
  readonly providerName = 'memory-learning-loop';
  private readonly links = new Map<string, PlanActivityAssessmentLink>();
  private readonly topicMastery = new Map<string, TopicMasteryRecord>();
  private linkSequence = 0;

  isConfigured(): boolean {
    return true;
  }

  nextLinkId(): string {
    this.linkSequence += 1;
    return `pal-${this.linkSequence}`;
  }

  clear(): void {
    this.links.clear();
    this.topicMastery.clear();
    this.linkSequence = 0;
  }

  reset(): void {
    this.clear();
  }

  async saveLink(
    link: PlanActivityAssessmentLink,
  ): Promise<PlanActivityAssessmentLink> {
    validateLinkFields(link);
    const cloned = deepCloneLearningLoop(link);
    this.links.set(cloned.id, cloned);
    return deepCloneLearningLoop(cloned);
  }

  async getLinkById(
    linkId: string,
  ): Promise<PlanActivityAssessmentLink | null> {
    const safeId = assertValidLearningLoopId(linkId, 'linkId');
    const found = this.links.get(safeId);
    return found ? deepCloneLearningLoop(found) : null;
  }

  async listLinksByOwner(
    ownerUserId: string,
    instanceId?: string,
  ): Promise<PlanActivityAssessmentLink[]> {
    const safeOwner = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
    const safeInstance =
      instanceId !== undefined
        ? assertValidLearningLoopId(instanceId, 'instanceId')
        : undefined;

    const results: PlanActivityAssessmentLink[] = [];
    for (const link of this.links.values()) {
      if (link.ownerUserId !== safeOwner) continue;
      if (safeInstance !== undefined && link.instanceId !== safeInstance) {
        continue;
      }
      results.push(deepCloneLearningLoop(link));
    }
    results.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return results;
  }

  async deleteLink(linkId: string): Promise<void> {
    const safeId = assertValidLearningLoopId(linkId, 'linkId');
    this.links.delete(safeId);
  }

  async upsertTopicMastery(
    record: TopicMasteryRecord,
  ): Promise<TopicMasteryRecord> {
    validateTopicMasteryFields(record);
    const cloned = deepCloneLearningLoop(record);
    this.topicMastery.set(cloned.id, cloned);
    return deepCloneLearningLoop(cloned);
  }

  async getTopicMasteryByOwnerAndTopic(
    ownerUserId: string,
    topicKey: string,
  ): Promise<TopicMasteryRecord | null> {
    const safeOwner = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
    const safeTopic = assertValidTopicKey(topicKey);
    for (const record of this.topicMastery.values()) {
      if (record.ownerUserId === safeOwner && record.topicKey === safeTopic) {
        return deepCloneLearningLoop(record);
      }
    }
    return null;
  }

  async listTopicMasteryByOwner(
    ownerUserId: string,
  ): Promise<TopicMasteryRecord[]> {
    const safeOwner = assertValidLearningLoopId(ownerUserId, 'ownerUserId');
    const results: TopicMasteryRecord[] = [];
    for (const record of this.topicMastery.values()) {
      if (record.ownerUserId === safeOwner) {
        results.push(deepCloneLearningLoop(record));
      }
    }
    results.sort((a, b) => a.topicKey.localeCompare(b.topicKey));
    return results;
  }
}
