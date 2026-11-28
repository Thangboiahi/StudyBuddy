import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '@/lib/env/public';
import { parseServerEnv } from '@/server/config/env';

describe('Environment configuration parsers', () => {
  it('parses empty placeholder values safely for local builds and CI', () => {
    const serverEnv = parseServerEnv({
      APP_URL: 'http://localhost:3000',
      NEXT_PUBLIC_APP_ENV: 'development',
      GEMINI_API_KEY: '',
      FIREBASE_PROJECT_ID: '',
      FIREBASE_PRIVATE_KEY: '',
      CLOUD_RUN_API_BASE_URL: '',
      GOOGLE_CALENDAR_REDIRECT_URI: '',
    });

    expect(serverEnv.APP_URL).toBe('http://localhost:3000');
    expect(serverEnv.NEXT_PUBLIC_APP_ENV).toBe('development');
    expect(serverEnv.GEMINI_API_KEY).toBeUndefined();
    expect(serverEnv.FIREBASE_PROJECT_ID).toBeUndefined();
    expect(serverEnv.FIREBASE_PRIVATE_KEY).toBeUndefined();
    expect(serverEnv.CLOUD_RUN_API_BASE_URL).toBeUndefined();
    expect(serverEnv.GOOGLE_CALENDAR_REDIRECT_URI).toBeUndefined();
  });

  it('defaults APP_URL and NEXT_PUBLIC_APP_ENV when omitted', () => {
    const serverEnv = parseServerEnv({});
    expect(serverEnv.APP_URL).toBe('http://localhost:3000');
    expect(serverEnv.NEXT_PUBLIC_APP_ENV).toBe('development');
    expect(serverEnv.NODE_ENV).toBe('development');
  });

  it('rejects malformed URLs and invalid app environments', () => {
    expect(() =>
      parseServerEnv({ APP_URL: 'javascript:alert(1)' }),
    ).toThrow();
    expect(() =>
      parseServerEnv({ CLOUD_RUN_API_BASE_URL: 'not-a-valid-url' }),
    ).toThrow();
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_APP_ENV: 'invalid-stage' }),
    ).toThrow();
  });

  it('keeps server-only secret fields excluded from parsePublicEnv output', () => {
    const publicEnv = parsePublicEnv({
      NEXT_PUBLIC_APP_ENV: 'staging',
      GEMINI_API_KEY: 'should-not-leak',
      FIREBASE_PRIVATE_KEY: 'should-not-leak',
    });

    expect(publicEnv.NEXT_PUBLIC_APP_ENV).toBe('staging');
    expect('GEMINI_API_KEY' in publicEnv).toBe(false);
    expect('FIREBASE_PRIVATE_KEY' in publicEnv).toBe(false);
  });
});
