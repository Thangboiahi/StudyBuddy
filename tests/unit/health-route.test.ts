import { afterEach, describe, expect, it } from 'vitest';
import { GET } from '@/app/api/health/route';

describe('GET /api/health', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalAppEnv = process.env.NEXT_PUBLIC_APP_ENV;

  afterEach(() => {
    if (originalGeminiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalGeminiKey;
    }
    if (originalAppEnv === undefined) {
      delete process.env.NEXT_PUBLIC_APP_ENV;
    } else {
      process.env.NEXT_PUBLIC_APP_ENV = originalAppEnv;
    }
  });

  it('returns HTTP 200 with non-sensitive health payload and no-store cache header', async () => {
    process.env.NEXT_PUBLIC_APP_ENV = 'test';
    process.env.GEMINI_API_KEY = 'secret-test-sentinel-value';

    const response = await GET();
    const rawBody = await response.text();
    const body = JSON.parse(rawBody) as {
      status: string;
      service: string;
      environment: string;
      timestamp: string;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body.status).toBe('ok');
    expect(body.service).toBe('ai-study-buddy');
    expect(body.environment).toBe('test');
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
    expect(rawBody).not.toContain('secret-test-sentinel-value');
    expect(rawBody).not.toContain('GEMINI_API_KEY');
  });
});
