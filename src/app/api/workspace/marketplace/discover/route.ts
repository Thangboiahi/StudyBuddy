import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  discoverPublicListings,
  getListingPreview,
} from '@/server/marketplace/marketplace-service';
import type { DiscoverPublicListingsFilter } from '@/server/marketplace/types';
import {
  mapMarketplaceErrorToResponse,
  marketplaceAccessModelSchema,
  marketplaceContentTypeSchema,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  safeMarketplaceIdSchema,
} from '../_helpers';

const discoverQuerySchema = z
  .object({
    query: z.string().trim().min(1).max(120).optional(),
    contentType: marketplaceContentTypeSchema.optional(),
    accessModel: marketplaceAccessModelSchema.optional(),
    subjectTag: z.string().trim().min(1).max(80).optional(),
    tag: z.string().trim().min(1).max(48).optional(),
  })
  .strict();

const previewQuerySchema = z
  .object({
    listingId: safeMarketplaceIdSchema,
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
    const rawListingId = searchParams.get('listingId');

    if (rawListingId !== null) {
      const parsedPreview = previewQuerySchema.safeParse({
        listingId: rawListingId,
        shareToken: readOptionalParam(searchParams, 'shareToken'),
      });
      if (!parsedPreview.success) {
        return noStoreJson(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid marketplace listing preview parameters.',
              issues: parsedPreview.error.issues,
            },
          },
          400,
        );
      }

      const preview = await getListingPreview(
        parsedPreview.data.listingId,
        auth.session.userId,
        parsedPreview.data.shareToken
          ? { shareToken: parsedPreview.data.shareToken }
          : undefined,
      );
      return noStoreJson({ preview }, 200);
    }

    const parsedFilters = discoverQuerySchema.safeParse({
      query: readOptionalParam(searchParams, 'query'),
      contentType: readOptionalParam(searchParams, 'contentType'),
      accessModel: readOptionalParam(searchParams, 'accessModel'),
      subjectTag: readOptionalParam(searchParams, 'subjectTag'),
      tag: readOptionalParam(searchParams, 'tag'),
    });

    if (!parsedFilters.success) {
      return noStoreJson(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid marketplace discovery filter parameters.',
            issues: parsedFilters.error.issues,
          },
        },
        400,
      );
    }

    const filters: DiscoverPublicListingsFilter = {
      ...(parsedFilters.data.query ? { query: parsedFilters.data.query } : {}),
      ...(parsedFilters.data.contentType
        ? { contentType: parsedFilters.data.contentType }
        : {}),
      ...(parsedFilters.data.accessModel
        ? { accessModel: parsedFilters.data.accessModel }
        : {}),
      ...(parsedFilters.data.subjectTag
        ? { subjectTag: parsedFilters.data.subjectTag }
        : {}),
      ...(parsedFilters.data.tag ? { tag: parsedFilters.data.tag } : {}),
    };

    const listings = await discoverPublicListings(auth.session.userId, filters);
    return noStoreJson({ listings }, 200);
  } catch (error) {
    return mapMarketplaceErrorToResponse(error);
  }
}
