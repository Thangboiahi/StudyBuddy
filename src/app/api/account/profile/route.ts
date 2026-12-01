import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getOrCreateAccountProfileForUser,
  updateAccountProfileForUser,
} from '@/server/account/account-service';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  ACCOUNT_NO_STORE_HEADERS,
  accountErrorResponse,
  invalidAccountInputResponse,
  requireAuthenticatedAccountRequest,
  requireValidAccountCsrf,
} from '../_helpers';

export const dynamic = 'force-dynamic';

function isValidIanaTimeZone(value: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const patchProfileBodySchema = z
  .object({
    displayName: z
      .union([z.string().trim().min(1).max(80), z.null()])
      .optional(),
    preferredLocale: z
      .string()
      .trim()
      .min(2)
      .max(20)
      .regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/, {
        message: 'Preferred locale must be a valid BCP 47 tag.',
      })
      .optional(),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .refine((val) => isValidIanaTimeZone(val), {
        message: 'Timezone must be a valid IANA time zone.',
      })
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.displayName !== undefined ||
      value.preferredLocale !== undefined ||
      value.timezone !== undefined,
    { message: 'At least one profile field must be provided.' },
  );

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedAccountRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const profile = await getOrCreateAccountProfileForUser(auth.actor);
    return NextResponse.json(
      { profile },
      { status: 200, headers: ACCOUNT_NO_STORE_HEADERS },
    );
  } catch (error) {
    return accountErrorResponse(error);
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedAccountRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidAccountCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return invalidAccountInputResponse('Invalid JSON request body.');
  }

  const parsed = patchProfileBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return invalidAccountInputResponse(
      firstIssue?.message ?? 'Invalid account profile update payload.',
    );
  }

  try {
    const profile = await updateAccountProfileForUser(auth.actor, parsed.data);
    const requestId =
      request.headers.get('x-request-id')?.trim() || crypto.randomUUID();
    await AuditEventLogger.logEventBestEffort({
      eventType: 'account.profile.updated',
      actorUserId: auth.actor.userId,
      actorRoleContext: auth.actor.roles.join(',') || 'independent_learner',
      tenantId: null,
      targetResourceType: 'account_profile',
      targetResourceId: auth.actor.userId,
      outcome: 'success',
      reasonCode: 'PROFILE_UPDATED',
      requestId,
      metadata: {
        updatedFields: Object.keys(parsed.data).sort().join(','),
      },
    });
    return NextResponse.json(
      { profile },
      { status: 200, headers: ACCOUNT_NO_STORE_HEADERS },
    );
  } catch (error) {
    return accountErrorResponse(error);
  }
}
