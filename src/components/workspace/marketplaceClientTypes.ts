export type MarketplaceContentTypeClient =
  | 'test'
  | 'test_series'
  | 'study_plan'
  | 'syllabus'
  | 'question_bank'
  | 'resource'
  | 'revision_package'
  | 'course';

export type MarketplaceVisibilityClient =
  | 'public_discoverable'
  | 'unlisted'
  | 'private'
  | 'invite_only';

export type MarketplaceAccessModelClient =
  | 'free'
  | 'paid'
  | 'subscription'
  | 'institution_included';

export type MarketplaceListingStatusClient = 'draft' | 'published' | 'archived';

export type ContentLicenceKindClient =
  | 'personal_use_only'
  | 'non_commercial_share'
  | 'cc_by_4_0'
  | 'institutional_licence'
  | 'all_rights_reserved';

export type CreatorVerificationStatusClient =
  | 'unverified'
  | 'community_reviewed'
  | 'officially_verified';

export type MarketplaceReviewEligibilitySourceClient =
  | 'entitlement_grant'
  | 'completed_attempt'
  | 'adopted_plan';

export type MarketplaceWorkspaceScopeClient = 'personal' | 'institution';

export interface CreatorProfileClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string;
  readonly headline: string;
  readonly bio: string;
  readonly expertiseTags: readonly string[];
  readonly verificationStatus: CreatorVerificationStatusClient;
  readonly publishedListingCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MarketplaceListingClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly workspaceScope: MarketplaceWorkspaceScopeClient;
  readonly ownerUserId: string;
  readonly tenantId: string | null;
  readonly creatorProfileId: string;
  readonly contentType: MarketplaceContentTypeClient;
  readonly sourceResourceId: string;
  readonly sourceVersionNumber: number;
  readonly title: string;
  readonly summary: string;
  readonly subjectTag: string;
  readonly examOrGoalTag: string;
  readonly language: string;
  readonly tags: readonly string[];
  readonly visibility: MarketplaceVisibilityClient;
  readonly unlistedShareToken: string | null;
  readonly accessModel: MarketplaceAccessModelClient;
  readonly listPriceMinorUnits: number | null;
  readonly currencyCode: string | null;
  readonly previewDescription: string;
  readonly previewSampleHighlights: readonly string[];
  readonly licenceKind: ContentLicenceKindClient;
  readonly attributionText: string;
  readonly redistributionAllowed: false;
  readonly status: MarketplaceListingStatusClient;
  readonly publishedAt: string | null;
  readonly averageRating: number | null;
  readonly reviewCount: number;
  readonly viewCount: number;
  readonly previewCount: number;
  readonly grantCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MarketplaceCreatorSummaryClient {
  readonly profileId: string;
  readonly handle: string;
  readonly displayName: string;
  readonly headline: string;
  readonly verificationStatus: CreatorVerificationStatusClient;
}

export interface MarketplaceDiscoveryCardClient {
  readonly id: string;
  readonly workspaceScope: MarketplaceWorkspaceScopeClient;
  readonly creator: MarketplaceCreatorSummaryClient;
  readonly contentType: MarketplaceContentTypeClient;
  readonly sourceResourceId: string;
  readonly sourceVersionNumber: number;
  readonly title: string;
  readonly summary: string;
  readonly subjectTag: string;
  readonly examOrGoalTag: string;
  readonly language: string;
  readonly tags: readonly string[];
  readonly visibility: MarketplaceVisibilityClient;
  readonly accessModel: MarketplaceAccessModelClient;
  readonly listPriceMinorUnits: number | null;
  readonly currencyCode: string | null;
  readonly previewDescription: string;
  readonly previewSampleHighlights: readonly string[];
  readonly licenceKind: ContentLicenceKindClient;
  readonly attributionText: string;
  readonly redistributionAllowed: false;
  readonly ownershipNotice: string;
  readonly status: MarketplaceListingStatusClient;
  readonly publishedAt: string | null;
  readonly averageRating: number | null;
  readonly reviewCount: number;
  readonly entitlementAllowed: boolean;
  readonly entitlementReason: string;
}

export interface MarketplaceReviewClient {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly listingId: string;
  readonly reviewerUserId: string;
  readonly eligibilitySource: MarketplaceReviewEligibilitySourceClient;
  readonly rating: 1 | 2 | 3 | 4 | 5;
  readonly title: string;
  readonly body: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreatorListingAnalyticsItemClient {
  readonly listingId: string;
  readonly title: string;
  readonly contentType: MarketplaceContentTypeClient;
  readonly status: MarketplaceListingStatusClient;
  readonly visibility: MarketplaceVisibilityClient;
  readonly accessModel: MarketplaceAccessModelClient;
  readonly viewCount: number;
  readonly previewCount: number;
  readonly grantCount: number;
  readonly reviewCount: number;
  readonly averageRating: number | null;
}

export interface CreatorAnalyticsSummaryClient {
  readonly creatorProfileId: string;
  readonly creatorHandle: string;
  readonly totalListings: number;
  readonly publishedListings: number;
  readonly totalViews: number;
  readonly totalPreviews: number;
  readonly totalActiveGrants: number;
  readonly totalReviews: number;
  readonly averageRatingAcrossListings: number | null;
  readonly listings: readonly CreatorListingAnalyticsItemClient[];
}

export const CONTENT_TYPE_LABELS: Record<MarketplaceContentTypeClient, string> = {
  test: 'Test',
  test_series: 'Test Series',
  study_plan: 'Study Plan',
  syllabus: 'Syllabus',
  question_bank: 'Question Bank',
  resource: 'Resource',
  revision_package: 'Revision Package',
  course: 'Course',
};

export const VISIBILITY_LABELS: Record<MarketplaceVisibilityClient, string> = {
  public_discoverable: 'Public Discoverable',
  unlisted: 'Unlisted (Share Token)',
  private: 'Private',
  invite_only: 'Invite Only',
};

export const ACCESS_MODEL_LABELS: Record<MarketplaceAccessModelClient, string> = {
  free: 'Free',
  paid: 'Paid (Display Only)',
  subscription: 'Subscription',
  institution_included: 'Institution Included',
};

export const LICENCE_KIND_LABELS: Record<ContentLicenceKindClient, string> = {
  personal_use_only: 'Personal Use Only',
  non_commercial_share: 'Non-Commercial Share',
  cc_by_4_0: 'CC BY 4.0',
  institutional_licence: 'Institutional Licence',
  all_rights_reserved: 'All Rights Reserved',
};

export const VERIFICATION_LABELS: Record<
  CreatorVerificationStatusClient,
  string
> = {
  unverified: 'Unverified Creator',
  community_reviewed: 'Community Reviewed',
  officially_verified: 'Officially Verified',
};

export const ELIGIBILITY_SOURCE_LABELS: Record<
  MarketplaceReviewEligibilitySourceClient,
  string
> = {
  entitlement_grant: 'Verified Entitlement Grant',
  completed_attempt: 'Completed Test Attempt',
  adopted_plan: 'Adopted Study Plan',
};

export function formatListPrice(
  minorUnits: number | null,
  currencyCode: string | null,
): string {
  if (minorUnits === null || !currencyCode) {
    return 'Free';
  }
  const major = (minorUnits / 100).toFixed(2);
  return `${currencyCode} ${major}`;
}
