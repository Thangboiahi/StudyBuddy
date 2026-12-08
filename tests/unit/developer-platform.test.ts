import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GET as v1AnalyticsGet } from '@/app/api/v1/analytics/route';
import { POST as v1OAuthTokenPost } from '@/app/api/v1/oauth/token/route';
import { GET as v1OpenApiGet } from '@/app/api/v1/openapi/route';
import { GET as v1ResultsGet } from '@/app/api/v1/results/route';
import {
  GET as v1StudyPlansGet,
  POST as v1StudyPlansPost,
} from '@/app/api/v1/study-plans/route';
import { GET as v1SyllabusesGet } from '@/app/api/v1/syllabuses/route';
import {
  GET as v1TestAttemptsGet,
  POST as v1TestAttemptsPost,
} from '@/app/api/v1/test-attempts/route';
import {
  GET as v1TestsGet,
  POST as v1TestsPost,
} from '@/app/api/v1/tests/route';
import {
  GET as v1WebhooksGet,
  POST as v1WebhooksPost,
} from '@/app/api/v1/webhooks/route';
import {
  GET as workspaceDeveloperAppsGet,
  POST as workspaceDeveloperAppsPost,
} from '@/app/api/workspace/developers/apps/route';
import { ToastProvider } from '@/components/ui/Toast';
import { DeveloperPortalView } from '@/components/workspace/DeveloperPortalView';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { setAssessmentRepositoryForTesting } from '@/server/assessments/assessment-service';
import { MemoryAssessmentRepository } from '@/server/assessments/memory-assessment-repository';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import {
  computePkceS256Challenge,
  computeSha256Hex,
  createWebhookSignatureHeader,
  hashCanonicalJsonPayload,
  verifyPkceS256Challenge,
  verifyWebhookSignature,
} from '@/server/developer-platform/crypto-utils';
import {
  buildAndEnqueueSignedWebhookEvent,
  checkAndConsumeRateLimit,
  createOAuthAuthorizationCode,
  exchangeOAuthAuthorizationCode,
  executeIdempotentApiOperation,
  getDeveloperUsageSummary,
  issueClientCredentialsToken,
  issueDeveloperCredential,
  listDeveloperAppsForUser,
  recordDeveloperUsage,
  recordWebhookDeliveryAttempt,
  registerDeveloperApp,
  registerWebhookEndpoint,
  revokeAccessToken,
  revokeDeveloperCredential,
  rotateDeveloperCredential,
  setDeveloperRepositoryForTesting,
  updateDeveloperAppStatus,
  verifyBearerAccessToken,
  verifyWebhookSignatureHeader,
} from '@/server/developer-platform/developer-platform-service';
import { FirestoreDeveloperRepository } from '@/server/developer-platform/firestore-developer-repository';
import { MemoryDeveloperRepository } from '@/server/developer-platform/memory-developer-repository';
import { buildOpenApiV1Spec } from '@/server/developer-platform/openapi-v1';
import {
  DeveloperPlatformError,
  type DeveloperScope,
} from '@/server/developer-platform/types';
import {
  releaseEvaluationResult,
  setEvaluationRepositoryForTesting,
} from '@/server/evaluation/evaluation-service';
import { MemoryEvaluationRepository } from '@/server/evaluation/memory-evaluation-repository';
import { setAttemptRepositoryForTesting } from '@/server/exam-delivery/exam-delivery-service';
import { MemoryAttemptRepository } from '@/server/exam-delivery/memory-attempt-repository';
import { setAdaptivePlanningRepositoryForTesting } from '@/server/adaptive-planning/adaptive-planning-service';
import { MemoryAdaptivePlanningRepository } from '@/server/adaptive-planning/memory-adaptive-repository';
import { setEntitlementRepositoryForTesting } from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  createInstitutionWorkspace,
  manageInstitutionMembership,
  setInstitutionRepositoryForTesting,
} from '@/server/institutions/institution-service';
import { MemoryInstitutionRepository } from '@/server/institutions/memory-institution-repository';
import { setLearningLoopRepositoryForTesting } from '@/server/learning-loop/learning-loop-service';
import { MemoryLearningLoopRepository } from '@/server/learning-loop/memory-learning-loop-repository';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import {
  createPersonalPlanInstance,
  setPlannerRepositoryForTesting,
} from '@/server/learning-planner/planner-service';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import {
  createQuestionBank,
  createQuestionEntry,
  setQuestionBankRepositoryForTesting,
} from '@/server/question-bank/question-bank-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';
import { MemorySyllabusResourceRepository } from '@/server/syllabus-resources/memory-syllabus-resource-repository';
import { setSyllabusResourceRepositoryForTesting } from '@/server/syllabus-resources/syllabus-resource-service';
import {
  StudyBuddyClient,
  StudyBuddySdkError,
  verifyStudyBuddyWebhookSignature,
} from '../../sdk/typescript/study-buddy-sdk';

