import { describe, expect, it } from 'vitest';
import {
  getFirebaseClientConfig,
  isPlaceholderValue,
  parsePublicEnv,
} from '@/lib/env/public';
import { getFirebaseAdminConfig, parseServerEnv } from '@/server/config/env';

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

  it('treats blank and placeholder Firebase values as unconfigured and converts escaped newlines', () => {
    expect(isPlaceholderValue(undefined)).toBe(true);
    expect(isPlaceholderValue('   ')).toBe(true);
    expect(isPlaceholderValue('placeholder-key')).toBe(true);
    expect(isPlaceholderValue('your-project-id')).toBe(true);
    expect(isPlaceholderValue('changeme-secret')).toBe(true);
    expect(isPlaceholderValue('example-domain')).toBe(true);
    expect(isPlaceholderValue('studybuddy-prod')).toBe(false);

    expect(
      getFirebaseClientConfig(
        parsePublicEnv({
          NEXT_PUBLIC_FIREBASE_API_KEY: 'your-api-key',
          NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'studybuddy.firebaseapp.com',
          NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'studybuddy-prod',
        }),
      ),
    ).toBeNull();

    expect(
      getFirebaseClientConfig(
        parsePublicEnv({
          NEXT_PUBLIC_FIREBASE_API_KEY: 'real-public-key',
          NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'studybuddy.firebaseapp.com',
          NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'studybuddy-prod',
          NEXT_PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
        }),
      ),
    ).toEqual({
      apiKey: 'real-public-key',
      authDomain: 'studybuddy.firebaseapp.com',
      projectId: 'studybuddy-prod',
      appId: '1:123:web:abc',
    });

    expect(
      getFirebaseAdminConfig(
        parseServerEnv({
          FIREBASE_PROJECT_ID: 'studybuddy-prod',
          FIREBASE_CLIENT_EMAIL: 'placeholder@example.iam.gserviceaccount.com',
          FIREBASE_PRIVATE_KEY: 'line1\\nline2',
        }),
      ),
    ).toBeNull();

    expect(
      getFirebaseAdminConfig(
        parseServerEnv({
          FIREBASE_PROJECT_ID: 'studybuddy-prod',
          FIREBASE_CLIENT_EMAIL:
            'firebase-adminsdk@studybuddy-prod.iam.gserviceaccount.com',
          FIREBASE_PRIVATE_KEY: '-----BEGIN KEY-----\\nABC\\n-----END KEY-----',
        }),
      ),
    ).toEqual({
      projectId: 'studybuddy-prod',
      clientEmail: 'firebase-adminsdk@studybuddy-prod.iam.gserviceaccount.com',
      privateKey: '-----BEGIN KEY-----\nABC\n-----END KEY-----',
    });
  });
});
