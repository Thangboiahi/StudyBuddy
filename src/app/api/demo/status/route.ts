import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  DEMO_PERSONA_COOKIE_NAME,
  isDemoModeEnabled,
} from '@/server/demo/config';
import {
  DEMO_PERSONAS,
  getDemoPersonaById,
  toPublicDemoPersona,
} from '@/server/demo/personas';
import { ensureDemoDataSeeded } from '@/server/demo/seed-demo-data';

export const dynamic = 'force-dynamic';

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function readCookieFromHeader(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export async function GET(request?: Request): Promise<NextResponse> {
  if (!isDemoModeEnabled()) {
    return noStoreJson({ error: 'Not found' }, 404);
  }

  await ensureDemoDataSeeded();

  let rawCookie: string | undefined;
  try {
    const cookieStore = await cookies();
    rawCookie = cookieStore.get(DEMO_PERSONA_COOKIE_NAME)?.value;
  } catch {
    rawCookie = readCookieFromHeader(
      request?.headers.get('cookie') ?? null,
      DEMO_PERSONA_COOKIE_NAME,
    );
  }

  const activePersona = getDemoPersonaById(rawCookie);

  return noStoreJson({
    enabled: true,
    activePersonaId: activePersona?.id ?? null,
    personas: DEMO_PERSONAS.map(toPublicDemoPersona),
  });
}
