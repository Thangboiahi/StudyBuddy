import 'server-only';
import {
  CompanionServiceError,
  VALID_COMPANION_INTENTS,
  VALID_COMPANION_MODES,
  assertValidCompanionId,
  type CompanionMessageRecord,
  type CompanionRepository,
  type CompanionUserStateRecord,
} from './types';

export function deepCloneCompanion<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function validateUserStateFields(state: CompanionUserStateRecord): void {
  assertValidCompanionId(state.userId, 'userId');
  if (state.schemaVersion !== 1) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'Companion user state schemaVersion must be 1.',
      400,
    );
  }
  if (
    typeof state.quotaMonthlyLimit !== 'number' ||
    !Number.isFinite(state.quotaMonthlyLimit) ||
    state.quotaMonthlyLimit < 0
  ) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'quotaMonthlyLimit must be a non-negative finite number.',
      400,
    );
  }
  if (
    typeof state.quotaUsedThisPeriod !== 'number' ||
    !Number.isFinite(state.quotaUsedThisPeriod) ||
    state.quotaUsedThisPeriod < 0
  ) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'quotaUsedThisPeriod must be a non-negative finite number.',
      400,
    );
  }
}

export function validateMessageFields(message: CompanionMessageRecord): void {
  assertValidCompanionId(message.id, 'messageId');
  assertValidCompanionId(message.ownerUserId, 'ownerUserId');
  if (message.schemaVersion !== 1) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'Companion message schemaVersion must be 1.',
      400,
    );
  }
  if (message.role !== 'user' && message.role !== 'assistant') {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'Companion message role must be "user" or "assistant".',
      400,
    );
  }
  if (!VALID_COMPANION_MODES.has(message.mode)) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      `Invalid companion mode "${String(message.mode)}".`,
      400,
    );
  }
  if (!VALID_COMPANION_INTENTS.has(message.intent)) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      `Invalid companion intent "${String(message.intent)}".`,
      400,
    );
  }
  if (typeof message.content !== 'string' || message.content.trim().length === 0) {
    throw new CompanionServiceError(
      'VALIDATION_ERROR',
      'Companion message content must be a non-empty string.',
      400,
    );
  }
}

export class MemoryCompanionRepository implements CompanionRepository {
  readonly providerName = 'memory-companion';
  private readonly userStates = new Map<string, CompanionUserStateRecord>();
  private readonly messages = new Map<string, CompanionMessageRecord>();
  private sequence = 0;

  isConfigured(): boolean {
    return true;
  }

  reset(): void {
    this.userStates.clear();
    this.messages.clear();
    this.sequence = 0;
  }

  nextMessageId(): string {
    this.sequence += 1;
    return `cmp-msg-${this.sequence}`;
  }

  async getUserState(
    userId: string,
  ): Promise<CompanionUserStateRecord | null> {
    const safeUserId = assertValidCompanionId(userId, 'userId');
    const existing = this.userStates.get(safeUserId);
    return existing ? deepCloneCompanion(existing) : null;
  }

  async saveUserState(
    state: CompanionUserStateRecord,
  ): Promise<CompanionUserStateRecord> {
    validateUserStateFields(state);
    const cloned = deepCloneCompanion(state);
    this.userStates.set(cloned.userId, cloned);
    return deepCloneCompanion(cloned);
  }

  async appendMessage(
    message: CompanionMessageRecord,
  ): Promise<CompanionMessageRecord> {
    validateMessageFields(message);
    const cloned = deepCloneCompanion(message);
    this.messages.set(cloned.id, cloned);
    return deepCloneCompanion(cloned);
  }

  async listMessagesByOwner(
    ownerUserId: string,
    limit = 50,
  ): Promise<CompanionMessageRecord[]> {
    const safeOwnerId = assertValidCompanionId(ownerUserId, 'ownerUserId');
    const boundedLimit = Math.min(Math.max(1, Math.floor(limit)), 200);
    const owned: CompanionMessageRecord[] = [];
    for (const msg of this.messages.values()) {
      if (msg.ownerUserId === safeOwnerId) {
        owned.push(deepCloneCompanion(msg));
      }
    }
    owned.sort((a, b) => {
      const cmp = a.createdAt.localeCompare(b.createdAt);
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    });
    return owned.slice(-boundedLimit);
  }

  async clearMessagesByOwner(ownerUserId: string): Promise<number> {
    const safeOwnerId = assertValidCompanionId(ownerUserId, 'ownerUserId');
    let deleted = 0;
    for (const [id, msg] of this.messages.entries()) {
      if (msg.ownerUserId === safeOwnerId) {
        this.messages.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }
}
