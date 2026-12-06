import 'server-only';
import { isDemoModeEnabled } from '@/server/demo/config';
import { getDemoRepositories } from '@/server/demo/store';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  EntitlementService,
  getActiveEntitlementRepository,
} from '@/server/entitlements/entitlement-service';
import type {
  EntitlementCheckResult,
  EntitlementRepository,
} from '@/server/entitlements/types';
import {
  getActiveAttemptRepository,
  listAttemptsForUser,
} from '@/server/exam-delivery/exam-delivery-service';
import type { AttemptRepository } from '@/server/exam-delivery/types';
import {
  getActivePlannerRepository,
  listPersonalPlanInstances,
} from '@/server/learning-planner/planner-service';
import type { LearningPlannerRepository } from '@/server/learning-planner/types';
import { FirestoreMarketplaceRepository } from './firestore-marketplace-repository';
import { MemoryMarketplaceRepository } from './memory-marketplace-repository';
import {
  CURRENCY_CODE_PATTERN,
  MarketplaceRepositoryError,
  VALID_CONTENT_LICENCE_KINDS,
  VALID_MARKETPLACE_ACCESS_MODELS,
  VALID_MARKETPLACE_CONTENT_TYPES,
  VALID_MARKETPLACE_LISTING_STATUSES,
  VALID_MARKETPLACE_VISIBILITIES,
  VALID_WORKSPACE_SCOPES,
  assertValidMarketplaceId,
  mapMarketplaceToEntitlementVisibility,
  normalizeCreatorHandle,
  normalizeCreatorVerificationStatus,
  type ContentLicenceKind,
  type CreateMarketplaceListingInput,
  type CreatorAnalyticsSummary,
  type CreatorListingAnalyticsItem,
  type CreatorProfileRecord,
  type DiscoverPublicListingsFilter,
  type GetListingPreviewOptions,
  type GrantListingAccessInput,
  type GrantListingAccessResult,
  type MarketplaceAccessModel,
  type MarketplaceCreatorSummary,
  type MarketplaceDiscoveryCard,
  type MarketplaceListingRecord,
  type MarketplaceListingStatus,
  type MarketplaceRepository,
  type MarketplaceReviewEligibilitySource,
  type MarketplaceReviewRecord,
  type MarketplaceVisibility,
  type MarketplaceWorkspaceScope,
  type SubmitMarketplaceReviewInput,
  type SubmitMarketplaceReviewResult,
  type UpdateMarketplaceListingPatch,
  type UpsertCreatorProfileInput,
} from './types';

export const defaultMarketplaceRepository: MarketplaceRepository =
  new FirestoreMarketplaceRepository();

let testingMarketplaceRepository: MarketplaceRepository | null = null;

export function getActiveMarketplaceRepository(): MarketplaceRepository {
  if (testingMarketplaceRepository) {
    return testingMarketplaceRepository;
  }
  if (isDemoModeEnabled()) {
    return getDemoRepositories().marketplace;
  }
  return defaultMarketplaceRepository;
}

export function setMarketplaceRepositoryForTesting(
  repository: MarketplaceRepository | null,
): void {
  testingMarketplaceRepository = repository;
}

const OWNERSHIP_NON_TRANSFERABLE_NOTICE =
  'Access grants permit scoped use under the listed licence only; ownership and unrestricted redistribution rights are never transferred.';

function generateOpaqueShareToken(): string {
  return `sb_mkt_${randomBytes(24).toString('base64url')}`;
}

function constantTimeTokenMatch(
  expected: string | null,
  provided: string | undefined,
): boolean {
  if (!expected || !provided) {
    return false;
  }
  const trimmedProvided = provided.trim();
  if (trimmedProvided.length === 0) {
    return false;
  }
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(trimmedProvided, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

function generateCreatorProfileId(repository: MarketplaceRepository): string {
  if (repository instanceof MemoryMarketplaceRepository) {
    return repository.nextCreatorProfileId();
  }
  return `creator-${Date.now()}-${randomBytes(4).toString('hex')}`;
}

function generateListingId(repository: MarketplaceRepository): string {
  if (repository instanceof MemoryMarketplaceRepository) {
    return repository.nextListingId();
  }
  return `mkt-list-${Date.now()}-${randomBytes(4).toString('hex')}`;
}

function generateReviewId(repository: MarketplaceRepository): string {
  if (repository instanceof MemoryMarketplaceRepository) {
    return repository.nextReviewId();
  }
  return `mkt-rev-${Date.now()}-${randomBytes(4).toString('hex')}`;
}

function normalizeTagList(
  rawTags: readonly string[] | undefined,
  maxItems = 12,
  maxItemLength = 48,
): string[] {
  if (!Array.isArray(rawTags)) return [];
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const item of rawTags) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (trimmed.length === 0 || trimmed.length > maxItemLength) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(trimmed);
    if (normalized.length >= maxItems) break;
  }
  return normalized;
}

function normalizeHighlightsList(
  rawHighlights: readonly string[] | undefined,
): string[] {
  if (!Array.isArray(rawHighlights)) return [];
  const result: string[] = [];
  for (const item of rawHighlights) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (trimmed.length === 0) continue;
    if (trimmed.length > 240) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Each previewSampleHighlights entry must be at most 240 characters.',
      );
    }
    result.push(trimmed);
    if (result.length >= 10) break;
  }
  return result;
}

function assertTextLength(
  value: string | undefined,
  label: string,
  min: number,
  max: number,
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed.length < min || trimmed.length > max) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      `${label} must be between ${min} and ${max} characters.`,
    );
  }
  return trimmed;
}

