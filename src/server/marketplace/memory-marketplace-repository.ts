import 'server-only';
import {
  CREATOR_HANDLE_PATTERN,
  CURRENCY_CODE_PATTERN,
  MarketplaceRepositoryError,
  VALID_CONTENT_LICENCE_KINDS,
  VALID_CREATOR_VERIFICATION_STATUSES,
  VALID_MARKETPLACE_ACCESS_MODELS,
  VALID_MARKETPLACE_CONTENT_TYPES,
  VALID_MARKETPLACE_LISTING_STATUSES,
  VALID_MARKETPLACE_VISIBILITIES,
  VALID_REVIEW_ELIGIBILITY_SOURCES,
  VALID_WORKSPACE_SCOPES,
  assertValidMarketplaceId,
  normalizeCreatorHandle,
  type CreatorProfileRecord,
  type MarketplaceListingRecord,
  type MarketplaceRepository,
  type MarketplaceReviewRecord,
} from './types';

export function deepCloneMarketplace<T>(value: T): T {
  return structuredClone(value);
}

export function validateCreatorProfileRecord(
  profile: CreatorProfileRecord,
): void {
  assertValidMarketplaceId(profile.id, 'profileId');
  assertValidMarketplaceId(profile.userId, 'userId');
  if (!CREATOR_HANDLE_PATTERN.test(profile.handle)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid normalized creator handle.',
    );
  }
  const displayName = profile.displayName?.trim() ?? '';
  if (displayName.length === 0 || displayName.length > 120) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Creator displayName must be between 1 and 120 characters.',
    );
  }
  if (!VALID_CREATOR_VERIFICATION_STATUSES.has(profile.verificationStatus)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid creator verificationStatus.',
    );
  }
  if (
    !Number.isInteger(profile.publishedListingCount) ||
    profile.publishedListingCount < 0
  ) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'publishedListingCount must be a non-negative integer.',
    );
  }
}

export function validateMarketplaceListingRecord(
  listing: MarketplaceListingRecord,
): void {
  assertValidMarketplaceId(listing.id, 'listingId');
  assertValidMarketplaceId(listing.ownerUserId, 'ownerUserId');
  assertValidMarketplaceId(listing.creatorProfileId, 'creatorProfileId');
  assertValidMarketplaceId(listing.sourceResourceId, 'sourceResourceId');

  if (!VALID_WORKSPACE_SCOPES.has(listing.workspaceScope)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid listing workspaceScope.',
    );
  }
  if (listing.workspaceScope === 'institution') {
    if (!listing.tenantId || listing.tenantId.trim().length === 0) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Institutional marketplace listings require a non-null tenantId.',
      );
    }
    assertValidMarketplaceId(listing.tenantId, 'tenantId');
  } else if (listing.tenantId !== null) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Personal marketplace listings must have tenantId set to null.',
    );
  }

  if (!VALID_MARKETPLACE_CONTENT_TYPES.has(listing.contentType)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid listing contentType.',
    );
  }
  if (
    !Number.isInteger(listing.sourceVersionNumber) ||
    listing.sourceVersionNumber < 1
  ) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'sourceVersionNumber must be a positive integer.',
    );
  }
  if (!VALID_MARKETPLACE_VISIBILITIES.has(listing.visibility)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid listing visibility.',
    );
  }
  if (listing.visibility === 'unlisted') {
    if (
      !listing.unlistedShareToken ||
      listing.unlistedShareToken.trim().length < 16
    ) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Unlisted marketplace listings require an opaque unlistedShareToken.',
      );
    }
  } else if (listing.unlistedShareToken !== null) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'unlistedShareToken must be null unless visibility is unlisted.',
    );
  }

  if (!VALID_MARKETPLACE_ACCESS_MODELS.has(listing.accessModel)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid listing accessModel.',
    );
  }
  if (listing.accessModel === 'paid') {
    if (
      typeof listing.listPriceMinorUnits !== 'number' ||
      !Number.isInteger(listing.listPriceMinorUnits) ||
      listing.listPriceMinorUnits <= 0
    ) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Paid listings require a positive integer listPriceMinorUnits.',
      );
    }
    if (
      !listing.currencyCode ||
      !CURRENCY_CODE_PATTERN.test(listing.currencyCode)
    ) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Paid listings require a valid 3-letter uppercase ISO currencyCode.',
      );
    }
  } else if (listing.accessModel === 'free') {
    if (listing.listPriceMinorUnits !== null || listing.currencyCode !== null) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'Free listings must have listPriceMinorUnits and currencyCode set to null.',
      );
    }
  }

  if (!VALID_CONTENT_LICENCE_KINDS.has(listing.licenceKind)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid listing licenceKind.',
    );
  }
  if (!listing.attributionText || listing.attributionText.trim().length === 0) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Non-empty attributionText is required.',
    );
  }
  if (listing.redistributionAllowed !== false) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Unrestricted redistribution is never allowed on marketplace listings.',
    );
  }
  if (!VALID_MARKETPLACE_LISTING_STATUSES.has(listing.status)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid listing status.',
    );
  }
}

