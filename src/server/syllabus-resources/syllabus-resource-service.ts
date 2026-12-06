import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import {
  EntitlementService,
  getActiveEntitlementRepository,
} from '@/server/entitlements/entitlement-service';
import type {
  EntitlementAction,
  EntitlementCheckResult,
  EntitlementRepository,
} from '@/server/entitlements/types';
import { FirestoreSyllabusResourceRepository } from './firestore-syllabus-resource-repository';
import type {
  CreateLearningResourceInput,
  CreateSyllabusInput,
  CreateSyllabusVersionInput,
  LearningResource,
  ResourceFilter,
  ResourceSyllabusMapping,
  SyllabusFilter,
  SyllabusRecord,
  SyllabusResourceRepository,
} from './types';

export const defaultSyllabusResourceRepository: SyllabusResourceRepository =
  new FirestoreSyllabusResourceRepository();

let testingSyllabusResourceRepository: SyllabusResourceRepository | null = null;

export function getActiveSyllabusResourceRepository(): SyllabusResourceRepository {
  if (testingSyllabusResourceRepository) {
    return testingSyllabusResourceRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().syllabusResources;
  }
  return defaultSyllabusResourceRepository;
}

export function setSyllabusResourceRepositoryForTesting(
  repository: SyllabusResourceRepository | null,
): void {
  testingSyllabusResourceRepository = repository;
}

export async function createSyllabusDraft(
  input: CreateSyllabusInput,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<SyllabusRecord> {
  return repository.createSyllabus(input);
}

export async function createSyllabusVersion(
  existingSyllabusId: string,
  input: CreateSyllabusVersionInput,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<SyllabusRecord> {
  return repository.createSyllabusVersion(existingSyllabusId, input);
}

export async function listSyllabusesForScope(
  filter: SyllabusFilter = {},
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<SyllabusRecord[]> {
  return repository.listSyllabuses(filter);
}

export async function getSyllabusById(
  id: string,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<SyllabusRecord | null> {
  return repository.getSyllabusById(id);
}

export async function createLearningResource(
  input: CreateLearningResourceInput,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<LearningResource> {
  return repository.createResource(input);
}

export async function mapResourceToTopic(
  resourceId: string,
  mapping: ResourceSyllabusMapping,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<LearningResource> {
  return repository.addResourceMapping(resourceId, mapping);
}

export async function listResourcesForTopic(
  topicId: string,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<LearningResource[]> {
  return repository.listResources({ topicId });
}

export async function listResources(
  filter: ResourceFilter = {},
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<LearningResource[]> {
  return repository.listResources(filter);
}

export async function getResourceById(
  id: string,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
): Promise<LearningResource | null> {
  return repository.getResourceById(id);
}

export interface CheckResourceAccessWithEntitlementInput {
  readonly principalUserId: string | null;
  readonly resourceId: string;
  readonly action?: EntitlementAction;
  readonly tenantId?: string | null;
  readonly resourceOverride?: LearningResource;
  readonly now?: Date;
}

/**
 * Evaluates access to a learning resource via the central EntitlementService (ADR-0009).
 * CRITICAL (Non-Transitivity): A public or shared syllabus/plan referencing a resource
 * NEVER implicitly unlocks a private, public_paid, or institution_restricted resource.
 * The principal must have explicit resource ownership, a public_free visibility grant,
 * or an explicit entitlement in the entitlements ledger for (principalUserId, 'resource', resourceId).
 */
export async function checkResourceAccessWithEntitlement(
  input: CheckResourceAccessWithEntitlementInput,
  repository: SyllabusResourceRepository = getActiveSyllabusResourceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<EntitlementCheckResult> {
  const resource =
    input.resourceOverride ?? (await repository.getResourceById(input.resourceId));

  if (!resource) {
    if (!input.principalUserId || input.principalUserId.trim().length === 0) {
      return {
        allowed: false,
        reasonCode: 'DENIED_UNAUTHENTICATED',
      };
    }
    return {
      allowed: false,
      reasonCode: 'DENIED_NO_ENTITLEMENT',
    };
  }

  return EntitlementService.evaluateAccess(
    {
      principalUserId: input.principalUserId,
      resourceType: 'resource',
      resourceId: resource.id,
      action: input.action ?? 'read',
      tenantId: input.tenantId !== undefined ? input.tenantId : resource.tenantId,
      resourceOwnerUserId: resource.ownerUserId,
      resourceVisibility: resource.visibility,
      now: input.now,
    },
    entitlementRepo,
  );
}

export const SyllabusResourceService = {
  createSyllabusDraft,
  createSyllabusVersion,
  listSyllabusesForScope,
  getSyllabusById,
  createLearningResource,
  mapResourceToTopic,
  listResourcesForTopic,
  listResources,
  getResourceById,
  checkResourceAccessWithEntitlement,
} as const;
