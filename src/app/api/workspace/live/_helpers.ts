import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
} from '@/app/api/workspace/learner/_helpers';
import { EntitlementRepositoryError } from '@/server/entitlements/types';
import { InstitutionRepositoryError } from '@/server/institutions/types';
import {
  LiveLearningError,
  type LiveSessionAccessView,
} from '@/server/live-learning/types';

export {
  WORKSPACE_NO_STORE_HEADERS,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
};

export const safeLiveIdSchema = z
  .string()
  .trim()
  .min(1, 'Identifier is required.')
  .max(128, 'Identifier exceeds maximum length.')
  .refine(
    (value) => !value.includes('/') && value !== '.' && value !== '..',
    'Identifier contains invalid path characters.',
  );

export const safeIsoTimestampSchema = z
  .string()
  .trim()
  .min(1, 'Timestamp is required.')
  .max(64, 'Timestamp exceeds maximum length.')
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    'Timestamp must be a valid ISO-8601 date string.',
  );

export const liveWorkspaceScopeSchema = z.enum(['personal', 'institution']);

export const liveSessionKindSchema = z.enum([
  'live_class',
  'doubt_clearing',
  'mentoring',
  'workshop',
  'revision_live',
]);

export const liveSessionStatusSchema = z.enum([
  'scheduled',
  'live',
  'ended',
  'cancelled',
]);

export const liveProvisioningModeSchema = z.enum([
  'provider_managed',
  'external_https_link',
]);

export const liveAccessModelSchema = z.enum([
  'institution_targeted',
  'entitlement_required',
  'invite_only',
  'free_open',
]);

export const entitlementResourceTypeSchema = z.enum([
  'study_plan',
  'syllabus',
  'resource',
  'question_bank',
  'test',
  'test_series',
  'revision_package',
  'course',
  'live_class',
  'live_session',
  'file',
]);

export const liveAttachmentKindSchema = z.enum([
  'note',
  'resource',
  'assignment_ref',
  'practice_ref',
]);

export const liveAttendanceStatusSchema = z.enum([
  'registered',
  'joined',
  'attended',
  'absent',
  'excused',
]);

export const liveRecordingPublishVisibilitySchema = z.enum([
  'session_participants_only',
  'institution_targeted',
  'entitlement_required',
]);

export function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: WORKSPACE_NO_STORE_HEADERS,
  });
}

export function persistenceNotConfiguredResponse(): NextResponse {
  return noStoreJson(
    {
      error: {
        code: 'PERSISTENCE_NOT_CONFIGURED',
        message:
          'Live Learning persistence is not configured in this environment.',
      },
    },
    503,
  );
}

export function invalidJsonBodyResponse(): NextResponse {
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

export function validationErrorResponse(error: z.ZodError): NextResponse {
  const firstIssue = error.issues[0];
  const pathPrefix =
    firstIssue && firstIssue.path.length > 0
      ? `${firstIssue.path.join('.')}: `
      : '';
  return noStoreJson(
    {
      error: {
        code: 'VALIDATION_ERROR',
        message: firstIssue
          ? `${pathPrefix}${firstIssue.message}`
          : 'Invalid request payload.',
      },
    },
    400,
  );
}

export function isLivePersistenceNotConfiguredError(error: unknown): boolean {
  if (error instanceof LiveLearningError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  if (error instanceof InstitutionRepositoryError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  if (error instanceof EntitlementRepositoryError) {
    return error.code === 'PERSISTENCE_NOT_CONFIGURED';
  }
  return false;
}

export interface LiveSessionDirectoryItem {
  readonly session: LiveSessionAccessView['session'];
  readonly canJoin: boolean;
  readonly accessReason: string;
  readonly recordingsCount: number;
  readonly attachmentsCount: number;
  readonly myAttendance: LiveSessionAccessView['myAttendance'];
  readonly personalScheduleBoundaryNote: string;
}

/**
 * Strips raw joinUrl and recording playback URLs from directory list entries so
 * sensitive room/recording URLs are only resolved through authorised single-session access views.
 */
export function toLiveSessionDirectoryItem(
  view: LiveSessionAccessView,
): LiveSessionDirectoryItem {
  return {
    session: view.session,
    canJoin: view.canJoin,
    accessReason: view.accessReason,
    recordingsCount: view.recordings.length,
    attachmentsCount: view.attachments.length,
    myAttendance: view.myAttendance,
    personalScheduleBoundaryNote: view.personalScheduleBoundaryNote,
  };
}

export function mapLiveLearningErrorToResponse(error: unknown): NextResponse {
  if (error instanceof LiveLearningError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return persistenceNotConfiguredResponse();
      case 'LIVE_PROVIDER_NOT_CONFIGURED':
        return noStoreJson(
          {
            error: {
              code: 'LIVE_PROVIDER_NOT_CONFIGURED',
              message: error.message,
            },
          },
          503,
        );
      case 'FORBIDDEN':
        return noStoreJson(
          {
            error: {
              code: 'FORBIDDEN',
              message: error.message,
            },
          },
          403,
        );
      case 'NOT_FOUND':
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Requested live learning resource was not found.',
            },
          },
          404,
        );
      case 'INVALID_STATE_TRANSITION':
      case 'SESSION_FULL':
      case 'CONFLICT':
        return noStoreJson(
          {
            error: {
              code: error.code,
              message: error.message,
            },
          },
          409,
        );
      case 'VALIDATION_ERROR':
        return noStoreJson(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: error.message,
            },
          },
          400,
        );
    }
  }

  if (error instanceof InstitutionRepositoryError) {
    switch (error.code) {
      case 'PERSISTENCE_NOT_CONFIGURED':
        return persistenceNotConfiguredResponse();
      case 'FORBIDDEN':
        return noStoreJson(
          {
            error: {
              code: 'FORBIDDEN',
              message: error.message,
            },
          },
          403,
        );
      case 'NOT_FOUND':
        return noStoreJson(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'Requested live learning resource was not found.',
            },
          },
          404,
        );
      case 'CONFLICT':
        return noStoreJson(
          {
            error: {
              code: 'CONFLICT',
              message: error.message,
            },
          },
          409,
        );
      case 'VALIDATION_ERROR':
        return noStoreJson(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: error.message,
            },
          },
          400,
        );
    }
  }

  if (error instanceof EntitlementRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return persistenceNotConfiguredResponse();
    }
    return noStoreJson(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: error.message,
        },
      },
      400,
    );
  }

  return noStoreJson(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message:
          'An unexpected error occurred while processing the live learning request.',
      },
    },
    500,
  );
}
