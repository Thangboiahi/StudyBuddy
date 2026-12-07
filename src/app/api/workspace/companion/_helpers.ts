import 'server-only';
import { NextResponse } from 'next/server';
import { WORKSPACE_NO_STORE_HEADERS } from '@/app/api/workspace/learner/_helpers';
import { CompanionServiceError } from '@/server/companion/types';

export function companionErrorResponse(error: unknown): NextResponse {
  if (error instanceof CompanionServiceError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ?? {}),
        },
      },
      { status: error.httpStatus, headers: WORKSPACE_NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_COMPANION_ERROR',
        message: 'Unable to complete Study Buddy AI Companion request.',
      },
    },
    { status: 500, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}
