import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  getActivePlannerRepository,
  getPersonalPlanInstance,
  upsertScheduleItem,
} from '@/server/learning-planner/planner-service';
import type {
  LearningPlannerRepository,
  PersonalPlanInstance,
} from '@/server/learning-planner/types';
import { FirestoreAdaptivePlanningRepository } from './firestore-adaptive-repository';
import {
  AdaptivePlanningRepositoryError,
  assertValidAdaptiveId,
  type AdaptivePlanningProposal,
  type AdaptivePlanningRepository,
  type CreateAdaptiveProposalInput,
  type CreateErrorNotebookEntryInput,
  type ErrorNotebookEntry,
  type ErrorNotebookFilter,
  type PlanningProposalDecision,
  type PlanningProposalKind,
} from './types';

export const defaultAdaptivePlanningRepository: AdaptivePlanningRepository =
  new FirestoreAdaptivePlanningRepository();

let testingAdaptiveRepository: AdaptivePlanningRepository | null = null;

export function getActiveAdaptivePlanningRepository(): AdaptivePlanningRepository {
  if (testingAdaptiveRepository) {
    return testingAdaptiveRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().adaptivePlanning;
  }
  return defaultAdaptivePlanningRepository;
}

export function setAdaptivePlanningRepositoryForTesting(
  repository: AdaptivePlanningRepository | null,
): void {
  testingAdaptiveRepository = repository;
}

export async function recordErrorNotebookEntry(
  userId: string,
  input: Omit<CreateErrorNotebookEntryInput, 'ownerUserId'>,
  repository: AdaptivePlanningRepository = getActiveAdaptivePlanningRepository(),
): Promise<ErrorNotebookEntry> {
  const safeUserId = assertValidAdaptiveId(userId, 'ownerUserId');
  const entry = await repository.createErrorEntry({
    ...input,
    ownerUserId: safeUserId,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'error_notebook.entry_recorded',
    actorUserId: safeUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'error_notebook_entry',
    targetResourceId: entry.id,
    outcome: 'success',
    reasonCode: 'ERROR_NOTEBOOK_RECORDED',
    requestId: `errnote-${entry.id}`,
    metadata: {
      category: entry.category,
      resolved: entry.resolved,
      workspaceScope: 'personal',
    },
  });

  return entry;
}

export async function listErrorNotebookEntries(
  userId: string,
  filter?: ErrorNotebookFilter,
  repository: AdaptivePlanningRepository = getActiveAdaptivePlanningRepository(),
): Promise<ErrorNotebookEntry[]> {
  return repository.listErrorEntriesByOwner(userId, filter);
}

export async function toggleErrorEntryResolved(
  entryId: string,
  userId: string,
  resolved?: boolean,
  repository: AdaptivePlanningRepository = getActiveAdaptivePlanningRepository(),
): Promise<ErrorNotebookEntry> {
  const safeEntryId = assertValidAdaptiveId(entryId, 'entryId');
  const safeUserId = assertValidAdaptiveId(userId, 'ownerUserId');
  const existing = await repository.getErrorEntryById(safeEntryId);

  if (!existing) {
    throw new AdaptivePlanningRepositoryError(
      'ENTRY_NOT_FOUND',
      `Error Notebook entry "${safeEntryId}" not found.`,
    );
  }
  if (existing.ownerUserId !== safeUserId) {
    throw new AdaptivePlanningRepositoryError(
      'PLANNING_ACCESS_DENIED',
      'Access denied: Error Notebook entry belongs to another user.',
    );
  }

  return repository.saveErrorEntry({
    ...existing,
    resolved: resolved ?? !existing.resolved,
    updatedAt: new Date().toISOString(),
  });
}

function defaultDurationForCategory(entry: ErrorNotebookEntry): number {
  switch (entry.category) {
    case 'conceptual':
    case 'application':
      return 45;
    case 'calculation':
    case 'time_management':
      return 35;
    case 'factual':
    case 'recall':
    case 'carelessness':
    default:
      return 25;
  }
}

/**
 * Generates an explicit-approval-gated `"pending"` `AdaptivePlanningProposal` from
 * a learner's `ErrorNotebookEntry`. Never modifies `PersonalPlanInstance` schedule
 * items until the learner explicitly reviews and accepts the proposal (Master
 * Blueprint §13.7).
 */
