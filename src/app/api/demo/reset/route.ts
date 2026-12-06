import 'server-only';
import { NextResponse } from 'next/server';
import { isDemoModeEnabled } from '@/server/demo/config';
import { resetDemoData } from '@/server/demo/seed-demo-data';
import { validateCsrfAndOrigin } from '@/server/security/csrf';

export const dynamic = 'force-dynamic';

function noStoreJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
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

  await resetDemoData();
  return noStoreJson({ ok: true });
}