function normalizePricingForAccessModel(
  accessModel: MarketplaceAccessModel,
  rawPriceMinorUnits: number | null | undefined,
  rawCurrencyCode: string | null | undefined,
): { listPriceMinorUnits: number | null; currencyCode: string | null } {
  if (accessModel === 'free') {
    if (
      rawPriceMinorUnits !== undefined &&
      rawPriceMinorUnits !== null &&
      rawPriceMinorUnits !== 0
    ) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Free marketplace listings must not specify a positive listPriceMinorUnits.',
      );
    }
    return { listPriceMinorUnits: null, currencyCode: null };
  }

  if (accessModel === 'paid') {
    if (
      typeof rawPriceMinorUnits !== 'number' ||
      !Number.isInteger(rawPriceMinorUnits) ||
      rawPriceMinorUnits <= 0
    ) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Paid marketplace listings require a positive integer listPriceMinorUnits.',
      );
    }
    const normalizedCurrency =
      typeof rawCurrencyCode === 'string'
        ? rawCurrencyCode.trim().toUpperCase()
        : '';
    if (!CURRENCY_CODE_PATTERN.test(normalizedCurrency)) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Paid marketplace listings require a valid 3-letter ISO currencyCode (e.g. USD, INR, EUR).',
      );
    }
    return {
      listPriceMinorUnits: rawPriceMinorUnits,
      currencyCode: normalizedCurrency,
    };
  }

  // subscription or institution_included: optional display pricing
  if (rawPriceMinorUnits === undefined || rawPriceMinorUnits === null) {
    return { listPriceMinorUnits: null, currencyCode: null };
  }
  if (
    typeof rawPriceMinorUnits !== 'number' ||
    !Number.isInteger(rawPriceMinorUnits) ||
    rawPriceMinorUnits <= 0
  ) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'listPriceMinorUnits must be a positive integer or null.',
    );
  }
  const normalizedCurrency =
    typeof rawCurrencyCode === 'string'
      ? rawCurrencyCode.trim().toUpperCase()
      : '';
  if (!CURRENCY_CODE_PATTERN.test(normalizedCurrency)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'A valid 3-letter ISO currencyCode is required when listPriceMinorUnits is set.',
    );
  }
  return {
    listPriceMinorUnits: rawPriceMinorUnits,
    currencyCode: normalizedCurrency,
  };
}

function toCreatorSummary(
  profile: CreatorProfileRecord | null,
  fallbackProfileId: string,
): MarketplaceCreatorSummary {
  if (!profile) {
    return {
      profileId: fallbackProfileId,
      handle: 'creator',
      displayName: 'Study Buddy Creator',
      headline: '',
      verificationStatus: 'unverified',
    };
  }
  return {
    profileId: profile.id,
    handle: profile.handle,
    displayName: profile.displayName,
    headline: profile.headline,
    verificationStatus: profile.verificationStatus,
  };
}

async function evaluateListingEntitlementSafe(
  listing: MarketplaceListingRecord,
  actorUserId: string | null,
  entitlementRepo: EntitlementRepository,
): Promise<EntitlementCheckResult> {
  const entitlementVisibility = mapMarketplaceToEntitlementVisibility(
    listing.visibility,
    listing.accessModel,
  );
  if (
    !entitlementRepo.isConfigured() &&
    entitlementVisibility !== 'public_free' &&
    !(actorUserId && actorUserId.trim() === listing.ownerUserId && !listing.tenantId)
  ) {
    return {
      allowed: false,
      reasonCode: actorUserId?.trim()
        ? 'DENIED_NO_ENTITLEMENT'
        : 'DENIED_UNAUTHENTICATED',
    };
  }
  return EntitlementService.evaluateAccess(
    {
      principalUserId: actorUserId,
      resourceType: listing.contentType,
      resourceId: listing.sourceResourceId,
      action: 'read',
      tenantId: listing.tenantId,
      resourceOwnerUserId: listing.ownerUserId,
      resourceVisibility: entitlementVisibility,
    },
    entitlementRepo,
  );
}

async function hasExplicitActiveEntitlementGrant(
  listing: MarketplaceListingRecord,
  userId: string,
  entitlementRepo: EntitlementRepository,
): Promise<boolean> {
  if (!entitlementRepo.isConfigured()) {
    return false;
  }
  // Intentionally omit resourceVisibility ('public_free') and resourceOwnerUserId
  // so ONLY an active explicit EntitlementGrant returns GRANTED_ENTITLEMENT.
  const result = await EntitlementService.evaluateAccess(
    {
      principalUserId: userId,
      resourceType: listing.contentType,
      resourceId: listing.sourceResourceId,
      action: 'read',
      tenantId: listing.tenantId,
    },
    entitlementRepo,
  );
  return result.allowed && result.reasonCode === 'GRANTED_ENTITLEMENT';
}

function buildDiscoveryCard(
  listing: MarketplaceListingRecord,
  creatorProfile: CreatorProfileRecord | null,
  entitlement: EntitlementCheckResult,
): MarketplaceDiscoveryCard {
  return {
    id: listing.id,
    workspaceScope: listing.workspaceScope,
    creator: toCreatorSummary(creatorProfile, listing.creatorProfileId),
    contentType: listing.contentType,
    sourceResourceId: listing.sourceResourceId,
    sourceVersionNumber: listing.sourceVersionNumber,
    title: listing.title,
    summary: listing.summary,
    subjectTag: listing.subjectTag,
    examOrGoalTag: listing.examOrGoalTag,
    language: listing.language,
    tags: [...listing.tags],
    visibility: listing.visibility,
    accessModel: listing.accessModel,
    listPriceMinorUnits: listing.listPriceMinorUnits,
    currencyCode: listing.currencyCode,
    previewDescription: listing.previewDescription,
    previewSampleHighlights: [...listing.previewSampleHighlights],
    licenceKind: listing.licenceKind,
    attributionText: listing.attributionText,
    redistributionAllowed: false,
    ownershipNotice: OWNERSHIP_NON_TRANSFERABLE_NOTICE,
    status: listing.status,
    publishedAt: listing.publishedAt,
    averageRating: listing.averageRating,
    reviewCount: listing.reviewCount,
    entitlementAllowed: entitlement.allowed,
    entitlementReason: entitlement.reasonCode,
  };
}

async function syncCreatorPublishedCount(
  creatorProfileId: string,
  repository: MarketplaceRepository,
): Promise<void> {
  const profile = await repository.getCreatorProfileById(creatorProfileId);
  if (!profile) return;
  const listings = await repository.listListingsByCreatorProfile(profile.id);
  const publishedCount = listings.filter(
    (item) => item.status === 'published',
  ).length;
  if (profile.publishedListingCount !== publishedCount) {
    await repository.saveCreatorProfile({
      ...profile,
      publishedListingCount: publishedCount,
      updatedAt: new Date().toISOString(),
    });
  }
}

