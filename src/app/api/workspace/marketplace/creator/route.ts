import type { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  createMarketplaceListing,
  getActiveMarketplaceRepository,
  getCreatorAnalyticsSummary,
  getCreatorProfileByUserId,
  listListingsForCreator,
  publishMarketplaceListing,
  updateMarketplaceListing,
  upsertCreatorProfile,
} from '@/server/marketplace/marketplace-service';
import {
  contentLicenceKindSchema,
  extractActiveTenantIds,
  mapMarketplaceErrorToResponse,
  marketplaceAccessModelSchema,
  marketplaceContentTypeSchema,
  marketplaceListingStatusSchema,
  marketplaceVisibilitySchema,
  marketplaceWorkspaceScopeSchema,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeMarketplaceIdSchema,
} from '../_helpers';

const upsertProfileActionSchema = z
  .object({
    action: z.literal('upsert_profile'),
    handle: z.string().trim().min(3).max(32),
    displayName: z.string().trim().min(1).max(120),
    headline: z.string().trim().max(180).optional(),
    bio: z.string().trim().max(1200).optional(),
    expertiseTags: z.array(z.string().trim().min(1).max(48)).max(12).optional(),
  })
  .strict();

const createListingActionSchema = z
  .object({
    action: z.literal('create_listing'),
    workspaceScope: marketplaceWorkspaceScopeSchema.optional(),
    tenantId: safeMarketplaceIdSchema.nullable().optional(),
    contentType: marketplaceContentTypeSchema,
    sourceResourceId: safeMarketplaceIdSchema,
    sourceVersionNumber: z.number().int().min(1).max(10000).optional(),
    title: z.string().trim().min(1).max(160),
    summary: z.string().trim().min(1).max(500),
    subjectTag: z.string().trim().min(1).max(80),
    examOrGoalTag: z.string().trim().min(1).max(80),
    language: z.string().trim().min(2).max(16).optional(),
    tags: z.array(z.string().trim().min(1).max(48)).max(12).optional(),
    visibility: marketplaceVisibilitySchema.optional(),
    accessModel: marketplaceAccessModelSchema.optional(),
    listPriceMinorUnits: z.number().int().min(0).max(100_000_000).nullable().optional(),
    currencyCode: z.string().trim().min(3).max(3).nullable().optional(),
    previewDescription: z.string().trim().min(1).max(1200),
    previewSampleHighlights: z
      .array(z.string().trim().min(1).max(240))
      .max(10)
      .optional(),
    licenceKind: contentLicenceKindSchema.optional(),
    attributionText: z.string().trim().min(1).max(240),
    redistributionAllowed: z.literal(false).optional(),
  })
  .strict();

const updateListingActionSchema = z
  .object({
    action: z.literal('update_listing'),
    listingId: safeMarketplaceIdSchema,
    title: z.string().trim().min(1).max(160).optional(),
    summary: z.string().trim().min(1).max(500).optional(),
    subjectTag: z.string().trim().min(1).max(80).optional(),
    examOrGoalTag: z.string().trim().min(1).max(80).optional(),
    language: z.string().trim().min(2).max(16).optional(),
    tags: z.array(z.string().trim().min(1).max(48)).max(12).optional(),
    visibility: marketplaceVisibilitySchema.optional(),
    rotateUnlistedShareToken: z.boolean().optional(),
    accessModel: marketplaceAccessModelSchema.optional(),
    listPriceMinorUnits: z.number().int().min(0).max(100_000_000).nullable().optional(),
    currencyCode: z.string().trim().min(3).max(3).nullable().optional(),
    previewDescription: z.string().trim().min(1).max(1200).optional(),
    previewSampleHighlights: z
      .array(z.string().trim().min(1).max(240))
      .max(10)
      .optional(),
    licenceKind: contentLicenceKindSchema.optional(),
    attributionText: z.string().trim().min(1).max(240).optional(),
    sourceVersionNumber: z.number().int().min(1).max(10000).optional(),
    status: marketplaceListingStatusSchema.optional(),
    redistributionAllowed: z.literal(false).optional(),
  })
  .strict();

const publishListingActionSchema = z
  .object({
    action: z.literal('publish_listing'),
    listingId: safeMarketplaceIdSchema,
  })
  .strict();

