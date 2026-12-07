import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as companionChatPost } from '@/app/api/workspace/companion/chat/route';
import {
  GET as companionContextGet,
  POST as companionContextPost,
} from '@/app/api/workspace/companion/context/route';
import { POST as companionCopilotPost } from '@/app/api/workspace/companion/copilot/route';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { setCompanionProviderForTesting } from '@/server/companion/companion-provider';
import {
  setCompanionRepositoryForTesting,
  updateCompanionConsent,
} from '@/server/companion/companion-service';
import { FirestoreCompanionRepository } from '@/server/companion/firestore-companion-repository';
import { MemoryCompanionRepository } from '@/server/companion/memory-companion-repository';
import {
  CompanionServiceError,
  DEFAULT_COMPANION_POLICY_VERSION,
} from '@/server/companion/types';
import { resetDemoData } from '@/server/demo/seed-demo-data';
import { getDemoRepositories } from '@/server/demo/store';
import {
  enterWaitingLobby,
  startAttemptFromLobby,
  submitAttemptIdempotent,
} from '@/server/exam-delivery/exam-delivery-service';
import { setAttemptRepositoryForTesting } from '@/server/exam-delivery/exam-delivery-service';
import { MemoryAttemptRepository } from '@/server/exam-delivery/memory-attempt-repository';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

const ORIGINAL_ENV = {
  NODE_ENV: process.env.NODE_ENV,
  STUDY_BUDDY_DEMO_MODE: process.env.STUDY_BUDDY_DEMO_MODE,
  ALLOW_DEMO_MODE_IN_PREVIEW: process.env.ALLOW_DEMO_MODE_IN_PREVIEW,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  STUDY_BUDDY_GEMINI_MODEL: process.env.STUDY_BUDDY_GEMINI_MODEL,
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
};

function setEnvValue(key: keyof typeof ORIGINAL_ENV, value: string | undefined) {
  const record = process.env as Record<string, string | undefined>;
  if (value === undefined) {
    delete record[key];
  } else {
    record[key] = value;
  }
}

function restoreEnv() {
  for (const key of Object.keys(ORIGINAL_ENV) as Array<keyof typeof ORIGINAL_ENV>) {
    setEnvValue(key, ORIGINAL_ENV[key]);
  }
}

function createCompanionSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-maya': {
      uid: 'demo_maya_sen',
      email: 'maya.sen@demo.studybuddy.local',
      displayName: 'Maya Sen',
    },
    'cookie-arjun': {
      uid: 'demo_arjun_verma',
      email: 'arjun.verma@demo.studybuddy.local',
      displayName: 'Arjun Verma',
    },
    'cookie-sunita': {
      uid: 'demo_sunita_verma',
      email: 'sunita.verma@demo.studybuddy.local',
      displayName: 'Sunita Verma',
    },
    'cookie-user-1': {
      uid: 'user-1',
      email: 'user1@studybuddy.test',
      displayName: 'User One',
    },
    'cookie-user-2': {
      uid: 'user-2',
      email: 'user2@studybuddy.test',
      displayName: 'User Two',
    },
  };

  return {
    providerName: 'mock-companion-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-user-1';
    },
    async verifySessionCookie(sessionCookie) {
      const identity = users[sessionCookie];
      if (!identity) {
        throw new AuthServiceError('INVALID_TOKEN', 'Invalid session cookie.');
      }
      return {
        uid: identity.uid,
        email: identity.email,
        emailVerified: true,
        displayName: identity.displayName,
        photoURL: null,
        authTime: nowSeconds,
        expiresAt: nowSeconds + 3600,
      };
    },
    async revokeUserSessions() {},
  };
}