export function validateMarketplaceReviewRecord(
  review: MarketplaceReviewRecord,
): void {
  assertValidMarketplaceId(review.id, 'reviewId');
  assertValidMarketplaceId(review.listingId, 'listingId');
  assertValidMarketplaceId(review.reviewerUserId, 'reviewerUserId');
  if (!VALID_REVIEW_ELIGIBILITY_SOURCES.has(review.eligibilitySource)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Invalid review eligibilitySource.',
    );
  }
  if (
    !Number.isInteger(review.rating) ||
    review.rating < 1 ||
    review.rating > 5
  ) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Review rating must be an integer between 1 and 5.',
    );
  }
  const title = review.title?.trim() ?? '';
  if (title.length === 0 || title.length > 140) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Review title must be between 1 and 140 characters.',
    );
  }
  const body = review.body?.trim() ?? '';
  if (body.length === 0 || body.length > 2000) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Review body must be between 1 and 2000 characters.',
    );
  }
}

function reviewSlotKey(listingId: string, reviewerUserId: string): string {
  return `${listingId}::${reviewerUserId}`;
}

/**
 * Deterministic in-memory MarketplaceRepository with deep-clone protection,
 * unique normalized creator handles, and unique `(listingId, reviewerUserId)` review slots.
 */
export class MemoryMarketplaceRepository implements MarketplaceRepository {
  readonly providerName = 'memory';
  private readonly creatorProfiles = new Map<string, CreatorProfileRecord>();
  private readonly profileIdByUserId = new Map<string, string>();
  private readonly profileIdByHandle = new Map<string, string>();
  private readonly listings = new Map<string, MarketplaceListingRecord>();
  private readonly reviews = new Map<string, MarketplaceReviewRecord>();
  private readonly reviewIdBySlot = new Map<string, string>();
  private nextProfileSeq = 1;
  private nextListingSeq = 1;
  private nextReviewSeq = 1;

  isConfigured(): boolean {
    return true;
  }

  clear(): void {
    this.creatorProfiles.clear();
    this.profileIdByUserId.clear();
    this.profileIdByHandle.clear();
    this.listings.clear();
    this.reviews.clear();
    this.reviewIdBySlot.clear();
    this.nextProfileSeq = 1;
    this.nextListingSeq = 1;
    this.nextReviewSeq = 1;
  }

  nextCreatorProfileId(): string {
    return `creator-${this.nextProfileSeq++}`;
  }

  nextListingId(): string {
    return `mkt-list-${this.nextListingSeq++}`;
  }

  nextReviewId(): string {
    return `mkt-rev-${this.nextReviewSeq++}`;
  }

