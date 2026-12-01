import { NextResponse } from 'next/server';
import { z } from 'zod';
import { importThemeJson } from '@/lib/theme';
import {
  getPersonalThemePreferenceForUser,
  savePersonalThemePreferenceForUser,
} from '@/server/account/account-service';
import { AuditEventLogger } from '@/server/audit/audit-service';
import {
  ACCOUNT_NO_STORE_HEADERS,
  accountErrorResponse,
  invalidAccountInputResponse,
  requireAuthenticatedAccountRequest,
  requireValidAccountCsrf,
} from '../../_helpers';

export const dynamic = 'force-dynamic';

const putThemeBodySchema = z
  .object({
    preference: z.unknown(),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedAccountRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const saved = await getPersonalThemePreferenceForUser(auth.actor.userId);
    return NextResponse.json(
      {
        hasSavedPreference: saved !== null,
        workspaceScope: 'personal' as const,
        ownerUserId: auth.actor.userId,
        preference: saved?.preference ?? null,
        updatedAt: saved?.updatedAt ?? null,
      },
      { status: 200, headers: ACCOUNT_NO_STORE_HEADERS },
    );
  } catch (error) {
    return accountErrorResponse(error);
  }
}

export async function PUT(request: Request): Promise<NextResponse> {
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

  const parsedEnvelope = putThemeBodySchema.safeParse(rawBody);
  if (!parsedEnvelope.success) {
    return invalidAccountInputResponse(
      'Request body must contain only a valid preference object.',
    );
  }

  let serializedPreference: string;
  try {
    serializedPreference = JSON.stringify(parsedEnvelope.data.preference);
  } catch {
    return invalidAccountInputResponse('Theme preference payload is not serializable.');
  }

  const imported = importThemeJson(serializedPreference);
  if (!imported.ok) {
    return invalidAccountInputResponse(imported.error);
  }

  try {
    const saved = await savePersonalThemePreferenceForUser(
      auth.actor,
      imported.preference,
    );
    const requestId =
      request.headers.get('x-request-id')?.trim() || crypto.randomUUID();
    await AuditEventLogger.logEventBestEffort({
      eventType: 'account.theme.updated',
      actorUserId: auth.actor.userId,
      actorRoleContext: auth.actor.roles.join(',') || 'independent_learner',
      tenantId: null,
      targetResourceType: 'theme_preference',
      targetResourceId: auth.actor.userId,
      outcome: 'success',
      reasonCode: 'THEME_PREFERENCE_UPDATED',
      requestId,
      metadata: {
        mode: imported.preference.mode,
        presetId: imported.preference.presetId,
      },
    });
    return NextResponse.json(
      {
        hasSavedPreference: true,
        workspaceScope: saved.workspaceScope,
        ownerUserId: saved.ownerUserId,
        preference: saved.preference,
        updatedAt: saved.updatedAt,
      },
      { status: 200, headers: ACCOUNT_NO_STORE_HEADERS },
    );
  } catch (error) {
    return accountErrorResponse(error);
  }
}
