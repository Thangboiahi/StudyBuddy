import 'server-only';

export type ErrorNotebookCategory =
  | 'conceptual'
  | 'factual'
  | 'recall'
  | 'application'
  | 'calculation'
  | 'carelessness'
  | 'time_management';

export interface ErrorNotebookEntry {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  topicTag: string;
  syllabusId?: string | null;
  category: ErrorNotebookCategory;
  promptSummary: string;
  takeaway: string;
  nextReviewDate: string;
  resolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PlanningProposalKind =
  | 'spaced_revision'
  | 'weak_topic_recovery'
  | 'workload_balance'
  | 'reschedule';

export type PlanningProposalStatus = 'pending' | 'accepted' | 'rejected';

export type PlanningProposalDecision = 'accept' | 'reject';

export interface AdaptiveSuggestedItem {
  title: string;
  topicId?: string | null;
  scheduledDate: string;
  durationMinutes: number;
  targetItemId?: string | null;
}

export interface AdaptivePlanningProposal {
  id: string;
  schemaVersion: 1;
  workspaceScope: 'personal';
  ownerUserId: string;
  instanceId: string;
  kind: PlanningProposalKind;
  rationale: string;
  suggestedItem: AdaptiveSuggestedItem;
  status: PlanningProposalStatus;
  createdAt: string;
  resolvedAt: string | null;
}

export type AdaptivePlanningErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'ENTRY_NOT_FOUND'
  | 'PROPOSAL_NOT_FOUND'
  | 'PLANNING_ACCESS_DENIED'
  | 'INVALID_PLANNING_INPUT'
  | 'ADAPTIVE_STORAGE_ERROR';

export class AdaptivePlanningRepositoryError extends Error {
  constructor(
    public readonly code: AdaptivePlanningErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AdaptivePlanningRepositoryError';
  }
}

export interface CreateErrorNotebookEntryInput {
  id?: string;
  ownerUserId: string;
  topicTag: string;
  syllabusId?: string | null;
  category: ErrorNotebookCategory;
  promptSummary: string;
  takeaway: string;
  nextReviewDate: string;
  resolved?: boolean;
}

export interface CreateAdaptiveProposalInput {
  id?: string;
  ownerUserId: string;
  instanceId: string;
  kind: PlanningProposalKind;
  rationale: string;
  suggestedItem: AdaptiveSuggestedItem;
}

export interface ErrorNotebookFilter {
  category?: ErrorNotebookCategory;
  resolved?: boolean;
  topicTag?: string;
}

export interface AdaptivePlanningRepository {
  readonly providerName: string;
  isConfigured(): boolean;
  createErrorEntry(
    input: CreateErrorNotebookEntryInput,
  ): Promise<ErrorNotebookEntry>;
  getErrorEntryById(entryId: string): Promise<ErrorNotebookEntry | null>;
  listErrorEntriesByOwner(
    ownerUserId: string,
    filter?: ErrorNotebookFilter,
  ): Promise<ErrorNotebookEntry[]>;
  saveErrorEntry(entry: ErrorNotebookEntry): Promise<ErrorNotebookEntry>;
  createProposal(
    input: CreateAdaptiveProposalInput,
  ): Promise<AdaptivePlanningProposal>;
  getProposalById(proposalId: string): Promise<AdaptivePlanningProposal | null>;
  listProposalsByOwner(
    ownerUserId: string,
    instanceId?: string,
  ): Promise<AdaptivePlanningProposal[]>;
  saveProposal(
    proposal: AdaptivePlanningProposal,
  ): Promise<AdaptivePlanningProposal>;
}

export const VALID_ERROR_CATEGORIES = new Set<ErrorNotebookCategory>([
  'conceptual',
  'factual',
  'recall',
  'application',
  'calculation',
  'carelessness',
  'time_management',
]);

export const VALID_PROPOSAL_KINDS = new Set<PlanningProposalKind>([
  'spaced_revision',
  'weak_topic_recovery',
  'workload_balance',
  'reschedule',
]);

export const VALID_PROPOSAL_STATUSES = new Set<PlanningProposalStatus>([
  'pending',
  'accepted',
  'rejected',
]);

export function assertValidAdaptiveId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new AdaptivePlanningRepositoryError(
      'INVALID_PLANNING_INPUT',
      `Invalid adaptive planning ${label}.`,
    );
  }
  return trimmed;
}

export function assertValidAdaptiveDate(
  value: string,
  label = 'date',
): string {
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 64 || Number.isNaN(Date.parse(trimmed))) {
    throw new AdaptivePlanningRepositoryError(
      'INVALID_PLANNING_INPUT',
      `Invalid adaptive planning ${label}.`,
    );
  }
  return trimmed;
}

export function normalizeSuggestedItemInput(
  input: AdaptiveSuggestedItem,
): AdaptiveSuggestedItem {
  const title = input.title?.trim();
  if (!title || title.length > 160) {
    throw new AdaptivePlanningRepositoryError(
      'INVALID_PLANNING_INPUT',
      'Suggested schedule item title must be between 1 and 160 characters.',
    );
  }
  const scheduledDate = assertValidAdaptiveDate(
    input.scheduledDate,
    'scheduledDate',
  );
  if (
    typeof input.durationMinutes !== 'number' ||
    !Number.isFinite(input.durationMinutes) ||
    input.durationMinutes <= 0 ||
    input.durationMinutes > 1440
  ) {
    throw new AdaptivePlanningRepositoryError(
      'INVALID_PLANNING_INPUT',
      'Suggested item durationMinutes must be between 1 and 1440.',
    );
  }

  return {
    title,
    topicId: input.topicId?.trim() || null,
    scheduledDate,
    durationMinutes: Math.round(input.durationMinutes),
    targetItemId: input.targetItemId?.trim()
      ? assertValidAdaptiveId(input.targetItemId, 'targetItemId')
      : null,
  };
}
