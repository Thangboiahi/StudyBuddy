import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { grantListingAccessFlow } from '@/server/marketplace/marketplace-service';
import {
  mapMarketplaceErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeMarketplaceIdSchema,
} from '../_helpers';

const grantAccessSchema = z
  .object({
    listingId: safeMarketplaceIdSchema,
    grantMode: z.enum([
      'self_enrol_free',
      'creator_invite',
      'creator_complimentary',
    ]),
    shareToken: z.string().trim().min(1).max(256).optional(),
    targetUserId: safeMarketplaceIdSchema.optional(),
    expiresAt: z.string().trim().min(1).max(64).nullable().optional(),
    usageLimit: z.number().int().min(1).max(10000).nullable().optional(),
  })
  .strict();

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

  const parsed = grantAccessSchema.safeParse(rawBody);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid marketplace access grant payload.',
          issues: parsed.error.issues,
        },
      },
      400,
    );
  }

  try {
    const payload = parsed.data;
    const result = await grantListingAccessFlow({
      listingId: payload.listingId,
      actorUserId: auth.session.userId,
      grantMode: payload.grantMode,
      shareToken: payload.shareToken,
      targetUserId: payload.targetUserId,
      expiresAt: payload.expiresAt,
      usageLimit: payload.usageLimit,
    });

    return noStoreJson(
      {
        grant: result.grant,
        listing: result.listing,
        alreadyGranted: result.alreadyGranted,
        ownershipTransferred: result.ownershipTransferred,
        redistributionAllowed: result.redistributionAllowed,
      },
      201,
    );
  } catch (error) {
    return mapMarketplaceErrorToResponse(error);
  }
}
