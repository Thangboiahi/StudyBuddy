import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  invalidWorkspaceInputResponse,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import {
  clearCompanionHistory,
  getCompanionContextSnapshot,
  listCompanionMessages,
  updateCompanionConsent,
} from '@/server/companion/companion-service';
import { DEFAULT_COMPANION_POLICY_VERSION } from '@/server/companion/types';
import { companionErrorResponse } from '../_helpers';

export const dynamic = 'force-dynamic';

const contextActionSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('update_consent'),
      accepted: z.boolean(),
      policyVersion: z
        .string()
        .trim()
        .min(1)
        .max(40)
        .default(DEFAULT_COMPANION_POLICY_VERSION),
    })
    .strict(),
  z
    .object({
      action: z.literal('clear_history'),
    })
    .strict(),
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const rawRoute = searchParams.get('route') ?? '/app';
  if (rawRoute.length > 160 || !rawRoute.startsWith('/') || rawRoute.startsWith('//')) {
    return invalidWorkspaceInputResponse(
      'route query parameter must be an internal path starting with "/".',
    );
  }

  const rawLimit = searchParams.get('limit');
  let limit = 50;
  if (rawLimit !== null && rawLimit.trim().length > 0) {
    const parsedLimit = Number(rawLimit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return invalidWorkspaceInputResponse(
        'limit query parameter must be an integer between 1 and 100.',
      );
    }
    limit = parsedLimit;
  }

  try {
    const [context, messages] = await Promise.all([
      getCompanionContextSnapshot(auth.session.userId, rawRoute),
      listCompanionMessages(auth.session.userId, limit),
    ]);
    return NextResponse.json(
      { context, messages },
      { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  } catch (error) {
    return companionErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  const csrfError = requireValidWorkspaceCsrf(request);
  if (csrfError) {
    return csrfError;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidWorkspaceInputResponse('Request body must be valid JSON.');
  }

  const parsed = contextActionSchema.safeParse(body);
  if (!parsed.success) {
    return invalidWorkspaceInputResponse(
      parsed.error.issues[0]?.message ?? 'Invalid companion context payload.',
    );
  }

  try {
    if (parsed.data.action === 'update_consent') {
      const state = await updateCompanionConsent(
        auth.session.userId,
        parsed.data.accepted,
        parsed.data.policyVersion,
      );
      return NextResponse.json(
        {
          consent: {
            integratedAiAccepted: state.integratedAiAccepted,
            acceptedAt: state.consentAcceptedAt,
            policyVersion: state.consentPolicyVersion,
          },
          state,
        },
        { status: 200, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    const result = await clearCompanionHistory(auth.session.userId);
    return NextResponse.json(result, {
      status: 200,
      headers: WORKSPACE_NO_STORE_HEADERS,
    });
  } catch (error) {
    return companionErrorResponse(error);
  }
}
