import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getFirebaseAuthEmulatorUrl,
  getFirebaseClientConfig,
  parsePublicEnv,
} from '@/lib/env/public';
import { FirestoreAccountRepository } from '@/server/account/firestore-account-repository';
import { FirebaseAdminSessionAdapter } from '@/server/auth/firebase-admin-adapter';
import { FirestoreCommerceRepository } from '@/server/commerce/firestore-commerce-repository';
import {
  DEFAULT_EMULATOR_PROJECT_ID,
  getFirebaseEmulatorConfig,
  getRuntimePersistenceMode,
} from '@/server/config/env';
import { FirestoreInstitutionRepository } from '@/server/institutions/firestore-institution-repository';
import { FirestorePlatformOpsRepository } from '@/server/platform-ops/firestore-platform-ops-repository';
import { getPlatformHealthProbe } from '@/server/platform-ops/platform-ops-service';

const ENV_KEYS = [
  'NODE_ENV',
  'STUDY_BUDDY_DEMO_MODE',
  'ALLOW_DEMO_MODE_IN_PREVIEW',
  'FIREBASE_AUTH_EMULATOR_HOST',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL',
] as const;

describe('Firebase Emulator Suite, Runtime Modes & Fail-Closed Production Guards', () => {
  const originalEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      originalEnv[key] = process.env[key];
      delete process.env[key];
    }
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) {
        delete process.env[key];
      } else {
        (process.env as Record<string, string | undefined>)[key] =
          originalEnv[key];
      }
    }
    vi.resetModules();
    vi.restoreAllMocks();
  });

  it('resolves runtime mode precedence cleanly and blocks emulators when NODE_ENV=production', () => {
    expect(getFirebaseEmulatorConfig()).toEqual({
      authEmulatorHost: null,
      firestoreEmulatorHost: null,
      enabled: false,
    });
    expect(getRuntimePersistenceMode()).toBe('unconfigured');

    // Mode B: Local Firebase Emulator Suite
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    expect(getFirebaseEmulatorConfig()).toEqual({
      authEmulatorHost: '127.0.0.1:9099',
      firestoreEmulatorHost: '127.0.0.1:8080',
      enabled: true,
    });
    expect(getRuntimePersistenceMode()).toBe('firebase_emulator');

    // Mode A overrides Mode B when Demo Mode is explicitly enabled in non-prod
    process.env.STUDY_BUDDY_DEMO_MODE = 'true';
    expect(getRuntimePersistenceMode()).toBe('demo');

    // Production fail-closed guard: emulators MUST ALWAYS be disabled in production
    delete process.env.STUDY_BUDDY_DEMO_MODE;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(getFirebaseEmulatorConfig()).toEqual({
      authEmulatorHost: null,
      firestoreEmulatorHost: null,
      enabled: false,
    });
    expect(getRuntimePersistenceMode()).toBe('unconfigured');

    // Mode C: Live Firebase Admin credentials win in production
    process.env.FIREBASE_PROJECT_ID = 'studybuddy-prod';
    process.env.FIREBASE_CLIENT_EMAIL =
      'firebase-adminsdk@studybuddy-prod.iam.gserviceaccount.com';
    process.env.FIREBASE_PRIVATE_KEY =
      '-----BEGIN PRIVATE KEY-----\\nMOCK\\n-----END PRIVATE KEY-----\\n';
    expect(getRuntimePersistenceMode()).toBe('firebase_live');
  });

  it('exposes emulator client config in non-production only and fails closed in production', () => {
    expect(getFirebaseAuthEmulatorUrl()).toBeNull();
    expect(getFirebaseClientConfig()).toBeNull();

    const parsed = parsePublicEnv({
      NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: 'http://127.0.0.1:9099/',
    });
    expect(getFirebaseAuthEmulatorUrl(parsed)).toBe('http://127.0.0.1:9099');
    expect(getFirebaseClientConfig(parsed)).toEqual({
      apiKey: 'demo-api-key',
      authDomain: 'localhost',
      projectId: DEFAULT_EMULATOR_PROJECT_ID,
    });

    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(getFirebaseAuthEmulatorUrl(parsed)).toBeNull();
    expect(getFirebaseClientConfig(parsed)).toBeNull();
  });

  it('calls connectAuthEmulator at most once per Auth instance and never in production', async () => {
    const connectAuthEmulatorMock = vi.fn();
    const fakeAuth = { name: 'mock-auth-instance' };
    const fakeApp = { name: '[DEFAULT]' };

    vi.doMock('firebase/app', () => ({
      getApps: () => [fakeApp],
      getApp: () => fakeApp,
      initializeApp: vi.fn(() => fakeApp),
    }));
    vi.doMock('firebase/auth', () => ({
      GoogleAuthProvider: vi.fn(),
      connectAuthEmulator: connectAuthEmulatorMock,
      createUserWithEmailAndPassword: vi.fn(),
      getAuth: () => fakeAuth,
      signInWithEmailAndPassword: vi.fn(async () => ({
        user: { getIdToken: async () => 'mock-id-token' },
      })),
      signInWithPopup: vi.fn(),
      signOut: vi.fn(async () => undefined),
      updateProfile: vi.fn(),
    }));

    process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL =
      'http://127.0.0.1:9099';

    const clientModule = await import('@/lib/firebase/client');
    await expect(
      clientModule.signInWithEmail('maya@example.com', 'password123'),
    ).resolves.toBe('mock-id-token');
    await expect(
      clientModule.signInWithEmail('maya@example.com', 'password123'),
    ).resolves.toBe('mock-id-token');

    expect(connectAuthEmulatorMock).toHaveBeenCalledTimes(1);
    expect(connectAuthEmulatorMock).toHaveBeenCalledWith(
      fakeAuth,
      'http://127.0.0.1:9099',
      { disableWarnings: true },
    );

    // Re-importing under production MUST NOT connectAuthEmulator
    vi.resetModules();
    connectAuthEmulatorMock.mockClear();
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'prod-api-key';
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = 'prod.firebaseapp.com';
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'prod-project';

    const prodClientModule = await import('@/lib/firebase/client');
    await expect(
      prodClientModule.signInWithEmail('maya@example.com', 'password123'),
    ).resolves.toBe('mock-id-token');
    expect(connectAuthEmulatorMock).not.toHaveBeenCalled();
  });

  it('enables Auth adapter and Firestore repos in emulator mode without a private key while failing closed when unconfigured or in production', async () => {
    const authAdapter = new FirebaseAdminSessionAdapter();
    const accountRepo = new FirestoreAccountRepository();
    const institutionRepo = new FirestoreInstitutionRepository();
    const commerceRepo = new FirestoreCommerceRepository();
    const opsRepo = new FirestorePlatformOpsRepository();

    expect(authAdapter.isConfigured()).toBe(false);
    expect(accountRepo.isConfigured()).toBe(false);
    expect(institutionRepo.isConfigured()).toBe(false);
    expect(commerceRepo.isConfigured()).toBe(false);
    expect(opsRepo.isConfigured()).toBe(false);

    await expect(
      authAdapter.verifySessionCookie('fake-cookie'),
    ).rejects.toMatchObject({ code: 'AUTH_NOT_CONFIGURED' });
    await expect(
      accountRepo.getOrCreateProfile({
        uid: 'user_missing',
        email: 'user@example.com',
        emailVerified: true,
        displayName: 'Missing User',
        photoURL: null,
        authTime: 0,
        expiresAt: 0,
      }),
    ).rejects.toMatchObject({ code: 'PERSISTENCE_NOT_CONFIGURED' });

    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';

    expect(authAdapter.isConfigured()).toBe(true);
    expect(accountRepo.isConfigured()).toBe(true);
    expect(institutionRepo.isConfigured()).toBe(true);
    expect(commerceRepo.isConfigured()).toBe(true);
    expect(opsRepo.isConfigured()).toBe(true);

    // Health probe reports runtimeMode cleanly without requiring a live emulator socket
    const stubEmulatorOpsRepo = Object.create(opsRepo);
    stubEmulatorOpsRepo.listIncidents = async () => [];
    stubEmulatorOpsRepo.listFeatureFlags = async () => [];
    const probe = await getPlatformHealthProbe({
      repository: stubEmulatorOpsRepo,
    });
    expect(probe.runtimeMode).toBe('firebase_emulator');

    // Production guard blocks emulator fallback even when emulator hosts remain set
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(authAdapter.isConfigured()).toBe(false);
    expect(accountRepo.isConfigured()).toBe(false);
    expect(institutionRepo.isConfigured()).toBe(false);
    expect(commerceRepo.isConfigured()).toBe(false);
    expect(opsRepo.isConfigured()).toBe(false);
  });

  it('ships valid emulator config, safe env:doctor output, and fail-closed seed-emulator guard', () => {
    const firebaseJson = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), 'firebase.json'), 'utf8'),
    );
    expect(firebaseJson.firestore.rules).toBe('firestore.rules');
    expect(firebaseJson.firestore.indexes).toBe('firestore.indexes.json');
    expect(firebaseJson.emulators.auth.port).toBe(9099);
    expect(firebaseJson.emulators.firestore.port).toBe(8080);
    expect(firebaseJson.emulators.ui.enabled).toBe(true);
    expect(firebaseJson.emulators.ui.port).toBe(4000);
    expect(firebaseJson.emulators.singleProjectMode).toBe(true);

    const firebasercExample = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), '.firebaserc.example'), 'utf8'),
    );
    expect(firebasercExample.projects.default).toBe('demo-study-buddy-local');

    const doctor = spawnSync('node', ['scripts/env-doctor.mjs'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: {
        ...process.env,
        FIREBASE_PRIVATE_KEY: 'SUPER_SECRET_PRIVATE_KEY_DO_NOT_PRINT',
      },
    });
    expect(doctor.status).toBe(0);
    expect(doctor.stdout).toContain('Active Runtime Mode:');
    expect(doctor.stdout).not.toContain(
      'SUPER_SECRET_PRIVATE_KEY_DO_NOT_PRINT',
    );

    const seederMissingHosts = spawnSync('node', ['scripts/seed-emulator.mjs'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'development',
        FIREBASE_AUTH_EMULATOR_HOST: '',
        FIRESTORE_EMULATOR_HOST: '',
      },
    });
    expect(seederMissingHosts.status).not.toBe(0);

    const seederProd = spawnSync('node', ['scripts/seed-emulator.mjs'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
        FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
      },
    });
    expect(seederProd.status).not.toBe(0);
  }, 15000);
});