export async function generateRevisionProposalFromError(
  params: {
    userId: string;
    entryId: string;
    instanceId: string;
    kind?: PlanningProposalKind;
    durationMinutes?: number;
    targetItemId?: string | null;
  },
  repository: AdaptivePlanningRepository = getActiveAdaptivePlanningRepository(),
  plannerRepository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<AdaptivePlanningProposal> {
  const safeUserId = assertValidAdaptiveId(params.userId, 'ownerUserId');
  const safeEntryId = assertValidAdaptiveId(params.entryId, 'entryId');
  const safeInstanceId = assertValidAdaptiveId(params.instanceId, 'instanceId');

  const entry = await repository.getErrorEntryById(safeEntryId);
  if (!entry) {
    throw new AdaptivePlanningRepositoryError(
      'ENTRY_NOT_FOUND',
      `Error Notebook entry "${safeEntryId}" not found.`,
    );
  }
  if (entry.ownerUserId !== safeUserId) {
    throw new AdaptivePlanningRepositoryError(
      'PLANNING_ACCESS_DENIED',
      'Access denied: Error Notebook entry belongs to another user.',
    );
  }

  // Ensure target personal plan instance exists and belongs to the same learner
  await getPersonalPlanInstance(safeInstanceId, safeUserId, plannerRepository);

  const kind: PlanningProposalKind =
    params.kind ??
    (entry.category === 'conceptual' || entry.category === 'application'
      ? 'weak_topic_recovery'
      : 'spaced_revision');

  const durationMinutes =
    params.durationMinutes ?? defaultDurationForCategory(entry);

  const proposal = await repository.createProposal({
    ownerUserId: safeUserId,
    instanceId: safeInstanceId,
    kind,
    rationale: `Targeted ${entry.category.replace('_', ' ')} review for "${entry.topicTag}": ${entry.takeaway}`,
    suggestedItem: {
      title: `Revision: ${entry.topicTag} (${entry.category.replace('_', ' ')})`,
      topicId: entry.topicTag,
      scheduledDate: entry.nextReviewDate,
      durationMinutes,
      targetItemId: params.targetItemId ?? null,
    },
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'adaptive_planning.proposal_created',
    actorUserId: safeUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'adaptive_planning_proposal',
    targetResourceId: proposal.id,
    outcome: 'success',
    reasonCode: 'ADAPTIVE_PROPOSAL_PENDING_APPROVAL',
    requestId: `prop-create-${proposal.id}`,
    metadata: {
      kind: proposal.kind,
      instanceId: proposal.instanceId,
      status: proposal.status,
    },
  });

  return proposal;
}

export async function createAdaptivePlanningProposal(
  userId: string,
  input: Omit<CreateAdaptiveProposalInput, 'ownerUserId'>,
  repository: AdaptivePlanningRepository = getActiveAdaptivePlanningRepository(),
  plannerRepository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<AdaptivePlanningProposal> {
  const safeUserId = assertValidAdaptiveId(userId, 'ownerUserId');
  await getPersonalPlanInstance(input.instanceId, safeUserId, plannerRepository);

  const proposal = await repository.createProposal({
    ...input,
    ownerUserId: safeUserId,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'adaptive_planning.proposal_created',
    actorUserId: safeUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'adaptive_planning_proposal',
    targetResourceId: proposal.id,
    outcome: 'success',
    reasonCode: 'ADAPTIVE_PROPOSAL_PENDING_APPROVAL',
    requestId: `prop-create-${proposal.id}`,
    metadata: {
      kind: proposal.kind,
      instanceId: proposal.instanceId,
      status: proposal.status,
    },
  });

  return proposal;
}

export async function listAdaptivePlanningProposals(
  userId: string,
  instanceId?: string,
  repository: AdaptivePlanningRepository = getActiveAdaptivePlanningRepository(),
): Promise<AdaptivePlanningProposal[]> {
  return repository.listProposalsByOwner(userId, instanceId);
}

export interface ReviewProposalResult {
  readonly proposal: AdaptivePlanningProposal;
  readonly updatedInstance: PersonalPlanInstance | null;
}

/**
 * Applies a learner's explicit `"accept"` or `"reject"` decision on a pending
 * adaptive planning proposal. Rejecting keeps the personal schedule completely
 * untouched; accepting applies only the approved item upsert to the learner's plan.
 */
export async function reviewPlanningProposal(
  proposalId: string,
  userId: string,
  decision: PlanningProposalDecision,
  repository: AdaptivePlanningRepository = getActiveAdaptivePlanningRepository(),
  plannerRepository: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<ReviewProposalResult> {
  const safeProposalId = assertValidAdaptiveId(proposalId, 'proposalId');
  const safeUserId = assertValidAdaptiveId(userId, 'ownerUserId');

  if (decision !== 'accept' && decision !== 'reject') {
    throw new AdaptivePlanningRepositoryError(
      'INVALID_PLANNING_INPUT',
      'Decision must be either "accept" or "reject".',
    );
  }

  const proposal = await repository.getProposalById(safeProposalId);
  if (!proposal) {
    throw new AdaptivePlanningRepositoryError(
      'PROPOSAL_NOT_FOUND',
      `Adaptive planning proposal "${safeProposalId}" not found.`,
    );
  }
  if (proposal.ownerUserId !== safeUserId) {
    throw new AdaptivePlanningRepositoryError(
      'PLANNING_ACCESS_DENIED',
      'Access denied: adaptive planning proposal belongs to another user.',
    );
  }

  if (proposal.status !== 'pending') {
    const targetStatus = decision === 'accept' ? 'accepted' : 'rejected';
    if (proposal.status === targetStatus) {
      return { proposal, updatedInstance: null };
    }
    throw new AdaptivePlanningRepositoryError(
      'INVALID_PLANNING_INPUT',
      `Proposal "${safeProposalId}" is already ${proposal.status}.`,
    );
  }

  const nowIso = new Date().toISOString();

  if (decision === 'reject') {
    const rejected = await repository.saveProposal({
      ...proposal,
      status: 'rejected',
      resolvedAt: nowIso,
    });

    await AuditEventLogger.logEventBestEffort({
      eventType: 'adaptive_planning.proposal_reviewed',
      actorUserId: safeUserId,
      actorRoleContext: 'learner',
      tenantId: null,
      targetResourceType: 'adaptive_planning_proposal',
      targetResourceId: rejected.id,
      outcome: 'success',
      reasonCode: 'ADAPTIVE_PROPOSAL_REJECTED',
      requestId: `prop-reject-${rejected.id}`,
      metadata: {
        decision: 'reject',
        instanceId: rejected.instanceId,
      },
    });

    return { proposal: rejected, updatedInstance: null };
  }

  const updatedInstance = await upsertScheduleItem(
    proposal.instanceId,
    safeUserId,
    {
      itemId: proposal.suggestedItem.targetItemId ?? `adaptive-${proposal.id}`,
      title: proposal.suggestedItem.title,
      topicId: proposal.suggestedItem.topicId ?? null,
      scheduledDate: proposal.suggestedItem.scheduledDate,
      durationMinutes: proposal.suggestedItem.durationMinutes,
      recurrence: proposal.kind === 'spaced_revision' ? 'custom' : 'none',
      status: proposal.kind === 'reschedule' ? 'rescheduled' : 'not_started',
      notes: proposal.rationale,
    },
    plannerRepository,
  );

  const accepted = await repository.saveProposal({
    ...proposal,
    status: 'accepted',
    resolvedAt: nowIso,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'adaptive_planning.proposal_reviewed',
    actorUserId: safeUserId,
    actorRoleContext: 'learner',
    tenantId: null,
    targetResourceType: 'adaptive_planning_proposal',
    targetResourceId: accepted.id,
    outcome: 'success',
    reasonCode: 'ADAPTIVE_PROPOSAL_ACCEPTED',
    requestId: `prop-accept-${accepted.id}`,
    metadata: {
      decision: 'accept',
      instanceId: accepted.instanceId,
      appliedItemId:
        proposal.suggestedItem.targetItemId ?? `adaptive-${proposal.id}`,
    },
  });

  return { proposal: accepted, updatedInstance };
}
