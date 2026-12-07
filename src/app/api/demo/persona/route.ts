import 'server-only';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  DEMO_PERSONA_COOKIE_NAME,
  isDemoModeEnabled,
} from '@/server/demo/config';
import {
  getDemoPersonaById,
  toPublicDemoPersona,
} from '@/server/demo/personas';
import { ensureDemoDataSeeded } from '@/server/demo/seed-demo-data';
import { validateCsrfAndOrigin } from '@/server/security/csrf';

export const dynamic = 'force-dynamic';

const selectPersonaSchema = z
  .object({
    personaId: z.enum([
      'independent_learner',
      'student',
      'teacher',
      'institution_admin',
      'guardian_observer',
      'creator',
      'developer',
      'platform_operator',
    ]),
  })
  .strict();

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function isHttpsRequest(request: Request): boolean {
  const forwardedProto = request.headers
    .get('x-forwarded-proto')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  if (forwardedProto === 'https') {
    return true;
  }
  if (forwardedProto === 'http') {
    return false;
  }

  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

function buildDemoPersonaCookieOptions(
  request: Request,
  maxAgeSeconds: number,
) {
  if (isHttpsRequest(request)) {
    return {
      httpOnly: true,
      secure: true,
      sameSite: 'none' as const,
      partitioned: true,
      path: '/',
      maxAge: maxAgeSeconds,
    };
  }

  return {
    httpOnly: true,
    secure: false,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isDemoModeEnabled()) {
    return noStoreJson({ error: 'Not found' }, 404);
  }

  const csrf = validateCsrfAndOrigin(request);
  if (!csrf.ok) {
    return noStoreJson(
      { error: { code: csrf.reason, message: 'Forbidden CSRF/origin check.' } },
      403,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStoreJson(
      { error: { code: 'INVALID_JSON', message: 'Invalid JSON request body.' } },
      400,
    );
  }

  const parsed = selectPersonaSchema.safeParse(body);
  if (!parsed.success) {
    return noStoreJson(
      {
        error: {
          code: 'INVALID_PERSONA',
          message: 'Unknown or invalid demo personaId.',
        },
      },
      400,
    );
  }

  const persona = getDemoPersonaById(parsed.data.personaId);
  if (!persona) {
    return noStoreJson(
      { error: { code: 'INVALID_PERSONA', message: 'Persona not found.' } },
      400,
    );
  }

  await ensureDemoDataSeeded();

  const response = noStoreJson({
    ok: true,
    persona: toPublicDemoPersona(persona),
    redirectTo: persona.defaultRoute,
  });

  response.cookies.set(
    DEMO_PERSONA_COOKIE_NAME,
    persona.id,
    buildDemoPersonaCookieOptions(request, 60 * 60 * 24),
  );

  return response;
}

export async function DELETE(request: Request): Promise<NextResponse> {
  if (!isDemoModeEnabled()) {
    return noStoreJson({ error: 'Not found' }, 404);
  }

  const csrf = validateCsrfAndOrigin(request);
  if (!csrf.ok) {
    return noStoreJson(
      { error: { code: csrf.reason, message: 'Forbidden CSRF/origin check.' } },
      403,
    );
  }

  const response = noStoreJson({ ok: true });
  response.cookies.set(
    DEMO_PERSONA_COOKIE_NAME,
    '',
    buildDemoPersonaCookieOptions(request, 0),
  );

  return response;
}
