import type { NextResponse } from 'next/server';
import { handleLogoutRequest } from '../_helpers';

export async function POST(request: Request): Promise<NextResponse> {
  return handleLogoutRequest(request);
}
