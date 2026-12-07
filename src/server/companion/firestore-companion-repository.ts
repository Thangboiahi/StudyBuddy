import 'server-only';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import {
  getOrInitFirebaseAdminApp,
  isFirebaseAdminConfiguredForFirestore,
} from '@/server/persistence/firebase-admin';
import {
  deepCloneCompanion,
  validateMessageFields,
  validateUserStateFields,
} from './memory-companion-repository';
import {
  CompanionServiceError,
  DEFAULT_COMPANION_MONTHLY_QUOTA,
  DEFAULT_COMPANION_POLICY_VERSION,
  VALID_COMPANION_INTENTS,
  VALID_COMPANION_MODES,
  assertValidCompanionId,
  type CompanionCitation,
  type CompanionIntentKind,
  type CompanionMessageRecord,
  type CompanionMode,
  type CompanionRepository,
  type CompanionSuggestedPlanAction,
  type CompanionUserStateRecord,
} from './types';

const FIREBASE_ADMIN_APP_NAME = 'studybuddy-auth';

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

function asNonNegativeNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

function normalizeUserStateFromStore(
  userId: string,
  data: Record<string, unknown>,
  nowIso: string,
): CompanionUserStateRecord {
  return {
    userId,
    schemaVersion: 1,
    integratedAiAccepted: data.integratedAiAccepted === true,
    consentPolicyVersion: asNonEmptyString(
      data.consentPolicyVersion,
      DEFAULT_COMPANION_POLICY_VERSION,
    ),
    consentAcceptedAt: asNullableString(data.consentAcceptedAt),
    quotaMonthlyLimit: asNonNegativeNumber(
      data.quotaMonthlyLimit,
      DEFAULT_COMPANION_MONTHLY_QUOTA,
    ),
    quotaUsedThisPeriod: asNonNegativeNumber(data.quotaUsedThisPeriod, 0),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeCitations(raw: unknown): CompanionCitation[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const citations: CompanionCitation[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const kind = item.kind;
    if (
      kind !== 'syllabus' &&
      kind !== 'plan_task' &&
      kind !== 'weak_topic' &&
      kind !== 'error_notebook'
    ) {
      continue;
    }
    const refId = asNonEmptyString(item.refId, '');
    const label = asNonEmptyString(item.label, '');
    if (refId && label) {
      citations.push({ kind, refId, label });
    }
  }
  return citations;
}

function normalizeSuggestedPlanAction(
  raw: unknown,
): CompanionSuggestedPlanAction | null {
  if (!isRecord(raw)) {
    return null;
  }
  const title = asNonEmptyString(raw.title, '');
  const targetTopicLabel = asNonEmptyString(raw.targetTopicLabel, '');
  const durationMinutes = asNonNegativeNumber(raw.durationMinutes, 30);
  if (!title || !targetTopicLabel) {
    return null;
  }
  return {
    title,
    durationMinutes: Math.max(5, Math.min(240, Math.round(durationMinutes))),
    targetTopicLabel,
    requiresApproval: true,
  };
}

function normalizeMessageFromStore(
  id: string,
  ownerUserId: string,
  data: Record<string, unknown>,
  nowIso: string,
): CompanionMessageRecord | null {
  const content = asNonEmptyString(data.content, '');
  if (!content) {
    return null;
  }
  const role = data.role === 'user' || data.role === 'assistant' ? data.role : 'assistant';
  const mode: CompanionMode =
    typeof data.mode === 'string' && VALID_COMPANION_MODES.has(data.mode as CompanionMode)
      ? (data.mode as CompanionMode)
      : 'integrated_tutor';
  const intent: CompanionIntentKind =
    typeof data.intent === 'string' &&
    VALID_COMPANION_INTENTS.has(data.intent as CompanionIntentKind)
      ? (data.intent as CompanionIntentKind)
      : 'doubt_explanation';

  return {
    id,
    schemaVersion: 1,
    ownerUserId,
    role,
    mode,
    intent,
    content,
    citations: normalizeCitations(data.citations),
    suggestedPlanAction: normalizeSuggestedPlanAction(data.suggestedPlanAction),
    creditsConsumed: asNonNegativeNumber(data.creditsConsumed, 0),
    providerLabel: asNonEmptyString(data.providerLabel, 'Study Buddy Companion'),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
  };
}

export class FirestoreCompanionRepository implements CompanionRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return isFirebaseAdminConfiguredForFirestore();
  }

  private getFirestoreOrThrow(): Firestore {
    const app = getOrInitFirebaseAdminApp(FIREBASE_ADMIN_APP_NAME, 'firestore');
    if (!app) {
      throw new CompanionServiceError(
        'PERSISTENCE_NOT_CONFIGURED',
        'AI companion persistence is not configured.',
        503,
      );
    }
    return getFirestore(app);
  }

  async getUserState(
    userId: string,
  ): Promise<CompanionUserStateRecord | null> {
    const safeUserId = assertValidCompanionId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db
        .collection('users')
        .doc(safeUserId)
        .collection('companionState')
        .doc('current')
        .get();
      if (!doc.exists) {
        return null;
      }
      const data = doc.data();
      if (!isRecord(data)) {
        return null;
      }
      return normalizeUserStateFromStore(safeUserId, data, nowIso);
    } catch (error) {
      if (error instanceof CompanionServiceError) throw error;
      throw new CompanionServiceError(
        'COMPANION_STORAGE_ERROR',
        'Failed to read companion user state.',
        500,
      );
    }
  }

  async saveUserState(
    state: CompanionUserStateRecord,
  ): Promise<CompanionUserStateRecord> {
    validateUserStateFields(state);
    const db = this.getFirestoreOrThrow();

    try {
      const cloned = deepCloneCompanion(state);
      await db
        .collection('users')
        .doc(cloned.userId)
        .collection('companionState')
        .doc('current')
        .set(cloned);
      return deepCloneCompanion(cloned);
    } catch (error) {
      if (error instanceof CompanionServiceError) throw error;
      throw new CompanionServiceError(
        'COMPANION_STORAGE_ERROR',
        'Failed to save companion user state.',
        500,
      );
    }
  }

  async appendMessage(
    message: CompanionMessageRecord,
  ): Promise<CompanionMessageRecord> {
    validateMessageFields(message);
    const db = this.getFirestoreOrThrow();

    try {
      const cloned = deepCloneCompanion(message);
      await db
        .collection('users')
        .doc(cloned.ownerUserId)
        .collection('companionMessages')
        .doc(cloned.id)
        .set(cloned);
      return deepCloneCompanion(cloned);
    } catch (error) {
      if (error instanceof CompanionServiceError) throw error;
      throw new CompanionServiceError(
        'COMPANION_STORAGE_ERROR',
        'Failed to save companion message.',
        500,
      );
    }
  }

  async listMessagesByOwner(
    ownerUserId: string,
    limit = 50,
  ): Promise<CompanionMessageRecord[]> {
    const safeOwnerId = assertValidCompanionId(ownerUserId, 'ownerUserId');
    const boundedLimit = Math.min(Math.max(1, Math.floor(limit)), 200);
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snapshot = await db
        .collection('users')
        .doc(safeOwnerId)
        .collection('companionMessages')
        .orderBy('createdAt', 'asc')
        .limitToLast(boundedLimit)
        .get();

      const results: CompanionMessageRecord[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const parsed = normalizeMessageFromStore(
            doc.id,
            safeOwnerId,
            data,
            nowIso,
          );
          if (parsed) {
            results.push(parsed);
          }
        }
      }
      return results;
    } catch (error) {
      if (error instanceof CompanionServiceError) throw error;
      throw new CompanionServiceError(
        'COMPANION_STORAGE_ERROR',
        'Failed to list companion messages.',
        500,
      );
    }
  }

  async clearMessagesByOwner(ownerUserId: string): Promise<number> {
    const safeOwnerId = assertValidCompanionId(ownerUserId, 'ownerUserId');
    const db = this.getFirestoreOrThrow();

    try {
      const colRef = db
        .collection('users')
        .doc(safeOwnerId)
        .collection('companionMessages');
      const snapshot = await colRef.get();
      if (snapshot.empty) {
        return 0;
      }
      const batch = db.batch();
      for (const doc of snapshot.docs) {
        batch.delete(doc.ref);
      }
      await batch.commit();
      return snapshot.docs.length;
    } catch (error) {
      if (error instanceof CompanionServiceError) throw error;
      throw new CompanionServiceError(
        'COMPANION_STORAGE_ERROR',
        'Failed to clear companion messages.',
        500,
      );
    }
  }
}