  async saveCreatorProfile(
    profile: CreatorProfileRecord,
  ): Promise<CreatorProfileRecord> {
    validateCreatorProfileRecord(profile);

    const existingOwnerOfHandle = this.profileIdByHandle.get(profile.handle);
    if (existingOwnerOfHandle && existingOwnerOfHandle !== profile.id) {
      throw new MarketplaceRepositoryError(
        'HANDLE_TAKEN',
        `Creator handle "${profile.handle}" is already taken.`,
      );
    }

    const existingProfileForUser = this.profileIdByUserId.get(profile.userId);
    if (existingProfileForUser && existingProfileForUser !== profile.id) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        `User "${profile.userId}" already has a creator profile.`,
      );
    }

    const prior = this.creatorProfiles.get(profile.id);
    if (prior && prior.handle !== profile.handle) {
      this.profileIdByHandle.delete(prior.handle);
    }

    const stored = deepCloneMarketplace(profile);
    this.creatorProfiles.set(stored.id, stored);
    this.profileIdByUserId.set(stored.userId, stored.id);
    this.profileIdByHandle.set(stored.handle, stored.id);
    return deepCloneMarketplace(stored);
  }

  async getCreatorProfileById(
    profileId: string,
  ): Promise<CreatorProfileRecord | null> {
    const safeId = assertValidMarketplaceId(profileId, 'profileId');
    const found = this.creatorProfiles.get(safeId);
    return found ? deepCloneMarketplace(found) : null;
  }

  async getCreatorProfileByUserId(
    userId: string,
  ): Promise<CreatorProfileRecord | null> {
    const safeUserId = assertValidMarketplaceId(userId, 'userId');
    const profileId = this.profileIdByUserId.get(safeUserId);
    if (!profileId) return null;
    const found = this.creatorProfiles.get(profileId);
    return found ? deepCloneMarketplace(found) : null;
  }

  async getCreatorProfileByHandle(
    handle: string,
  ): Promise<CreatorProfileRecord | null> {
    const normalized = normalizeCreatorHandle(handle);
    const profileId = this.profileIdByHandle.get(normalized);
    if (!profileId) return null;
    const found = this.creatorProfiles.get(profileId);
    return found ? deepCloneMarketplace(found) : null;
  }

  async saveListing(
    listing: MarketplaceListingRecord,
  ): Promise<MarketplaceListingRecord> {
    validateMarketplaceListingRecord(listing);
    const stored = deepCloneMarketplace(listing);
    this.listings.set(stored.id, stored);
    return deepCloneMarketplace(stored);
  }

  async getListingById(
    listingId: string,
  ): Promise<MarketplaceListingRecord | null> {
    const safeId = assertValidMarketplaceId(listingId, 'listingId');
    const found = this.listings.get(safeId);
    return found ? deepCloneMarketplace(found) : null;
  }

  async listListingsByOwner(
    ownerUserId: string,
  ): Promise<MarketplaceListingRecord[]> {
    const safeOwnerId = assertValidMarketplaceId(ownerUserId, 'ownerUserId');
    const results: MarketplaceListingRecord[] = [];
    for (const listing of this.listings.values()) {
      if (listing.ownerUserId === safeOwnerId) {
        results.push(deepCloneMarketplace(listing));
      }
    }
    results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return results;
  }

  async listListingsByCreatorProfile(
    creatorProfileId: string,
  ): Promise<MarketplaceListingRecord[]> {
    const safeProfileId = assertValidMarketplaceId(
      creatorProfileId,
      'creatorProfileId',
    );
    const results: MarketplaceListingRecord[] = [];
    for (const listing of this.listings.values()) {
      if (listing.creatorProfileId === safeProfileId) {
        results.push(deepCloneMarketplace(listing));
      }
    }
    results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return results;
  }

  async listPublicPublishedListings(): Promise<MarketplaceListingRecord[]> {
    const results: MarketplaceListingRecord[] = [];
    for (const listing of this.listings.values()) {
      if (
        listing.status === 'published' &&
        listing.visibility === 'public_discoverable'
      ) {
        results.push(deepCloneMarketplace(listing));
      }
    }
    results.sort((a, b) =>
      (b.publishedAt ?? b.updatedAt).localeCompare(
        a.publishedAt ?? a.updatedAt,
      ),
    );
    return results;
  }

  async saveReview(
    review: MarketplaceReviewRecord,
  ): Promise<MarketplaceReviewRecord> {
    validateMarketplaceReviewRecord(review);
    const slot = reviewSlotKey(review.listingId, review.reviewerUserId);
    const existingIdForSlot = this.reviewIdBySlot.get(slot);
    if (existingIdForSlot && existingIdForSlot !== review.id) {
      throw new MarketplaceRepositoryError(
        'VALIDATION_ERROR',
        'A review already exists for this user and listing.',
      );
    }

    const stored = deepCloneMarketplace(review);
    this.reviews.set(stored.id, stored);
    this.reviewIdBySlot.set(slot, stored.id);
    return deepCloneMarketplace(stored);
  }

  async getReviewByListingAndReviewer(
    listingId: string,
    reviewerUserId: string,
  ): Promise<MarketplaceReviewRecord | null> {
    const safeListingId = assertValidMarketplaceId(listingId, 'listingId');
    const safeReviewerId = assertValidMarketplaceId(
      reviewerUserId,
      'reviewerUserId',
    );
    const reviewId = this.reviewIdBySlot.get(
      reviewSlotKey(safeListingId, safeReviewerId),
    );
    if (!reviewId) return null;
    const found = this.reviews.get(reviewId);
    return found ? deepCloneMarketplace(found) : null;
  }

  async listReviewsByListing(
    listingId: string,
  ): Promise<MarketplaceReviewRecord[]> {
    const safeListingId = assertValidMarketplaceId(listingId, 'listingId');
    const results: MarketplaceReviewRecord[] = [];
    for (const review of this.reviews.values()) {
      if (review.listingId === safeListingId) {
        results.push(deepCloneMarketplace(review));
      }
    }
    results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return results;
  }
}
