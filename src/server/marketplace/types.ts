import 'server-only';
import type {
  EntitlementAction,
  EntitlementGrant,
  EntitlementReasonCode,
  EntitlementVisibility,
} from '@/server/entitlements/types';

export type MarketplaceContentType =
  | 'test'
  | 'test_series'
  | 'study_plan'
  | 'syllabus'
  | 'question_bank'
  | 'resource'
  | 'revision_package'
  | 'course';

export type MarketplaceVisibility =
  | 'public_discoverable'
  | 'unlisted'
  | 'private'
  | 'invite_only';

export type MarketplaceAccessModel =
  | 'free'
  | 'paid'
  | 'subscription'
  | 'institution_included';

export type MarketplaceListingStatus = 'draft' | 'published' | 'archived';

export type ContentLicenceKind =
  | 'personal_use_only'
  | 'non_commercial_share'
  | 'cc_by_4_0'
  | 'institutional_licence'
  | 'all_rights_reserved';

export type CreatorVerificationStatus =
  | 'unverified'
  | 'community_reviewed'
  | 'officially_verified';

export type MarketplaceReviewEligibilitySource =
  | 'entitlement_grant'
  | 'completed_attempt'
  | 'adopted_plan';

export type MarketplaceAccessGrantMode =
  | 'self_enrol_free'
  | 'creator_invite'
  | 'creator_complimentary';

export type MarketplaceWorkspaceScope = 'personal' | 'institution';

export const VALID_MARKETPLACE_CONTENT_TYPES = new Set<MarketplaceContentType>([
  'test',
  'test_series',
  'study_plan',
  'syllabus',
  'question_bank',
  'resource',
  'revision_package',
  'course',
]);

export const VALID_MARKETPLACE_VISIBILITIES = new Set<MarketplaceVisibility>([
  'public_discoverable',
  'unlisted',
  'private',
  'invite_only',
]);

export const VALID_MARKETPLACE_ACCESS_MODELS = new Set<MarketplaceAccessModel>([
  'free',
  'paid',
  'subscription',
  'institution_included',
]);

export const VALID_MARKETPLACE_LISTING_STATUSES =
  new Set<MarketplaceListingStatus>(['draft', 'published', 'archived']);

export const VALID_CONTENT_LICENCE_KINDS = new Set<ContentLicenceKind>([
  'personal_use_only',
  'non_commercial_share',
  'cc_by_4_0',
  'institutional_licence',
  'all_rights_reserved',
]);

export const VALID_CREATOR_VERIFICATION_STATUSES =
  new Set<CreatorVerificationStatus>([
    'unverified',
    'community_reviewed',
    'officially_verified',
  ]);

export const VALID_REVIEW_ELIGIBILITY_SOURCES =
  new Set<MarketplaceReviewEligibilitySource>([
    'entitlement_grant',
    'completed_attempt',
    'adopted_plan',
  ]);

export const VALID_WORKSPACE_SCOPES = new Set<MarketplaceWorkspaceScope>([
  'personal',
  'institution',
]);

export const CREATOR_HANDLE_PATTERN = /^[a-z0-9][a-z0-9-_]{2,31}$/;
export const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