function buildCompanionApiRequest(
  url: string,
  options?: {
    method?: 'GET' | 'POST';
    cookieValue?: string;
    includeCsrf?: boolean;
    origin?: string;
    body?: unknown;
  },
): NextRequest {
  const method = options?.method ?? 'GET';
  const includeCsrf = options?.includeCsrf ?? true;
  const headers = new Headers();

  if (options?.cookieValue) {
    headers.set('cookie', `${SESSION_COOKIE_NAME}=${options.cookieValue}`);
  }

  if (method === 'POST') {
    headers.set('content-type', 'application/json');
    if (includeCsrf) {
      headers.set('origin', options?.origin ?? 'http://localhost:3000');
      headers.set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE);
    } else if (options?.origin) {
      headers.set('origin', options.origin);
    }
  }

  return new NextRequest(url, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe('Phase 24 (P24-01): Study Buddy AI Companion Server Engine, Exam Lockout, Dual-Mode Providers & API Routes', () => {
  beforeEach(async () => {
    restoreEnv();
    setEnvValue('NODE_ENV', 'test');
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'true');
    setEnvValue('GEMINI_API_KEY', undefined);
    setEnvValue('STUDY_BUDDY_GEMINI_MODEL', undefined);

    setCompanionRepositoryForTesting(null);
    setCompanionProviderForTesting(null);
    setAttemptRepositoryForTesting(null);
    setAccessRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setSessionServiceForTesting(createSessionService(createCompanionSessionAdapter()));

    await resetDemoData();
  });

  afterEach(() => {
    restoreEnv();
    setCompanionRepositoryForTesting(null);
    setCompanionProviderForTesting(null);
    setAttemptRepositoryForTesting(null);
    setAccessRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setSessionServiceForTesting(null);
    vi.restoreAllMocks();
  });

  it('enforces server-authoritative 423 active graded exam lockout (not practice mode) and lifts immediately upon submission', async () => {
    const repos = getDemoRepositories();

    // Seeded practice attempt `att_maya_upsc_2_active` must NOT trigger lockout
    const initialCtxRes = await companionContextGet(
      buildCompanionApiRequest(
        'http://localhost:3000/api/workspace/companion/context?route=/app/exams',
        { cookieValue: 'cookie-maya' },
      ),
    );
    expect(initialCtxRes.status).toBe(200);
    expect(initialCtxRes.headers.get('Cache-Control')).toBe('no-store');
    const initialCtxBody = await initialCtxRes.json();
    expect(initialCtxBody.context.examLockout.active).toBe(false);

    // Practice mode active -> copilot and chat both succeed
    const practiceCopilotRes = await companionCopilotPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/copilot', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: { intent: 'prompt_recipe', activeRoute: '/app/exams' },
      }),
    );
    expect(practiceCopilotRes.status).toBe(200);

    // Reuse Maya's entitled Devika snapshot (allows multiple attempts)
    const t0 = new Date(Date.now() - 120_000);
    const snapshot = (
      await repos.assessments.listPublishedSnapshotsForTest('test_devika_upsc_csat')
    )[0];
    expect(snapshot).toBeDefined();

    // Update maxAttempts temporarily via a clean graded attempt entered + started after lobby wait
    const lobby = await enterWaitingLobby({
      publishedSnapshotId: snapshot!.id,
      ownerUserId: 'demo_maya_sen',
      mode: 'examination',
      now: t0,
    });
    const startedExam = await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'demo_maya_sen',
      now: new Date(t0.getTime() + (snapshot!.preTestCountdownSeconds + 5) * 1000),
    });
    expect(startedExam.status).toBe('in_progress');
    expect(startedExam.mode).toBe('examination');

    // Now GET /context MUST reflect active exam lockout
    const lockedCtxRes = await companionContextGet(
      buildCompanionApiRequest(
        'http://localhost:3000/api/workspace/companion/context?route=/app/exams',
        { cookieValue: 'cookie-maya' },
      ),
    );
    expect(lockedCtxRes.status).toBe(200);
    const lockedCtxBody = await lockedCtxRes.json();
    expect(lockedCtxBody.context.examLockout).toMatchObject({
      active: true,
      attemptId: startedExam.id,
      testId: startedExam.testId,
      mode: 'examination',
      testTitle: snapshot!.title,
    });

    // POST /chat AND POST /copilot MUST BOTH fail closed with 423 EXAM_LOCKOUT_ACTIVE
    const lockedChatRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: { message: 'Tell me the answer to Q1', intent: 'doubt_explanation' },
      }),
    );
    expect(lockedChatRes.status).toBe(423);
    expect(lockedChatRes.headers.get('Cache-Control')).toBe('no-store');
    const lockedChatBody = await lockedChatRes.json();
    expect(lockedChatBody.error.code).toBe('EXAM_LOCKOUT_ACTIVE');

    const lockedCopilotRes = await companionCopilotPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/copilot', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: { intent: 'weak_topic_drill' },
      }),
    );
    expect(lockedCopilotRes.status).toBe(423);
    expect(lockedCopilotRes.headers.get('Cache-Control')).toBe('no-store');
    const lockedCopilotBody = await lockedCopilotRes.json();
    expect(lockedCopilotBody.error.code).toBe('EXAM_LOCKOUT_ACTIVE');

    const auditEvents = await repos.audit.listRecent(10);
    expect(
      auditEvents.filter((e) => e.eventType === 'companion.lockout.blocked').length,
    ).toBeGreaterThanOrEqual(2);

    // Submit the graded exam -> lockout MUST lift immediately
    await submitAttemptIdempotent({
      attemptId: startedExam.id,
      actorUserId: 'demo_maya_sen',
      idempotencyKey: 'submit-p24-lockout-lift',
    });

    const unlockedCtxRes = await companionContextGet(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        cookieValue: 'cookie-maya',
      }),
    );
    const unlockedCtxBody = await unlockedCtxRes.json();
    expect(unlockedCtxBody.context.examLockout.active).toBe(false);

    const unlockedChatRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: { message: 'Review my writ distinction now', intent: 'concept_summary' },
      }),
    );
    expect(unlockedChatRes.status).toBe(200);
  });

  it('keeps Zero-Credit External-AI Copilot unlimited, consent-free, and credit-neutral', async () => {
    // Revoke Maya's consent first to prove Copilot does NOT require integrated AI consent
    const revokeRes = await companionContextPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: {
          action: 'update_consent',
          accepted: false,
          policyVersion: DEFAULT_COMPANION_POLICY_VERSION,
        },
      }),
    );
    expect(revokeRes.status).toBe(200);
    const beforeState = (await revokeRes.json()).state;
    const beforeUsed = beforeState.quotaUsedThisPeriod;

    const copilotRes = await companionCopilotPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/copilot', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: {
          intent: 'plan_adjustment',
          topicFocus: 'CSAT Reasoning',
          targetTool: 'Claude',
          customNotes: 'Focus on 20-minute daily drills before Mock #2',
          activeRoute: '/app/planner',
        },
      }),
    );
    expect(copilotRes.status).toBe(200);
    expect(copilotRes.headers.get('Cache-Control')).toBe('no-store');
    const copilotBody = await copilotRes.json();
    expect(copilotBody.result.creditsConsumed).toBe(0);
    expect(copilotBody.result.zeroCreditExternalAi).toBe(true);
    expect(copilotBody.result.expectedImportKind).toBe('study_plan');
    expect(copilotBody.result.importCentreHref).toBe('/app/imports?artifact=study_plan');
    expect(copilotBody.result.promptText).toContain('CSAT Reasoning');
    expect(copilotBody.result.promptText).toContain('schema_version');

    // Confirm integrated quota was NOT touched
    const afterCtxRes = await companionContextGet(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        cookieValue: 'cookie-maya',
      }),
    );
    const afterCtxBody = await afterCtxRes.json();
    expect(afterCtxBody.context.quota.usedThisPeriod).toBe(beforeUsed);
    expect(afterCtxBody.context.consent.integratedAiAccepted).toBe(false);
  });

  it('enforces consent (403), quota limits (429), and fail-closed Gemini REST adapter (503 / 502 / secret-safe headers)', async () => {
    const companionRepo = new MemoryCompanionRepository();
    const attemptRepo = new MemoryAttemptRepository();
    const accessRepo = new MemoryAccessRepository();
    const auditRepo = new MemoryAuditRepository();

    setCompanionRepositoryForTesting(companionRepo);
    setAttemptRepositoryForTesting(attemptRepo);
    setAccessRepositoryForTesting(accessRepo);
    setAuditRepositoryForTesting(auditRepo);

    // 1. Without consent -> 403 AI_CONSENT_REQUIRED
    const noConsentRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: { message: 'Explain Bayes theorem', intent: 'doubt_explanation' },
      }),
    );
    expect(noConsentRes.status).toBe(403);
    expect((await noConsentRes.json()).error.code).toBe('AI_CONSENT_REQUIRED');

    // Grant consent via context route
    const consentRes = await companionContextPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: { action: 'update_consent', accepted: true },
      }),
    );
    expect(consentRes.status).toBe(200);

    // 2. Demo mode active -> succeeds consuming 1 credit
    const demoChatRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: {
          message: 'Explain Bayes theorem with a simple probability tree',
          intent: 'doubt_explanation',
        },
      }),
    );
    expect(demoChatRes.status).toBe(200);
    const demoChatBody = await demoChatRes.json();
    expect(demoChatBody.assistantMessage.creditsConsumed).toBe(1);
    expect(demoChatBody.quota.usedThisPeriod).toBe(1);

    // Audit log must NEVER store raw prompt content
    const chatEvents = await auditRepo.listRecent(10);
    const completedEvent = chatEvents.find(
      (e) => e.eventType === 'companion.chat.completed',
    );
    expect(completedEvent).toBeDefined();
    expect(JSON.stringify(completedEvent)).not.toContain('Bayes theorem');

    // 3. Exhaust quota -> 429 AI_QUOTA_EXCEEDED
    const state = await companionRepo.getUserState('user-1');
    await companionRepo.saveUserState({
      ...state!,
      quotaUsedThisPeriod: state!.quotaMonthlyLimit,
    });
    const quotaExceededRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: { message: 'One more doubt', intent: 'doubt_explanation' },
      }),
    );
    expect(quotaExceededRes.status).toBe(429);
    expect((await quotaExceededRes.json()).error.code).toBe('AI_QUOTA_EXCEEDED');

    // Reset quota to 0 and disable Demo Mode to test lazy Gemini REST fail-closed behavior
    await companionRepo.saveUserState({
      ...state!,
      quotaUsedThisPeriod: 0,
    });
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'false');
    setEnvValue('GEMINI_API_KEY', 'your-gemini-api-key'); // placeholder must fail closed

    const placeholderRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: { message: 'Hello Gemini', intent: 'doubt_explanation' },
      }),
    );
    expect(placeholderRes.status).toBe(503);
    expect((await placeholderRes.json()).error.code).toBe(
      'AI_PROVIDER_NOT_CONFIGURED',
    );

    // Dynamically set GEMINI_API_KEY at runtime (proves lazy evaluation) & mock fetch
    const secretSentinel = 'test-secret-gemini-sentinel-987654';
    setEnvValue('GEMINI_API_KEY', secretSentinel);
    setEnvValue('STUDY_BUDDY_GEMINI_MODEL', 'gemini-2.5-flash');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: 'Conditional probability P(A|B) scales joint likelihood by P(B).',
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const liveRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: { message: 'Explain conditional probability', intent: 'concept_summary' },
      }),
    );
    expect(liveRes.status).toBe(200);
    const liveBody = await liveRes.json();
    expect(liveBody.assistantMessage.providerLabel).toBe(
      'Gemini (gemini-2.5-flash)',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0]!;
    expect(String(calledUrl)).not.toContain(secretSentinel);
    expect(
      (calledInit?.headers as Record<string, string>)['x-goog-api-key'],
    ).toBe(secretSentinel);

    // Upstream failure maps to 502 without leaking API key
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: { message: `Denied key ${secretSentinel}` } }),
        { status: 500 },
      ),
    );
    const upstreamErrRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: { message: 'Trigger upstream failure', intent: 'doubt_explanation' },
      }),
    );
    expect(upstreamErrRes.status).toBe(502);
    const rawErrText = await upstreamErrRes.text();
    expect(rawErrText).not.toContain(secretSentinel);
    expect(JSON.parse(rawErrText).error.code).toBe('AI_PROVIDER_ERROR');
  });

  it('enforces personal ownership, zero silent PersonalPlanInstance mutation, guardian privacy isolation, and cross-user isolation', async () => {
    const repos = getDemoRepositories();

    // Capture Maya's PersonalPlanInstance snapshot before companion plan suggestion
    const beforePlans = await repos.learningPlanner.listPersonalPlanInstancesByOwner(
      'demo_maya_sen',
    );
    const beforeItemsJson = JSON.stringify(beforePlans[0]?.items);

    const planSuggestRes = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: {
          message: 'Please schedule an extra revision session for CSAT Reasoning',
          intent: 'plan_adjustment',
          activeRoute: '/app/planner',
        },
      }),
    );
    expect(planSuggestRes.status).toBe(200);
    const planSuggestBody = await planSuggestRes.json();
    expect(planSuggestBody.assistantMessage.suggestedPlanAction).toMatchObject({
      requiresApproval: true,
    });

    // PersonalPlanInstance.items MUST remain byte-for-byte unchanged
    const afterPlans = await repos.learningPlanner.listPersonalPlanInstancesByOwner(
      'demo_maya_sen',
    );
    expect(JSON.stringify(afterPlans[0]?.items)).toBe(beforeItemsJson);

    // Guardian observer Sunita Verma must NEVER see Arjun Verma's private plans, notes, or errors
    const sunitaCtxRes = await companionContextGet(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        cookieValue: 'cookie-sunita',
      }),
    );
    expect(sunitaCtxRes.status).toBe(200);
    const sunitaCtxText = await sunitaCtxRes.text();
    expect(sunitaCtxText).not.toContain('Wave Optics Phase Difference Revision');
    expect(sunitaCtxText).not.toContain('Gauss Law Symmetry Numericals');
    expect(sunitaCtxText).not.toContain('note_arjun_private_1');
    expect(sunitaCtxText).not.toContain('Sign-error habit on Gaussian flux');

    const sunitaCopilotRes = await companionCopilotPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/copilot', {
        method: 'POST',
        cookieValue: 'cookie-sunita',
        body: { intent: 'prompt_recipe' },
      }),
    );
    expect(sunitaCopilotRes.status).toBe(200);
    const sunitaCopilotText = await sunitaCopilotRes.text();
    expect(sunitaCopilotText).not.toContain('Wave Optics Phase Difference Revision');

    // Cross-user isolation: user-2 cannot see or clear user-1's messages
    await updateCompanionConsent('user-1', true);
    await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-user-1',
        body: { message: 'User 1 private study doubt', intent: 'doubt_explanation' },
      }),
    );

    const user2CtxRes = await companionContextGet(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        cookieValue: 'cookie-user-2',
      }),
    );
    const user2CtxBody = await user2CtxRes.json();
    expect(user2CtxBody.messages).toEqual([]);

    // user-2 clearing history must only touch user-2 (0 messages cleared) and leave user-1 intact
    const user2ClearRes = await companionContextPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        method: 'POST',
        cookieValue: 'cookie-user-2',
        body: { action: 'clear_history' },
      }),
    );
    expect(user2ClearRes.status).toBe(200);
    expect((await user2ClearRes.json()).clearedCount).toBe(0);

    const user1AfterCtx = await (
      await companionContextGet(
        buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
          cookieValue: 'cookie-user-1',
        }),
      )
    ).json();
    expect(user1AfterCtx.messages.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces 401 unauthenticated, 403 CSRF/origin, 400 strict Zod validation, 503 persistence fail-closed, and Cache-Control: no-store', async () => {
    // 1. Unauthenticated -> 401 + Cache-Control: no-store
    const unauthGet = await companionContextGet(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context'),
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthGet.headers.get('Cache-Control')).toBe('no-store');

    const unauthCopilot = await companionCopilotPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/copilot', {
        method: 'POST',
        body: { intent: 'prompt_recipe' },
      }),
    );
    expect(unauthCopilot.status).toBe(401);
    expect(unauthCopilot.headers.get('Cache-Control')).toBe('no-store');

    const unauthChat = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        body: { message: 'hi' },
      }),
    );
    expect(unauthChat.status).toBe(401);
    expect(unauthChat.headers.get('Cache-Control')).toBe('no-store');

    // 2. Missing CSRF header or bad Origin -> 403 CSRF_FORBIDDEN
    const missingCsrfChat = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        includeCsrf: false,
        origin: 'http://localhost:3000',
        body: { message: 'hello' },
      }),
    );
    expect(missingCsrfChat.status).toBe(403);
    expect(missingCsrfChat.headers.get('Cache-Control')).toBe('no-store');
    expect((await missingCsrfChat.json()).error.code).toBe('CSRF_FORBIDDEN');

    const badOriginCopilot = await companionCopilotPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/copilot', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        includeCsrf: true,
        origin: 'https://evil.example.com',
        body: { intent: 'prompt_recipe' },
      }),
    );
    expect(badOriginCopilot.status).toBe(403);
    expect(badOriginCopilot.headers.get('Cache-Control')).toBe('no-store');

    // 3. .strict() Zod unknown field rejection -> 400 INVALID_INPUT
    const strictContextBad = await companionContextPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: { action: 'clear_history', extraSneakyField: true },
      }),
    );
    expect(strictContextBad.status).toBe(400);
    expect((await strictContextBad.json()).error.code).toBe('INVALID_INPUT');

    const strictCopilotBad = await companionCopilotPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/copilot', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: { intent: 'prompt_recipe', unexpected: 123 },
      }),
    );
    expect(strictCopilotBad.status).toBe(400);

    const strictChatBad = await companionChatPost(
      buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/chat', {
        method: 'POST',
        cookieValue: 'cookie-maya',
        body: { message: 'ok', creditsOverride: 0 },
      }),
    );
    expect(strictChatBad.status).toBe(400);

    // 4. Fail-closed FirestoreCompanionRepository when unconfigured -> 503 PERSISTENCE_NOT_CONFIGURED
    setEnvValue('STUDY_BUDDY_DEMO_MODE', 'false');
    setEnvValue('FIREBASE_PROJECT_ID', undefined);
    setEnvValue('FIREBASE_CLIENT_EMAIL', undefined);
    setEnvValue('FIREBASE_PRIVATE_KEY', undefined);
    setAccessRepositoryForTesting(new MemoryAccessRepository());
    setCompanionRepositoryForTesting(new FirestoreCompanionRepository());

    const firestoreRepo = new FirestoreCompanionRepository();
    if (!firestoreRepo.isConfigured()) {
      await expect(firestoreRepo.getUserState('user-1')).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });
      try {
        await firestoreRepo.getUserState('user-1');
      } catch (err) {
        expect(err).toBeInstanceOf(CompanionServiceError);
        expect((err as CompanionServiceError).httpStatus).toBe(503);
      }

      const route503Res = await companionContextGet(
        buildCompanionApiRequest('http://localhost:3000/api/workspace/companion/context', {
          cookieValue: 'cookie-user-1',
        }),
      );
      expect(route503Res.status).toBe(503);
      expect(route503Res.headers.get('Cache-Control')).toBe('no-store');
      expect((await route503Res.json()).error.code).toBe(
        'PERSISTENCE_NOT_CONFIGURED',
      );
    }
  });
});
