import 'server-only';
import { NextResponse } from 'next/server';
import { SyllabusResourceRepositoryError } from '@/server/syllabus-resources/types';
import { WORKSPACE_NO_STORE_HEADERS } from '../learner/_helpers';

export function handleSyllabusResourceError(error: unknown): NextResponse {
  if (error instanceof SyllabusResourceRepositoryError) {
    if (error.code === 'PERSISTENCE_NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message: 'Syllabus and resource persistence is not configured.',
          },
        },
        { status: 503, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (
      error.code === 'SYLLABUS_NOT_FOUND' ||
      error.code === 'RESOURCE_NOT_FOUND'
    ) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        { status: 404, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }

    if (
      error.code === 'INVALID_SYLLABUS_INPUT' ||
      error.code === 'INVALID_RESOURCE_INPUT'
    ) {
      return NextResponse.json(
        {
          error: {
            code: 'INVALID_INPUT',
            message: error.message,
          },
        },
        { status: 400, headers: WORKSPACE_NO_STORE_HEADERS },
      );
    }
  }

  return NextResponse.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Unable to complete syllabus/resource request.',
      },
    },
    { status: 500, headers: WORKSPACE_NO_STORE_HEADERS },
  );
}
