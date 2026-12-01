import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PUT as themePut } from '@/app/api/account/preferences/theme/route';
import { PATCH as profilePatch } from '@/app/api/account/profile/route';
import { POST as logoutPost } from '@/app/api/auth/logout/route';
import { POST as sessionPost } from '@/app/api/auth/session/route';
import { getPresetById } from '@/lib/theme';
import { setAccountRepositoryForTesting } from '@/server/account/account-service';
import { MemoryAccountRepository } from '@/server/account/memory-account-repository';
import {
  AuditEventLogger,
  setAuditRepositoryForTesting,
} from '@/server/audit/audit-service';
import { FirestoreAuditRepository } from '@/server/audit/firestore-audit-repository';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import {
  MAX_AUDIT_METADATA_STRING_LENGTH,
  REDACTED_AUDIT_VALUE,
  redactAuditMetadata,
} from '@/server/audit/redaction';
import { AuditRepositoryError } from '@/server/audit/types';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import {
  EntitlementService,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { FirestoreEntitlementRepository } from '@/server/entitlements/firestore-entitlement-repository';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import { EntitlementRepositoryError } from '@/server/entitlements/types';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function createMockSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-entitlement-audit',
    isConfigured: () => true,
    async createSessionCookie(idToken) {
      if (idToken === 'valid-id-token-0123456789012345') {
        return 'cookie-user-1';
      }
      throw new AuthServiceError('INVALID_TOKEN', 'Invalid ID token.');
    },
    async verifySessionCookie(sessionCookie) {
      if (sessionCookie === 'cookie-user-1') {
        return {
          uid: 'user-1',
          email: 'user1@studybuddy.test',
          emailVerified: true,
          displayName: 'User One',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      throw new AuthServiceError('INVALID_TOKEN', 'Invalid cookie.');
    },
    async revokeUserSessions() {},
  };
}

let entitlementRepo: MemoryEntitlementRepository;
let auditRepo: MemoryAuditRepository;
let accountRepo: MemoryAccountRepository;

beforeEach(() => {
  entitlementRepo = new MemoryEntitlementRepository();
  auditRepo = new MemoryAuditRepository();
  accountRepo = new MemoryAccountRepository();
  setEntitlementRepositoryForTesting(entitlementRepo);
  setAuditRepositoryForTesting(auditRepo);
  setAccountRepositoryForTesting(accountRepo);
});

afterEach(() => {
  setEntitlementRepositoryForTesting(null);
  setAuditRepositoryForTesting(null);
  setAccountRepositoryForTesting(null);
  setSessionServiceForTesting(null);
});

describe('Central EntitlementService.evaluateAccess() (ADR-0009)', () => {
  it('allows public_free read for any caller and denies unauthenticated protected actions', async () => {
    const publicRead = await EntitlementService.evaluateAccess({
      principalUserId: null,
      resourceType: 'resource',
      resourceId: 'res-public-1',
      action: 'read',
      resourceVisibility: 'public_free',
    });
    expect(publicRead).toEqual({
      allowed: true,
      reasonCode: 'GRANTED_PUBLIC_FREE',
    });

    const unauthAttempt = await EntitlementService.evaluateAccess({
      principalUserId: null,
      resourceType: 'test',
      resourceId: 'test-public-1',
      action: 'attempt',
      resourceVisibility: 'public_free',
    });
    expect(unauthAttempt).toEqual({
      allowed: false,
      reasonCode: 'DENIED_UNAUTHENTICATED',
    });

    const unauthPrivate = await EntitlementService.evaluateAccess({
      principalUserId: null,
      resourceType: 'resource',
      resourceId: 'res-private-1',
      action: 'read',
      resourceVisibility: 'private',
    });
    expect(unauthPrivate).toEqual({
      allowed: false,
      reasonCode: 'DENIED_UNAUTHENTICATED',
    });
  });

  it('allows owner access and denies non-owners without explicit grants', async () => {
    const ownerDecision = await EntitlementService.evaluateAccess({
      principalUserId: 'owner-1',
      resourceType: 'study_plan',
      resourceId: 'plan-own-1',
      action: 'read',
      resourceOwnerUserId: 'owner-1',
      resourceVisibility: 'private',
    });
    expect(ownerDecision).toEqual({
      allowed: true,
      reasonCode: 'GRANTED_OWNER',
    });

    const nonOwnerDecision = await EntitlementService.evaluateAccess({
      principalUserId: 'learner-2',
      resourceType: 'study_plan',
      resourceId: 'plan-own-1',
      action: 'read',
      resourceOwnerUserId: 'owner-1',
      resourceVisibility: 'private',
    });
    expect(nonOwnerDecision).toEqual({
      allowed: false,
      reasonCode: 'DENIED_NO_ENTITLEMENT',
    });
  });

  it('enforces strict non-transitivity across study plans, test series, resources, and tests', async () => {
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'study_plan',
      resourceId: 'plan-1',
      grantSource: 'purchase',
      grantedBy: 'commerce-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'grant-plan-1',
    });

    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test_series',
      resourceId: 'series-1',
      grantSource: 'bundle',
      grantedBy: 'commerce-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'grant-series-1',
    });

    // Plan and series themselves are accessible
    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'study_plan',
        resourceId: 'plan-1',
        action: 'read',
        resourceVisibility: 'public_paid',
      }),
    ).toMatchObject({ allowed: true, reasonCode: 'GRANTED_ENTITLEMENT' });

    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'test_series',
        resourceId: 'series-1',
        action: 'read',
        resourceVisibility: 'public_paid',
      }),
    ).toMatchObject({ allowed: true, reasonCode: 'GRANTED_ENTITLEMENT' });

    // Referenced resource, file, and test remain denied without explicit grants
    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'resource',
        resourceId: 'res-1',
        action: 'read',
        resourceVisibility: 'public_paid',
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_NO_ENTITLEMENT',
    });

    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'file',
        resourceId: 'file-1',
        action: 'download',
        resourceVisibility: 'private',
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_NO_ENTITLEMENT',
    });

    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'test',
        resourceId: 'test-1',
        action: 'attempt',
        resourceVisibility: 'public_paid',
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_NO_ENTITLEMENT',
    });
  });

  it('enforces active window, usage limit, expiry, revocation, suspension, tenant mismatch, and idempotency', async () => {
    const now = new Date('2026-11-28T12:00:00.000Z');

    // Idempotent grant deduplication
    const first = await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: 'test-active',
      grantSource: 'purchase',
      grantedBy: 'order-100',
      tenantId: null,
      status: 'active',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: '2026-12-31T00:00:00.000Z',
      usageLimit: 5,
      usageCount: 2,
      idempotencyKey: 'idem-test-active',
    });
    const duplicate = await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: 'test-active',
      grantSource: 'purchase',
      grantedBy: 'order-100',
      tenantId: null,
      status: 'active',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: '2026-12-31T00:00:00.000Z',
      usageLimit: 5,
      usageCount: 2,
      idempotencyKey: 'idem-test-active',
    });
    expect(duplicate.id).toBe(first.id);

    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'test',
        resourceId: 'test-active',
        action: 'attempt',
        now,
      }),
    ).toEqual({
      allowed: true,
      reasonCode: 'GRANTED_ENTITLEMENT',
      matchedEntitlementId: first.id,
      effectiveUntil: '2026-12-31T00:00:00.000Z',
      remainingUsage: 3,
    });

    // Revocation transitions decision to DENIED_REVOKED
    await EntitlementService.revokeEntitlementById(
      first.id,
      '2026-11-28T12:05:00.000Z',
    );
    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'test',
        resourceId: 'test-active',
        action: 'attempt',
        now,
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_REVOKED',
    });

    // Past endsAt -> DENIED_EXPIRED
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'resource',
      resourceId: 'res-expired',
      grantSource: 'subscription',
      grantedBy: 'sub-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-10-01T00:00:00.000Z',
      endsAt: '2026-11-20T00:00:00.000Z',
      usageLimit: null,
      idempotencyKey: 'idem-expired',
    });
    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'resource',
        resourceId: 'res-expired',
        action: 'read',
        now,
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_EXPIRED',
    });

    // Suspended -> DENIED_SUSPENDED
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'course',
      resourceId: 'course-susp',
      grantSource: 'institution_enrolment',
      grantedBy: 'admin-1',
      tenantId: 'inst-1',
      status: 'suspended',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'idem-suspended',
    });
    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'course',
        resourceId: 'course-susp',
        action: 'read',
        tenantId: 'inst-1',
        now,
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_SUSPENDED',
    });

    // Usage limit reached -> DENIED_USAGE_LIMIT_REACHED
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'test',
      resourceId: 'test-exhausted',
      grantSource: 'complimentary_promo',
      grantedBy: 'promo-1',
      tenantId: null,
      status: 'active',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: 3,
      usageCount: 3,
      idempotencyKey: 'idem-limit',
    });
    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'test',
        resourceId: 'test-exhausted',
        action: 'attempt',
        now,
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_USAGE_LIMIT_REACHED',
    });

    // Tenant mismatch -> DENIED_TENANT_MISMATCH
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-1',
      resourceType: 'syllabus',
      resourceId: 'syl-tenant',
      grantSource: 'institution_enrolment',
      grantedBy: 'admin-1',
      tenantId: 'inst-alpha',
      status: 'active',
      startsAt: '2026-11-01T00:00:00.000Z',
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'idem-tenant',
    });
    expect(
      await EntitlementService.evaluateAccess({
        principalUserId: 'learner-1',
        resourceType: 'syllabus',
        resourceId: 'syl-tenant',
        action: 'read',
        tenantId: 'inst-beta',
        resourceVisibility: 'institution_restricted',
        now,
      }),
    ).toEqual({
      allowed: false,
      reasonCode: 'DENIED_TENANT_MISMATCH',
    });
  });

  it('fails closed in FirestoreEntitlementRepository when unconfigured', async () => {
    const firestoreRepo = new FirestoreEntitlementRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.listGrantsForPrincipal('user-1', 'resource', 'res-1'),
    ).rejects.toBeInstanceOf(EntitlementRepositoryError);
    await expect(
      firestoreRepo.listGrantsForPrincipal('user-1', 'resource', 'res-1'),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });
  });
});