const creatorMutationSchema = z.discriminatedUnion('action', [
  upsertProfileActionSchema,
  createListingActionSchema,
  updateListingActionSchema,
  publishListingActionSchema,
]);

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const profile = await getCreatorProfileByUserId(auth.session.userId);
    if (!profile) {
      return noStoreJson(
        {
          profile: null,
          listings: [],
          analytics: null,
        },
        200,
      );
    }

    const [listings, analytics] = await Promise.all([
      listListingsForCreator(auth.session.userId),
      getCreatorAnalyticsSummary(profile.id, auth.session.userId),
    ]);

    return noStoreJson(
      {
        profile,
        listings,
        analytics,
      },
      200,
    );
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

  const parsed = creatorMutationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid creator workspace request payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const payload = parsed.data;

    if (payload.action === 'upsert_profile') {
      const profile = await upsertCreatorProfile({
        userId: auth.session.userId,
        handle: payload.handle,
        displayName: payload.displayName,
        headline: payload.headline ?? '',
        bio: payload.bio ?? '',
        expertiseTags: payload.expertiseTags ?? [],
      });
      return noStoreJson({ profile }, 200);
    }

    if (payload.action === 'create_listing') {
      const scope = payload.workspaceScope ?? 'personal';
      let resolvedTenantId: string | null = null;

      if (scope === 'institution') {
        const activeTenantIds = extractActiveTenantIds(auth.session);
        const requestedTenantId =
          payload.tenantId ?? auth.session.activeTenantId ?? null;
        if (!requestedTenantId || !activeTenantIds.includes(requestedTenantId)) {
          return noStoreJson(
            {
              error: {
                code: 'FORBIDDEN',
                message:
                  'Active institution membership is required to create an institutional marketplace listing.',
              },
            },
            403,
          );
        }
        resolvedTenantId = requestedTenantId;
      } else if (payload.tenantId !== undefined && payload.tenantId !== null) {
        return noStoreJson(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message:
                'Personal marketplace listings must not specify a tenantId.',
            },
          },
          400,
        );
      }

      const listing = await createMarketplaceListing({
        ownerUserId: auth.session.userId,
        workspaceScope: scope,
        tenantId: resolvedTenantId,
        contentType: payload.contentType,
        sourceResourceId: payload.sourceResourceId,
        sourceVersionNumber: payload.sourceVersionNumber,
        title: payload.title,
        summary: payload.summary,
        subjectTag: payload.subjectTag,
        examOrGoalTag: payload.examOrGoalTag,
        language: payload.language,
        tags: payload.tags,
        visibility: payload.visibility,
        accessModel: payload.accessModel,
        listPriceMinorUnits: payload.listPriceMinorUnits,
        currencyCode: payload.currencyCode,
        previewDescription: payload.previewDescription,
        previewSampleHighlights: payload.previewSampleHighlights,
        licenceKind: payload.licenceKind,
        attributionText: payload.attributionText,
        redistributionAllowed: false,
      });

      return noStoreJson({ listing }, 201);
    }

    if (payload.action === 'update_listing') {
      const repo = getActiveMarketplaceRepository();
      const existing = await repo.getListingById(payload.listingId);
      if (!existing || existing.ownerUserId !== auth.session.userId) {
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Requested marketplace listing was not found.',
            },
          },
          404,
        );
      }

      const listing = await updateMarketplaceListing(
        payload.listingId,
        auth.session.userId,
        {
          title: payload.title,
          summary: payload.summary,
          subjectTag: payload.subjectTag,
          examOrGoalTag: payload.examOrGoalTag,
          language: payload.language,
          tags: payload.tags,
          visibility: payload.visibility,
          rotateUnlistedShareToken: payload.rotateUnlistedShareToken,
          accessModel: payload.accessModel,
          listPriceMinorUnits: payload.listPriceMinorUnits,
          currencyCode: payload.currencyCode,
          previewDescription: payload.previewDescription,
          previewSampleHighlights: payload.previewSampleHighlights,
          licenceKind: payload.licenceKind,
          attributionText: payload.attributionText,
          sourceVersionNumber: payload.sourceVersionNumber,
          status: payload.status,
          redistributionAllowed: false,
        },
      );

      return noStoreJson({ listing }, 200);
    }

    // publish_listing
    const repo = getActiveMarketplaceRepository();
    const existing = await repo.getListingById(payload.listingId);
    if (!existing || existing.ownerUserId !== auth.session.userId) {
      return noStoreJson(
        {
          error: {
            code: 'NOT_FOUND',
            message: 'Requested marketplace listing was not found.',
          },
        },
        404,
      );
    }

    const listing = await publishMarketplaceListing(
      payload.listingId,
      auth.session.userId,
    );

    return noStoreJson({ listing }, 200);
  } catch (error) {
    return mapMarketplaceErrorToResponse(error);
  }
}
