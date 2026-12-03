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
  deepCloneMarketplace,
  validateCreatorProfileRecord,
  validateMarketplaceListingRecord,
  validateMarketplaceReviewRecord,
} from './memory-marketplace-repository';
import {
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
  type ContentLicenceKind,
  type CreatorProfileRecord,
  type CreatorVerificationStatus,
  type MarketplaceAccessModel,
  type MarketplaceContentType,
  type MarketplaceListingRecord,
  type MarketplaceListingStatus,
  type MarketplaceRepository,
  type MarketplaceReviewEligibilitySource,
  type MarketplaceReviewRecord,
  type MarketplaceVisibility,
  type MarketplaceWorkspaceScope,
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

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function asNonNegativeInt(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : fallback;
}

function normalizeCreatorProfileFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): CreatorProfileRecord | null {
  const userId = asNonEmptyString(data.userId, '');
  const handle = asNonEmptyString(data.handle, '');
  const displayName = asNonEmptyString(data.displayName, '');
  if (!userId || !handle || !displayName) {
    return null;
  }

  const verificationStatus: CreatorVerificationStatus =
    typeof data.verificationStatus === 'string' &&
    VALID_CREATOR_VERIFICATION_STATUSES.has(
      data.verificationStatus as CreatorVerificationStatus,
    )
      ? (data.verificationStatus as CreatorVerificationStatus)
      : 'unverified';

  return {
    id,
    schemaVersion: 1,
    userId,
    handle,
    displayName,
    headline: asString(data.headline),
    bio: asString(data.bio),
    expertiseTags: asStringArray(data.expertiseTags),
    verificationStatus,
    publishedListingCount: asNonNegativeInt(data.publishedListingCount, 0),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeListingFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): MarketplaceListingRecord | null {
  const ownerUserId = asNonEmptyString(data.ownerUserId, '');
  const creatorProfileId = asNonEmptyString(data.creatorProfileId, '');
  const sourceResourceId = asNonEmptyString(data.sourceResourceId, '');
  const title = asNonEmptyString(data.title, '');
  if (!ownerUserId || !creatorProfileId || !sourceResourceId || !title) {
    return null;
  }

  const workspaceScope: MarketplaceWorkspaceScope =
    typeof data.workspaceScope === 'string' &&
    VALID_WORKSPACE_SCOPES.has(data.workspaceScope as MarketplaceWorkspaceScope)
      ? (data.workspaceScope as MarketplaceWorkspaceScope)
      : 'personal';

  const contentType: MarketplaceContentType =
    typeof data.contentType === 'string' &&
    VALID_MARKETPLACE_CONTENT_TYPES.has(
      data.contentType as MarketplaceContentType,
    )
      ? (data.contentType as MarketplaceContentType)
      : 'resource';

  const visibility: MarketplaceVisibility =
    typeof data.visibility === 'string' &&
    VALID_MARKETPLACE_VISIBILITIES.has(
      data.visibility as MarketplaceVisibility,
    )
      ? (data.visibility as MarketplaceVisibility)
      : 'private';

  const accessModel: MarketplaceAccessModel =
    typeof data.accessModel === 'string' &&
    VALID_MARKETPLACE_ACCESS_MODELS.has(
      data.accessModel as MarketplaceAccessModel,
    )
      ? (data.accessModel as MarketplaceAccessModel)
      : 'free';

  const licenceKind: ContentLicenceKind =
    typeof data.licenceKind === 'string' &&
    VALID_CONTENT_LICENCE_KINDS.has(data.licenceKind as ContentLicenceKind)
      ? (data.licenceKind as ContentLicenceKind)
      : 'personal_use_only';

  const status: MarketplaceListingStatus =
    typeof data.status === 'string' &&
    VALID_MARKETPLACE_LISTING_STATUSES.has(
      data.status as MarketplaceListingStatus,
    )
      ? (data.status as MarketplaceListingStatus)
      : 'draft';

  const listPriceMinorUnits =
    typeof data.listPriceMinorUnits === 'number' &&
    Number.isInteger(data.listPriceMinorUnits) &&
    data.listPriceMinorUnits > 0
      ? data.listPriceMinorUnits
      : null;

  const averageRating =
    typeof data.averageRating === 'number' &&
    Number.isFinite(data.averageRating) &&
    data.averageRating >= 1 &&
    data.averageRating <= 5
      ? data.averageRating
      : null;

  return {
    id,
    schemaVersion: 1,
    workspaceScope,
    ownerUserId,
    tenantId: workspaceScope === 'institution' ? asNullableString(data.tenantId) : null,
    creatorProfileId,
    contentType,
    sourceResourceId,
    sourceVersionNumber: Math.max(1, asNonNegativeInt(data.sourceVersionNumber, 1)),
    title,
    summary: asString(data.summary),
    subjectTag: asString(data.subjectTag),
    examOrGoalTag: asString(data.examOrGoalTag),
    language: asNonEmptyString(data.language, 'en'),
    tags: asStringArray(data.tags),
    visibility,
    unlistedShareToken:
      visibility === 'unlisted'
        ? asNullableString(data.unlistedShareToken)
        : null,
    accessModel,
    listPriceMinorUnits: accessModel === 'free' ? null : listPriceMinorUnits,
    currencyCode:
      accessModel === 'free' ? null : asNullableString(data.currencyCode),
    previewDescription: asString(data.previewDescription),
    previewSampleHighlights: asStringArray(data.previewSampleHighlights),
    licenceKind,
    attributionText: asNonEmptyString(data.attributionText, 'Original creator'),
    redistributionAllowed: false,
    status,
    publishedAt: asNullableString(data.publishedAt),
    averageRating,
    reviewCount: asNonNegativeInt(data.reviewCount, 0),
    viewCount: asNonNegativeInt(data.viewCount, 0),
    previewCount: asNonNegativeInt(data.previewCount, 0),
    grantCount: asNonNegativeInt(data.grantCount, 0),
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

function normalizeReviewFromStore(
  id: string,
  data: Record<string, unknown>,
  nowIso: string,
): MarketplaceReviewRecord | null {
  const listingId = asNonEmptyString(data.listingId, '');
  const reviewerUserId = asNonEmptyString(data.reviewerUserId, '');
  const title = asNonEmptyString(data.title, '');
  const body = asNonEmptyString(data.body, '');
  if (!listingId || !reviewerUserId || !title || !body) {
    return null;
  }

  const eligibilitySource: MarketplaceReviewEligibilitySource =
    typeof data.eligibilitySource === 'string' &&
    VALID_REVIEW_ELIGIBILITY_SOURCES.has(
      data.eligibilitySource as MarketplaceReviewEligibilitySource,
    )
      ? (data.eligibilitySource as MarketplaceReviewEligibilitySource)
      : 'entitlement_grant';

  const rawRating =
    typeof data.rating === 'number' &&
    Number.isInteger(data.rating) &&
    data.rating >= 1 &&
    data.rating <= 5
      ? (data.rating as 1 | 2 | 3 | 4 | 5)
      : null;

  if (rawRating === null) {
    return null;
  }

  return {
    id,
    schemaVersion: 1,
    listingId,
    reviewerUserId,
    eligibilitySource,
    rating: rawRating,
    title,
    body,
    createdAt: asNonEmptyString(data.createdAt, nowIso),
    updatedAt: asNonEmptyString(data.updatedAt, nowIso),
  };
}

/**
 * Server-side Firestore MarketplaceRepository targeting:
 * - `creatorProfiles/{profileId}`
 * - `marketplaceListings/{listingId}`
 * - `marketplaceReviews/{reviewId}`
 * Fails closed with `PERSISTENCE_NOT_CONFIGURED` when Firebase Admin is unconfigured.
 */
export class FirestoreMarketplaceRepository implements MarketplaceRepository {
  readonly providerName = 'firebase-admin-firestore';

  isConfigured(): boolean {
    return getFirebaseAdminConfig() !== null;
  }

  private getFirestoreOrThrow(): Firestore {
    const config = getFirebaseAdminConfig();
    if (!config) {
      throw new MarketplaceRepositoryError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Marketplace persistence service is not configured.',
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

  async saveCreatorProfile(
    profile: CreatorProfileRecord,
  ): Promise<CreatorProfileRecord> {
    validateCreatorProfileRecord(profile);
    const db = this.getFirestoreOrThrow();

    try {
      const cloned = deepCloneMarketplace(profile);
      await db.runTransaction(async (tx) => {
        const handleMatches = await tx.get(
          db
            .collection('creatorProfiles')
            .where('handle', '==', cloned.handle)
            .limit(2),
        );
        for (const doc of handleMatches.docs) {
          if (doc.id !== cloned.id) {
            throw new MarketplaceRepositoryError(
              'HANDLE_TAKEN',
              `Creator handle "${cloned.handle}" is already taken.`,
            );
          }
        }
        const docRef = db.collection('creatorProfiles').doc(cloned.id);
        tx.set(docRef, cloned);
      });
      return deepCloneMarketplace(cloned);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        `Failed to save creator profile "${profile.id}".`,
      );
    }
  }

  async getCreatorProfileById(
    profileId: string,
  ): Promise<CreatorProfileRecord | null> {
    const safeId = assertValidMarketplaceId(profileId, 'profileId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('creatorProfiles').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeCreatorProfileFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        `Failed to load creator profile "${safeId}".`,
      );
    }
  }

  async getCreatorProfileByUserId(
    userId: string,
  ): Promise<CreatorProfileRecord | null> {
    const safeUserId = assertValidMarketplaceId(userId, 'userId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snap = await db
        .collection('creatorProfiles')
        .where('userId', '==', safeUserId)
        .limit(1)
        .get();
      const doc = snap.docs[0];
      if (!doc) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeCreatorProfileFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        'Failed to look up creator profile by userId.',
      );
    }
  }

  async getCreatorProfileByHandle(
    handle: string,
  ): Promise<CreatorProfileRecord | null> {
    const normalized = normalizeCreatorHandle(handle);
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snap = await db
        .collection('creatorProfiles')
        .where('handle', '==', normalized)
        .limit(1)
        .get();
      const doc = snap.docs[0];
      if (!doc) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeCreatorProfileFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        'Failed to look up creator profile by handle.',
      );
    }
  }

  async saveListing(
    listing: MarketplaceListingRecord,
  ): Promise<MarketplaceListingRecord> {
    validateMarketplaceListingRecord(listing);
    const db = this.getFirestoreOrThrow();

    try {
      const cloned = deepCloneMarketplace(listing);
      await db.collection('marketplaceListings').doc(cloned.id).set(cloned);
      return deepCloneMarketplace(cloned);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        `Failed to save marketplace listing "${listing.id}".`,
      );
    }
  }

  async getListingById(
    listingId: string,
  ): Promise<MarketplaceListingRecord | null> {
    const safeId = assertValidMarketplaceId(listingId, 'listingId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const doc = await db.collection('marketplaceListings').doc(safeId).get();
      if (!doc.exists) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeListingFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        `Failed to load marketplace listing "${safeId}".`,
      );
    }
  }

  async listListingsByOwner(
    ownerUserId: string,
  ): Promise<MarketplaceListingRecord[]> {
    const safeOwnerId = assertValidMarketplaceId(ownerUserId, 'ownerUserId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snap = await db
        .collection('marketplaceListings')
        .where('ownerUserId', '==', safeOwnerId)
        .get();
      const results: MarketplaceListingRecord[] = [];
      for (const doc of snap.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const normalized = normalizeListingFromStore(doc.id, data, nowIso);
          if (normalized) results.push(normalized);
        }
      }
      results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return results;
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        'Failed to list marketplace listings by owner.',
      );
    }
  }

  async listListingsByCreatorProfile(
    creatorProfileId: string,
  ): Promise<MarketplaceListingRecord[]> {
    const safeProfileId = assertValidMarketplaceId(
      creatorProfileId,
      'creatorProfileId',
    );
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snap = await db
        .collection('marketplaceListings')
        .where('creatorProfileId', '==', safeProfileId)
        .get();
      const results: MarketplaceListingRecord[] = [];
      for (const doc of snap.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const normalized = normalizeListingFromStore(doc.id, data, nowIso);
          if (normalized) results.push(normalized);
        }
      }
      results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return results;
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        'Failed to list marketplace listings by creator profile.',
      );
    }
  }

  async listPublicPublishedListings(): Promise<MarketplaceListingRecord[]> {
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snap = await db
        .collection('marketplaceListings')
        .where('status', '==', 'published')
        .where('visibility', '==', 'public_discoverable')
        .get();
      const results: MarketplaceListingRecord[] = [];
      for (const doc of snap.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const normalized = normalizeListingFromStore(doc.id, data, nowIso);
          if (
            normalized &&
            normalized.status === 'published' &&
            normalized.visibility === 'public_discoverable'
          ) {
            results.push(normalized);
          }
        }
      }
      results.sort((a, b) =>
        (b.publishedAt ?? b.updatedAt).localeCompare(
          a.publishedAt ?? a.updatedAt,
        ),
      );
      return results;
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        'Failed to list public marketplace listings.',
      );
    }
  }

  async saveReview(
    review: MarketplaceReviewRecord,
  ): Promise<MarketplaceReviewRecord> {
    validateMarketplaceReviewRecord(review);
    const db = this.getFirestoreOrThrow();

    try {
      const cloned = deepCloneMarketplace(review);
      await db.runTransaction(async (tx) => {
        const existingSnap = await tx.get(
          db
            .collection('marketplaceReviews')
            .where('listingId', '==', cloned.listingId)
            .where('reviewerUserId', '==', cloned.reviewerUserId)
            .limit(2),
        );
        for (const doc of existingSnap.docs) {
          if (doc.id !== cloned.id) {
            throw new MarketplaceRepositoryError(
              'VALIDATION_ERROR',
              'A review already exists for this user and listing.',
            );
          }
        }
        tx.set(db.collection('marketplaceReviews').doc(cloned.id), cloned);
      });
      return deepCloneMarketplace(cloned);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        `Failed to save marketplace review "${review.id}".`,
      );
    }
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
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snap = await db
        .collection('marketplaceReviews')
        .where('listingId', '==', safeListingId)
        .where('reviewerUserId', '==', safeReviewerId)
        .limit(1)
        .get();
      const doc = snap.docs[0];
      if (!doc) return null;
      const data = doc.data();
      if (!isRecord(data)) return null;
      return normalizeReviewFromStore(doc.id, data, nowIso);
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        'Failed to look up marketplace review.',
      );
    }
  }

  async listReviewsByListing(
    listingId: string,
  ): Promise<MarketplaceReviewRecord[]> {
    const safeListingId = assertValidMarketplaceId(listingId, 'listingId');
    const db = this.getFirestoreOrThrow();
    const nowIso = new Date().toISOString();

    try {
      const snap = await db
        .collection('marketplaceReviews')
        .where('listingId', '==', safeListingId)
        .get();
      const results: MarketplaceReviewRecord[] = [];
      for (const doc of snap.docs) {
        const data = doc.data();
        if (isRecord(data)) {
          const normalized = normalizeReviewFromStore(doc.id, data, nowIso);
          if (normalized) results.push(normalized);
        }
      }
      results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return results;
    } catch (error) {
      if (error instanceof MarketplaceRepositoryError) throw error;
      throw new MarketplaceRepositoryError(
        'MARKETPLACE_STORAGE_ERROR',
        'Failed to list marketplace reviews.',
      );
    }
  }
}