describe('Redacted Immutable AuditEventLogger (ADR-0010)', () => {
  it('redacts sensitive keys, handles nested objects and circular references, and bounds strings', () => {
    const circular: Record<string, unknown> = {
      email: 'nested@example.com',
      safe: 'visible',
    };
    circular.self = circular;

    const longString = 'x'.repeat(MAX_AUDIT_METADATA_STRING_LENGTH + 50);

    const redacted = redactAuditMetadata({
      email: 'learner@studybuddy.test',
      idToken: 'eyJhbGciOiJSUzI1NiJ9.secret',
      sessionCookie: '__session=supersecret',
      password: 'CorrectHorseBatteryStaple',
      authorization: 'Bearer abcdef',
      apiKey: 'AIzaFakeKey123456',
      answerText: 'Confidential student essay response',
      privateNote: 'My private reflection',
      phone: '+1-555-0100',
      privateKey: '-----BEGIN PRIVATE KEY-----',
      rawBody: '{"secret":"payload"}',
      ssn: '123-45-6789',
      creditCard: '4111-1111-1111-1111',
      nestedObject: circular,
      longSafeNote: longString,
      safeCount: 42,
      safeFlag: true,
    });

    for (const sensitiveKey of [
      'email',
      'idToken',
      'sessionCookie',
      'password',
      'authorization',
      'apiKey',
      'answerText',
      'privateNote',
      'phone',
      'privateKey',
      'rawBody',
      'ssn',
      'creditCard',
    ]) {
      expect(redacted[sensitiveKey]).toBe(REDACTED_AUDIT_VALUE);
    }

    expect(typeof redacted.nestedObject).toBe('string');
    expect(String(redacted.nestedObject)).toContain(REDACTED_AUDIT_VALUE);
    expect(String(redacted.nestedObject)).toContain('[Circular]');
    expect(String(redacted.nestedObject)).not.toContain('nested@example.com');

    expect(typeof redacted.longSafeNote).toBe('string');
    expect(String(redacted.longSafeNote).length).toBeLessThanOrEqual(
      MAX_AUDIT_METADATA_STRING_LENGTH,
    );
    expect(redacted.safeCount).toBe(42);
    expect(redacted.safeFlag).toBe(true);
  });

  it('appends immutable schemaVersion: 1 events with no update or delete methods', async () => {
    expect('update' in auditRepo).toBe(false);
    expect('delete' in auditRepo).toBe(false);

    const firestoreRepo = new FirestoreAuditRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    expect('update' in firestoreRepo).toBe(false);
    expect('delete' in firestoreRepo).toBe(false);
    await expect(firestoreRepo.listRecent(10)).rejects.toBeInstanceOf(
      AuditRepositoryError,
    );
    await expect(firestoreRepo.listRecent(10)).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    const recorded = await AuditEventLogger.logEvent({
      eventType: 'entitlement.evaluated.denied',
      actorUserId: 'learner-1',
      actorRoleContext: 'independent_learner',
      tenantId: null,
      targetResourceType: 'resource',
      targetResourceId: 'res-paid-1',
      outcome: 'denied',
      reasonCode: 'DENIED_NO_ENTITLEMENT',
      requestId: 'req-123',
      metadata: {
        email: 'leak@example.com',
        token: 'secret-token',
        action: 'read',
      },
    });

    expect(recorded.schemaVersion).toBe(1);
    expect(Date.parse(recorded.occurredAt)).not.toBeNaN();
    expect(recorded.metadata).toEqual({
      email: REDACTED_AUDIT_VALUE,
      token: REDACTED_AUDIT_VALUE,
      action: 'read',
    });

    const recent = await AuditEventLogger.listEvents(10);
    expect(recent).toHaveLength(1);
    expect(recent[0]?.id).toBe(recorded.id);
  });

  it('emits redacted audit events from auth and account API route handlers without leaking PII or tokens', async () => {
    setSessionServiceForTesting(createSessionService(createMockSessionAdapter()));

    // 1. Auth session creation
    const loginRes = await sessionPost(
      new Request('http://localhost:3000/api/auth/session', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          'x-request-id': 'req-login-1',
        },
        body: JSON.stringify({
          idToken: 'valid-id-token-0123456789012345',
          returnTo: '/app',
        }),
      }),
    );
    expect(loginRes.status).toBe(200);

    // 2. Profile PATCH
    const profileRes = await profilePatch(
      new Request('http://localhost:3000/api/account/profile', {
        method: 'PATCH',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          'x-request-id': 'req-profile-1',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          displayName: 'Private Display Name',
          timezone: 'Asia/Kolkata',
        }),
      }),
    );
    expect(profileRes.status).toBe(200);

    // 3. Theme PUT
    const ocean = getPresetById('ocean');
    const themeRes = await themePut(
      new Request('http://localhost:3000/api/account/preferences/theme', {
        method: 'PUT',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'Content-Type': 'application/json',
          'x-request-id': 'req-theme-1',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
        body: JSON.stringify({
          preference: {
            schemaVersion: 1,
            mode: 'dark',
            presetId: ocean.id,
            channels: ocean.channels,
            updatedAt: '2026-11-28T00:00:00.000Z',
          },
        }),
      }),
    );
    expect(themeRes.status).toBe(200);

    // 4. Auth logout
    const logoutRes = await logoutPost(
      new Request('http://localhost:3000/api/auth/logout', {
        method: 'POST',
        headers: {
          Origin: 'http://localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'x-request-id': 'req-logout-1',
          cookie: `${SESSION_COOKIE_NAME}=cookie-user-1`,
        },
      }),
    );
    expect(logoutRes.status).toBe(200);

    const events = await AuditEventLogger.listEvents(10);
    expect(events.map((e) => e.eventType)).toEqual([
      'auth.session.logout',
      'account.theme.updated',
      'account.profile.updated',
      'auth.session.created',
    ]);

    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain('user1@studybuddy.test');
    expect(serialized).not.toContain('valid-id-token-0123456789012345');
    expect(serialized).not.toContain('cookie-user-1');
    expect(serialized).not.toContain('Private Display Name');
  });
});
