import 'server-only';
import {
  cert,
  getApps,
  initializeApp,
  type App,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getFirebaseAdminConfig } from '@/server/config/env';
import {
  AdaptivePlanningRepositoryError,
  VALID_ERROR_CATEGORIES,
  VALID_PROPOSAL_KINDS,
  VALID_PROPOSAL_STATUSES,
  assertValidAdaptiveDate,
  assertValidAdaptiveId,
  normalizeSuggestedItemInput,
  type AdaptivePlanningProposal,
  type AdaptivePlanningRepository,
  type CreateAdaptiveProposalInput,
  type CreateErrorNotebookEntryInput,
  type ErrorNotebookCategory,
  type ErrorNotebookEntry,
  type ErrorNotebookFilter,
  type PlanningProposalKind,
  type PlanningProposalStatus,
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

function normalizeErrorEntry(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): ErrorNotebookEntry | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const topicTag = asNonEmptyString(data.topicTag, '');
  const promptSummary = asNonEmptyString(data.promptSummary, '');
  const takeaway = asNonEmptyString(data.takeaway, '');
  if (!ownerUserId || !topicTag || !promptSummary || !takeaway) {
    return null;
  }

  const category: ErrorNotebookCategory =
    typeof data.category === 'string' &&
    VALID_ERROR_CATEGORIES.has(data.category as ErrorNotebookCategory)
      ? (data.category as ErrorNotebookCategory)
      : 'conceptual';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId,
    topicTag,
    syllabusId: asNullableString(data.syllabusId),
    category,
    promptSummary,
    takeaway,
    nextReviewDate: asNonEmptyString(data.nextReviewDate, nowIso.slice(0, 10)),
    resolved: data.resolved === true,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeProposal(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): AdaptivePlanningProposal | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const instanceId = asNonEmptyString(data.instanceId, '');
  const rationale = asNonEmptyString(data.rationale, '');
  if (!ownerUserId || !instanceId || !rationale || !isRecord(data.suggestedItem)) {
    return null;
  }

  const rawItem = data.suggestedItem;
  const itemTitle = asNonEmptyString(rawItem.title, '');
  const itemDate = asNonEmptyString(rawItem.scheduledDate, nowIso.slice(0, 10));
  if (!itemTitle) return null;

  const durationMinutes =
    typeof rawItem.durationMinutes === 'number' &&
    Number.isFinite(rawItem.durationMinutes) &&
    rawItem.durationMinutes > 0
      ? Math.round(rawItem.durationMinutes)
      : 30;

  const kind: PlanningProposalKind =
    typeof data.kind === 'string' &&
    VALID_PROPOSAL_KINDS.has(data.kind as PlanningProposalKind)
      ? (data.kind as PlanningProposalKind)
      : 'spaced_revision';

  const status: PlanningProposalStatus =
    typeof data.status === 'string' &&
    VALID_PROPOSAL_STATUSES.has(data.status as PlanningProposalStatus)
      ? (data.status as PlanningProposalStatus)
      : 'pending';

  return {
    id,
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId,
    instanceId,
    kind,
    rationale,
    suggestedItem: {
      title: itemTitle,
      topicId: asNullableString(rawItem.topicId),
      scheduledDate: itemDate,
      durationMinutes,
      targetItemId: asNullableString(rawItem.targetItemId),
    },
    status,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    resolvedAt: asNullableString(data.resolvedAt),
  };
}

