import { NextResponse } from 'next/server';
import {
  getRuntimePersistenceMode,
  getServerEnv,
} from '@/server/config/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const env = getServerEnv();

  return NextResponse.json(
    {
      status: 'ok',
      service: 'study-buddy',
      environment: env.NEXT_PUBLIC_APP_ENV,
      runtimeMode: getRuntimePersistenceMode(),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
