import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  GET as themeGet,
  PUT as themePut,
} from '@/app/api/account/preferences/theme/route';
import {
  GET as profileGet,
  PATCH as profilePatch,
} from '@/app/api/account/profile/route';
import { createDefaultThemePreference, getPresetById } from '@/lib/theme';
import {
  getOrCreateAccountProfileForUser,
  loadAccountWorkspaceData,
  savePersonalThemePreferenceForUser,
  setAccountRepositoryForTesting,
  updateAccountProfileForUser,
} from '@/server/account/account-service';
import { FirestoreAccountRepository } from '@/server/account/firestore-account-repository';
import { MemoryAccountRepository } from '@/server/account/memory-account-repository';
import { AccountRepositoryError } from '@/server/account/types';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function createSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-user-a';
    },
    async verifySessionCookie(sessionCookie) {
      if (sessionCookie === 'cookie-user-a') {
        return {
          uid: 'user-a',
          email: 'user.a@studybuddy.test',
          emailVerified: true,
          displayName: 'User Alpha',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      if (sessionCookie === 'cookie-user-b') {
        return {
          uid: 'user-b',
          email: 'user.b@studybuddy.test',
          emailVerified: false,
          displayName: 'User Beta',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
    },
    async revokeUserSessions() {},
  };
}

afterEach(() => {
  setSessionServiceForTesting(null);
  setAccountRepositoryForTesting(null);
});

describe('Firestore default-deny security rules & baseline indexes (P2-03)', () => {
  it('enforces rules_version = 2 and strict default-deny read/write in firestore.rules', () => {
    const rulesPath = path.join(process.cwd(), 'firestore.rules');
    expect(fs.existsSync(rulesPath)).toBe(true);
    const rules = fs.readFileSync(rulesPath, 'utf8');

    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('service cloud.firestore');
    expect(rules).toContain('match /{document=**}');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).not.toMatch(/allow\s+(?:read|write|get|list|create|update|delete)\s*:\s*if\s+true/);
    expect(rules).not.toMatch(/request\.auth\s*!=\s*null/);
  });

  it('provides a valid baseline firestore.indexes.json file', () => {
    const indexesPath = path.join(process.cwd(), 'firestore.indexes.json');
    expect(fs.existsSync(indexesPath)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(indexesPath, 'utf8')) as {
      indexes?: unknown;
      fieldOverrides?: unknown;
    };
    expect(Array.isArray(parsed.indexes)).toBe(true);
    expect(Array.isArray(parsed.fieldOverrides)).toBe(true);
  });
});

describe('Account repositories & account-service isolation (src/server/account/*)', () => {
  it('creates isolated personal profile records, preserves edits, and isolates users', async () => {
    const repo = new MemoryAccountRepository();
    const nowSeconds = Math.floor(Date.now() / 1000);

    const identityA = {
      uid: 'user-a',
      email: 'alpha@studybuddy.test',
      emailVerified: true,
      displayName: 'Alpha Initial',
      photoURL: null,
      authTime: nowSeconds,
      expiresAt: nowSeconds + 3600,
    };
    const identityB = {
      uid: 'user-b',
      email: 'beta@studybuddy.test',
      emailVerified: true,
      displayName: 'Beta Initial',
      photoURL: null,
      authTime: nowSeconds,
      expiresAt: nowSeconds + 3600,
    };

    const createdA = await getOrCreateAccountProfileForUser(identityA, repo);
    expect(createdA.userId).toBe('user-a');
    expect(createdA.ownerUserId).toBe('user-a');
    expect(createdA.workspaceScope).toBe('personal');
    expect(createdA.schemaVersion).toBe(1);
    expect(createdA.institutionIds).toEqual([]);
    expect(createdA.preferredLocale).toBe('en');
    expect(createdA.timezone).toBe('UTC');

    const updatedA = await updateAccountProfileForUser(
      identityA,
      {
        displayName: 'Alpha Edited',
        preferredLocale: 'en-IN',
        timezone: 'Asia/Kolkata',
      },
      repo,
    );
    expect(updatedA.displayName).toBe('Alpha Edited');
    expect(updatedA.preferredLocale).toBe('en-IN');
    expect(updatedA.timezone).toBe('Asia/Kolkata');

    // Subsequent getOrCreateProfile preserves user edits even if auth displayName differs.
    const reloadedA = await getOrCreateAccountProfileForUser(
      {
        ...identityA,
        email: 'alpha.new@studybuddy.test',
        displayName: 'Upstream Token Name',
      },
      repo,
    );
    expect(reloadedA.displayName).toBe('Alpha Edited');
    expect(reloadedA.preferredLocale).toBe('en-IN');
    expect(reloadedA.email).toBe('alpha.new@studybuddy.test');

    // User B stays strictly isolated from User A.
    const createdB = await getOrCreateAccountProfileForUser(identityB, repo);
    expect(createdB.userId).toBe('user-b');
    expect(createdB.ownerUserId).toBe('user-b');
    expect(createdB.displayName).toBe('Beta Initial');

    // Theme round-trip per user without leaking between user-a and user-b.
    const oceanPreset = getPresetById('ocean');
    const savedThemeA = await savePersonalThemePreferenceForUser(
      identityA,
      {
        schemaVersion: 1,
        mode: 'dark',
        presetId: oceanPreset.id,
        channels: {
          primary: oceanPreset.channels.primary.toLowerCase(),
          secondary: oceanPreset.channels.secondary.toLowerCase(),
          accent: oceanPreset.channels.accent.toLowerCase(),
        },
        updatedAt: '2026-11-28T00:00:00.000Z',
      },
      repo,
    );
    expect(savedThemeA.ownerUserId).toBe('user-a');
    expect(savedThemeA.workspaceScope).toBe('personal');
    expect(savedThemeA.preference.channels.primary).toBe(
      oceanPreset.channels.primary,
    );

    const workspaceA = await loadAccountWorkspaceData(identityA, repo);
    const workspaceB = await loadAccountWorkspaceData(identityB, repo);
    expect(workspaceA.themePreference?.preference.presetId).toBe('ocean');
    expect(workspaceB.themePreference).toBeNull();
  });

  it('rejects invalid user IDs and fails closed in FirestoreAccountRepository when unconfigured', async () => {
    const memoryRepo = new MemoryAccountRepository();
    await expect(memoryRepo.getProfile('bad/user/id')).rejects.toMatchObject({
      code: 'INVALID_ACCOUNT_INPUT',
    });

    const firestoreRepo = new FirestoreAccountRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(firestoreRepo.getProfile('user-a')).rejects.toBeInstanceOf(
      AccountRepositoryError,
    );
    await expect(firestoreRepo.getProfile('user-a')).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
  });
});

describe('Account & personal theme API routes (/api/account/*)', () => {
  it('enforces 401 when unauthenticated and 503 when Firestore persistence is unconfigured', async () => {
    setSessionServiceForTesting(createSessionService(createSessionAdapter()));

    const unauthGetProfile = await profileGet(
      new Request('http://localhost:3000/api/account/profile'),
    );
    expect(unauthGetProfile.status).toBe(401);
    expect(unauthGetProfile.headers.get('cache-control')).toBe('no-store');

    const unauthPatchProfile = await profilePatch(
      new Request('http://localhost:3000/api/account/profile', {
        method: 'PATCH',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ displayName: 'Should Fail' }),
      }),
    );
    expect(unauthPatchProfile.status).toBe(401);

    const unauthPutTheme = await themePut(
      new Request('http://localhost:3000/api/account/preferences/theme', {
        method: 'PUT',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ preference: createDefaultThemePreference() }),
      }),
    );
    expect(unauthPutTheme.status).toBe(401);

    // Authenticated request without test repo or live Firestore env fails closed with 503.
    const unconfiguredProfile = await profileGet(
      new Request('http://localhost:3000/api/account/profile', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
      }),
    );
    expect(unconfiguredProfile.status).toBe(503);
    expect(await unconfiguredProfile.json()).toEqual({
      error: {
        code: 'PERSISTENCE_NOT_CONFIGURED',
        message: 'Account persistence service is not configured.',
      },
    });
  });

  it('enforces CSRF/origin, strict input validation, and per-user isolation on profile endpoints', async () => {
    const repo = new MemoryAccountRepository();
    setAccountRepositoryForTesting(repo);
    setSessionServiceForTesting(createSessionService(createSessionAdapter()));

    const missingCsrf = await profilePatch(
      new Request('http://localhost:3000/api/account/profile', {
        method: 'PATCH',
        headers: {
          Origin: 'http://localhost:3000',
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({ displayName: 'No CSRF' }),
      }),
    );
    expect(missingCsrf.status).toBe(403);
    expect(missingCsrf.headers.get('cache-control')).toBe('no-store');

    const badOrigin = await profilePatch(
      new Request('http://localhost:3000/api/account/profile', {
        method: 'PATCH',
        headers: {
          Origin: 'https://evil.example',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({ displayName: 'Bad Origin' }),
      }),
    );
    expect(badOrigin.status).toBe(403);

    // Reject privileged/unknown fields via strict Zod schema.
    const privilegedField = await profilePatch(
      new Request('http://localhost:3000/api/account/profile', {
        method: 'PATCH',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({
          displayName: 'Tamper',
          ownerUserId: 'user-b',
        }),
      }),
    );
    expect(privilegedField.status).toBe(400);

    const badTimezone = await profilePatch(
      new Request('http://localhost:3000/api/account/profile', {
        method: 'PATCH',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({ timezone: 'Mars/Olympus' }),
      }),
    );
    expect(badTimezone.status).toBe(400);

    // Valid GET + PATCH for user-a
    const getA = await profileGet(
      new Request('http://localhost:3000/api/account/profile', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-a` },
      }),
    );
    expect(getA.status).toBe(200);
    expect(getA.headers.get('cache-control')).toBe('no-store');
    const getABody = await getA.json();
    expect(getABody.profile.userId).toBe('user-a');
    expect(getABody.profile.workspaceScope).toBe('personal');

    const patchA = await profilePatch(
      new Request('http://localhost:3000/api/account/profile', {
        method: 'PATCH',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({
          displayName: 'Alex Personal',
          preferredLocale: 'en-IN',
          timezone: 'Asia/Kolkata',
        }),
      }),
    );
    expect(patchA.status).toBe(200);
    const patchABody = await patchA.json();
    expect(patchABody.profile.displayName).toBe('Alex Personal');
    expect(patchABody.profile.preferredLocale).toBe('en-IN');
    expect(patchABody.profile.timezone).toBe('Asia/Kolkata');
    expect(patchABody.profile.ownerUserId).toBe('user-a');

    // User B sees only User B's profile.
    const getB = await profileGet(
      new Request('http://localhost:3000/api/account/profile', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-b` },
      }),
    );
    expect(getB.status).toBe(200);
    const getBBody = await getB.json();
    expect(getBBody.profile.userId).toBe('user-b');
    expect(getBBody.profile.displayName).toBe('User Beta');
  });

  it('validates theme preference JSON via ADR-0005 parser and isolates saved theme per user', async () => {
    const repo = new MemoryAccountRepository();
    setAccountRepositoryForTesting(repo);
    setSessionServiceForTesting(createSessionService(createSessionAdapter()));

    const missingCsrfTheme = await themePut(
      new Request('http://localhost:3000/api/account/preferences/theme', {
        method: 'PUT',
        headers: {
          Origin: 'http://localhost:3000',
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({ preference: createDefaultThemePreference() }),
      }),
    );
    expect(missingCsrfTheme.status).toBe(403);

    const invalidTheme = await themePut(
      new Request('http://localhost:3000/api/account/preferences/theme', {
        method: 'PUT',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({
          preference: {
            schemaVersion: 2,
            mode: 'dark',
            presetId: null,
            channels: {
              primary: 'not-hex',
              secondary: 'bad',
              accent: 'bad',
            },
          },
        }),
      }),
    );
    expect(invalidTheme.status).toBe(400);

    const preset = getPresetById('forest');
    const validThemePut = await themePut(
      new Request('http://localhost:3000/api/account/preferences/theme', {
        method: 'PUT',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-a`,
        },
        body: JSON.stringify({
          preference: {
            schemaVersion: 1,
            mode: 'dark',
            presetId: preset.id,
            channels: preset.channels,
            updatedAt: '2026-11-28T00:00:00.000Z',
          },
        }),
      }),
    );
    expect(validThemePut.status).toBe(200);
    expect(validThemePut.headers.get('cache-control')).toBe('no-store');
    const putBody = await validThemePut.json();
    expect(putBody.ownerUserId).toBe('user-a');
    expect(putBody.workspaceScope).toBe('personal');
    expect(putBody.preference.presetId).toBe('forest');

    const getThemeA = await themeGet(
      new Request('http://localhost:3000/api/account/preferences/theme', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-a` },
      }),
    );
    expect(getThemeA.status).toBe(200);
    const themeABody = await getThemeA.json();
    expect(themeABody.hasSavedPreference).toBe(true);
    expect(themeABody.preference.mode).toBe('dark');

    const getThemeB = await themeGet(
      new Request('http://localhost:3000/api/account/preferences/theme', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-user-b` },
      }),
    );
    expect(getThemeB.status).toBe(200);
    const themeBBody = await getThemeB.json();
    expect(themeBBody.hasSavedPreference).toBe(false);
    expect(themeBBody.preference).toBeNull();
  });
});