async function assertListingReadableByCaller(
  listing: MarketplaceListingRecord,
  actorUserId: string | null,
  options: GetListingPreviewOptions | undefined,
  entitlementRepo: EntitlementRepository,
): Promise<EntitlementCheckResult> {
  const safeActorId =
    actorUserId !== null && actorUserId.trim().length > 0
      ? assertValidMarketplaceId(actorUserId, 'actorUserId')
      : null;
  const isOwner = safeActorId !== null && safeActorId === listing.ownerUserId;

  if (listing.status !== 'published') {
    if (!isOwner) {
      throw new MarketplaceRepositoryError(
        'NOT_FOUND',
        'Marketplace listing not found.',
      );
    }
    return evaluateListingEntitlementSafe(listing, safeActorId, entitlementRepo);
  }

  const entitlement = await evaluateListingEntitlementSafe(
    listing,
    safeActorId,
    entitlementRepo,
  );
  const hasEntitlementGrant =
    entitlement.allowed && entitlement.reasonCode === 'GRANTED_ENTITLEMENT';

  switch (listing.visibility) {
    case 'public_discoverable':
      return entitlement;
    case 'unlisted': {
      const tokenMatched = constantTimeTokenMatch(
        listing.unlistedShareToken,
        options?.shareToken,
      );
      if (isOwner || hasEntitlementGrant || tokenMatched) {
        return entitlement;
      }
      throw new MarketplaceRepositoryError(
        'NOT_FOUND',
        'Marketplace listing not found.',
      );
    }
    case 'private':
    case 'invite_only': {
      if (isOwner || hasEntitlementGrant) {
        return entitlement;
      }
      throw new MarketplaceRepositoryError(
        'NOT_FOUND',
        'Marketplace listing not found.',
      );
    }
  }
}

/**
 * Creates or updates a user's creator profile.
 * Enforces handle normalization/uniqueness and Principle 15 anti-auto-verification:
 * callers may NEVER self-assign `"officially_verified"` or `"community_reviewed"`.
 */
export async function upsertCreatorProfile(
  input: UpsertCreatorProfileInput,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<CreatorProfileRecord> {
  const safeUserId = assertValidMarketplaceId(input.userId, 'userId');
  const normalizedHandle = normalizeCreatorHandle(input.handle);
  const displayName = assertTextLength(input.displayName, 'displayName', 1, 120);
  const headline = assertTextLength(input.headline ?? '', 'headline', 0, 180);
  const bio = assertTextLength(input.bio ?? '', 'bio', 0, 1200);
  const expertiseTags = normalizeTagList(input.expertiseTags, 12, 48);

  const existingByUser = await repository.getCreatorProfileByUserId(safeUserId);
  const existingByHandle =
    await repository.getCreatorProfileByHandle(normalizedHandle);

  if (existingByHandle && existingByHandle.userId !== safeUserId) {
    throw new MarketplaceRepositoryError(
      'HANDLE_TAKEN',
      `Creator handle "${normalizedHandle}" is already in use.`,
    );
  }

  const nowIso = new Date().toISOString();
  // Principle 15: ignore any caller-supplied verificationStatus self-promotion
  const verificationStatus = normalizeCreatorVerificationStatus(
    existingByUser?.verificationStatus ?? null,
  );

  const record: CreatorProfileRecord = existingByUser
    ? {
        ...existingByUser,
        handle: normalizedHandle,
        displayName,
        headline,
        bio,
        expertiseTags,
        verificationStatus,
        updatedAt: nowIso,
      }
    : {
        id: generateCreatorProfileId(repository),
        schemaVersion: 1,
        userId: safeUserId,
        handle: normalizedHandle,
        displayName,
        headline,
        bio,
        expertiseTags,
        verificationStatus: 'unverified',
        publishedListingCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

  const saved = await repository.saveCreatorProfile(record);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'marketplace.creator.updated',
    actorUserId: safeUserId,
    actorRoleContext: 'creator',
    tenantId: null,
    targetResourceType: 'creator_profile',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: existingByUser
      ? 'CREATOR_PROFILE_UPDATED'
      : 'CREATOR_PROFILE_CREATED',
    requestId: `mkt-creator-${saved.id}-${Date.now()}`,
    metadata: {
      handle: saved.handle,
      verificationStatus: saved.verificationStatus,
    },
  });

  return saved;
}

export async function getCreatorProfileByUserId(
  userId: string,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<CreatorProfileRecord | null> {
  const safeUserId = assertValidMarketplaceId(userId, 'userId');
  return repository.getCreatorProfileByUserId(safeUserId);
}

export async function getCreatorProfileByHandle(
  handle: string,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<CreatorProfileRecord | null> {
  const normalized = normalizeCreatorHandle(handle);
  return repository.getCreatorProfileByHandle(normalized);
}

/**
 * Creates a draft marketplace listing backed by an existing owned CreatorProfileRecord.
 */
export async function createMarketplaceListing(
  input: CreateMarketplaceListingInput,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<MarketplaceListingRecord> {
  const safeOwnerId = assertValidMarketplaceId(
    input.ownerUserId,
    'ownerUserId',
  );
  const creatorProfile =
    await repository.getCreatorProfileByUserId(safeOwnerId);
  if (!creatorProfile) {
    throw new MarketplaceRepositoryError(
      'FORBIDDEN',
      'An active creator profile is required before creating a marketplace listing.',
    );
  }

  const workspaceScope: MarketplaceWorkspaceScope =
    input.workspaceScope ?? 'personal';
  if (!VALID_WORKSPACE_SCOPES.has(workspaceScope)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid workspaceScope.',
    );
  }

  let tenantId: string | null = null;
  if (workspaceScope === 'institution') {
    if (!input.tenantId || input.tenantId.trim().length === 0) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Institutional marketplace listings require a non-null tenantId.',
      );
    }
    tenantId = assertValidMarketplaceId(input.tenantId, 'tenantId');
  } else if (input.tenantId !== undefined && input.tenantId !== null) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Personal marketplace listings must have tenantId set to null.',
    );
  }

  if (!VALID_MARKETPLACE_CONTENT_TYPES.has(input.contentType)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid marketplace contentType.',
    );
  }
  const sourceResourceId = assertValidMarketplaceId(
    input.sourceResourceId,
    'sourceResourceId',
  );
  const sourceVersionNumber = input.sourceVersionNumber ?? 1;
  if (!Number.isInteger(sourceVersionNumber) || sourceVersionNumber < 1) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'sourceVersionNumber must be a positive integer.',
    );
  }

  const title = assertTextLength(input.title, 'title', 1, 160);
  const summary = assertTextLength(input.summary, 'summary', 1, 500);
  const subjectTag = assertTextLength(input.subjectTag, 'subjectTag', 1, 80);
  const examOrGoalTag = assertTextLength(
    input.examOrGoalTag,
    'examOrGoalTag',
    1,
    80,
  );
  const language = assertTextLength(input.language ?? 'en', 'language', 2, 16);
  const tags = normalizeTagList(input.tags, 12, 48);

  const visibility: MarketplaceVisibility = input.visibility ?? 'private';
  if (!VALID_MARKETPLACE_VISIBILITIES.has(visibility)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid marketplace visibility.',
    );
  }

  const accessModel: MarketplaceAccessModel = input.accessModel ?? 'free';
  if (!VALID_MARKETPLACE_ACCESS_MODELS.has(accessModel)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid marketplace accessModel.',
    );
  }

  const { listPriceMinorUnits, currencyCode } = normalizePricingForAccessModel(
    accessModel,
    input.listPriceMinorUnits,
    input.currencyCode,
  );

  const previewDescription = assertTextLength(
    input.previewDescription,
    'previewDescription',
    1,
    1200,
  );
  const previewSampleHighlights = normalizeHighlightsList(
    input.previewSampleHighlights,
  );

  const licenceKind: ContentLicenceKind =
    input.licenceKind ?? 'personal_use_only';
  if (!VALID_CONTENT_LICENCE_KINDS.has(licenceKind)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid content licenceKind.',
    );
  }
  const attributionText = assertTextLength(
    input.attributionText,
    'attributionText',
    1,
    240,
  );

  if (input.redistributionAllowed === true) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Unrestricted redistribution is not permitted on marketplace listings.',
    );
  }

  const unlistedShareToken =
    visibility === 'unlisted' ? generateOpaqueShareToken() : null;

  const nowIso = new Date().toISOString();
  const listingId = input.id
    ? assertValidMarketplaceId(input.id, 'listingId')
    : generateListingId(repository);

  const record: MarketplaceListingRecord = {
    id: listingId,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId: safeOwnerId,
    tenantId,
    creatorProfileId: creatorProfile.id,
    contentType: input.contentType,
    sourceResourceId,
    sourceVersionNumber,
    title,
    summary,
    subjectTag,
    examOrGoalTag,
    language,
    tags,
    visibility,
    unlistedShareToken,
    accessModel,
    listPriceMinorUnits,
    currencyCode,
    previewDescription,
    previewSampleHighlights,
    licenceKind,
    attributionText,
    redistributionAllowed: false,
    status: 'draft',
    publishedAt: null,
    averageRating: null,
    reviewCount: 0,
    viewCount: 0,
    previewCount: 0,
    grantCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const saved = await repository.saveListing(record);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'marketplace.listing.created',
    actorUserId: safeOwnerId,
    actorRoleContext: 'creator',
    tenantId: saved.tenantId,
    targetResourceType: 'marketplace_listing',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'LISTING_DRAFT_CREATED',
    requestId: `mkt-create-${saved.id}`,
    metadata: {
      contentType: saved.contentType,
      sourceResourceId: saved.sourceResourceId,
      visibility: saved.visibility,
      accessModel: saved.accessModel,
      licenceKind: saved.licenceKind,
    },
  });

  return saved;
}