export interface CreatorProfileRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string;
  readonly headline: string;
  readonly bio: string;
  readonly expertiseTags: string[];
  readonly verificationStatus: CreatorVerificationStatus;
  readonly publishedListingCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MarketplaceListingRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: MarketplaceWorkspaceScope;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly creatorProfileId: string;
  readonly contentType: MarketplaceContentType;
  readonly sourceResourceId: string;
  readonly sourceVersionNumber: number;
  readonly title: string;
  readonly summary: string;
  readonly subjectTag: string;
  readonly examOrGoalTag: string;
  readonly language: string;
  readonly tags: string[];
  readonly visibility: MarketplaceVisibility;
  readonly unlistedShareToken: string | null;
  readonly accessModel: MarketplaceAccessModel;
  readonly listPriceMinorUnits: number | null;
  readonly currencyCode: string | null;
  readonly previewDescription: string;
  readonly previewSampleHighlights: string[];
  readonly licenceKind: ContentLicenceKind;
  readonly attributionText: string;
  readonly redistributionAllowed: false;
  readonly status: MarketplaceListingStatus;
  readonly publishedAt: string | null;
  readonly averageRating: number | null;
  readonly reviewCount: number;
  readonly viewCount: number;
  readonly previewCount: number;
  readonly grantCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MarketplaceReviewRecord {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly listingId: string;
  readonly reviewerUserId: string;
  readonly eligibilitySource: MarketplaceReviewEligibilitySource;
  readonly rating: 1 | 2 | 3 | 4 | 5;
  readonly title: string;
  readonly body: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MarketplaceCreatorSummary {
  readonly profileId: string;
  readonly handle: string;
  readonly displayName: string;
  readonly headline: string;
  readonly verificationStatus: CreatorVerificationStatus;
}

/**
 * Candidate-safe discovery & preview projection.
 * Strictly omits `unlistedShareToken`, `ownerUserId`, `tenantId`, private internal
 * analytics counters, and protected answer keys / full files.
 */
export interface MarketplaceDiscoveryCard {
  readonly id: string;
  readonly workspaceScope: MarketplaceWorkspaceScope;
  readonly creator: MarketplaceCreatorSummary;
  readonly contentType: MarketplaceContentType;
  readonly sourceResourceId: string;
  readonly sourceVersionNumber: number;
  readonly title: string;
  readonly summary: string;
  readonly subjectTag: string;
  readonly examOrGoalTag: string;
  readonly language: string;
  readonly tags: readonly string[];
  readonly visibility: MarketplaceVisibility;
  readonly accessModel: MarketplaceAccessModel;
  readonly listPriceMinorUnits: number | null;
  readonly currencyCode: string | null;
  readonly previewDescription: string;
  readonly previewSampleHighlights: readonly string[];
  readonly licenceKind: ContentLicenceKind;
  readonly attributionText: string;
  readonly redistributionAllowed: false;
  readonly ownershipNotice: string;
  readonly status: MarketplaceListingStatus;
  readonly publishedAt: string | null;
  readonly averageRating: number | null;
  readonly reviewCount: number;
  readonly entitlementAllowed: boolean;
  readonly entitlementReason: EntitlementReasonCode;
}

export interface CreatorListingAnalyticsItem {
  readonly listingId: string;
  readonly title: string;
  readonly contentType: MarketplaceContentType;
  readonly status: MarketplaceListingStatus;
  readonly visibility: MarketplaceVisibility;
  readonly accessModel: MarketplaceAccessModel;
  readonly viewCount: number;
  readonly previewCount: number;
  readonly grantCount: number;
  readonly reviewCount: number;
  readonly averageRating: number | null;
}

/**
 * Owner-only basic creator analytics aggregate.
 * Contains strictly aggregated counters — zero private learner PII.
 */
export interface CreatorAnalyticsSummary {
  readonly creatorProfileId: string;
  readonly creatorHandle: string;
  readonly totalListings: number;
  readonly publishedListings: number;
  readonly totalViews: number;
  readonly totalPreviews: number;
  readonly totalActiveGrants: number;
  readonly totalReviews: number;
  readonly averageRatingAcrossListings: number | null;
  readonly listings: readonly CreatorListingAnalyticsItem[];
}

export interface UpsertCreatorProfileInput {
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string;
  readonly headline?: string;
  readonly bio?: string;
  readonly expertiseTags?: readonly string[];
  /**
   * Ignored for self-promotion under Principle 15 anti-auto-verification.
   * Creators can NEVER self-assign `"officially_verified"` or `"community_reviewed"`.
   */
  readonly verificationStatus?: CreatorVerificationStatus;
}

export interface CreateMarketplaceListingInput {
  readonly id?: string;
  readonly ownerUserId: string;
  readonly workspaceScope?: MarketplaceWorkspaceScope;
  readonly tenantId?: string | null;
  readonly contentType: MarketplaceContentType;
  readonly sourceResourceId: string;
  readonly sourceVersionNumber?: number;
  readonly title: string;
  readonly summary: string;
  readonly subjectTag: string;
  readonly examOrGoalTag: string;
  readonly language?: string;
  readonly tags?: readonly string[];
  readonly visibility?: MarketplaceVisibility;
  readonly accessModel?: MarketplaceAccessModel;
  readonly listPriceMinorUnits?: number | null;
  readonly currencyCode?: string | null;
  readonly previewDescription: string;
  readonly previewSampleHighlights?: readonly string[];
  readonly licenceKind?: ContentLicenceKind;
  readonly attributionText: string;
  readonly redistributionAllowed?: boolean;
}

export interface UpdateMarketplaceListingPatch {
  readonly title?: string;
  readonly summary?: string;
  readonly subjectTag?: string;
  readonly examOrGoalTag?: string;
  readonly language?: string;
  readonly tags?: readonly string[];
  readonly visibility?: MarketplaceVisibility;
  readonly rotateUnlistedShareToken?: boolean;
  readonly accessModel?: MarketplaceAccessModel;
  readonly listPriceMinorUnits?: number | null;
  readonly currencyCode?: string | null;
  readonly previewDescription?: string;
  readonly previewSampleHighlights?: readonly string[];
  readonly licenceKind?: ContentLicenceKind;
  readonly attributionText?: string;
  readonly sourceVersionNumber?: number;
  readonly status?: MarketplaceListingStatus;
  readonly redistributionAllowed?: boolean;
}

export interface DiscoverPublicListingsFilter {
  readonly contentType?: MarketplaceContentType;
  readonly subjectTag?: string;
  readonly examOrGoalTag?: string;
  readonly language?: string;
  readonly accessModel?: MarketplaceAccessModel;
  readonly tag?: string;
  readonly creatorHandle?: string;
  readonly creatorProfileId?: string;
  readonly query?: string;
}

export interface GetListingPreviewOptions {
  readonly shareToken?: string;
}

export interface GrantListingAccessInput {
  readonly listingId: string;
  readonly actorUserId: string;
  readonly grantMode: MarketplaceAccessGrantMode;
  readonly targetUserId?: string;
  readonly shareToken?: string;
  readonly expiresAt?: string | null;
  readonly usageLimit?: number | null;
  readonly idempotencyKey?: string;
}

export interface GrantListingAccessResult {
  readonly listing: MarketplaceDiscoveryCard;
  readonly grant: EntitlementGrant;
  readonly alreadyGranted: boolean;
  readonly ownershipTransferred: false;
  readonly redistributionAllowed: false;
}

export interface SubmitMarketplaceReviewInput {
  readonly listingId: string;
  readonly reviewerUserId: string;
  readonly rating: number;
  readonly title: string;
  readonly body: string;
}

export interface SubmitMarketplaceReviewResult {
  readonly review: MarketplaceReviewRecord;
  readonly updatedExisting: boolean;
  readonly averageRating: number | null;
  readonly reviewCount: number;
}

export type MarketplaceErrorCode =
  | 'PERSISTENCE_NOT_CONFIGURED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'HANDLE_TAKEN'
  | 'PAYMENT_OR_INVITE_REQUIRED'
  | 'SELF_REVIEW_NOT_ALLOWED'
  | 'REVIEW_NOT_ELIGIBLE'
  | 'MARKETPLACE_STORAGE_ERROR';

export function defaultStatusCodeForMarketplaceError(
  code: MarketplaceErrorCode,
): number {
  switch (code) {
    case 'VALIDATION_ERROR':
      return 400;
    case 'FORBIDDEN':
    case 'PAYMENT_OR_INVITE_REQUIRED':
    case 'SELF_REVIEW_NOT_ALLOWED':
    case 'REVIEW_NOT_ELIGIBLE':
      return 403;
    case 'NOT_FOUND':
      return 404;
    case 'HANDLE_TAKEN':
      return 409;
    case 'PERSISTENCE_NOT_CONFIGURED':
      return 503;
    case 'MARKETPLACE_STORAGE_ERROR':
      return 500;
  }
}

export class MarketplaceRepositoryError extends Error {
  public readonly statusCode: number;

  constructor(
    public readonly code: MarketplaceErrorCode,
    message: string,
    statusCode?: number,
  ) {
    super(message);
    this.name = 'MarketplaceRepositoryError';
    this.statusCode =
      statusCode ?? defaultStatusCodeForMarketplaceError(code);
  }
}

export interface MarketplaceRepository {
  readonly providerName: string;
  isConfigured(): boolean;

  // Creator profiles (`creatorProfiles/{profileId}`)
  saveCreatorProfile(
    profile: CreatorProfileRecord,
  ): Promise<CreatorProfileRecord>;
  getCreatorProfileById(
    profileId: string,
  ): Promise<CreatorProfileRecord | null>;
  getCreatorProfileByUserId(
    userId: string,
  ): Promise<CreatorProfileRecord | null>;
  getCreatorProfileByHandle(
    handle: string,
  ): Promise<CreatorProfileRecord | null>;

  // Marketplace listings (`marketplaceListings/{listingId}`)
  saveListing(
    listing: MarketplaceListingRecord,
  ): Promise<MarketplaceListingRecord>;
  getListingById(listingId: string): Promise<MarketplaceListingRecord | null>;
  listListingsByOwner(ownerUserId: string): Promise<MarketplaceListingRecord[]>;
  listListingsByCreatorProfile(
    creatorProfileId: string,
  ): Promise<MarketplaceListingRecord[]>;
  listPublicPublishedListings(): Promise<MarketplaceListingRecord[]>;

  // Marketplace reviews (`marketplaceReviews/{reviewId}`)
  saveReview(review: MarketplaceReviewRecord): Promise<MarketplaceReviewRecord>;
  getReviewByListingAndReviewer(
    listingId: string,
    reviewerUserId: string,
  ): Promise<MarketplaceReviewRecord | null>;
  listReviewsByListing(listingId: string): Promise<MarketplaceReviewRecord[]>;
}

export function assertValidMarketplaceId(
  value: string,
  label = 'identifier',
): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (
    trimmed.length === 0 ||
    trimmed.length > 128 ||
    trimmed.includes('/') ||
    trimmed === '.' ||
    trimmed === '..'
  ) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      `Invalid marketplace ${label}.`,
    );
  }
  return trimmed;
}

