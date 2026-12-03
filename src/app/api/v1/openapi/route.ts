import { NextResponse } from 'next/server';
import { buildOpenApiV1Spec } from '@/server/developer-platform/openapi-v1';

export async function GET(): Promise<NextResponse> {
  const spec = buildOpenApiV1Spec();
  return NextResponse.json(spec, {
    status: 200,
    headers: {
      'Cache-Control': 'public, max-age=300',
    },
  });
}