export class FirestoreAdaptivePlanningRepository
  implements AdaptivePlanningRepository
{
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new AdaptivePlanningRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Adaptive planning persistence is not configured.',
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

  async createErrorEntry(
    input: CreateErrorNotebookEntryInput,
  ): Promise<ErrorNotebookEntry> {
    const db = this.getFirestoreOrThrow();
    const ownerUserId = assertValidAdaptiveId(input.ownerUserId, 'ownerUserId');
    const topicTag = input.topicTag?.trim();
    const promptSummary = input.promptSummary?.trim();
    const takeaway = input.takeaway?.trim();

    if (!topicTag || topicTag.length > 100) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        'Error Notebook topicTag must be between 1 and 100 characters.',
      );
    }
    if (!VALID_ERROR_CATEGORIES.has(input.category)) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        'Invalid Error Notebook category.',
      );
    }
    if (!promptSummary || promptSummary.length > 500) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        'Error Notebook promptSummary must be between 1 and 500 characters.',
      );
    }
    if (!takeaway || takeaway.length > 500) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        'Error Notebook takeaway must be between 1 and 500 characters.',
      );
    }
    const nextReviewDate = assertValidAdaptiveDate(
      input.nextReviewDate,
      'nextReviewDate',
    );

    const docRef = input.id?.trim()
      ? db
          .collection('errorNotebookEntries')
          .doc(assertValidAdaptiveId(input.id, 'entryId'))
      : db.collection('errorNotebookEntries').doc();
    const nowIso = new Date().toISOString();

    const entry: ErrorNotebookEntry = {
      id: docRef.id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId,
      topicTag,
      syllabusId: input.syllabusId?.trim() || null,
      category: input.category,
      promptSummary,
      takeaway,
      nextReviewDate,
      resolved: input.resolved ?? false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await docRef.set(entry);
      return { ...entry };
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        `Failed to create Error Notebook entry "${docRef.id}".`,
      );
    }
  }

  async getErrorEntryById(entryId: string): Promise<ErrorNotebookEntry | null> {
    const safeId = assertValidAdaptiveId(entryId, 'entryId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('errorNotebookEntries').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeErrorEntry(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        `Failed to retrieve Error Notebook entry "${safeId}".`,
      );
    }
  }

  async listErrorEntriesByOwner(
    ownerUserId: string,
    filter?: ErrorNotebookFilter,
  ): Promise<ErrorNotebookEntry[]> {
    const safeOwner = assertValidAdaptiveId(ownerUserId, 'ownerUserId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db
        .collection('errorNotebookEntries')
        .where('ownerUserId', '==', safeOwner);
      if (filter?.category !== undefined) {
        query = query.where('category', '==', filter.category);
      }
      if (filter?.resolved !== undefined) {
        query = query.where('resolved', '==', filter.resolved);
      }
      const snapshot = await query.get();
      const entries: ErrorNotebookEntry[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeErrorEntry(doc.id, data, nowIso);
          if (
            item &&
            (filter?.topicTag === undefined ||
              item.topicTag.toLowerCase() === filter.topicTag.trim().toLowerCase())
          ) {
            entries.push(item);
          }
        }
      }
      return entries;
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        'Failed to list Error Notebook entries.',
      );
    }
  }

  async saveErrorEntry(entry: ErrorNotebookEntry): Promise<ErrorNotebookEntry> {
    const safeId = assertValidAdaptiveId(entry.id, 'entryId');
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('errorNotebookEntries').doc(safeId);

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new AdaptivePlanningRepositoryError(
          'ENTRY_NOT_FOUND',
          `Error Notebook entry "${safeId}" not found.`,
        );
      }
      const normalized: ErrorNotebookEntry = {
        ...entry,
        schemaVersion: 1,
        workspaceScope: 'personal',
      };
      await docRef.set(normalized);
      return { ...normalized };
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        `Failed to save Error Notebook entry "${safeId}".`,
      );
    }
  }

  async createProposal(
    input: CreateAdaptiveProposalInput,
  ): Promise<AdaptivePlanningProposal> {
    const db = this.getFirestoreOrThrow();
    const ownerUserId = assertValidAdaptiveId(input.ownerUserId, 'ownerUserId');
    const instanceId = assertValidAdaptiveId(input.instanceId, 'instanceId');
    if (!VALID_PROPOSAL_KINDS.has(input.kind)) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        'Invalid adaptive planning proposal kind.',
      );
    }
    const rationale = input.rationale?.trim();
    if (!rationale || rationale.length > 500) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        'Proposal rationale must be between 1 and 500 characters.',
      );
    }
    const suggestedItem = normalizeSuggestedItemInput(input.suggestedItem);
    const docRef = input.id?.trim()
      ? db
          .collection('adaptivePlanningProposals')
          .doc(assertValidAdaptiveId(input.id, 'proposalId'))
      : db.collection('adaptivePlanningProposals').doc();
    const nowIso = new Date().toISOString();

    const proposal: AdaptivePlanningProposal = {
      id: docRef.id,
      schemaVersion: 1,
      workspaceScope: 'personal',
      ownerUserId,
      instanceId,
      kind: input.kind,
      rationale,
      suggestedItem,
      status: 'pending',
      createdAt: nowIso,
      resolvedAt: null,
    };

    try {
      await docRef.set(proposal);
      return JSON.parse(JSON.stringify(proposal)) as AdaptivePlanningProposal;
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        `Failed to create adaptive planning proposal "${docRef.id}".`,
      );
    }
  }

  async getProposalById(
    proposalId: string,
  ): Promise<AdaptivePlanningProposal | null> {
    const safeId = assertValidAdaptiveId(proposalId, 'proposalId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db
        .collection('adaptivePlanningProposals')
        .doc(safeId)
        .get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeProposal(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        `Failed to retrieve adaptive planning proposal "${safeId}".`,
      );
    }
  }

  async listProposalsByOwner(
    ownerUserId: string,
    instanceId?: string,
  ): Promise<AdaptivePlanningProposal[]> {
    const safeOwner = assertValidAdaptiveId(ownerUserId, 'ownerUserId');
    const safeInstance =
      instanceId !== undefined
        ? assertValidAdaptiveId(instanceId, 'instanceId')
        : undefined;
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      let query: FirebaseFirestore.Query = db
        .collection('adaptivePlanningProposals')
        .where('ownerUserId', '==', safeOwner);
      if (safeInstance !== undefined) {
        query = query.where('instanceId', '==', safeInstance);
      }
      const snapshot = await query.get();
      const proposals: AdaptivePlanningProposal[] = [];
      for (const doc of snapshot.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const item = normalizeProposal(doc.id, data, nowIso);
          if (item) proposals.push(item);
        }
      }
      return proposals;
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        'Failed to list adaptive planning proposals.',
      );
    }
  }

  async saveProposal(
    proposal: AdaptivePlanningProposal,
  ): Promise<AdaptivePlanningProposal> {
    const safeId = assertValidAdaptiveId(proposal.id, 'proposalId');
    if (!VALID_PROPOSAL_STATUSES.has(proposal.status)) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        'Invalid proposal status.',
      );
    }
    const db = this.getFirestoreOrThrow();
    const docRef = db.collection('adaptivePlanningProposals').doc(safeId);

    try {
      const existing = await docRef.get();
      if (!existing.exists) {
        throw new AdaptivePlanningRepositoryError(
          'PROPOSAL_NOT_FOUND',
          `Adaptive planning proposal "${safeId}" not found.`,
        );
      }
      const normalized: AdaptivePlanningProposal = {
        ...proposal,
        schemaVersion: 1,
        workspaceScope: 'personal',
      };
      await docRef.set(normalized);
      return JSON.parse(JSON.stringify(normalized)) as AdaptivePlanningProposal;
    } catch (error) {
      if (error instanceof AdaptivePlanningRepositoryError) throw error;
      throw new AdaptivePlanningRepositoryError(
        'ADAPTIVE_STORAGE_ERROR',
        `Failed to save adaptive planning proposal "${safeId}".`,
      );
    }
  }
}