/**
 * Updates an owned marketplace listing while preserving ownership, non-transferable
 * licensing, visibility token hygiene, and pricing invariants.
 */
export async function updateMarketplaceListing(
  listingId: string,
  actorUserId: string,
  patch: UpdateMarketplaceListingPatch,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<MarketplaceListingRecord> {
  const safeListingId = assertValidMarketplaceId(listingId, 'listingId');
  const safeActorId = assertValidMarketplaceId(actorUserId, 'actorUserId');

  const existing = await repository.getListingById(safeListingId);
  if (!existing) {
    throw new MarketplaceRepositoryError(
      'NOT_FOUND',
      `Marketplace listing "${safeListingId}" not found.`,
    );
  }
  if (existing.ownerUserId !== safeActorId) {
    throw new MarketplaceRepositoryError(
      'FORBIDDEN',
      'Only the listing owner may update this marketplace listing.',
    );
  }

  if (patch.redistributionAllowed === true) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Unrestricted redistribution is not permitted on marketplace listings.',
    );
  }

  const nextVisibility: MarketplaceVisibility =
    patch.visibility ?? existing.visibility;
  if (!VALID_MARKETPLACE_VISIBILITIES.has(nextVisibility)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid marketplace visibility.',
    );
  }

  const nextAccessModel: MarketplaceAccessModel =
    patch.accessModel ?? existing.accessModel;
  if (!VALID_MARKETPLACE_ACCESS_MODELS.has(nextAccessModel)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid marketplace accessModel.',
    );
  }

  const priceInput =
    patch.listPriceMinorUnits !== undefined
      ? patch.listPriceMinorUnits
      : nextAccessModel === 'free'
        ? null
        : existing.listPriceMinorUnits;
  const currencyInput =
    patch.currencyCode !== undefined
      ? patch.currencyCode
      : nextAccessModel === 'free'
        ? null
        : existing.currencyCode;

  const { listPriceMinorUnits, currencyCode } = normalizePricingForAccessModel(
    nextAccessModel,
    priceInput,
    currencyInput,
  );

  const nextLicenceKind: ContentLicenceKind =
    patch.licenceKind ?? existing.licenceKind;
  if (!VALID_CONTENT_LICENCE_KINDS.has(nextLicenceKind)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid content licenceKind.',
    );
  }

  const nextStatus: MarketplaceListingStatus = patch.status ?? existing.status;
  if (!VALID_MARKETPLACE_LISTING_STATUSES.has(nextStatus)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid marketplace listing status.',
    );
  }

  const nextVersionNumber =
    patch.sourceVersionNumber ?? existing.sourceVersionNumber;
  if (!Number.isInteger(nextVersionNumber) || nextVersionNumber < 1) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'sourceVersionNumber must be a positive integer.',
    );
  }

  let nextShareToken: string | null = null;
  if (nextVisibility === 'unlisted') {
    if (patch.rotateUnlistedShareToken || !existing.unlistedShareToken) {
      nextShareToken = generateOpaqueShareToken();
    } else {
      nextShareToken = existing.unlistedShareToken;
    }
  }

  const nowIso = new Date().toISOString();
  const updated: MarketplaceListingRecord = {
    ...existing,
    title:
      patch.title !== undefined
        ? assertTextLength(patch.title, 'title', 1, 160)
        : existing.title,
    summary:
      patch.summary !== undefined
        ? assertTextLength(patch.summary, 'summary', 1, 500)
        : existing.summary,
    subjectTag:
      patch.subjectTag !== undefined
        ? assertTextLength(patch.subjectTag, 'subjectTag', 1, 80)
        : existing.subjectTag,
    examOrGoalTag:
      patch.examOrGoalTag !== undefined
        ? assertTextLength(patch.examOrGoalTag, 'examOrGoalTag', 1, 80)
        : existing.examOrGoalTag,
    language:
      patch.language !== undefined
        ? assertTextLength(patch.language, 'language', 2, 16)
        : existing.language,
    tags:
      patch.tags !== undefined
        ? normalizeTagList(patch.tags, 12, 48)
        : existing.tags,
    visibility: nextVisibility,
    unlistedShareToken: nextShareToken,
    accessModel: nextAccessModel,
    listPriceMinorUnits,
    currencyCode,
    previewDescription:
      patch.previewDescription !== undefined
        ? assertTextLength(
            patch.previewDescription,
            'previewDescription',
            1,
            1200,
          )
        : existing.previewDescription,
    previewSampleHighlights:
      patch.previewSampleHighlights !== undefined
        ? normalizeHighlightsList(patch.previewSampleHighlights)
        : existing.previewSampleHighlights,
    licenceKind: nextLicenceKind,
    attributionText:
      patch.attributionText !== undefined
        ? assertTextLength(patch.attributionText, 'attributionText', 1, 240)
        : existing.attributionText,
    redistributionAllowed: false,
    sourceVersionNumber: nextVersionNumber,
    status: nextStatus,
    publishedAt:
      nextStatus === 'published'
        ? (existing.publishedAt ?? nowIso)
        : existing.publishedAt,
    updatedAt: nowIso,
  };

  const saved = await repository.saveListing(updated);
  if (existing.status !== saved.status) {
    await syncCreatorPublishedCount(saved.creatorProfileId, repository);
  }

  return saved;
}

