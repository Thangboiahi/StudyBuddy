import 'server-only';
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
  type ErrorNotebookEntry,
  type ErrorNotebookFilter,
} from './types';

function cloneValue<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class MemoryAdaptivePlanningRepository
  implements AdaptivePlanningRepository
{
  readonly providerName = 'in-memory-adaptive-planning';

  private errorEntries: ErrorNotebookEntry[] = [];
  private proposals: AdaptivePlanningProposal[] = [];
  private entryCounter = 0;
  private proposalCounter = 0;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.errorEntries = [];
    this.proposals = [];
    this.entryCounter = 0;
    this.proposalCounter = 0;
  }

  async createErrorEntry(
    input: CreateErrorNotebookEntryInput,
  ): Promise<ErrorNotebookEntry> {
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
    const id = input.id?.trim()
      ? assertValidAdaptiveId(input.id, 'entryId')
      : `err-${++this.entryCounter}`;
    if (this.errorEntries.some((e) => e.id === id)) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        `Error Notebook entry "${id}" already exists.`,
      );
    }

    const nowIso = new Date().toISOString();
    const entry: ErrorNotebookEntry = {
      id,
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

    this.errorEntries.push(entry);
    return cloneValue(entry);
  }

  async getErrorEntryById(entryId: string): Promise<ErrorNotebookEntry | null> {
    const safeId = assertValidAdaptiveId(entryId, 'entryId');
    const match = this.errorEntries.find((e) => e.id === safeId);
    return match ? cloneValue(match) : null;
  }

  async listErrorEntriesByOwner(
    ownerUserId: string,
    filter?: ErrorNotebookFilter,
  ): Promise<ErrorNotebookEntry[]> {
    const safeOwner = assertValidAdaptiveId(ownerUserId, 'ownerUserId');
    return this.errorEntries
      .filter((e) => {
        if (e.ownerUserId !== safeOwner) return false;
        if (filter?.category !== undefined && e.category !== filter.category) {
          return false;
        }
        if (filter?.resolved !== undefined && e.resolved !== filter.resolved) {
          return false;
        }
        if (
          filter?.topicTag !== undefined &&
          e.topicTag.toLowerCase() !== filter.topicTag.trim().toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .map(cloneValue);
  }

  async saveErrorEntry(
    entry: ErrorNotebookEntry,
  ): Promise<ErrorNotebookEntry> {
    const safeId = assertValidAdaptiveId(entry.id, 'entryId');
    const index = this.errorEntries.findIndex((e) => e.id === safeId);
    if (index === -1) {
      throw new AdaptivePlanningRepositoryError(
        'ENTRY_NOT_FOUND',
        `Error Notebook entry "${safeId}" not found.`,
      );
    }
    const normalized: ErrorNotebookEntry = {
      ...cloneValue(entry),
      schemaVersion: 1,
      workspaceScope: 'personal',
    };
    this.errorEntries[index] = normalized;
    return cloneValue(normalized);
  }

  async createProposal(
    input: CreateAdaptiveProposalInput,
  ): Promise<AdaptivePlanningProposal> {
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
    const id = input.id?.trim()
      ? assertValidAdaptiveId(input.id, 'proposalId')
      : `prop-${++this.proposalCounter}`;
    if (this.proposals.some((p) => p.id === id)) {
      throw new AdaptivePlanningRepositoryError(
        'INVALID_PLANNING_INPUT',
        `Adaptive planning proposal "${id}" already exists.`,
      );
    }

    const nowIso = new Date().toISOString();
    const proposal: AdaptivePlanningProposal = {
      id,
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

    this.proposals.push(proposal);
    return cloneValue(proposal);
  }

  async getProposalById(
    proposalId: string,
  ): Promise<AdaptivePlanningProposal | null> {
    const safeId = assertValidAdaptiveId(proposalId, 'proposalId');
    const match = this.proposals.find((p) => p.id === safeId);
    return match ? cloneValue(match) : null;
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

    return this.proposals
      .filter(
        (p) =>
          p.ownerUserId === safeOwner &&
          (safeInstance === undefined || p.instanceId === safeInstance),
      )
      .map(cloneValue);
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
    const index = this.proposals.findIndex((p) => p.id === safeId);
    if (index === -1) {
      throw new AdaptivePlanningRepositoryError(
        'PROPOSAL_NOT_FOUND',
        `Adaptive planning proposal "${safeId}" not found.`,
      );
    }
    const normalized: AdaptivePlanningProposal = {
      ...cloneValue(proposal),
      schemaVersion: 1,
      workspaceScope: 'personal',
    };
    this.proposals[index] = normalized;
    return cloneValue(normalized);
  }
}