describe('Phase 16 — Developer Platform & Public REST API Core Contracts (P16-01)', () => {
  let developerRepo: MemoryDeveloperRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    developerRepo = new MemoryDeveloperRepository();
    institutionRepo = new MemoryInstitutionRepository();
    auditRepo = new MemoryAuditRepository();

    setDeveloperRepositoryForTesting(developerRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setDeveloperRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('registers developer apps, enforces tenant-scoped institution_admin verification, and rejects unknown or wildcard/admin scopes', async () => {
    const { institution } = await createInstitutionWorkspace(
      {
        createdByUserId: 'user-inst-admin-1',
        name: 'Apex Science Academy',
        slug: 'apex-science-academy',
        description: 'Official institution workspace',
      },
      institutionRepo,
      new Date('2026-12-02T10:00:00.000Z'),
    );

    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'user-inst-admin-1',
        targetUserId: 'user-teacher-1',
        roles: ['teacher'],
        status: 'active',
      },
      institutionRepo,
      new Date('2026-12-02T10:01:00.000Z'),
    );

    // Non-admin member cannot bind a developer app to the institution
    await expect(
      registerDeveloperApp({
        ownerUserId: 'user-teacher-1',
        tenantId: institution.id,
        name: 'Teacher Unauthorized App',
        description: 'Attempt by teacher to create tenant app',
        environment: 'sandbox',
        tier: 'developer_free',
        allowedScopes: ['syllabuses:read', 'tests:read'],
        redirectUris: ['http://localhost:4000/oauth/callback'],
        now: new Date('2026-12-02T10:02:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });

    // Active institution_admin succeeds
    const app = await registerDeveloperApp({
      ownerUserId: 'user-inst-admin-1',
      tenantId: institution.id,
      name: 'Apex LMS Connector',
      description: 'Official LMS integration for Apex Science Academy',
      environment: 'production',
      tier: 'institution',
      allowedScopes: [
        'syllabuses:read',
        'tests:read',
        'attempts:create',
        'assignments:read',
        'webhooks:manage',
      ],
      redirectUris: ['https://lms.apex.edu/oauth/callback'],
      now: new Date('2026-12-02T10:03:00.000Z'),
    });

    expect(app.tenantId).toBe(institution.id);
    expect(app.rateLimitPerMinute).toBe(600);
    expect(app.status).toBe('active');

    const appsForAdmin = await listDeveloperAppsForUser(
      'user-inst-admin-1',
      institution.id,
    );
    expect(appsForAdmin).toHaveLength(1);
    expect(appsForAdmin[0]?.id).toBe(app.id);

    // Reject unknown / wildcard / platform-admin scopes with INVALID_SCOPE
    await expect(
      registerDeveloperApp({
        ownerUserId: 'user-dev-1',
        name: 'Rogue Admin App',
        description: 'Tries to request platform admin scope',
        environment: 'sandbox',
        allowedScopes: ['tests:read', 'admin:*' as unknown as DeveloperScope],
        redirectUris: ['http://localhost:3000/callback'],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_SCOPE',
    });

    await expect(
      registerDeveloperApp({
        ownerUserId: 'user-dev-1',
        name: 'Rogue SuperAdmin App',
        description: 'Tries to request super_admin scope',
        environment: 'sandbox',
        allowedScopes: ['super_admin:write' as unknown as DeveloperScope],
        redirectUris: ['http://localhost:3000/callback'],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_SCOPE',
    });
  });

  it('issues hashed credentials (one-time plaintext return), supports rotation and revocation, and blocks revoked/suspended principals immediately', async () => {
    const app = await registerDeveloperApp({
      ownerUserId: 'user-dev-1',
      name: 'Study Companion CLI',
      description: 'Personal developer tool',
      environment: 'sandbox',
      tier: 'developer_pro',
      allowedScopes: [
        'syllabuses:read',
        'tests:read',
        'results:read',
        'analytics:read',
      ],
      redirectUris: ['http://localhost:8080/callback'],
      now: new Date('2026-12-02T11:00:00.000Z'),
    });

    const issued = await issueDeveloperCredential({
      actorUserId: 'user-dev-1',
      appId: app.id,
      scopes: ['syllabuses:read', 'tests:read'],
      now: new Date('2026-12-02T11:01:00.000Z'),
    });

    expect(issued.clientSecretOnce).toMatch(/^sb_test_sk_[0-9a-f]{48}$/);
    expect(issued.credential.secretHash).toHaveLength(64);
    expect(issued.credential.secretHash).not.toBe(issued.clientSecretOnce);
    expect(issued.credential.secretHash).toBe(
      computeSha256Hex(issued.clientSecretOnce),
    );
    expect(issued.credential.keyPrefix).toBe(
      issued.clientSecretOnce.slice(0, 16),
    );

    // Stored record in repository never contains raw secret
    const storedCred = await developerRepo.getCredentialById(
      issued.credential.id,
    );
    expect(storedCred).not.toBeNull();
    expect(JSON.stringify(storedCred)).not.toContain(issued.clientSecretOnce);

    // Mint client_credentials token using the valid secret
    const minted1 = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: issued.credential.id,
      clientSecret: issued.clientSecretOnce,
      scopes: ['syllabuses:read'],
      tokenTtlSeconds: 1800,
      now: new Date('2026-12-02T11:02:00.000Z'),
    });

    expect(minted1.accessTokenOnce).toMatch(/^sb_test_at_[0-9a-f]{48}$/);
    expect(minted1.tokenRecord.tokenHash).toBe(
      computeSha256Hex(minted1.accessTokenOnce),
    );

    const verifiedPrincipal = await verifyBearerAccessToken(
      minted1.accessTokenOnce,
      ['syllabuses:read'],
      new Date('2026-12-02T11:05:00.000Z'),
    );
    expect(verifiedPrincipal.appId).toBe(app.id);
    expect(verifiedPrincipal.tokenId).toBe(minted1.tokenRecord.id);
    expect(verifiedPrincipal.scopes).toEqual(['syllabuses:read']);

    // Rotate credential -> old credential becomes 'rotated' and cannot mint new tokens
    const rotated = await rotateDeveloperCredential({
      actorUserId: 'user-dev-1',
      credentialId: issued.credential.id,
      now: new Date('2026-12-02T11:10:00.000Z'),
    });

    const previousCred = await developerRepo.getCredentialById(
      issued.credential.id,
    );
    expect(previousCred?.status).toBe('rotated');
    expect(rotated.credential.rotatedFromCredentialId).toBe(
      issued.credential.id,
    );
    expect(rotated.clientSecretOnce).not.toBe(issued.clientSecretOnce);

    // Old credential cannot mint new tokens
    await expect(
      issueClientCredentialsToken({
        appId: app.id,
        credentialId: issued.credential.id,
        clientSecret: issued.clientSecretOnce,
        now: new Date('2026-12-02T11:11:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'TOKEN_REVOKED',
    });

    // Mint token with rotated credential
    const minted2 = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: rotated.credential.id,
      clientSecret: rotated.clientSecretOnce,
      scopes: ['syllabuses:read', 'tests:read'],
      now: new Date('2026-12-02T11:12:00.000Z'),
    });

    // Suspending the app revokes active tokens and blocks access
    await updateDeveloperAppStatus({
      actorUserId: 'user-dev-1',
      appId: app.id,
      status: 'suspended',
      now: new Date('2026-12-02T11:15:00.000Z'),
    });

    await expect(
      verifyBearerAccessToken({
        rawToken: minted2.accessTokenOnce,
        requiredScopes: ['syllabuses:read'],
        now: new Date('2026-12-02T11:16:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'TOKEN_REVOKED',
    });

    // Re-activate app, mint fresh token, then test APP_SUSPENDED & explicit token revocation
    await updateDeveloperAppStatus({
      actorUserId: 'user-dev-1',
      appId: app.id,
      status: 'active',
      now: new Date('2026-12-02T11:17:00.000Z'),
    });

    const minted3 = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: rotated.credential.id,
      clientSecret: rotated.clientSecretOnce,
      scopes: ['syllabuses:read'],
      now: new Date('2026-12-02T11:17:30.000Z'),
    });

    const revokedToken = await revokeAccessToken({
      actorUserId: 'user-dev-1',
      tokenId: minted3.tokenRecord.id,
      now: new Date('2026-12-02T11:18:00.000Z'),
    });
    expect(revokedToken.status).toBe('revoked');

    await expect(
      verifyBearerAccessToken(
        minted3.accessTokenOnce,
        ['syllabuses:read'],
        new Date('2026-12-02T11:19:00.000Z'),
      ),
    ).rejects.toMatchObject({
      code: 'TOKEN_REVOKED',
    });

    const revokedCred = await revokeDeveloperCredential({
      actorUserId: 'user-dev-1',
      credentialId: rotated.credential.id,
      now: new Date('2026-12-02T11:20:00.000Z'),
    });
    expect(revokedCred.status).toBe('revoked');
  });

  it('enforces OAuth 2.0 Authorization Code + PKCE (S256), redirect URI exact match, single-use replay rejection, TTL expiry, and scope checks', async () => {
    const app = await registerDeveloperApp({
      ownerUserId: 'user-owner-1',
      name: 'Flashcard Sync Partner',
      description: 'OAuth 2.0 third-party integration',
      environment: 'production',
      tier: 'developer_pro',
      allowedScopes: [
        'syllabuses:read',
        'study-plans:read',
        'study-plans:create',
        'study-plans:update',
      ],
      redirectUris: ['https://partner.example.com/oauth/callback'],
      now: new Date('2026-12-02T12:00:00.000Z'),
    });

    const { credential, clientSecretOnce } = await issueDeveloperCredential({
      actorUserId: 'user-owner-1',
      appId: app.id,
      scopes: ['syllabuses:read', 'study-plans:read', 'study-plans:create'],
      now: new Date('2026-12-02T12:01:00.000Z'),
    });

    const codeVerifier =
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk-studybuddy-pkce-verifier';
    const codeChallenge = computePkceS256Challenge(codeVerifier);
    expect(verifyPkceS256Challenge(codeVerifier, codeChallenge)).toBe(true);

    // Unregistered redirectUri must fail with VALIDATION_ERROR
    await expect(
      createOAuthAuthorizationCode({
        userId: 'user-learner-42',
        appId: app.id,
        redirectUri: 'https://evil.example.com/oauth/callback',
        scopes: ['syllabuses:read', 'study-plans:read'],
        codeChallenge,
        codeChallengeMethod: 'S256',
        now: new Date('2026-12-02T12:02:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    const { authorization, authorizationCodeOnce } =
      await createOAuthAuthorizationCode({
        userId: 'user-learner-42',
        appId: app.id,
        redirectUri: 'https://partner.example.com/oauth/callback',
        scopes: ['syllabuses:read', 'study-plans:read'],
        codeChallenge,
        codeChallengeMethod: 'S256',
        ttlSeconds: 300,
        now: new Date('2026-12-02T12:02:00.000Z'),
      });

    expect(authorization.codeHash).toBe(
      computeSha256Hex(authorizationCodeOnce),
    );
    expect(authorization.userId).toBe('user-learner-42');

    // Wrong PKCE verifier fails with INVALID_PKCE
    await expect(
      exchangeOAuthAuthorizationCode({
        appId: app.id,
        credentialId: credential.id,
        clientSecret: clientSecretOnce,
        authorizationCode: authorizationCodeOnce,
        redirectUri: 'https://partner.example.com/oauth/callback',
        codeVerifier:
          'wrong-verifier-that-is-at-least-43-characters-long-for-pkce-check',
        now: new Date('2026-12-02T12:03:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_PKCE',
    });

    // Wrong redirectUri on exchange fails with VALIDATION_ERROR
    await expect(
      exchangeOAuthAuthorizationCode({
        appId: app.id,
        credentialId: credential.id,
        clientSecret: clientSecretOnce,
        authorizationCode: authorizationCodeOnce,
        redirectUri: 'https://partner.example.com/other-callback',
        codeVerifier,
        now: new Date('2026-12-02T12:03:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    // Valid PKCE exchange mints short-lived user-bound access token (<= 3600s)
    const exchanged = await exchangeOAuthAuthorizationCode({
      appId: app.id,
      credentialId: credential.id,
      clientSecret: clientSecretOnce,
      authorizationCode: authorizationCodeOnce,
      redirectUri: 'https://partner.example.com/oauth/callback',
      codeVerifier,
      tokenTtlSeconds: 3600,
      now: new Date('2026-12-02T12:03:00.000Z'),
    });

    expect(exchanged.tokenRecord.grantType).toBe('authorization_code');
    expect(exchanged.tokenRecord.subjectUserId).toBe('user-learner-42');
    expect(exchanged.tokenRecord.scopes).toEqual([
      'syllabuses:read',
      'study-plans:read',
    ]);

    // Single-use replay of the same authorization code fails with CODE_ALREADY_USED
    await expect(
      exchangeOAuthAuthorizationCode({
        appId: app.id,
        credentialId: credential.id,
        clientSecret: clientSecretOnce,
        authorizationCode: authorizationCodeOnce,
        redirectUri: 'https://partner.example.com/oauth/callback',
        codeVerifier,
        now: new Date('2026-12-02T12:03:10.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'CODE_ALREADY_USED',
    });

    // Verify required scopes on the issued bearer token
    const principal = await verifyBearerAccessToken(
      exchanged.accessTokenOnce,
      ['syllabuses:read', 'study-plans:read'],
      new Date('2026-12-02T12:15:00.000Z'),
    );
    expect(principal.subjectUserId).toBe('user-learner-42');

    // Requesting a scope not granted on the token fails with INSUFFICIENT_SCOPE
    await expect(
      verifyBearerAccessToken(
        exchanged.accessTokenOnce,
        ['study-plans:create'],
        new Date('2026-12-02T12:15:00.000Z'),
      ),
    ).rejects.toMatchObject({
      code: 'INSUFFICIENT_SCOPE',
    });

    // Token expires after TTL (12:03 + 3600s = 13:03)
    await expect(
      verifyBearerAccessToken(
        exchanged.accessTokenOnce,
        ['syllabuses:read'],
        new Date('2026-12-02T13:03:00.000Z'),
      ),
    ).rejects.toMatchObject({
      code: 'TOKEN_EXPIRED',
    });

    // Expired authorization code cannot be exchanged
    const expiredAuth = await createOAuthAuthorizationCode({
      userId: 'user-learner-42',
      appId: app.id,
      redirectUri: 'https://partner.example.com/oauth/callback',
      scopes: ['syllabuses:read'],
      codeChallenge,
      codeChallengeMethod: 'S256',
      ttlSeconds: 120,
      now: new Date('2026-12-02T14:00:00.000Z'),
    });

    await expect(
      exchangeOAuthAuthorizationCode({
        appId: app.id,
        credentialId: credential.id,
        clientSecret: clientSecretOnce,
        authorizationCode: expiredAuth.authorizationCodeOnce,
        redirectUri: 'https://partner.example.com/oauth/callback',
        codeVerifier,
        now: new Date('2026-12-02T14:05:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'CODE_EXPIRED',
    });
  });

  it('enforces per-app fixed-window rate limiting, idempotency replay & payload-conflict detection, and service-specific usage metering with quota caps', async () => {
    const app = await registerDeveloperApp({
      ownerUserId: 'user-dev-rate-1',
      name: 'Rate Limited App',
      description: 'Tests rate limit, idempotency, and usage quotas',
      environment: 'sandbox',
      tier: 'developer_free',
      allowedScopes: ['syllabuses:read', 'attempts:create', 'results:read'],
      redirectUris: ['http://localhost:5000/callback'],
      rateLimitPerMinute: 3,
      now: new Date('2026-12-02T15:00:00.000Z'),
    });

    // Rate limiting: 3 requests in the same minute succeed; 4th throws RATE_LIMIT_EXCEEDED
    const r1 = await checkAndConsumeRateLimit(
      app.id,
      new Date('2026-12-02T15:00:05.000Z'),
    );
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = await checkAndConsumeRateLimit(
      app.id,
      new Date('2026-12-02T15:00:20.000Z'),
    );
    expect(r2.remaining).toBe(1);

    const r3 = await checkAndConsumeRateLimit(
      app.id,
      new Date('2026-12-02T15:00:45.000Z'),
    );
    expect(r3.remaining).toBe(0);

    await expect(
      checkAndConsumeRateLimit(
        app.id,
        new Date('2026-12-02T15:00:55.000Z'),
      ),
    ).rejects.toMatchObject({
      code: 'RATE_LIMIT_EXCEEDED',
      details: expect.objectContaining({
        resetAt: '2026-12-02T15:01:00.000Z',
      }),
    });

    // Next minute window resets counter cleanly
    const rNextWindow = await checkAndConsumeRateLimit(
      app.id,
      new Date('2026-12-02T15:01:02.000Z'),
    );
    expect(rNextWindow.allowed).toBe(true);
    expect(rNextWindow.remaining).toBe(2);

    // Idempotency: identical key + payload returns cached response without re-running handler
    let handlerExecutions = 0;
    const payloadA = { testId: 'test-101', learnerId: 'user-1', score: 92 };

    const firstExec = await executeIdempotentApiOperation({
      appId: app.id,
      routeKey: 'POST /api/v1/attempts',
      idempotencyKey: 'idem-key-attempt-001',
      requestPayload: payloadA,
      now: new Date('2026-12-02T15:02:00.000Z'),
      execute: async () => {
        handlerExecutions += 1;
        return {
          statusCode: 201,
          body: { attemptId: 'att-9001', recordedScore: 92 },
        };
      },
    });

    expect(firstExec.replayed).toBe(false);
    expect(firstExec.statusCode).toBe(201);
    expect(handlerExecutions).toBe(1);

    const secondExec = await executeIdempotentApiOperation({
      appId: app.id,
      routeKey: 'POST /api/v1/attempts',
      idempotencyKey: 'idem-key-attempt-001',
      // Re-ordered keys produce identical canonical JSON hash
      requestPayload: { score: 92, learnerId: 'user-1', testId: 'test-101' },
      now: new Date('2026-12-02T15:02:05.000Z'),
      execute: async () => {
        handlerExecutions += 1;
        return {
          statusCode: 201,
          body: { attemptId: 'att-9999', recordedScore: 92 },
        };
      },
    });

    expect(secondExec.replayed).toBe(true);
    expect(secondExec.body).toEqual({
      attemptId: 'att-9001',
      recordedScore: 92,
    });
    expect(handlerExecutions).toBe(1);

    // Reusing the same idempotencyKey with a mutated payload throws IDEMPOTENCY_CONFLICT
    await expect(
      executeIdempotentApiOperation({
        appId: app.id,
        routeKey: 'POST /api/v1/attempts',
        idempotencyKey: 'idem-key-attempt-001',
        requestPayload: { testId: 'test-101', learnerId: 'user-1', score: 100 },
        now: new Date('2026-12-02T15:02:10.000Z'),
        execute: async () => ({
          statusCode: 201,
          body: { attemptId: 'att-tampered', recordedScore: 100 },
        }),
      }),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_CONFLICT',
    });

    // Service-specific usage metering: api_requests, completed_attempts, ai_evaluated_answers, webhook_deliveries, active_learners
    await recordDeveloperUsage({
      appId: app.id,
      unit: 'api_requests',
      quantity: 3,
      monthlyRequestQuotaOverride: 5,
      now: new Date('2026-12-02T15:05:00.000Z'),
    });
    await recordDeveloperUsage({
      appId: app.id,
      unit: 'completed_attempts',
      quantity: 2,
      now: new Date('2026-12-02T15:05:01.000Z'),
    });
    await recordDeveloperUsage({
      appId: app.id,
      unit: 'ai_evaluated_answers',
      quantity: 4,
      now: new Date('2026-12-02T15:05:02.000Z'),
    });
    await recordDeveloperUsage({
      appId: app.id,
      unit: 'active_learners',
      quantity: 5,
      now: new Date('2026-12-02T15:05:03.000Z'),
    });

    // Adding 2 more api_requests reaches the 5-request monthly quota
    const atCap = await recordDeveloperUsage({
      appId: app.id,
      unit: 'api_requests',
      quantity: 2,
      now: new Date('2026-12-02T15:06:00.000Z'),
    });
    expect(atCap.counts.api_requests).toBe(5);

    // 6th api_request exceeds monthlyRequestQuota (5) and throws QUOTA_EXCEEDED
    await expect(
      recordDeveloperUsage({
        appId: app.id,
        unit: 'api_requests',
        quantity: 1,
        now: new Date('2026-12-02T15:06:30.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'QUOTA_EXCEEDED',
    });

    const summary = await getDeveloperUsageSummary(app.id, '2026-12');
    expect(summary.counts).toEqual({
      api_requests: 5,
      completed_attempts: 2,
      ai_evaluated_answers: 4,
      webhook_deliveries: 0,
      active_learners: 5,
    });
    expect(summary.monthlyRequestQuota).toBe(5);
  });

  it('validates webhook URLs (HTTPS in production, blocks SSRF metadata IPs), signs webhook payloads with HMAC-SHA256 + timestamp replay window, and transitions retries to dead_letter', async () => {
    const prodApp = await registerDeveloperApp({
      ownerUserId: 'user-webhook-owner',
      name: 'Production Webhook App',
      description: 'Webhook delivery verification app',
      environment: 'production',
      tier: 'developer_pro',
      allowedScopes: ['webhooks:manage', 'attempts:read'],
      redirectUris: ['https://hooks.partner.org/oauth/callback'],
      now: new Date('2026-12-02T16:00:00.000Z'),
    });

    // Reject HTTP webhook URL in production
    await expect(
      registerWebhookEndpoint({
        actorUserId: 'user-webhook-owner',
        appId: prodApp.id,
        url: 'http://hooks.partner.org/studybuddy/events',
        subscribedEvents: ['test_attempt.submitted'],
        now: new Date('2026-12-02T16:01:00.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    // Reject private metadata IP (SSRF protection) even with https://
    await expect(
      registerWebhookEndpoint({
        actorUserId: 'user-webhook-owner',
        appId: prodApp.id,
        url: 'https://169.254.169.254/latest/meta-data',
        subscribedEvents: ['test_attempt.submitted'],
        now: new Date('2026-12-02T16:01:30.000Z'),
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });

    const { endpoint, signingSecretOnce } = await registerWebhookEndpoint({
      actorUserId: 'user-webhook-owner',
      appId: prodApp.id,
      url: 'https://hooks.partner.org/studybuddy/events',
      subscribedEvents: [
        'test_attempt.submitted',
        'institution.assignment.completed',
      ],
      now: new Date('2026-12-02T16:02:00.000Z'),
    });

    expect(signingSecretOnce).toMatch(/^sb_live_whsec_[0-9a-f]{48}$/);
    expect(endpoint.signingSecretHash).toBe(
      computeSha256Hex(signingSecretOnce),
    );

    const delivery = await buildAndEnqueueSignedWebhookEvent({
      appId: prodApp.id,
      endpointId: endpoint.id,
      eventName: 'test_attempt.submitted',
      data: {
        attemptId: 'att-501',
        testId: 'test-202',
        percentageScore: 88.5,
      },
      signingSecret: signingSecretOnce,
      maxAttempts: 3,
      now: new Date('2026-12-02T16:05:00.000Z'),
    });

    expect(delivery.schemaVersionPayload).toBe('1.0.0');
    expect(delivery.status).toBe('pending');
    expect(delivery.signatureHeader).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);

    // Verify valid signature within 300s tolerance window
    const validCheck = verifyWebhookSignatureHeader({
      signingSecret: signingSecretOnce,
      payloadJson: delivery.payloadJson,
      signatureHeader: delivery.signatureHeader,
      now: new Date('2026-12-02T16:07:00.000Z'),
      toleranceSeconds: 300,
    });
    expect(validCheck.valid).toBe(true);

    // Tampered payload fails with WEBHOOK_SIGNATURE_INVALID
    expect(() =>
      verifyWebhookSignatureHeader({
        signingSecret: signingSecretOnce,
        payloadJson: delivery.payloadJson.replace('88.5', '100'),
        signatureHeader: delivery.signatureHeader,
        now: new Date('2026-12-02T16:07:00.000Z'),
      }),
    ).toThrowError(DeveloperPlatformError);

    // Replay outside 300s tolerance window fails with WEBHOOK_SIGNATURE_INVALID
    expect(() =>
      verifyWebhookSignatureHeader({
        signingSecret: signingSecretOnce,
        payloadJson: delivery.payloadJson,
        signatureHeader: delivery.signatureHeader,
        now: new Date('2026-12-02T16:15:00.000Z'),
        toleranceSeconds: 300,
      }),
    ).toThrowError(DeveloperPlatformError);

    // Attempt 1 fails -> status transitions to 'retrying' with exponential backoff nextRetryAt
    const attempt1 = await recordWebhookDeliveryAttempt({
      deliveryId: delivery.id,
      succeeded: false,
      errorMessage: 'Bad Gateway from partner endpoint',
      now: new Date('2026-12-02T16:05:10.000Z'),
    });
    expect(attempt1.status).toBe('retrying');
    expect(attempt1.attemptCount).toBe(1);
    expect(attempt1.nextRetryAt).toBe('2026-12-02T16:06:10.000Z');

    // Attempt 2 fails -> status remains 'retrying' with 2-minute backoff
    const attempt2 = await recordWebhookDeliveryAttempt({
      deliveryId: delivery.id,
      succeeded: false,
      errorMessage: 'Service Unavailable',
      now: new Date('2026-12-02T16:06:10.000Z'),
    });
    expect(attempt2.status).toBe('retrying');
    expect(attempt2.attemptCount).toBe(2);
    expect(attempt2.nextRetryAt).toBe('2026-12-02T16:08:10.000Z');

    // Attempt 3 (maxAttempts = 3) fails -> transitions to 'dead_letter' with audit log
    const attempt3 = await recordWebhookDeliveryAttempt({
      deliveryId: delivery.id,
      succeeded: false,
      errorMessage: 'Gateway Timeout',
      now: new Date('2026-12-02T16:08:10.000Z'),
    });
    expect(attempt3.status).toBe('dead_letter');
    expect(attempt3.attemptCount).toBe(3);
    expect(attempt3.nextRetryAt).toBeNull();

    // Second webhook delivery succeeds on first attempt
    const delivery2 = await buildAndEnqueueSignedWebhookEvent({
      appId: prodApp.id,
      endpointId: endpoint.id,
      eventName: 'institution.assignment.completed',
      data: { assignmentId: 'asg-1', submissionId: 'sub-1' },
      signingSecret: signingSecretOnce,
      maxAttempts: 3,
      now: new Date('2026-12-02T16:09:00.000Z'),
    });

    const delivered = await recordWebhookDeliveryAttempt({
      deliveryId: delivery2.id,
      succeeded: true,
      now: new Date('2026-12-02T16:09:02.000Z'),
    });
    expect(delivered.status).toBe('delivered');
    expect(delivered.deliveredAt).toBe('2026-12-02T16:09:02.000Z');
  });

  it('fails closed in FirestoreDeveloperRepository when Firebase Admin credentials are unconfigured and redacts secrets from all audit logs', async () => {
    const firestoreRepo = new FirestoreDeveloperRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);

    await expect(
      firestoreRepo.getAppById('app-unconfigured'),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    await expect(
      firestoreRepo.incrementRateLimitWindow(
        'app-unconfigured',
        '2026-12-02T16:00',
      ),
    ).rejects.toMatchObject({
      code: 'PERSISTENCE_NOT_CONFIGURED',
    });

    // Verify crypto helpers and audit log redaction
    const canonical1 = hashCanonicalJsonPayload({
      b: 2,
      a: [1, { d: 4, c: 3 }],
    });
    const canonical2 = hashCanonicalJsonPayload({
      a: [1, { c: 3, d: 4 }],
      b: 2,
    });
    expect(canonical1).toBe(canonical2);

    const sigHeader = createWebhookSignatureHeader(
      'whsec_test_123',
      '{"hello":"world"}',
      1_700_000_000,
    );
    expect(
      verifyWebhookSignature({
        signingSecret: 'whsec_test_123',
        payloadJson: '{"hello":"world"}',
        signatureHeader: sigHeader,
        now: new Date(1_700_000_100 * 1000),
        toleranceSeconds: 300,
      }).valid,
    ).toBe(true);

    // Run a full app + credential + token lifecycle and verify audit records never contain raw secrets
    const app = await registerDeveloperApp({
      ownerUserId: 'user-audit-check',
      name: 'Audit Redaction App',
      description: 'Ensures audit events redact all secrets',
      environment: 'sandbox',
      allowedScopes: ['syllabuses:read'],
      redirectUris: ['http://localhost:3000/cb'],
      now: new Date('2026-12-02T17:00:00.000Z'),
    });

    const { credential, clientSecretOnce } = await issueDeveloperCredential({
      actorUserId: 'user-audit-check',
      appId: app.id,
      scopes: ['syllabuses:read'],
      now: new Date('2026-12-02T17:01:00.000Z'),
    });

    const { accessTokenOnce } = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: credential.id,
      clientSecret: clientSecretOnce,
      now: new Date('2026-12-02T17:02:00.000Z'),
    });

    const auditEvents = await auditRepo.listRecent(50);
    expect(auditEvents.length).toBeGreaterThanOrEqual(3);
    const serializedAudit = JSON.stringify(auditEvents);
    expect(serializedAudit).not.toContain(clientSecretOnce);
    expect(serializedAudit).not.toContain(accessTokenOnce);
  });
});

function createDeveloperSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-dev-1': {
      uid: 'dev-user-1',
      email: 'dev1@studybuddy.test',
      displayName: 'Developer One',
    },
    'cookie-dev-2': {
      uid: 'dev-user-2',
      email: 'dev2@studybuddy.test',
      displayName: 'Developer Two',
    },
  };

  return {
    providerName: 'mock-developer-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-dev-1';
    },
    async verifySessionCookie(sessionCookie) {
      const matched = users[sessionCookie];
      if (!matched) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: matched.uid,
        email: matched.email,
        emailVerified: true,
        displayName: matched.displayName,
        photoURL: null,
        authTime: nowSeconds,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions() {},
  };
}

function makeDeveloperAuthedHeaders(
  cookie: string,
  includeCsrf = false,
): Record<string, string> {
  const headers: Record<string, string> = {
    cookie: `${SESSION_COOKIE_NAME}=${cookie}`,
    'content-type': 'application/json',
  };
  if (includeCsrf) {
    headers.origin = 'http://localhost:3000';
    headers.host = 'localhost:3000';
    headers[CSRF_HEADER_NAME] = CSRF_HEADER_VALUE;
  }
  return headers;
}

describe('Phase 16 — Versioned /api/v1/* Public REST APIs, Portal APIs, OpenAPI 3.1, SDK & UI (P16-02)', () => {
  let developerRepo: MemoryDeveloperRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;
  let syllabusRepo: MemorySyllabusResourceRepository;
  let plannerRepo: MemoryPlannerRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let learningLoopRepo: MemoryLearningLoopRepository;
  let adaptivePlanningRepo: MemoryAdaptivePlanningRepository;
  let entitlementRepo: MemoryEntitlementRepository;

  beforeEach(() => {
    developerRepo = new MemoryDeveloperRepository();
    institutionRepo = new MemoryInstitutionRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();
    syllabusRepo = new MemorySyllabusResourceRepository();
    plannerRepo = new MemoryPlannerRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    learningLoopRepo = new MemoryLearningLoopRepository();
    adaptivePlanningRepo = new MemoryAdaptivePlanningRepository();
    entitlementRepo = new MemoryEntitlementRepository();

    setSessionServiceForTesting(
      createSessionService(createDeveloperSessionAdapter()),
    );
    setDeveloperRepositoryForTesting(developerRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setAuditRepositoryForTesting(auditRepo);
    setAccessRepositoryForTesting(accessRepo);
    setSyllabusResourceRepositoryForTesting(syllabusRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setLearningLoopRepositoryForTesting(learningLoopRepo);
    setAdaptivePlanningRepositoryForTesting(adaptivePlanningRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setDeveloperRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setAccessRepositoryForTesting(null);
    setSyllabusResourceRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setLearningLoopRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
  });

  it('serves the OpenAPI 3.1.0 specification at GET /api/v1/openapi matching docs/api/openapi-v1.json', async () => {
    const response = await v1OpenApiGet();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=300');
    const body = await response.json();
    expect(body.openapi).toBe('3.1.0');
    expect(body.info.title).toContain(
      'Study Buddy Developer Platform & Public REST API',
    );
    expect(body.components.securitySchemes.bearerAuth).toBeDefined();
    expect(body.components.securitySchemes.oauth2AuthCodePkce).toBeDefined();
    expect(body.components.securitySchemes.oauth2ClientCredentials).toBeDefined();
    expect(Object.keys(body.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/openapi',
        '/api/v1/oauth/token',
        '/api/v1/syllabuses',
        '/api/v1/study-plans',
        '/api/v1/tests',
        '/api/v1/test-attempts',
        '/api/v1/results',
        '/api/v1/analytics',
        '/api/v1/webhooks',
      ]),
    );

    const fileSpecRaw = fs.readFileSync(
      path.join(process.cwd(), 'docs/api/openapi-v1.json'),
      'utf-8',
    );
    const fileSpec = JSON.parse(fileSpecRaw);
    expect(fileSpec.openapi).toBe('3.1.0');
    expect(fileSpec.info.title).toBe(body.info.title);
    expect(Object.keys(fileSpec.paths)).toEqual(Object.keys(body.paths));
    expect(Object.keys(fileSpec.components.securitySchemes)).toEqual(
      Object.keys(body.components.securitySchemes),
    );
  });

  it('exchanges OAuth 2.0 client_credentials and authorization_code + PKCE S256 tokens at POST /api/v1/oauth/token', async () => {
    const app = await registerDeveloperApp({
      ownerUserId: 'dev-user-1',
      name: 'OAuth Token Exchange Partner',
      description: 'Tests /api/v1/oauth/token route',
      environment: 'sandbox',
      allowedScopes: ['syllabuses:read', 'study-plans:read', 'study-plans:create'],
      redirectUris: ['https://partner.example.com/oauth/callback'],
    });
    const { credential, clientSecretOnce } = await issueDeveloperCredential({
      actorUserId: 'dev-user-1',
      appId: app.id,
      scopes: ['syllabuses:read', 'study-plans:read', 'study-plans:create'],
    });

    // 1. client_credentials exchange (without explicit app_id -> resolved via client_id)
    const ccResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'client_credentials',
          client_id: credential.id,
          client_secret: clientSecretOnce,
          scope: ['syllabuses:read', 'study-plans:read'],
        }),
      }),
    );
    expect(ccResp.status).toBe(200);
    expect(ccResp.headers.get('cache-control')).toBe('no-store');
    const ccJson = await ccResp.json();
    expect(ccJson.token_type).toBe('Bearer');
    expect(ccJson.access_token).toMatch(/^sb_(test|live)_at_/);
    expect(ccJson.scope).toBe('syllabuses:read study-plans:read');

    // 2. Wrong client_secret -> 401
    const badSecretResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'client_credentials',
          client_id: credential.id,
          client_secret: 'sb_test_sk_invalid_secret_value_123456',
        }),
      }),
    );
    expect(badSecretResp.status).toBe(401);

    // 3. authorization_code + PKCE S256 exchange
    const codeVerifier = 'pkce_verifier_secret_token_for_p16_02_route_test_123456';
    const codeChallenge = computePkceS256Challenge(codeVerifier);
    const { authorizationCodeOnce } = await createOAuthAuthorizationCode({
      appId: app.id,
      userId: 'learner-oauth-1',
      redirectUri: 'https://partner.example.com/oauth/callback',
      scopes: ['syllabuses:read', 'study-plans:create'],
      codeChallenge,
      codeChallengeMethod: 'S256',
    });

    const authCodeResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          client_id: credential.id,
          code: authorizationCodeOnce,
          redirect_uri: 'https://partner.example.com/oauth/callback',
          code_verifier: codeVerifier,
        }),
      }),
    );
    expect(authCodeResp.status).toBe(200);
    const authCodeJson = await authCodeResp.json();
    expect(authCodeJson.token_type).toBe('Bearer');
    expect(authCodeJson.access_token).toMatch(/^sb_(test|live)_at_/);

    // 4. Replaying authorization code -> 401 CODE_ALREADY_USED
    const replayResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          client_id: credential.id,
          code: authorizationCodeOnce,
          redirect_uri: 'https://partner.example.com/oauth/callback',
          code_verifier: codeVerifier,
        }),
      }),
    );
    expect(replayResp.status).toBe(401);
  });

  it('enforces Bearer token auth, granular scope checks, per-app rate limits, and api_requests usage metering across /api/v1/*', async () => {
    // Missing Authorization header -> 401
    const unauthResp = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses'),
    );
    expect(unauthResp.status).toBe(401);
    expect(unauthResp.headers.get('cache-control')).toBe('no-store');

    const app = await registerDeveloperApp({
      ownerUserId: 'dev-user-1',
      name: 'Rate Limited Scoped App',
      description: 'Rate limit & scope test',
      environment: 'sandbox',
      allowedScopes: ['syllabuses:read'],
      redirectUris: ['https://partner.example.com/cb'],
      rateLimitPerMinute: 2,
    });
    const { credential, clientSecretOnce } = await issueDeveloperCredential({
      actorUserId: 'dev-user-1',
      appId: app.id,
      scopes: ['syllabuses:read'],
    });
    const { accessTokenOnce } = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: credential.id,
      clientSecret: clientSecretOnce,
    });

    // Token only has 'syllabuses:read' -> calling /api/v1/study-plans returns 403 INSUFFICIENT_SCOPE before consuming rate limit
    const insufficientScopeResp = await v1StudyPlansGet(
      new Request('http://localhost:3000/api/v1/study-plans', {
        headers: { authorization: `Bearer ${accessTokenOnce}` },
      }),
    );
    expect(insufficientScopeResp.status).toBe(403);
    const scopeErr = await insufficientScopeResp.json();
    expect(scopeErr.error.code).toBe('INSUFFICIENT_SCOPE');

    // Request 1 & 2 succeed within rateLimitPerMinute = 2
    const okResp1 = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: { authorization: `Bearer ${accessTokenOnce}` },
      }),
    );
    expect(okResp1.status).toBe(200);
    expect(okResp1.headers.get('x-ratelimit-remaining')).toBe('1');

    const okResp2 = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: { authorization: `Bearer ${accessTokenOnce}` },
      }),
    );
    expect(okResp2.status).toBe(200);
    expect(okResp2.headers.get('x-ratelimit-remaining')).toBe('0');

    // Request 3 in the same minute window exceeds limit -> 429 RATE_LIMIT_EXCEEDED with Retry-After
    const limitedResp = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: { authorization: `Bearer ${accessTokenOnce}` },
      }),
    );
    expect(limitedResp.status).toBe(429);
    expect(limitedResp.headers.get('retry-after')).not.toBeNull();
    const limitedBody = await limitedResp.json();
    expect(limitedBody.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });

  it('serves /api/v1/syllabuses, /api/v1/study-plans (with Idempotency-Key), /api/v1/tests, /api/v1/test-attempts, /api/v1/results (zero pre-release leakage), /api/v1/analytics, and /api/v1/webhooks', async () => {
    const allScopes: DeveloperScope[] = [
      'syllabuses:read',
      'study-plans:read',
      'study-plans:create',
      'tests:read',
      'tests:create',
      'tests:publish',
      'attempts:read',
      'attempts:create',
      'results:read',
      'analytics:read',
      'webhooks:manage',
    ];
    const app = await registerDeveloperApp({
      ownerUserId: 'dev-user-1',
      name: 'Full Suite Partner Integration',
      description: 'End-to-end v1 REST test',
      environment: 'sandbox',
      allowedScopes: allScopes,
      redirectUris: ['https://partner.example.com/cb'],
      rateLimitPerMinute: 120,
    });
    const { credential, clientSecretOnce } = await issueDeveloperCredential({
      actorUserId: 'dev-user-1',
      appId: app.id,
      scopes: allScopes,
    });
    const { accessTokenOnce } = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: credential.id,
      clientSecret: clientSecretOnce,
    });
    const authHeaders = {
      authorization: `Bearer ${accessTokenOnce}`,
      'content-type': 'application/json',
    };

    // Seed a public syllabus so GET /api/v1/syllabuses returns at least 1 accessible syllabus
    await syllabusRepo.createSyllabus({
      title: 'University Calculus I',
      versionLabel: '2026.1',
      ownerUserId: 'dev-user-1',
      tenantId: null,
      workspaceScope: 'public',
      sourceKind: 'community',
      subjects: [],
    });

    // 1. GET /api/v1/syllabuses
    const sylResp = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: authHeaders,
      }),
    );
    expect(sylResp.status).toBe(200);
    const sylJson = await sylResp.json();
    expect(Array.isArray(sylJson.syllabuses)).toBe(true);
    expect(sylJson.count).toBeGreaterThanOrEqual(1);
    expect(
      sylJson.syllabuses.some(
        (s: { title?: string }) => s.title === 'University Calculus I',
      ),
    ).toBe(true);

    // 2. POST /api/v1/study-plans with Idempotency-Key replay & conflict check
    const planPayload = {
      mode: 'create_personal',
      title: 'API Created Linear Algebra Sprint',
      objective: 'Master eigenvalues and SVD in 14 days',
      startDate: '2026-12-03',
      endDate: '2026-12-17',
    };
    const planCreate1 = await v1StudyPlansPost(
      new Request('http://localhost:3000/api/v1/study-plans', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'idempotency-key': 'idem-study-plan-001',
        },
        body: JSON.stringify(planPayload),
      }),
    );
    expect(planCreate1.status).toBe(201);
    const planJson1 = await planCreate1.json();
    expect(planJson1.idempotentReplay).toBe(false);
    expect(planJson1.instance.title).toBe('API Created Linear Algebra Sprint');

    const planCreateReplay = await v1StudyPlansPost(
      new Request('http://localhost:3000/api/v1/study-plans', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'idempotency-key': 'idem-study-plan-001',
        },
        body: JSON.stringify(planPayload),
      }),
    );
    expect(planCreateReplay.status).toBe(201);
    const planJsonReplay = await planCreateReplay.json();
    expect(planJsonReplay.idempotentReplay).toBe(true);
    expect(planJsonReplay.instance.id).toBe(planJson1.instance.id);

    // Different payload with same Idempotency-Key -> 409 IDEMPOTENCY_CONFLICT
    const planConflict = await v1StudyPlansPost(
      new Request('http://localhost:3000/api/v1/study-plans', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'idempotency-key': 'idem-study-plan-001',
        },
        body: JSON.stringify({
          ...planPayload,
          title: 'Mutated Title Under Same Key',
        }),
      }),
    );
    expect(planConflict.status).toBe(409);

    // 3. Seed a question bank + question, create & publish a manual_release test via /api/v1/tests
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'dev-user-1',
      title: 'Developer API Assessment Bank',
      description: 'Questions for /api/v1/tests verification',
      subjectId: 'Computer Science',
    });
    const question = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'dev-user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Which HTTP status code indicates rate limiting?',
      subjectId: 'Computer Science',
      topicId: 'REST APIs',
      difficulty: 'easy',
      marks: 4,
      negativeMarks: 1,
      explanationRichText:
        'HTTP 429 Too Many Requests indicates rate limiting.',
      options: [
        {
          id: 'opt-400',
          label: 'A',
          text: '400 Bad Request',
          isCorrect: false,
        },
        {
          id: 'opt-429',
          label: 'B',
          text: '429 Too Many Requests',
          isCorrect: true,
        },
      ],
    });

    const createTestResp = await v1TestsPost(
      new Request('http://localhost:3000/api/v1/tests', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'idempotency-key': 'idem-test-create-001',
        },
        body: JSON.stringify({
          action: 'create_draft',
          title: 'REST Architecture Certification Exam',
          overallDurationMinutes: 30,
          preTestCountdownSeconds: 0,
          resultReleasePolicy: 'manual_after_review',
          visibility: 'public_discoverable',
          sections: [
            {
              title: 'Core HTTP Protocols',
              questionRefs: [{ bankId: bank.id, questionId: question.id }],
            },
          ],
        }),
      }),
    );
    expect(createTestResp.status).toBe(201);
    const createdTestJson = await createTestResp.json();
    const testId = createdTestJson.test.id as string;

    const publishTestResp = await v1TestsPost(
      new Request('http://localhost:3000/api/v1/tests', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'publish',
          testId,
        }),
      }),
    );
    expect(publishTestResp.status).toBe(201);
    const publishJson = await publishTestResp.json();
    const snapshotId = publishJson.snapshotId as string;
    // Preview never leaks isCorrect or explanation
    expect(JSON.stringify(publishJson.preview)).not.toContain('isCorrect');
    expect(JSON.stringify(publishJson.preview)).not.toContain(
      'HTTP 429 Too Many Requests indicates rate limiting.',
    );

    // GET /api/v1/tests?snapshotId=... also returns candidate-safe preview only
    const getSnapshotResp = await v1TestsGet(
      new Request(
        `http://localhost:3000/api/v1/tests?snapshotId=${encodeURIComponent(snapshotId)}`,
        { headers: authHeaders },
      ),
    );
    expect(getSnapshotResp.status).toBe(200);
    const getSnapshotJson = await getSnapshotResp.json();
    expect(JSON.stringify(getSnapshotJson.preview)).not.toContain('isCorrect');

    // 4. Start, save_answer, and submit an attempt via /api/v1/test-attempts
    const startAttemptResp = await v1TestAttemptsPost(
      new Request('http://localhost:3000/api/v1/test-attempts', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'start',
          publishedSnapshotId: snapshotId,
          mode: 'examination',
        }),
      }),
    );
    expect(startAttemptResp.status).toBe(201);
    const startAttemptJson = await startAttemptResp.json();
    const attemptId = startAttemptJson.attempt.id as string;
    const firstSection =
      startAttemptJson.attemptView.candidatePreview.sections[0];
    const sectionId = firstSection.id as string;
    const questionSnapshotId = firstSection.questions[0]
      .snapshotId as string;

    const saveAnsResp = await v1TestAttemptsPost(
      new Request('http://localhost:3000/api/v1/test-attempts', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'save_answer',
          attemptId,
          sectionId,
          questionSnapshotId,
          value: {
            selectedOptionIds: ['opt-429'],
          },
        }),
      }),
    );
    expect(saveAnsResp.status).toBe(200);

    const submitAttemptResp = await v1TestAttemptsPost(
      new Request('http://localhost:3000/api/v1/test-attempts', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'submit',
          attemptId,
          idempotencyKey: 'idem-submit-v1-001',
        }),
      }),
    );
    expect(submitAttemptResp.status).toBe(200);
    const submitAttemptJson = await submitAttemptResp.json();
    expect(submitAttemptJson.attempt.status).toBe('submitted');
    const evaluationId = submitAttemptJson.evaluationId as string;

    // GET /api/v1/test-attempts?attemptId=...
    const getAttemptResp = await v1TestAttemptsGet(
      new Request(
        `http://localhost:3000/api/v1/test-attempts?attemptId=${encodeURIComponent(attemptId)}`,
        { headers: authHeaders },
      ),
    );
    expect(getAttemptResp.status).toBe(200);

    // 5. GET /api/v1/results BEFORE release -> zero leakage of score, breakdown, or explanation
    const unreleasedResultResp = await v1ResultsGet(
      new Request(
        `http://localhost:3000/api/v1/results?attemptId=${encodeURIComponent(attemptId)}`,
        { headers: authHeaders },
      ),
    );
    expect(unreleasedResultResp.status).toBe(200);
    const unreleasedJson = await unreleasedResultResp.json();
    expect(unreleasedJson.result.releaseStatus).toBe('unreleased');
    expect(unreleasedJson.result.totalObtainedMarks).toBeUndefined();
    expect(unreleasedJson.result.releasedQuestions).toBeUndefined();
    expect(JSON.stringify(unreleasedJson.result)).not.toContain(
      'HTTP 429 Too Many Requests indicates rate limiting.',
    );

    // Now release the evaluation result and verify GET /api/v1/results returns full score & breakdown
    await releaseEvaluationResult({
      evaluationId,
      actor: 'dev-user-1',
    });

    const releasedResultResp = await v1ResultsGet(
      new Request(
        `http://localhost:3000/api/v1/results?attemptId=${encodeURIComponent(attemptId)}`,
        { headers: authHeaders },
      ),
    );
    expect(releasedResultResp.status).toBe(200);
    const releasedJson = await releasedResultResp.json();
    expect(releasedJson.result.releaseStatus).toBe('released');
    expect(releasedJson.result.totalObtainedMarks).toBe(4);
    expect(releasedJson.result.releasedQuestions).toHaveLength(1);

    // 6. GET /api/v1/analytics
    const analyticsResp = await v1AnalyticsGet(
      new Request('http://localhost:3000/api/v1/analytics', {
        headers: authHeaders,
      }),
    );
    expect(analyticsResp.status).toBe(200);
    const analyticsJson = await analyticsResp.json();
    expect(analyticsJson.analytics).toBeDefined();
    expect(analyticsJson.analytics.userId).toBe('dev-user-1');

    // 7. POST & GET /api/v1/webhooks
    const regWebhookResp = await v1WebhooksPost(
      new Request('http://localhost:3000/api/v1/webhooks', {
        method: 'POST',
        headers: {
          ...authHeaders,
          'idempotency-key': 'idem-webhook-reg-001',
        },
        body: JSON.stringify({
          action: 'register',
          url: 'https://partner.example.com/webhooks/study-buddy',
          subscribedEvents: ['test_attempt.submitted', 'test_result.published'],
        }),
      }),
    );
    expect(regWebhookResp.status).toBe(201);
    const regWebhookJson = await regWebhookResp.json();
    expect(regWebhookJson.signingSecretOnce).toMatch(/^sb_(test|live)_whsec_/);
    expect(regWebhookJson.endpoint.signingSecretHash).toBeUndefined();

    const listWebhooksResp = await v1WebhooksGet(
      new Request('http://localhost:3000/api/v1/webhooks', {
        headers: authHeaders,
      }),
    );
    expect(listWebhooksResp.status).toBe(200);
    const listWebhooksJson = await listWebhooksResp.json();
    expect(listWebhooksJson.endpoints).toHaveLength(1);
    expect(JSON.stringify(listWebhooksJson.endpoints)).not.toContain(
      'signingSecretHash',
    );
    expect(JSON.stringify(listWebhooksJson.endpoints)).not.toContain(
      regWebhookJson.signingSecretOnce,
    );

    // Test webhook dispatch via POST /api/v1/webhooks action: 'test'
    const testWebhookResp = await v1WebhooksPost(
      new Request('http://localhost:3000/api/v1/webhooks', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'test',
          endpointId: regWebhookJson.endpoint.id,
          eventName: 'test_attempt.submitted',
          data: { attemptId, score: 4 },
        }),
      }),
    );
    expect(testWebhookResp.status).toBe(201);
    const testWebhookJson = await testWebhookResp.json();
    expect(testWebhookJson.delivery.signatureHeader).toMatch(
      /^t=\d+,v1=[0-9a-f]{64}$/,
    );

    // Verify usage meters recorded both api_requests, completed_attempts, and webhook_deliveries
    const usageSummary = await getDeveloperUsageSummary(app.id);
    expect(usageSummary.counts.api_requests).toBeGreaterThanOrEqual(10);
    expect(usageSummary.counts.completed_attempts).toBe(1);
    expect(usageSummary.counts.webhook_deliveries).toBe(1);
  });

  it('protects /api/workspace/developers/apps with session auth, CSRF, fail-closed 503, and secret-hash omission', async () => {
    // 1. Unauthenticated -> 401
    const unauthGet = await workspaceDeveloperAppsGet(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps'),
    );
    expect(unauthGet.status).toBe(401);

    // 2. Missing CSRF on POST -> 403
    const missingCsrfPost = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', false),
        body: JSON.stringify({
          action: 'register_app',
          name: 'Blocked CSRF App',
          environment: 'sandbox',
          allowedScopes: ['syllabuses:read'],
        }),
      }),
    );
    expect(missingCsrfPost.status).toBe(403);

    // 3. Fail-closed 503 when FirestoreDeveloperRepository is unconfigured
    setDeveloperRepositoryForTesting(new FirestoreDeveloperRepository());
    const unconfiguredGet = await workspaceDeveloperAppsGet(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', false),
      }),
    );
    expect(unconfiguredGet.status).toBe(503);
    setDeveloperRepositoryForTesting(developerRepo);

    // 4. Register app, issue credential, rotate credential, authorize OAuth, register webhook, test webhook, and record delivery result
    const regAppResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'register_app',
          name: 'Portal Managed App',
          description: 'Created from /app/developers portal',
          environment: 'sandbox',
          allowedScopes: ['syllabuses:read', 'webhooks:manage'],
          redirectUris: ['http://localhost:3000/oauth/callback'],
          rateLimitPerMinute: 60,
        }),
      }),
    );
    expect(regAppResp.status).toBe(201);
    const regAppJson = await regAppResp.json();
    const appId = regAppJson.app.id as string;

    const issueCredResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'issue_credential',
          appId,
          scopes: ['syllabuses:read', 'webhooks:manage'],
        }),
      }),
    );
    expect(issueCredResp.status).toBe(201);
    const issueCredJson = await issueCredResp.json();
    expect(issueCredJson.clientSecretOnce).toMatch(/^sb_test_sk_/);
    expect(issueCredJson.credential.secretHash).toBeUndefined();
    const credentialId = issueCredJson.credential.id as string;

    const rotateCredResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'rotate_credential',
          credentialId,
        }),
      }),
    );
    expect(rotateCredResp.status).toBe(200);
    const rotateCredJson = await rotateCredResp.json();
    expect(rotateCredJson.clientSecretOnce).toMatch(/^sb_test_sk_/);

    const authOauthResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'authorize_oauth',
          appId,
          redirectUri: 'http://localhost:3000/oauth/callback',
          scopes: ['syllabuses:read'],
          codeChallenge: computePkceS256Challenge(
            'portal_pkce_verifier_string_with_43_plus_chars_12345',
          ),
          codeChallengeMethod: 'S256',
        }),
      }),
    );
    expect(authOauthResp.status).toBe(201);
    const authOauthJson = await authOauthResp.json();
    expect(authOauthJson.authorizationCodeOnce).toMatch(/^sb_test_ac_/);

    const regWhResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'register_webhook',
          appId,
          url: 'https://hooks.partner.example.com/events',
          subscribedEvents: ['study_plan.created'],
        }),
      }),
    );
    expect(regWhResp.status).toBe(201);
    const regWhJson = await regWhResp.json();
    expect(regWhJson.signingSecretOnce).toMatch(/^sb_test_whsec_/);
    const endpointId = regWhJson.endpoint.id as string;

    const testWhResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'test_webhook',
          appId,
          endpointId,
          eventName: 'study_plan.created',
        }),
      }),
    );
    expect(testWhResp.status).toBe(201);
    const testWhJson = await testWhResp.json();
    const deliveryId = testWhJson.delivery.id as string;

    const recordDeliveryResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'record_delivery_result',
          deliveryId,
          succeeded: true,
        }),
      }),
    );
    expect(recordDeliveryResp.status).toBe(200);
    const recordDeliveryJson = await recordDeliveryResp.json();
    expect(recordDeliveryJson.delivery.status).toBe('delivered');

    // GET /api/workspace/developers/apps returns sanitized credentials & webhooks without secretHash/signingSecretHash
    const getPortalResp = await workspaceDeveloperAppsGet(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', false),
      }),
    );
    expect(getPortalResp.status).toBe(200);
    const portalJson = await getPortalResp.json();
    expect(portalJson.apps).toHaveLength(1);
    expect(JSON.stringify(portalJson)).not.toContain('secretHash');
    expect(JSON.stringify(portalJson)).not.toContain('signingSecretHash');
  });

  it('exercises StudyBuddyClient TypeScript SDK and verifyStudyBuddyWebhookSignature helper', async () => {
    const calls: Array<{ url: string; method: string; headers: Record<string, string> }> = [];

    const mockFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';
      const headers = (init?.headers as Record<string, string>) ?? {};
      calls.push({ url, method, headers });

      if (url.endsWith('/api/v1/oauth/token')) {
        return new Response(
          JSON.stringify({
            access_token: 'sb_test_at_sdk_token_123',
            token_type: 'Bearer',
            expires_in: 3600,
            scope: 'syllabuses:read study-plans:create results:read',
            environment: 'sandbox',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (url.includes('/api/v1/syllabuses')) {
        return new Response(
          JSON.stringify({
            syllabuses: [{ id: 'syl_1', title: 'SDK Calculus' }],
            count: 1,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }

      if (url.endsWith('/api/v1/study-plans') && method === 'POST') {
        return new Response(
          JSON.stringify({
            instance: { id: 'plan_inst_1', title: 'SDK Plan' },
            idempotentReplay: false,
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        );
      }

      if (url.includes('/api/v1/results')) {
        return new Response(
          JSON.stringify({
            error: {
              code: 'NOT_FOUND',
              message: 'Attempt not found.',
            },
          }),
          { status: 404, headers: { 'content-type': 'application/json' } },
        );
      }

      return new Response('{}', { status: 200 });
    };

    const client = new StudyBuddyClient({
      baseUrl: 'https://studybuddy.example.com/',
      fetchImpl: mockFetch,
    });

    const tokenResp = await client.exchangeClientCredentials({
      clientId: 'dcred_1',
      clientSecret: 'sb_test_sk_secret',
    });
    expect(tokenResp.access_token).toBe('sb_test_at_sdk_token_123');

    const syllabuses = (await client.listSyllabuses({
      visibility: 'public_free',
    })) as { count: number };
    expect(syllabuses.count).toBe(1);
    expect(calls[1]?.headers.Authorization).toBe('Bearer sb_test_at_sdk_token_123');

    const createdPlan = (await client.createStudyPlan(
      {
        mode: 'create_personal',
        title: 'SDK Plan',
        objective: 'Test SDK idempotency header',
        startDate: '2026-12-03',
        endDate: '2026-12-10',
      },
      { idempotencyKey: 'sdk-idem-key-123' },
    )) as { instance: { id: string; title: string } };
    expect(createdPlan.instance).toEqual({ id: 'plan_inst_1', title: 'SDK Plan' });
    expect(calls[2]?.headers['Idempotency-Key']).toBe('sdk-idem-key-123');

    await expect(client.getResult('missing')).rejects.toThrowError(
      StudyBuddySdkError,
    );

    // Webhook HMAC-SHA256 verification helper
    const secret = 'sb_test_whsec_sdk_verification_secret_123';
    const payload = JSON.stringify({
      id: 'whevt_1',
      eventName: 'test_attempt.submitted',
      schemaVersion: '1.0.0',
    });
    const sigHeader = createWebhookSignatureHeader(secret, payload, 1_700_000_000);

    const verified = verifyStudyBuddyWebhookSignature({
      signingSecret: secret,
      payloadJson: payload,
      signatureHeader: sigHeader,
      nowUnixSeconds: 1_700_000_120,
      toleranceSeconds: 300,
    });
    expect(verified.valid).toBe(true);
    expect(verified.timestampSeconds).toBe(1_700_000_000);

    // Tampered payload fails
    expect(
      verifyStudyBuddyWebhookSignature({
        signingSecret: secret,
        payloadJson: payload.replace('whevt_1', 'whevt_tampered'),
        signatureHeader: sigHeader,
        nowUnixSeconds: 1_700_000_120,
      }).valid,
    ).toBe(false);

    // Expired timestamp fails
    expect(
      verifyStudyBuddyWebhookSignature({
        signingSecret: secret,
        payloadJson: payload,
        signatureHeader: sigHeader,
        nowUnixSeconds: 1_700_001_000,
        toleranceSeconds: 300,
      }).valid,
    ).toBe(false);
  });

  it('renders DeveloperPortalView via SSR across populated, empty, and unconfigured states with zero #hex color literals', () => {
    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(DeveloperPortalView, {
          userId: 'dev-user-1',
          persistenceConfigured: true,
          initialApps: [
            {
              id: 'dapp_1',
              schemaVersion: 1,
              ownerUserId: 'dev-user-1',
              tenantId: null,
              name: 'Campus LMS Bridge',
              description: 'Syncs syllabuses and study plans with LMS',
              environment: 'sandbox',
              tier: 'developer_free',
              status: 'active',
              allowedScopes: ['syllabuses:read', 'study-plans:read', 'webhooks:manage'],
              redirectUris: ['https://lms.example.edu/oauth/callback'],
              rateLimitPerMinute: 60,
              createdAt: '2026-12-02T15:00:00.000Z',
              updatedAt: '2026-12-02T15:00:00.000Z',
            },
          ],
          initialCredentialsByApp: {
            dapp_1: [
              {
                id: 'dcred_1',
                schemaVersion: 1,
                appId: 'dapp_1',
                ownerUserId: 'dev-user-1',
                tenantId: null,
                keyPrefix: 'sb_test_sk_abcd',
                scopes: ['syllabuses:read', 'study-plans:read'],
                status: 'active',
                createdAt: '2026-12-02T15:01:00.000Z',
                lastUsedAt: null,
                expiresAt: null,
                rotatedFromCredentialId: null,
                revokedAt: null,
              },
            ],
          },
          initialWebhooksByApp: {
            dapp_1: [
              {
                id: 'wh_1',
                schemaVersion: 1,
                appId: 'dapp_1',
                ownerUserId: 'dev-user-1',
                tenantId: null,
                url: 'https://lms.example.edu/webhooks/study-buddy',
                signingSecretLast4: '1234',
                subscribedEvents: ['test_attempt.submitted', 'test_result.published'],
                status: 'active',
                createdAt: '2026-12-02T15:02:00.000Z',
                updatedAt: '2026-12-02T15:02:00.000Z',
              },
            ],
          },
          initialDeliveriesByApp: {
            dapp_1: [],
          },
          initialUsageByApp: {
            dapp_1: {
              id: 'dapp_1_2026-12',
              schemaVersion: 1,
              appId: 'dapp_1',
              tenantId: null,
              periodKey: '2026-12',
              environment: 'sandbox',
              counts: {
                api_requests: 42,
                active_learners: 5,
                ai_evaluated_answers: 2,
                completed_attempts: 11,
                webhook_deliveries: 7,
              },
              monthlyRequestQuota: 10000,
              updatedAt: '2026-12-02T15:05:00.000Z',
            },
          },
        }),
      ),
    );

    expect(populatedHtml).toContain('Developer Platform &amp; Public REST API v1');
    expect(populatedHtml).toContain('Campus LMS Bridge');
    expect(populatedHtml).toContain('dcred_1');
    expect(populatedHtml).toContain('OAuth 2.0, API keys &amp; signed webhooks');
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(DeveloperPortalView, {
          userId: 'dev-user-1',
          persistenceConfigured: true,
          initialApps: [],
          initialCredentialsByApp: {},
          initialWebhooksByApp: {},
          initialDeliveriesByApp: {},
          initialUsageByApp: {},
        }),
      ),
    );
    expect(emptyHtml).toContain(
      'Register or select a developer application first',
    );
    expect(emptyHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const unconfiguredHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(DeveloperPortalView, {
          userId: 'dev-user-1',
          persistenceConfigured: false,
          initialApps: [],
          initialCredentialsByApp: {},
          initialWebhooksByApp: {},
          initialDeliveriesByApp: {},
          initialUsageByApp: {},
        }),
      ),
    );
    expect(unconfiguredHtml).toContain(
      'Developer Platform persistence is not configured in this environment',
    );
    expect(unconfiguredHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Phase 16 — Resilience, Security Matrix, Webhook Parity & SSR (P16-03)', () => {
  let developerRepo: MemoryDeveloperRepository;
  let institutionRepo: MemoryInstitutionRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;
  let syllabusRepo: MemorySyllabusResourceRepository;
  let plannerRepo: MemoryPlannerRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;
  let evaluationRepo: MemoryEvaluationRepository;
  let learningLoopRepo: MemoryLearningLoopRepository;
  let adaptivePlanningRepo: MemoryAdaptivePlanningRepository;
  let entitlementRepo: MemoryEntitlementRepository;

  beforeEach(() => {
    developerRepo = new MemoryDeveloperRepository();
    institutionRepo = new MemoryInstitutionRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();
    syllabusRepo = new MemorySyllabusResourceRepository();
    plannerRepo = new MemoryPlannerRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();
    evaluationRepo = new MemoryEvaluationRepository();
    learningLoopRepo = new MemoryLearningLoopRepository();
    adaptivePlanningRepo = new MemoryAdaptivePlanningRepository();
    entitlementRepo = new MemoryEntitlementRepository();

    setSessionServiceForTesting(
      createSessionService(createDeveloperSessionAdapter()),
    );
    setDeveloperRepositoryForTesting(developerRepo);
    setInstitutionRepositoryForTesting(institutionRepo);
    setAuditRepositoryForTesting(auditRepo);
    setAccessRepositoryForTesting(accessRepo);
    setSyllabusResourceRepositoryForTesting(syllabusRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setEvaluationRepositoryForTesting(evaluationRepo);
    setLearningLoopRepositoryForTesting(learningLoopRepo);
    setAdaptivePlanningRepositoryForTesting(adaptivePlanningRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setDeveloperRepositoryForTesting(null);
    setInstitutionRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setAccessRepositoryForTesting(null);
    setSyllabusResourceRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
    setEvaluationRepositoryForTesting(null);
    setLearningLoopRepositoryForTesting(null);
    setAdaptivePlanningRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
  });

  it('enforces OAuth 2.0 PKCE error paths, non-admin scope allowlist, Bearer token revocation/expiry, cross-user client_credentials isolation, and Cache-Control: no-store across /api/v1/*', async () => {
    const app = await registerDeveloperApp({
      ownerUserId: 'dev-user-1',
      name: 'Security Matrix Partner App',
      description: 'Tests OAuth 2.0 & /api/v1/* security matrix',
      environment: 'sandbox',
      allowedScopes: [
        'syllabuses:read',
        'study-plans:read',
        'tests:read',
        'attempts:read',
        'results:read',
        'analytics:read',
        'webhooks:manage',
      ],
      redirectUris: ['https://matrix.example.com/oauth/callback'],
      rateLimitPerMinute: 100,
    });
    const { credential, clientSecretOnce } = await issueDeveloperCredential({
      actorUserId: 'dev-user-1',
      appId: app.id,
      scopes: [
        'syllabuses:read',
        'study-plans:read',
        'tests:read',
        'attempts:read',
        'results:read',
        'analytics:read',
        'webhooks:manage',
      ],
    });

    // 1. Admin / wildcard scopes rejected at POST /api/v1/oauth/token
    for (const badScope of ['admin:*', '*', 'super_admin:read']) {
      const badScopeResp = await v1OAuthTokenPost(
        new Request('http://localhost:3000/api/v1/oauth/token', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            grant_type: 'client_credentials',
            client_id: credential.id,
            client_secret: clientSecretOnce,
            scope: badScope,
          }),
        }),
      );
      expect(badScopeResp.status).toBe(400);
      expect(badScopeResp.headers.get('cache-control')).toBe('no-store');
      const errJson = await badScopeResp.json();
      expect(errJson.error.code).toBe('INVALID_SCOPE');
    }

    // 2. Authorization code PKCE mismatches (redirect_uri & code_verifier) and replay
    const verifier =
      'pkce_verifier_resilience_test_with_sufficient_entropy_123456';
    const challenge = computePkceS256Challenge(verifier);
    const { authorizationCodeOnce } = await createOAuthAuthorizationCode({
      appId: app.id,
      userId: 'learner-user-9',
      redirectUri: 'https://matrix.example.com/oauth/callback',
      scopes: ['study-plans:read'],
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
    });

    const badRedirectResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          client_id: credential.id,
          code: authorizationCodeOnce,
          redirect_uri: 'https://evil.example.com/oauth/callback',
          code_verifier: verifier,
        }),
      }),
    );
    expect(badRedirectResp.status).toBe(400);
    expect(badRedirectResp.headers.get('cache-control')).toBe('no-store');
    expect((await badRedirectResp.json()).error.code).toBe('VALIDATION_ERROR');

    const badVerifierResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          client_id: credential.id,
          code: authorizationCodeOnce,
          redirect_uri: 'https://matrix.example.com/oauth/callback',
          code_verifier: 'wrong_verifier_with_more_than_16_characters_1234',
        }),
      }),
    );
    expect(badVerifierResp.status).toBe(400);
    expect(badVerifierResp.headers.get('cache-control')).toBe('no-store');
    expect((await badVerifierResp.json()).error.code).toBe('INVALID_PKCE');

    const okExchangeResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          client_id: credential.id,
          code: authorizationCodeOnce,
          redirect_uri: 'https://matrix.example.com/oauth/callback',
          code_verifier: verifier,
        }),
      }),
    );
    expect(okExchangeResp.status).toBe(200);
    const exchangedJson = await okExchangeResp.json();
    const limitedToken = exchangedJson.access_token as string;

    const replayCodeResp = await v1OAuthTokenPost(
      new Request('http://localhost:3000/api/v1/oauth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          client_id: credential.id,
          code: authorizationCodeOnce,
          redirect_uri: 'https://matrix.example.com/oauth/callback',
          code_verifier: verifier,
        }),
      }),
    );
    expect(replayCodeResp.status).toBe(401);
    expect((await replayCodeResp.json()).error.code).toBe('CODE_ALREADY_USED');

    // 3. Missing scope returns 403 INSUFFICIENT_SCOPE with no-store across protected /api/v1/* endpoints
    const scopeMatrixCalls: Array<() => Promise<Response>> = [
      () =>
        v1SyllabusesGet(
          new Request('http://localhost:3000/api/v1/syllabuses', {
            headers: { authorization: `Bearer ${limitedToken}` },
          }),
        ),
      () =>
        v1TestsGet(
          new Request('http://localhost:3000/api/v1/tests', {
            headers: { authorization: `Bearer ${limitedToken}` },
          }),
        ),
      () =>
        v1TestAttemptsGet(
          new Request('http://localhost:3000/api/v1/test-attempts', {
            headers: { authorization: `Bearer ${limitedToken}` },
          }),
        ),
      () =>
        v1ResultsGet(
          new Request('http://localhost:3000/api/v1/results?attemptId=att_1', {
            headers: { authorization: `Bearer ${limitedToken}` },
          }),
        ),
      () =>
        v1AnalyticsGet(
          new Request('http://localhost:3000/api/v1/analytics', {
            headers: { authorization: `Bearer ${limitedToken}` },
          }),
        ),
      () =>
        v1WebhooksGet(
          new Request('http://localhost:3000/api/v1/webhooks', {
            headers: { authorization: `Bearer ${limitedToken}` },
          }),
        ),
    ];

    for (const invoke of scopeMatrixCalls) {
      const resp = await invoke();
      expect(resp.status).toBe(403);
      expect(resp.headers.get('cache-control')).toBe('no-store');
      expect((await resp.json()).error.code).toBe('INSUFFICIENT_SCOPE');
    }

    // 4. Malformed, revoked, and expired Bearer tokens return 401
    const malformedResp = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: { authorization: 'Basic dXNlcjpwYXNz' },
      }),
    );
    expect(malformedResp.status).toBe(401);
    expect(malformedResp.headers.get('cache-control')).toBe('no-store');

    const ccIssued = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: credential.id,
      clientSecret: clientSecretOnce,
      scopes: [
        'syllabuses:read',
        'study-plans:read',
        'attempts:read',
        'results:read',
      ],
    });

    // Seed another learner's private plan, attempt & evaluation; client_credentials token (no subjectUserId) must fail closed 403
    const otherLearnerPlan = await createPersonalPlanInstance({
      ownerUserId: 'other-learner-private',
      title: 'Private Learner Study Plan',
      objective: 'Must never be read by another user client_credentials token',
      startDate: '2026-12-03',
      endDate: '2026-12-10',
      items: [],
      masteryPercent: 0,
    });
    const crossUserPlanResp = await v1StudyPlansGet(
      new Request(
        `http://localhost:3000/api/v1/study-plans?instanceId=${encodeURIComponent(otherLearnerPlan.id)}`,
        {
          headers: { authorization: `Bearer ${ccIssued.accessTokenOnce}` },
        },
      ),
    );
    expect(crossUserPlanResp.status).toBe(403);
    expect(crossUserPlanResp.headers.get('cache-control')).toBe('no-store');

    // Revoke token -> immediate 401 TOKEN_REVOKED
    await revokeAccessToken({
      actorUserId: 'dev-user-1',
      tokenId: ccIssued.tokenRecord.id,
    });
    const revokedTokenResp = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: { authorization: `Bearer ${ccIssued.accessTokenOnce}` },
      }),
    );
    expect(revokedTokenResp.status).toBe(401);
    expect(revokedTokenResp.headers.get('cache-control')).toBe('no-store');
    expect((await revokedTokenResp.json()).error.code).toBe('TOKEN_REVOKED');

    // Expired token -> 401 TOKEN_EXPIRED
    const expiredToken = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: credential.id,
      clientSecret: clientSecretOnce,
      scopes: ['syllabuses:read'],
      tokenTtlSeconds: 60,
      now: new Date(Date.now() - 120 * 1000),
    });
    const expiredTokenResp = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: { authorization: `Bearer ${expiredToken.accessTokenOnce}` },
      }),
    );
    expect(expiredTokenResp.status).toBe(401);
    expect((await expiredTokenResp.json()).error.code).toBe('TOKEN_EXPIRED');
  });

  it('enforces monthly QUOTA_EXCEEDED (429) with rate-limit headers and Idempotency-Key replay & conflict across /api/v1/tests and /api/v1/webhooks', async () => {
    const app = await registerDeveloperApp({
      ownerUserId: 'dev-user-1',
      name: 'Quota & Idempotency App',
      description: 'Tests monthly quota caps and Idempotency-Key routes',
      environment: 'sandbox',
      tier: 'developer_free',
      allowedScopes: ['syllabuses:read', 'tests:read', 'tests:create', 'webhooks:manage'],
      redirectUris: ['https://quota.example.com/cb'],
      rateLimitPerMinute: 120,
    });
    const { credential, clientSecretOnce } = await issueDeveloperCredential({
      actorUserId: 'dev-user-1',
      appId: app.id,
      scopes: ['syllabuses:read', 'tests:read', 'tests:create', 'webhooks:manage'],
    });
    const { accessTokenOnce } = await issueClientCredentialsToken({
      appId: app.id,
      credentialId: credential.id,
      clientSecret: clientSecretOnce,
    });
    const authHeaders = {
      authorization: `Bearer ${accessTokenOnce}`,
      'content-type': 'application/json',
    };

    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'dev-user-1',
      title: 'Quota Bank',
      description: 'Questions for /api/v1/tests idempotency test',
      subjectId: 'Physics',
    });
    const q = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'dev-user-1',
      questionType: 'true_false',
      stemRichText: 'Light travels faster in vacuum than glass.',
      subjectId: 'Physics',
      topicId: 'Optics',
      difficulty: 'easy',
      marks: 2,
      negativeMarks: 0,
      explanationRichText: 'Refractive index slows light in media.',
      options: [
        { id: 'opt-true', label: 'True', text: 'True', isCorrect: true },
        { id: 'opt-false', label: 'False', text: 'False', isCorrect: false },
      ],
    });

    // POST /api/v1/tests idempotency replay + 409 IDEMPOTENCY_CONFLICT
    const testPayload = {
      action: 'create_draft',
      title: 'Optics Idempotent Draft',
      overallDurationMinutes: 20,
      sections: [
        {
          title: 'Optics Section',
          questionRefs: [{ bankId: bank.id, questionId: q.id }],
        },
      ],
    };
    const testCreate1 = await v1TestsPost(
      new Request('http://localhost:3000/api/v1/tests', {
        method: 'POST',
        headers: { ...authHeaders, 'idempotency-key': 'idem-tests-1' },
        body: JSON.stringify(testPayload),
      }),
    );
    expect(testCreate1.status).toBe(201);
    const testJson1 = await testCreate1.json();
    expect(testJson1.idempotentReplay).toBe(false);

    const testCreateReplay = await v1TestsPost(
      new Request('http://localhost:3000/api/v1/tests', {
        method: 'POST',
        headers: { ...authHeaders, 'idempotency-key': 'idem-tests-1' },
        body: JSON.stringify(testPayload),
      }),
    );
    expect(testCreateReplay.status).toBe(201);
    const testJsonReplay = await testCreateReplay.json();
    expect(testJsonReplay.idempotentReplay).toBe(true);
    expect(testJsonReplay.test.id).toBe(testJson1.test.id);

    const testCreateConflict = await v1TestsPost(
      new Request('http://localhost:3000/api/v1/tests', {
        method: 'POST',
        headers: { ...authHeaders, 'idempotency-key': 'idem-tests-1' },
        body: JSON.stringify({ ...testPayload, title: 'Mutated Draft Title' }),
      }),
    );
    expect(testCreateConflict.status).toBe(409);
    expect((await testCreateConflict.json()).error.code).toBe(
      'IDEMPOTENCY_CONFLICT',
    );

    // POST /api/v1/webhooks idempotency replay + 409 IDEMPOTENCY_CONFLICT
    const whPayload = {
      action: 'register',
      url: 'https://hooks.quota.example.com/events',
      subscribedEvents: ['test.published'],
    };
    const whReg1 = await v1WebhooksPost(
      new Request('http://localhost:3000/api/v1/webhooks', {
        method: 'POST',
        headers: { ...authHeaders, 'idempotency-key': 'idem-wh-1' },
        body: JSON.stringify(whPayload),
      }),
    );
    expect(whReg1.status).toBe(201);
    const whJson1 = await whReg1.json();

    const whReplay = await v1WebhooksPost(
      new Request('http://localhost:3000/api/v1/webhooks', {
        method: 'POST',
        headers: { ...authHeaders, 'idempotency-key': 'idem-wh-1' },
        body: JSON.stringify(whPayload),
      }),
    );
    expect(whReplay.status).toBe(201);
    const whReplayJson = await whReplay.json();
    expect(whReplayJson.idempotentReplay).toBe(true);
    expect(whReplayJson.endpoint.id).toBe(whJson1.endpoint.id);

    const whConflict = await v1WebhooksPost(
      new Request('http://localhost:3000/api/v1/webhooks', {
        method: 'POST',
        headers: { ...authHeaders, 'idempotency-key': 'idem-wh-1' },
        body: JSON.stringify({
          ...whPayload,
          url: 'https://hooks.quota.example.com/other',
        }),
      }),
    );
    expect(whConflict.status).toBe(409);
    expect((await whConflict.json()).error.code).toBe('IDEMPOTENCY_CONFLICT');

    // Fill monthly quota up to tier limit (5000 for developer_free), then verify next API call returns 429 QUOTA_EXCEEDED
    const currentUsage = await getDeveloperUsageSummary(app.id);
    const remainingToCap =
      currentUsage.monthlyRequestQuota - currentUsage.counts.api_requests;
    if (remainingToCap > 0) {
      await recordDeveloperUsage({
        appId: app.id,
        unit: 'api_requests',
        quantity: remainingToCap,
      });
    }

    const quotaExceededResp = await v1SyllabusesGet(
      new Request('http://localhost:3000/api/v1/syllabuses', {
        headers: { authorization: `Bearer ${accessTokenOnce}` },
      }),
    );
    expect(quotaExceededResp.status).toBe(429);
    expect(quotaExceededResp.headers.get('x-ratelimit-remaining')).toBe('0');
    expect(quotaExceededResp.headers.get('x-ratelimit-reset')).not.toBeNull();
    expect(quotaExceededResp.headers.get('retry-after')).not.toBeNull();
    expect(quotaExceededResp.headers.get('cache-control')).toBe('no-store');
    expect((await quotaExceededResp.json()).error.code).toBe('QUOTA_EXCEEDED');
  });

  it('rejects strict unknown portal payloads (400), cross-tenant/non-owner actions (403), unconfigured POST persistence (503), and verifies live HMAC webhook & OpenAPI parity', async () => {
    // 1. Create an institution where dev-user-1 is admin and dev-user-2 is only a teacher (non-admin)
    const { institution } = await createInstitutionWorkspace(
      {
        createdByUserId: 'dev-user-1',
        name: 'Partner School Org',
        slug: 'partner-school-org',
        description: 'Tenant isolation check',
      },
      institutionRepo,
    );
    await manageInstitutionMembership(
      {
        institutionId: institution.id,
        actorUserId: 'dev-user-1',
        targetUserId: 'dev-user-2',
        roles: ['teacher'],
        status: 'active',
      },
      institutionRepo,
    );

    // Non-admin teacher (cookie-dev-2) cannot register tenant-scoped developer app -> 403
    const nonAdminTenantResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-2', true),
        body: JSON.stringify({
          action: 'register_app',
          name: 'Unauthorized Teacher App',
          tenantId: institution.id,
          environment: 'sandbox',
          allowedScopes: ['syllabuses:read'],
        }),
      }),
    );
    expect(nonAdminTenantResp.status).toBe(403);

    // Unknown extra field rejected by Zod .strict() -> 400
    const strictUnknownFieldResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'register_app',
          name: 'Strict Payload App',
          environment: 'sandbox',
          allowedScopes: ['syllabuses:read'],
          rateLimitOverrideHack: 999999,
        }),
      }),
    );
    expect(strictUnknownFieldResp.status).toBe(400);

    // Unconfigured FirestoreDeveloperRepository fails closed with 503 on POST
    setDeveloperRepositoryForTesting(new FirestoreDeveloperRepository());
    const unconfiguredPost = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'register_app',
          name: 'Unconfigured App',
          environment: 'sandbox',
          allowedScopes: ['syllabuses:read'],
        }),
      }),
    );
    expect(unconfiguredPost.status).toBe(503);
    setDeveloperRepositoryForTesting(developerRepo);

    // Register real app & webhook via cookie-dev-1
    const regResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'register_app',
          name: 'Webhook Parity App',
          environment: 'production',
          allowedScopes: ['webhooks:manage'],
          redirectUris: ['https://webhooks.example.com/cb'],
        }),
      }),
    );
    expect(regResp.status).toBe(201);
    const appId = (await regResp.json()).app.id as string;

    // Cross-user (cookie-dev-2) cannot issue credentials on dev-user-1's app -> 403
    const crossOwnerCredResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-2', true),
        body: JSON.stringify({
          action: 'issue_credential',
          appId,
          scopes: ['webhooks:manage'],
        }),
      }),
    );
    expect(crossOwnerCredResp.status).toBe(403);

    // Register webhook & verify live buildAndEnqueueSignedWebhookEvent output against TypeScript SDK verifyStudyBuddyWebhookSignature
    const whResp = await workspaceDeveloperAppsPost(
      new NextRequest('http://localhost:3000/api/workspace/developers/apps', {
        method: 'POST',
        headers: makeDeveloperAuthedHeaders('cookie-dev-1', true),
        body: JSON.stringify({
          action: 'register_webhook',
          appId,
          url: 'https://webhooks.example.com/events',
          subscribedEvents: ['test_result.published'],
        }),
      }),
    );
    expect(whResp.status).toBe(201);
    const whJson = await whResp.json();
    const endpointId = whJson.endpoint.id as string;
    const signingSecretOnce = whJson.signingSecretOnce as string;

    const delivery = await buildAndEnqueueSignedWebhookEvent({
      appId,
      endpointId,
      eventName: 'test_result.published',
      signingSecret: signingSecretOnce,
      data: { evaluationId: 'eval_99', releaseStatus: 'released' },
      maxAttempts: 2,
      now: new Date('2026-12-02T19:00:00.000Z'),
    });

    const sdkVerified = verifyStudyBuddyWebhookSignature({
      signingSecret: signingSecretOnce,
      payloadJson: delivery.payloadJson,
      signatureHeader: delivery.signatureHeader,
      nowUnixSeconds: Math.floor(
        Date.parse('2026-12-02T19:01:00.000Z') / 1000,
      ),
      toleranceSeconds: 300,
    });
    expect(sdkVerified.valid).toBe(true);

    const sdkWrongSecret = verifyStudyBuddyWebhookSignature({
      signingSecret: 'sb_live_whsec_wrong_secret_value_0000000000000000',
      payloadJson: delivery.payloadJson,
      signatureHeader: delivery.signatureHeader,
      nowUnixSeconds: Math.floor(
        Date.parse('2026-12-02T19:01:00.000Z') / 1000,
      ),
      toleranceSeconds: 300,
    });
    expect(sdkWrongSecret.valid).toBe(false);

    // Verify delivery transition pending -> retrying -> dead_letter & redacted audit log
    const retry1 = await recordWebhookDeliveryAttempt({
      deliveryId: delivery.id,
      succeeded: false,
      errorMessage: '502 Bad Gateway',
      now: new Date('2026-12-02T19:00:10.000Z'),
    });
    expect(retry1.status).toBe('retrying');

    const deadLetter = await recordWebhookDeliveryAttempt({
      deliveryId: delivery.id,
      succeeded: false,
      errorMessage: '504 Gateway Timeout',
      now: new Date('2026-12-02T19:02:10.000Z'),
    });
    expect(deadLetter.status).toBe('dead_letter');

    const recentAudit = await auditRepo.listRecent(20);
    expect(
      recentAudit.some(
        (ev) => ev.eventType === 'developer.webhook.dead_lettered',
      ),
    ).toBe(true);
    expect(JSON.stringify(recentAudit)).not.toContain(signingSecretOnce);

    // Verify OpenAPI 3.1.0 method parity between live /api/v1/openapi and docs/api/openapi-v1.json
    const liveSpec = buildOpenApiV1Spec();
    const diskSpec = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), 'docs/api/openapi-v1.json'),
        'utf-8',
      ),
    ) as { paths: Record<string, Record<string, unknown>> };
    for (const [routePath, methods] of Object.entries(liveSpec.paths)) {
      expect(Object.keys(diskSpec.paths[routePath] ?? {}).sort()).toEqual(
        Object.keys(methods as Record<string, unknown>).sort(),
      );
    }
  });

  it('renders multi-app DeveloperPortalView across Apps, Webhooks & Deliveries, and Usage & Sandbox Explorer tabs with recovery alerts and zero client #hex/@/server leaks', () => {
    const commonProps: Omit<
      ComponentProps<typeof DeveloperPortalView>,
      'initialActiveTab'
    > = {
      userId: 'dev-user-1',
      persistenceConfigured: true,
      initialError: 'Temporary network timeout while syncing developer portal.',
      initialActionError: {
        title: 'Credential issuance failed',
        message: 'Retry or dismiss without losing unsaved registration drafts.',
      },
      initialOneTimeSecretBanner: {
        title: 'One-Time Client Secret Issued (Save Now — Never Shown Again)',
        idLabel: 'Client ID (credentialId)',
        idValue: 'devcred_active_1',
        secretLabel: 'Plaintext Client Secret',
        secretValue: 'sb_test_sk_one_time_banner_preview_token',
      },
      initialApps: [
        {
          id: 'dapp_sandbox_1',
          schemaVersion: 1,
          ownerUserId: 'dev-user-1',
          tenantId: null,
          name: 'Sandbox Study Companion',
          description: 'Local dev & testing app',
          environment: 'sandbox',
          tier: 'developer_free',
          status: 'active',
          allowedScopes: ['syllabuses:read', 'study-plans:read', 'webhooks:manage'],
          redirectUris: ['http://localhost:3000/oauth/callback'],
          rateLimitPerMinute: 60,
          createdAt: '2026-12-02T15:00:00.000Z',
          updatedAt: '2026-12-02T15:00:00.000Z',
        },
        {
          id: 'dapp_prod_1',
          schemaVersion: 1,
          ownerUserId: 'dev-user-1',
          tenantId: 'inst_apex',
          name: 'Production LMS Sync',
          description: 'Live institutional LMS connector',
          environment: 'production',
          tier: 'institution',
          status: 'active',
          allowedScopes: ['syllabuses:read', 'tests:read', 'results:read'],
          redirectUris: ['https://lms.apex.edu/oauth/callback'],
          rateLimitPerMinute: 600,
          createdAt: '2026-12-02T15:05:00.000Z',
          updatedAt: '2026-12-02T15:05:00.000Z',
        },
      ],
      initialCredentialsByApp: {
        dapp_sandbox_1: [
          {
            id: 'devcred_active_1',
            schemaVersion: 1,
            appId: 'dapp_sandbox_1',
            ownerUserId: 'dev-user-1',
            tenantId: null,
            keyPrefix: 'sb_test_sk_1111',
            scopes: ['syllabuses:read'],
            status: 'active',
            createdAt: '2026-12-02T15:01:00.000Z',
            lastUsedAt: null,
            expiresAt: null,
            rotatedFromCredentialId: null,
            revokedAt: null,
          },
          {
            id: 'devcred_rotated_1',
            schemaVersion: 1,
            appId: 'dapp_sandbox_1',
            ownerUserId: 'dev-user-1',
            tenantId: null,
            keyPrefix: 'sb_test_sk_0000',
            scopes: ['syllabuses:read'],
            status: 'rotated',
            createdAt: '2026-12-02T14:50:00.000Z',
            lastUsedAt: '2026-12-02T15:00:00.000Z',
            expiresAt: null,
            rotatedFromCredentialId: null,
            revokedAt: '2026-12-02T15:01:00.000Z',
          },
          {
            id: 'devcred_revoked_1',
            schemaVersion: 1,
            appId: 'dapp_sandbox_1',
            ownerUserId: 'dev-user-1',
            tenantId: null,
            keyPrefix: 'sb_test_sk_9999',
            scopes: ['syllabuses:read'],
            status: 'revoked',
            createdAt: '2026-12-02T14:00:00.000Z',
            lastUsedAt: null,
            expiresAt: null,
            rotatedFromCredentialId: null,
            revokedAt: '2026-12-02T14:30:00.000Z',
          },
        ],
      },
      initialWebhooksByApp: {
        dapp_sandbox_1: [
          {
            id: 'wh_1',
            schemaVersion: 1,
            appId: 'dapp_sandbox_1',
            ownerUserId: 'dev-user-1',
            tenantId: null,
            url: 'https://hooks.partner.org/studybuddy',
            signingSecretLast4: '89ab',
            subscribedEvents: ['test_attempt.submitted', 'test_result.published'],
            status: 'active',
            createdAt: '2026-12-02T15:02:00.000Z',
            updatedAt: '2026-12-02T15:02:00.000Z',
          },
        ],
      },
      initialDeliveriesByApp: {
        dapp_sandbox_1: [
          {
            id: 'whdel_1',
            schemaVersion: 1,
            eventId: 'evt_delivered_1',
            endpointId: 'wh_1',
            appId: 'dapp_sandbox_1',
            tenantId: null,
            eventName: 'test_result.published',
            schemaVersionPayload: '1.0.0',
            timestamp: '2026-12-02T15:10:00.000Z',
            signatureHeader: 't=1700000000,v1=abcdef',
            payloadJson: '{}',
            attemptCount: 1,
            maxAttempts: 3,
            status: 'delivered',
            lastError: null,
            nextRetryAt: null,
            deliveredAt: '2026-12-02T15:10:01.000Z',
            createdAt: '2026-12-02T15:10:00.000Z',
            updatedAt: '2026-12-02T15:10:01.000Z',
          },
          {
            id: 'whdel_2',
            schemaVersion: 1,
            eventId: 'evt_retrying_2',
            endpointId: 'wh_1',
            appId: 'dapp_sandbox_1',
            tenantId: null,
            eventName: 'test_attempt.submitted',
            schemaVersionPayload: '1.0.0',
            timestamp: '2026-12-02T15:12:00.000Z',
            signatureHeader: 't=1700000100,v1=fedcba',
            payloadJson: '{}',
            attemptCount: 2,
            maxAttempts: 3,
            status: 'retrying',
            lastError: '502 Bad Gateway',
            nextRetryAt: '2026-12-02T15:14:00.000Z',
            deliveredAt: null,
            createdAt: '2026-12-02T15:12:00.000Z',
            updatedAt: '2026-12-02T15:13:00.000Z',
          },
          {
            id: 'whdel_3',
            schemaVersion: 1,
            eventId: 'evt_dead_3',
            endpointId: 'wh_1',
            appId: 'dapp_sandbox_1',
            tenantId: null,
            eventName: 'test_attempt.submitted',
            schemaVersionPayload: '1.0.0',
            timestamp: '2026-12-02T15:15:00.000Z',
            signatureHeader: 't=1700000200,v1=012345',
            payloadJson: '{}',
            attemptCount: 3,
            maxAttempts: 3,
            status: 'dead_letter',
            lastError: '504 Gateway Timeout',
            nextRetryAt: null,
            deliveredAt: null,
            createdAt: '2026-12-02T15:15:00.000Z',
            updatedAt: '2026-12-02T15:19:00.000Z',
          },
        ],
      },
      initialUsageByApp: {
        dapp_sandbox_1: {
          id: 'dapp_sandbox_1_2026-12',
          schemaVersion: 1,
          appId: 'dapp_sandbox_1',
          tenantId: null,
          periodKey: '2026-12',
          environment: 'sandbox',
          counts: {
            api_requests: 145,
            completed_attempts: 12,
            ai_evaluated_answers: 8,
            webhook_deliveries: 24,
            active_learners: 19,
          },
          monthlyRequestQuota: 5000,
          updatedAt: '2026-12-02T15:20:00.000Z',
        },
      },
    };

    // Tab 1: Apps & Credentials (multi-env, credential statuses, recovery banners, one-time banner)
    const appsHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(DeveloperPortalView, {
          ...commonProps,
          initialActiveTab: 'apps',
        }),
      ),
    );
    expect(appsHtml).toContain('Sandbox Study Companion');
    expect(appsHtml).toContain('Production LMS Sync');
    expect(appsHtml).toContain('Active');
    expect(appsHtml).toContain('Rotated');
    expect(appsHtml).toContain('Revoked');
    expect(appsHtml).toContain(
      'API Credentials Are Not User Passwords — No Admin Wildcard Scopes',
    );
    expect(appsHtml).toContain('One-Time Client Secret Issued');
    expect(appsHtml).toContain('Credential issuance failed');
    expect(appsHtml).toContain('Temporary network timeout');
    expect(appsHtml).not.toContain('secretHash');
    expect(appsHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Tab 2: Webhooks & Deliveries (Delivered / Retrying / Dead Letter non-colour badges)
    const webhooksHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(DeveloperPortalView, {
          ...commonProps,
          initialActiveTab: 'webhooks',
        }),
      ),
    );
    expect(webhooksHtml).toContain('Delivered (1/3 attempts)');
    expect(webhooksHtml).toContain('Retrying (2/3 attempts)');
    expect(webhooksHtml).toContain('Dead Letter (3/3 attempts)');
    expect(webhooksHtml).toContain('504 Gateway Timeout');
    expect(webhooksHtml).not.toContain('signingSecretHash');
    expect(webhooksHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Tab 3: Usage, Rate Limits & Sandbox Explorer (5-unit usage meters + monthly quota)
    const usageHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(DeveloperPortalView, {
          ...commonProps,
          initialActiveTab: 'usage',
        }),
      ),
    );
    expect(usageHtml).toContain('API Requests (/api/v1/*)');
    expect(usageHtml).toContain('Completed Test Attempts');
    expect(usageHtml).toContain('AI-Evaluated Answers');
    expect(usageHtml).toContain('Signed Webhook Deliveries');
    expect(usageHtml).toContain('Active Learners');
    expect(usageHtml).toContain('145 / 5,000');
    expect(usageHtml).toContain('60 req/min');
    expect(usageHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // Verify client files contain zero @/server/ imports
    const portalSource = fs.readFileSync(
      path.join(
        process.cwd(),
        'src/components/workspace/DeveloperPortalView.tsx',
      ),
      'utf-8',
    );
    const clientTypesSource = fs.readFileSync(
      path.join(
        process.cwd(),
        'src/components/workspace/developerClientTypes.ts',
      ),
      'utf-8',
    );
    expect(portalSource).not.toContain('@/server/');
    expect(clientTypesSource).not.toContain('@/server/');
  });
});