/**
 * Transitions an owned marketplace listing to `"published"` after verifying
 * ownership, creator profile integrity, licence/attribution, and pricing rules.
 */
export async function publishMarketplaceListing(
  listingId: string,
  actorUserId: string,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<MarketplaceListingRecord> {
  const safeListingId = assertValidMarketplaceId(listingId, 'listingId');
  const safeActorId = assertValidMarketplaceId(actorUserId, 'actorUserId');

  const existing = await repository.getListingById(safeListingId);
  if (!existing) {
    throw new MarketplaceRepositoryError(
      'NOT_FOUND',
      `Marketplace listing "${safeListingId}" not found.`,
    );
  }
  if (existing.ownerUserId !== safeActorId) {
    throw new MarketplaceRepositoryError(
      'FORBIDDEN',
      'Only the listing owner may publish this marketplace listing.',
    );
  }

  const creatorProfile = await repository.getCreatorProfileById(
    existing.creatorProfileId,
  );
  if (!creatorProfile || creatorProfile.userId !== safeActorId) {
    throw new MarketplaceRepositoryError(
      'FORBIDDEN',
      'Owned creator profile is required to publish a marketplace listing.',
    );
  }

  // Re-verify pricing & unlisted token before publishing
  normalizePricingForAccessModel(
    existing.accessModel,
    existing.listPriceMinorUnits,
    existing.currencyCode,
  );

  const nowIso = new Date().toISOString();
  const published: MarketplaceListingRecord = {
    ...existing,
    unlistedShareToken:
      existing.visibility === 'unlisted'
        ? (existing.unlistedShareToken ?? generateOpaqueShareToken())
        : null,
    redistributionAllowed: false,
    status: 'published',
    publishedAt: existing.publishedAt ?? nowIso,
    updatedAt: nowIso,
  };

  const saved = await repository.saveListing(published);
  await syncCreatorPublishedCount(saved.creatorProfileId, repository);

  await AuditEventLogger.logEventBestEffort({
    eventType: 'marketplace.listing.published',
    actorUserId: safeActorId,
    actorRoleContext: 'creator',
    tenantId: saved.tenantId,
    targetResourceType: 'marketplace_listing',
    targetResourceId: saved.id,
    outcome: 'success',
    reasonCode: 'LISTING_PUBLISHED',
    requestId: `mkt-pub-${saved.id}-${Date.now()}`,
    metadata: {
      contentType: saved.contentType,
      sourceResourceId: saved.sourceResourceId,
      visibility: saved.visibility,
      accessModel: saved.accessModel,
      licenceKind: saved.licenceKind,
    },
  });

  return saved;
}

export async function listListingsForCreator(
  actorUserId: string,
  options?: {
    readonly creatorProfileId?: string;
    readonly status?: MarketplaceListingStatus;
  },
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<MarketplaceListingRecord[]> {
  const safeActorId = assertValidMarketplaceId(actorUserId, 'actorUserId');

  if (options?.creatorProfileId) {
    const profile = await repository.getCreatorProfileById(
      assertValidMarketplaceId(options.creatorProfileId, 'creatorProfileId'),
    );
    if (!profile) {
      throw new MarketplaceRepositoryError(
        'NOT_FOUND',
        'Creator profile not found.',
      );
    }
    if (profile.userId !== safeActorId) {
      throw new MarketplaceRepositoryError(
        'FORBIDDEN',
        'Only the creator profile owner may list private creator listings.',
      );
    }
  }

  const listings = await repository.listListingsByOwner(safeActorId);
  return listings.filter((item) => {
    if (
      options?.creatorProfileId &&
      item.creatorProfileId !== options.creatorProfileId
    ) {
      return false;
    }
    if (options?.status && item.status !== options.status) {
      return false;
    }
    return true;
  });
}

/**
 * Discovers ONLY `status === "published"` AND `visibility === "public_discoverable"` listings.
 * Strictly omits `draft`, `archived`, `private`, `unlisted`, and `invite_only` listings
 * and evaluates ADR-0009 entitlements dynamically per card.
 */
export async function discoverPublicListings(
  actorUserId: string | null,
  filters: DiscoverPublicListingsFilter = {},
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<MarketplaceDiscoveryCard[]> {
  const safeActorId =
    actorUserId !== null && actorUserId.trim().length > 0
      ? assertValidMarketplaceId(actorUserId, 'actorUserId')
      : null;

  const publicPublished = await repository.listPublicPublishedListings();
  const profileCache = new Map<string, CreatorProfileRecord | null>();

  const queryLower = filters.query?.trim().toLowerCase() ?? '';
  const subjectLower = filters.subjectTag?.trim().toLowerCase() ?? '';
  const examLower = filters.examOrGoalTag?.trim().toLowerCase() ?? '';
  const languageLower = filters.language?.trim().toLowerCase() ?? '';
  const tagLower = filters.tag?.trim().toLowerCase() ?? '';
  const creatorHandleLower = filters.creatorHandle?.trim().toLowerCase() ?? '';

  const cards: MarketplaceDiscoveryCard[] = [];

  for (const listing of publicPublished) {
    // Defense-in-depth double-check against repository drift
    if (
      listing.status !== 'published' ||
      listing.visibility !== 'public_discoverable'
    ) {
      continue;
    }

    if (filters.contentType && listing.contentType !== filters.contentType) {
      continue;
    }
    if (filters.accessModel && listing.accessModel !== filters.accessModel) {
      continue;
    }
    if (
      filters.creatorProfileId &&
      listing.creatorProfileId !== filters.creatorProfileId
    ) {
      continue;
    }
    if (subjectLower && listing.subjectTag.toLowerCase() !== subjectLower) {
      continue;
    }
    if (examLower && listing.examOrGoalTag.toLowerCase() !== examLower) {
      continue;
    }
    if (languageLower && listing.language.toLowerCase() !== languageLower) {
      continue;
    }
    if (
      tagLower &&
      !listing.tags.some((t) => t.toLowerCase() === tagLower)
    ) {
      continue;
    }

    let creatorProfile = profileCache.get(listing.creatorProfileId);
    if (creatorProfile === undefined) {
      creatorProfile = await repository.getCreatorProfileById(
        listing.creatorProfileId,
      );
      profileCache.set(listing.creatorProfileId, creatorProfile);
    }

    if (
      creatorHandleLower &&
      (creatorProfile?.handle.toLowerCase() ?? '') !== creatorHandleLower
    ) {
      continue;
    }

    if (queryLower) {
      const haystack = [
        listing.title,
        listing.summary,
        listing.subjectTag,
        listing.examOrGoalTag,
        listing.tags.join(' '),
        creatorProfile?.displayName ?? '',
        creatorProfile?.handle ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(queryLower)) {
        continue;
      }
    }

    const entitlement = await evaluateListingEntitlementSafe(
      listing,
      safeActorId,
      entitlementRepo,
    );
    cards.push(buildDiscoveryCard(listing, creatorProfile, entitlement));
  }

  return cards;
}

/**
 * Returns a candidate-safe `MarketplaceDiscoveryCard` preview for a listing while enforcing
 * visibility isolation (`public_discoverable`, `unlisted` token/owner/entitlement,
 * `private`/`invite_only` owner/entitlement) and incrementing preview/view metrics safely.
 * NEVER returns `unlistedShareToken`.
 */
export async function getListingPreview(
  listingId: string,
  actorUserId: string | null,
  options?: GetListingPreviewOptions,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<MarketplaceDiscoveryCard> {
  const safeListingId = assertValidMarketplaceId(listingId, 'listingId');
  const listing = await repository.getListingById(safeListingId);
  if (!listing) {
    throw new MarketplaceRepositoryError(
      'NOT_FOUND',
      'Marketplace listing not found.',
    );
  }

  const entitlement = await assertListingReadableByCaller(
    listing,
    actorUserId,
    options,
    entitlementRepo,
  );

  // Increment preview & view counters safely for published listings
  const updatedListing =
    listing.status === 'published'
      ? await repository.saveListing({
          ...listing,
          viewCount: listing.viewCount + 1,
          previewCount: listing.previewCount + 1,
        })
      : listing;

  const creatorProfile = await repository.getCreatorProfileById(
    updatedListing.creatorProfileId,
  );

  return buildDiscoveryCard(updatedListing, creatorProfile, entitlement);
}

/**
 * Central Entitlement-backed access grant flows (no Phase 14 payment execution):
 * - `self_enrol_free`: allowed ONLY for published `free` listings passing visibility checks;
 *   strictly rejects `paid` / `subscription` / `institution_included` with `PAYMENT_OR_INVITE_REQUIRED` (403).
 * - `creator_invite` | `creator_complimentary`: allowed ONLY for the listing owner;
 *   grants scoped ADR-0009 entitlement preserving strict non-transitivity.
 */
export async function grantListingAccessFlow(
  input: GrantListingAccessInput,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<GrantListingAccessResult> {
  const safeListingId = assertValidMarketplaceId(input.listingId, 'listingId');
  const safeActorId = assertValidMarketplaceId(
    input.actorUserId,
    'actorUserId',
  );

  const listing = await repository.getListingById(safeListingId);
  if (!listing) {
    throw new MarketplaceRepositoryError(
      'NOT_FOUND',
      'Marketplace listing not found.',
    );
  }

  const nowIso = new Date().toISOString();
  let principalUserId: string;
  let grantSource: 'author_invitation' | 'complimentary_promo';
  let endsAt: string | null = null;
  let usageLimit: number | null = null;
  let idempotencyKey: string;

  if (input.grantMode === 'self_enrol_free') {
    if (listing.status !== 'published') {
      throw new MarketplaceRepositoryError(
        'NOT_FOUND',
        'Marketplace listing not found.',
      );
    }

    if (
      input.targetUserId !== undefined &&
      assertValidMarketplaceId(input.targetUserId, 'targetUserId') !==
        safeActorId
    ) {
      throw new MarketplaceRepositoryError(
        'FORBIDDEN',
        'Self-enrolment can only grant access to the calling user.',
      );
    }

    if (listing.visibility === 'unlisted') {
      const isOwner = safeActorId === listing.ownerUserId;
      const tokenOk = constantTimeTokenMatch(
        listing.unlistedShareToken,
        input.shareToken,
      );
      if (!isOwner && !tokenOk) {
        throw new MarketplaceRepositoryError(
          'NOT_FOUND',
          'Marketplace listing not found.',
        );
      }
    } else if (
      listing.visibility === 'private' ||
      listing.visibility === 'invite_only'
    ) {
      throw new MarketplaceRepositoryError(
        'FORBIDDEN',
        'Self-enrolment is not permitted on private or invite-only listings.',
      );
    }

    if (listing.accessModel !== 'free') {
      throw new MarketplaceRepositoryError(
        'PAYMENT_OR_INVITE_REQUIRED',
        'Cannot self-enrol for free on a paid, subscription, or institution-included listing.',
      );
    }

    principalUserId = safeActorId;
    grantSource = 'complimentary_promo';
    idempotencyKey = input.idempotencyKey?.trim()
      ? assertValidMarketplaceId(input.idempotencyKey, 'idempotencyKey')
      : `mkt-free-${listing.id}-${principalUserId}`;
  } else if (
    input.grantMode === 'creator_invite' ||
    input.grantMode === 'creator_complimentary'
  ) {
    if (listing.ownerUserId !== safeActorId) {
      throw new MarketplaceRepositoryError(
        'FORBIDDEN',
        'Only the listing owner may issue creator invitations or complimentary grants.',
      );
    }
    if (!input.targetUserId || input.targetUserId.trim().length === 0) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'targetUserId is required for creator access grants.',
      );
    }
    principalUserId = assertValidMarketplaceId(
      input.targetUserId,
      'targetUserId',
    );

    if (input.expiresAt !== undefined && input.expiresAt !== null) {
      const trimmedExpiry = input.expiresAt.trim();
      const parsedExpiry = Date.parse(trimmedExpiry);
      if (trimmedExpiry.length === 0 || Number.isNaN(parsedExpiry)) {
        throw new MarketplaceRepositoryError(
          'VALIDATION_ERROR',
          'expiresAt must be a valid ISO-8601 timestamp or null.',
        );
      }
      endsAt = new Date(parsedExpiry).toISOString();
    }

    if (input.usageLimit !== undefined && input.usageLimit !== null) {
      if (!Number.isInteger(input.usageLimit) || input.usageLimit <= 0) {
        throw new MarketplaceRepositoryError(
          'VALIDATION_ERROR',
          'usageLimit must be a positive integer or null.',
        );
      }
      usageLimit = input.usageLimit;
    }

    grantSource =
      input.grantMode === 'creator_invite'
        ? 'author_invitation'
        : 'complimentary_promo';
    idempotencyKey = input.idempotencyKey?.trim()
      ? assertValidMarketplaceId(input.idempotencyKey, 'idempotencyKey')
      : `mkt-${input.grantMode}-${listing.id}-${principalUserId}`;
  } else {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      `Unsupported grantMode "${String(input.grantMode)}".`,
    );
  }

  if (!entitlementRepo.isConfigured()) {
    throw new MarketplaceRepositoryError(
      'PERSISTENCE_NOT_CONFIGURED',
      'Entitlement persistence service is not configured.',
    );
  }

  const existingGrants = await entitlementRepo.listGrantsForPrincipal(
    principalUserId,
    listing.contentType,
    listing.sourceResourceId,
  );
  const alreadyGranted = existingGrants.some(
    (candidate) => candidate.idempotencyKey === idempotencyKey,
  );

  const grant = await EntitlementService.grantEntitlementIdempotent(
    {
      principalUserId,
      resourceType: listing.contentType,
      resourceId: listing.sourceResourceId,
      grantSource,
      grantedBy: safeActorId,
      tenantId: listing.tenantId,
      status: 'active',
      startsAt: nowIso,
      endsAt,
      usageLimit,
      idempotencyKey,
    },
    entitlementRepo,
  );

  const updatedListing = alreadyGranted
    ? listing
    : await repository.saveListing({
        ...listing,
        grantCount: listing.grantCount + 1,
        updatedAt: nowIso,
      });

  if (!alreadyGranted) {
    await AuditEventLogger.logEventBestEffort({
      eventType: 'marketplace.access.granted',
      actorUserId: safeActorId,
      actorRoleContext:
        input.grantMode === 'self_enrol_free' ? 'learner' : 'creator',
      tenantId: updatedListing.tenantId,
      targetResourceType: 'marketplace_listing',
      targetResourceId: updatedListing.id,
      outcome: 'success',
      reasonCode:
        input.grantMode === 'self_enrol_free'
          ? 'FREE_SELF_ENROLMENT_GRANTED'
          : input.grantMode === 'creator_invite'
            ? 'CREATOR_INVITATION_GRANTED'
            : 'CREATOR_COMPLIMENTARY_GRANTED',
      requestId: `mkt-grant-${grant.id}`,
      metadata: {
        grantMode: input.grantMode,
        entitlementId: grant.id,
        resourceType: grant.resourceType,
        resourceId: grant.resourceId,
        ownershipTransferred: false,
        redistributionAllowed: false,
      },
    });
  }

  const creatorProfile = await repository.getCreatorProfileById(
    updatedListing.creatorProfileId,
  );
  const callerEntitlement = await evaluateListingEntitlementSafe(
    updatedListing,
    principalUserId,
    entitlementRepo,
  );

  return {
    listing: buildDiscoveryCard(
      updatedListing,
      creatorProfile,
      callerEntitlement,
    ),
    grant,
    alreadyGranted,
    ownershipTransferred: false,
    redistributionAllowed: false,
  };
}

async function resolveReviewEligibility(
  listing: MarketplaceListingRecord,
  reviewerUserId: string,
  entitlementRepo: EntitlementRepository,
  attemptRepo: AttemptRepository,
  plannerRepo: LearningPlannerRepository,
): Promise<MarketplaceReviewEligibilitySource | null> {
  // 1. Active explicit entitlement grant via central EntitlementService
  const hasGrant = await hasExplicitActiveEntitlementGrant(
    listing,
    reviewerUserId,
    entitlementRepo,
  );
  if (hasGrant) {
    return 'entitlement_grant';
  }

  // 2. Completed/submitted attempt on the linked test via exam-delivery-service
  if (listing.contentType === 'test' && attemptRepo.isConfigured()) {
    const attempts = await listAttemptsForUser(
      reviewerUserId,
      { testId: listing.sourceResourceId },
      attemptRepo,
    );
    const hasCompletedAttempt = attempts.some(
      (attempt) =>
        attempt.status === 'submitted' ||
        attempt.status === 'auto_submitted_expired',
    );
    if (hasCompletedAttempt) {
      return 'completed_attempt';
    }
  }

  // 3. Adopted derived PersonalPlanInstance from the linked study plan via planner-service
  if (listing.contentType === 'study_plan' && plannerRepo.isConfigured()) {
    const instances = await listPersonalPlanInstances(
      reviewerUserId,
      plannerRepo,
    );
    const hasAdoptedPlan = instances.some(
      (instance) => instance.sourcePlanId === listing.sourceResourceId,
    );
    if (hasAdoptedPlan) {
      return 'adopted_plan';
    }
  }

  return null;
}

/**
 * Submits or updates an eligible-user rating & review on a published marketplace listing.
 * Rejects creator self-reviews (`SELF_REVIEW_NOT_ALLOWED`) and unentitled/unrelated users
 * (`REVIEW_NOT_ELIGIBLE`), updates existing reviews cleanly without duplicating count, and
 * recomputes `averageRating` and `reviewCount`.
 */
export async function submitMarketplaceReview(
  input: SubmitMarketplaceReviewInput,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
  attemptRepo: AttemptRepository = getActiveAttemptRepository(),
  plannerRepo: LearningPlannerRepository = getActivePlannerRepository(),
): Promise<SubmitMarketplaceReviewResult> {
  const safeListingId = assertValidMarketplaceId(input.listingId, 'listingId');
  const safeReviewerId = assertValidMarketplaceId(
    input.reviewerUserId,
    'reviewerUserId',
  );

  const listing = await repository.getListingById(safeListingId);
  if (!listing || listing.status !== 'published') {
    throw new MarketplaceRepositoryError(
      'NOT_FOUND',
      'Published marketplace listing not found.',
    );
  }

  if (listing.ownerUserId === safeReviewerId) {
    throw new MarketplaceRepositoryError(
      'SELF_REVIEW_NOT_ALLOWED',
      'Creators cannot submit ratings or reviews on their own listings.',
    );
  }

  if (
    typeof input.rating !== 'number' ||
    !Number.isInteger(input.rating) ||
    input.rating < 1 ||
    input.rating > 5
  ) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Rating must be an integer between 1 and 5.',
    );
  }
  const safeRating = input.rating as 1 | 2 | 3 | 4 | 5;
  const title = assertTextLength(input.title, 'title', 1, 140);
  const body = assertTextLength(input.body, 'body', 1, 2000);

  const eligibilitySource = await resolveReviewEligibility(
    listing,
    safeReviewerId,
    entitlementRepo,
    attemptRepo,
    plannerRepo,
  );
  if (!eligibilitySource) {
    throw new MarketplaceRepositoryError(
      'REVIEW_NOT_ELIGIBLE',
      'Only users with an active entitlement grant, completed test attempt, or adopted study plan may review this listing.',
    );
  }

  const existingReview = await repository.getReviewByListingAndReviewer(
    listing.id,
    safeReviewerId,
  );
  const nowIso = new Date().toISOString();

  const reviewRecord: MarketplaceReviewRecord = existingReview
    ? {
        ...existingReview,
        eligibilitySource,
        rating: safeRating,
        title,
        body,
        updatedAt: nowIso,
      }
    : {
        id: generateReviewId(repository),
        schemaVersion: 1,
        listingId: listing.id,
        reviewerUserId: safeReviewerId,
        eligibilitySource,
        rating: safeRating,
        title,
        body,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

  const savedReview = await repository.saveReview(reviewRecord);

  const allReviews = await repository.listReviewsByListing(listing.id);
  const reviewCount = allReviews.length;
  const ratingSum = allReviews.reduce((acc, item) => acc + item.rating, 0);
  const averageRating =
    reviewCount > 0 ? Math.round((ratingSum / reviewCount) * 100) / 100 : null;

  await repository.saveListing({
    ...listing,
    averageRating,
    reviewCount,
    updatedAt: nowIso,
  });

  await AuditEventLogger.logEventBestEffort({
    eventType: 'marketplace.review.submitted',
    actorUserId: safeReviewerId,
    actorRoleContext: 'learner',
    tenantId: listing.tenantId,
    targetResourceType: 'marketplace_review',
    targetResourceId: savedReview.id,
    outcome: 'success',
    reasonCode: existingReview ? 'REVIEW_UPDATED' : 'REVIEW_CREATED',
    requestId: `mkt-rev-${savedReview.id}-${Date.now()}`,
    metadata: {
      listingId: listing.id,
      rating: savedReview.rating,
      eligibilitySource: savedReview.eligibilitySource,
      updatedExisting: Boolean(existingReview),
    },
  });

  return {
    review: savedReview,
    updatedExisting: Boolean(existingReview),
    averageRating,
    reviewCount,
  };
}

export async function listReviewsForListing(
  listingId: string,
  actorUserId: string | null,
  options?: GetListingPreviewOptions,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
  entitlementRepo: EntitlementRepository = getActiveEntitlementRepository(),
): Promise<MarketplaceReviewRecord[]> {
  const safeListingId = assertValidMarketplaceId(listingId, 'listingId');
  const listing = await repository.getListingById(safeListingId);
  if (!listing) {
    throw new MarketplaceRepositoryError(
      'NOT_FOUND',
      'Marketplace listing not found.',
    );
  }

  await assertListingReadableByCaller(
    listing,
    actorUserId,
    options,
    entitlementRepo,
  );

  return repository.listReviewsByListing(listing.id);
}

/**
 * Owner-only basic creator analytics across all listings owned by `creatorProfileId`.
 * Strictly enforces `actorUserId === creatorProfile.userId` and returns zero private learner PII.
 */
export async function getCreatorAnalyticsSummary(
  creatorProfileId: string,
  actorUserId: string,
  repository: MarketplaceRepository = getActiveMarketplaceRepository(),
): Promise<CreatorAnalyticsSummary> {
  const safeProfileId = assertValidMarketplaceId(
    creatorProfileId,
    'creatorProfileId',
  );
  const safeActorId = assertValidMarketplaceId(actorUserId, 'actorUserId');

  const creatorProfile = await repository.getCreatorProfileById(safeProfileId);
  if (!creatorProfile) {
    throw new MarketplaceRepositoryError(
      'NOT_FOUND',
      'Creator profile not found.',
    );
  }
  if (creatorProfile.userId !== safeActorId) {
    throw new MarketplaceRepositoryError(
      'FORBIDDEN',
      'Only the creator profile owner may access creator analytics.',
    );
  }

  const listings = await repository.listListingsByCreatorProfile(
    creatorProfile.id,
  );

  let publishedListings = 0;
  let totalViews = 0;
  let totalPreviews = 0;
  let totalActiveGrants = 0;
  let totalReviews = 0;
  let weightedRatingSum = 0;

  const breakdown: CreatorListingAnalyticsItem[] = listings.map((listing) => {
    if (listing.status === 'published') {
      publishedListings += 1;
    }
    totalViews += listing.viewCount;
    totalPreviews += listing.previewCount;
    totalActiveGrants += listing.grantCount;
    totalReviews += listing.reviewCount;
    if (listing.averageRating !== null && listing.reviewCount > 0) {
      weightedRatingSum += listing.averageRating * listing.reviewCount;
    }

    return {
      listingId: listing.id,
      title: listing.title,
      contentType: listing.contentType,
      status: listing.status,
      visibility: listing.visibility,
      accessModel: listing.accessModel,
      viewCount: listing.viewCount,
      previewCount: listing.previewCount,
      grantCount: listing.grantCount,
      reviewCount: listing.reviewCount,
      averageRating: listing.averageRating,
    };
  });

  const averageRatingAcrossListings =
    totalReviews > 0
      ? Math.round((weightedRatingSum / totalReviews) * 100) / 100
      : null;

  return {
    creatorProfileId: creatorProfile.id,
    creatorHandle: creatorProfile.handle,
    totalListings: listings.length,
    publishedListings,
    totalViews,
    totalPreviews,
    totalActiveGrants,
    totalReviews,
    averageRatingAcrossListings,
    listings: breakdown,
  };
}

export const MarketplaceService = {
  upsertCreatorProfile,
  getCreatorProfileByUserId,
  getCreatorProfileByHandle,
  createMarketplaceListing,
  updateMarketplaceListing,
  publishMarketplaceListing,
  listListingsForCreator,
  discoverPublicListings,
  getListingPreview,
  grantListingAccessFlow,
  submitMarketplaceReview,
  listReviewsForListing,
  getCreatorAnalyticsSummary,
} as const;