export function normalizeCreatorHandle(rawHandle: string): string {
  const normalized =
    typeof rawHandle === 'string' ? rawHandle.trim().toLowerCase() : '';
  if (!CREATOR_HANDLE_PATTERN.test(normalized)) {
    throw new MarketplaceRepositoryError(
      'VALIDATION_ERROR',
      'Creator handle must be 3–32 lowercase characters starting with a letter or digit (a-z, 0-9, -, _).',
    );
  }
  return normalized;
}

/**
 * Principle 15 anti-auto-verification guard for creator profiles.
 * Creators may NEVER self-assign `"officially_verified"` or `"community_reviewed"`.
 * New profiles always start as `"unverified"`; existing server-verified statuses are preserved.
 */
export function normalizeCreatorVerificationStatus(
  existingStatus?: CreatorVerificationStatus | null,
): CreatorVerificationStatus {
  if (
    existingStatus &&
    VALID_CREATOR_VERIFICATION_STATUSES.has(existingStatus)
  ) {
    return existingStatus;
  }
  return 'unverified';
}

/**
 * Maps MarketplaceVisibility + MarketplaceAccessModel to ADR-0009 EntitlementVisibility.
 * Discoverability is strictly separate from access entitlement:
 * - `public_discoverable` + `free` -> `public_free`
 * - `public_discoverable` + `paid` / `subscription` / `institution_included` -> `public_paid`
 */
export function mapMarketplaceToEntitlementVisibility(
  visibility: MarketplaceVisibility,
  accessModel: MarketplaceAccessModel,
): EntitlementVisibility {
  switch (visibility) {
    case 'public_discoverable':
      return accessModel === 'free' ? 'public_free' : 'public_paid';
    case 'unlisted':
      return 'unlisted';
    case 'private':
      return 'private';
    case 'invite_only':
      return 'invite_only';
  }
}

export function defaultEntitlementActionForContentType(
  contentType: MarketplaceContentType,
): EntitlementAction {
  switch (contentType) {
    case 'study_plan':
      return 'adopt';
    case 'test':
    case 'test_series':
      return 'read';
    case 'syllabus':
    case 'question_bank':
    case 'resource':
    case 'revision_package':
    case 'course':
      return 'read';
  }
}
