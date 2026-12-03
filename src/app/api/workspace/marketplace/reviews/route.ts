import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  getListingPreview,
  listReviewsForListing,
  submitMarketplaceReview,
} from '@/server/marketplace/marketplace-service';
import {
  mapMarketplaceErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeMarketplaceIdSchema,
} from '../_helpers';

const listReviewsQuerySchema = z
  .object({
    listingId: safeMarketplaceIdSchema,
    shareToken: z.string().trim().min(1).max(256).optional(),
  })
  .strict();

const submitReviewSchema = z
  .object({
    listingId: safeMarketplaceIdSchema,
    rating: z.number().int().min(1).max(5),
    title: z.string().trim().min(1).max(140),
    body: z.string().trim().min(1).max(2000),
    shareToken: z.string().trim().min(1).max(256).optional(),
  })
  .strict();

function readOptionalParam(
  params: URLSearchParams,
  key: string,
): string | undefined {
  const value = params.get(key);
  if (value === null) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const parsedQuery = listReviewsQuerySchema.safeParse({
      listingId: searchParams.get('listingId') ?? '',
      shareToken: readOptionalParam(searchParams, 'shareToken'),
    });

    if (!parsedQuery.success) {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'A valid listingId query parameter is required.',
            issues: parsedQuery.error.issues,
          },
        },
        400,
      );
    }

    const previewOptions = parsedQuery.data.shareToken
      ? { shareToken: parsedQuery.data.shareToken }
      : undefined;

    // Enforce visibility isolation before exposing any reviews (private/unlisted -> 404).
    await getListingPreview(
      parsedQuery.data.listingId,
      auth.session.userId,
      previewOptions,
    );

    const reviews = await listReviewsForListing(
      parsedQuery.data.listingId,
      auth.session.userId,
      previewOptions,
    );

    return noStoreJson({ reviews }, 200);
  } catch (error) {
    return mapMarketplaceErrorToResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
      },
      400,
    );
  }

  const parsed = submitReviewSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid marketplace review payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const payload = parsed.data;
    const result = await submitMarketplaceReview({
      listingId: payload.listingId,
      reviewerUserId: auth.session.userId,
      rating: payload.rating,
      title: payload.title,
      body: payload.body,
    });

    let listingSummary: unknown = {
      id: payload.listingId,
      averageRating: result.averageRating,
      reviewCount: result.reviewCount,
    };

    try {
      listingSummary = await getListingPreview(
        payload.listingId,
        auth.session.userId,
        payload.shareToken ? { shareToken: payload.shareToken } : undefined,
      );
    } catch {
      // Keep safe summary when caller reviewed via attempt/plan without an unlisted shareToken
    }

    return noStoreJson(
      {
        review: result.review,
        listing: listingSummary,
        updatedExisting: result.updatedExisting,
      },
      201,
    );
  } catch (error) {
    return mapMarketplaceErrorToResponse(error);
  }
}
