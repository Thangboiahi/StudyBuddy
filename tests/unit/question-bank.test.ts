import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import { setEntitlementRepositoryForTesting } from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import { FirestoreQuestionBankRepository } from '@/server/question-bank/firestore-question-bank-repository';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import {
  buildImmutableQuestionSnapshot,
  checkQuestionBankAccessWithEntitlement,
  createQuestionBank,
  createQuestionEntry,
  importQuestionDraftFromPromptStudio,
  listQuestionBanks,
  listQuestionsForBank,
  reviseQuestionEntry,
  setQuestionBankRepositoryForTesting,
} from '@/server/question-bank/question-bank-service';
import {
  QUESTION_TYPE_REGISTRY,
  QuestionBankRepositoryError,
  VALID_QUESTION_TYPES,
  normalizeQuestionVerificationStatus,
} from '@/server/question-bank/types';

describe('Phase 8 P8-01 — Question Bank & Extensible Question Engine Core Contracts', () => {
  let repo: InMemoryQuestionBankRepository;
  let auditRepo: MemoryAuditRepository;
  let entitlementRepo: MemoryEntitlementRepository;

  beforeEach(() => {
    repo = new InMemoryQuestionBankRepository();
    auditRepo = new MemoryAuditRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    setQuestionBankRepositoryForTesting(repo);
    setAuditRepositoryForTesting(auditRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
  });

  afterEach(() => {
    setQuestionBankRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
  });

  it('registers all 15 extensible question types with default and allowed evaluation methods', () => {
    expect(VALID_QUESTION_TYPES.size).toBe(15);
    expect(Object.keys(QUESTION_TYPE_REGISTRY)).toHaveLength(15);
    expect(QUESTION_TYPE_REGISTRY.single_choice_mcq.category).toBe('objective');
    expect(QUESTION_TYPE_REGISTRY.essay.category).toBe('descriptive');
    expect(QUESTION_TYPE_REGISTRY.case_study.category).toBe('case_study');
    expect(QUESTION_TYPE_REGISTRY.media_question.category).toBe('media');
    expect(QUESTION_TYPE_REGISTRY.derivation.defaultEvaluationMethod).toBe(
      'manual_teacher',
    );
  });

  it('creates question banks across all 4 scopes and enforces tenantId invariants', async () => {
    const personal = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'learner-1',
      title: 'Personal Calculus Bank',
      syllabusId: 'syl-math-1',
    });
    expect(personal.scope).toBe('personal');
    expect(personal.visibility).toBe('private');
    expect(personal.tenantId).toBeNull();

    const institution = await createQuestionBank({
      scope: 'institution',
      ownerUserId: 'teacher-1',
      tenantId: 'inst-alpha',
      title: 'Alpha Academy Physics Bank',
    });
    expect(institution.scope).toBe('institution');
    expect(institution.visibility).toBe('institution_restricted');
    expect(institution.tenantId).toBe('inst-alpha');

    const community = await createQuestionBank({
      scope: 'community',
      ownerUserId: 'creator-1',
      title: 'Community Organic Chemistry Drills',
    });
    expect(community.scope).toBe('community');
    expect(community.visibility).toBe('public_free');

    const verified = await createQuestionBank({
      scope: 'verified',
      ownerUserId: 'curator-1',
      title: 'Verified Olympiad Archive',
    });
    expect(verified.scope).toBe('verified');
    expect(verified.visibility).toBe('public_free');

    await expect(
      createQuestionBank({
        scope: 'institution',
        ownerUserId: 'teacher-1',
        tenantId: null,
        title: 'Invalid Institutional Bank',
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_QUESTION_BANK_INPUT',
    });

    await expect(
      createQuestionBank({
        scope: 'personal',
        ownerUserId: 'learner-1',
        tenantId: 'inst-alpha',
        title: 'Invalid Personal Tenant Bank',
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_QUESTION_BANK_INPUT',
    });

    const allBanks = await listQuestionBanks();
    expect(allBanks).toHaveLength(4);

    const events = await auditRepo.listRecent(10);
    expect(events.filter((e) => e.eventType === 'question_bank.bank_created')).toHaveLength(4);
  });

  it('creates and filters questions across objective, descriptive, case-study, and media types', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Mixed Science & Humanities Bank',
      syllabusId: 'syl-stem-1',
      subjectId: 'subj-physics',
    });

    const mcq = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is the SI unit of electric flux?',
      options: [
        { id: 'a', label: 'A', text: 'N·m²/C', isCorrect: true },
        { id: 'b', label: 'B', text: 'N/C', isCorrect: false },
      ],
      answerKeySummary: 'A (N·m²/C)',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
      topicId: 'topic-electrostatics',
      tags: ['gauss-law', 'SI-units'],
    });

    const derivation = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'derivation',
      stemRichText: 'Derive the electric field due to an infinite line charge.',
      rubricText: '1 mark Gaussian cylinder, 2 marks flux integral, 1 mark final expression.',
      marks: 5,
      difficulty: 'hard',
      evaluationMethod: 'manual_teacher',
      topicId: 'topic-electrostatics',
      tags: ['gauss-law'],
    });

    const caseStudy = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'case_study',
      passageText:
        'A capacitor network is charged using a 12V DC source and then isolated.',
      stemRichText: 'Explain how inserting a dielectric slab changes stored energy.',
      marks: 4,
      difficulty: 'olympiad_advanced',
      topicId: 'topic-capacitance',
      tags: ['dielectric'],
    });

    const mediaQ = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'media_question',
      stemRichText: 'Identify the logic gate shown in the circuit diagram.',
      mediaAttachments: [
        {
          id: 'm1',
          filename: 'nand_gate_diagram.svg',
          mediaType: 'diagram',
          caption: 'Figure 1: Gate symbol',
          altText: 'AND symbol with inversion bubble',
          targetSlot: 'stem',
        },
      ],
      options: [
        { id: 'a', label: 'A', text: 'NAND', isCorrect: true },
        { id: 'b', label: 'B', text: 'NOR', isCorrect: false },
      ],
      marks: 2,
      difficulty: 'easy',
      evaluationMethod: 'deterministic_auto',
      topicId: 'topic-electronics',
      tags: ['logic-gates'],
    });

    expect(mcq.evaluationMethod).toBe('deterministic_auto');
    expect(derivation.evaluationMethod).toBe('manual_teacher');
    expect(caseStudy.evaluationMethod).toBe('hybrid');
    expect(mediaQ.mediaAttachments).toHaveLength(1);

    const all = await listQuestionsForBank(bank.id, 'author-1');
    expect(all).toHaveLength(4);

    const hardOrTopic = await listQuestionsForBank(bank.id, 'author-1', {
      topicId: 'topic-electrostatics',
      tag: 'gauss-law',
    });
    expect(hardOrTopic).toHaveLength(2);

    const searchRes = await listQuestionsForBank(bank.id, 'author-1', {
      search: 'dielectric',
    });
    expect(searchRes).toHaveLength(1);
    expect(searchRes[0]?.id).toBe(caseStudy.id);

    // Rejects media_question without attachments and case_study without passageText
    await expect(
      createQuestionEntry({
        bankId: bank.id,
        ownerUserId: 'author-1',
        questionType: 'media_question',
        stemRichText: 'Missing diagram question',
        marks: 2,
        difficulty: 'easy',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_QUESTION_BANK_INPUT' });

    await expect(
      createQuestionEntry({
        bankId: bank.id,
        ownerUserId: 'author-1',
        questionType: 'case_study',
        stemRichText: 'Missing passage context',
        marks: 4,
        difficulty: 'medium',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_QUESTION_BANK_INPUT' });
  });

  it('preserves immutable snapshots when source question is revised and increments versionNumber', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Snapshot Versioning Bank',
    });

    const original = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Original stem: What is 2 + 2?',
      options: [
        { id: 'opt-1', label: 'A', text: '4', isCorrect: true },
        { id: 'opt-2', label: 'B', text: '5', isCorrect: false },
      ],
      answerKeySummary: '4',
      marks: 2,
      negativeMarks: 0.5,
      difficulty: 'easy',
      sourceAttribution: 'Author v1',
    });

    const snapshot = buildImmutableQuestionSnapshot(original, 'pub-snap-1');
    expect(snapshot.sourceQuestionId).toBe(original.id);
    expect(snapshot.sourceVersionNumber).toBe(1);
    expect(snapshot.stemRichText).toBe('Original stem: What is 2 + 2?');
    expect(snapshot.options[0]?.text).toBe('4');
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot.options)).toBe(true);

    const revised = await reviseQuestionEntry(original.id, 'author-1', {
      stemRichText: 'Revised stem: What is 2 + 3?',
      options: [
        { id: 'opt-1', label: 'A', text: '5', isCorrect: true },
        { id: 'opt-2', label: 'B', text: '4', isCorrect: false },
      ],
      answerKeySummary: '5',
      marks: 4,
      verificationStatus: 'user_reviewed',
    });

    expect(revised.versionNumber).toBe(2);
    expect(revised.stemRichText).toBe('Revised stem: What is 2 + 3?');
    expect(revised.marks).toBe(4);
    expect(revised.verificationStatus).toBe('user_reviewed');

    // Prior snapshot MUST remain completely unchanged despite source mutation
    expect(snapshot.sourceVersionNumber).toBe(1);
    expect(snapshot.stemRichText).toBe('Original stem: What is 2 + 2?');
    expect(snapshot.options[0]?.text).toBe('4');
    expect(snapshot.answerKeySummary).toBe('4');
    expect(snapshot.marks).toBe(2);
  });

  it('stages Prompt Studio JSON imports as imported_unverified without auto-publishing or auto-verifying', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'learner-1',
      title: 'Prompt Studio Staged Bank',
    });

    const payload = JSON.stringify({
      schema_version: '1.0.0',
      publishTest: true,
      auto_publish: true,
      source_attribution: 'External AI Physics Prompt Batch #1',
      questions: [
        {
          question_type: 'numerical',
          stem_rich_text: 'Calculate escape velocity at Earth surface in km/s.',
          answer_key_summary: '11.2',
          marks: 4,
          difficulty: 'medium',
          verification_status: 'officially_verified',
          tags: ['gravitation'],
        },
        {
          question_type: 'numerical',
          stem_rich_text: 'Calculate escape velocity at Earth surface in km/s.',
          answer_key_summary: '11.2',
          marks: 4,
          difficulty: 'medium',
        },
        {
          question_type: 'short_answer',
          stem: 'State Kepler second law of planetary motion.',
          rubric_text: 'Equal areas swept in equal intervals of time.',
          marks: 3,
          difficulty: 'easy',
        },
      ],
    });

    const result = await importQuestionDraftFromPromptStudio(
      { bankId: bank.id, rawPayload: payload },
      'learner-1',
    );

    expect(result.autoPublished).toBe(false);
    expect(result.publishedTestId).toBeNull();
    expect(result.stagedCount).toBe(2);
    expect(result.skippedItems).toHaveLength(1);
    expect(
      result.warnings.some((w) => w.includes('Auto-publish directive was blocked')),
    ).toBe(true);
    expect(
      result.warnings.some((w) => w.includes('officially_verified')),
    ).toBe(true);

    for (const q of result.importedQuestions) {
      expect(q.verificationStatus).toBe('imported_unverified');
      expect(q.versionNumber).toBe(1);
    }

    // Direct helper check for Principle 15 anti-auto-verification
    expect(
      normalizeQuestionVerificationStatus({
        requestedStatus: 'officially_verified',
        isImported: true,
        hasOfficialEvidence: false,
      }),
    ).toBe('imported_unverified');
  });

  it('enforces cross-user ownerUserId, tenantId isolation, and central entitlement checks', async () => {
    const privateBank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'owner-1',
      title: 'Private Mastery Bank',
      visibility: 'private',
    });

    await createQuestionEntry({
      bankId: privateBank.id,
      ownerUserId: 'owner-1',
      questionType: 'true_false',
      stemRichText: 'Entropy of an isolated system never decreases.',
      options: [
        { id: 't', label: 'T', text: 'True', isCorrect: true },
        { id: 'f', label: 'F', text: 'False', isCorrect: false },
      ],
      marks: 1,
      difficulty: 'easy',
    });

    await expect(
      listQuestionsForBank(privateBank.id, 'other-user'),
    ).rejects.toMatchObject({ code: 'QUESTION_BANK_ACCESS_DENIED' });

    await expect(
      createQuestionEntry({
        bankId: privateBank.id,
        ownerUserId: 'other-user',
        questionType: 'numerical',
        stemRichText: 'Unauthorized question injection',
        marks: 1,
        difficulty: 'easy',
      }),
    ).rejects.toMatchObject({ code: 'QUESTION_BANK_ACCESS_DENIED' });

    const instBank = await createQuestionBank({
      scope: 'institution',
      ownerUserId: 'teacher-alpha',
      tenantId: 'inst-alpha',
      title: 'Alpha Internal Exam Bank',
    });

    const instQ = await createQuestionEntry(
      {
        bankId: instBank.id,
        ownerUserId: 'teacher-alpha',
        questionType: 'short_answer',
        stemRichText: 'Define angular momentum conservation.',
        marks: 2,
        difficulty: 'medium',
      },
      { userId: 'teacher-alpha', tenantIds: ['inst-alpha'] },
    );

    // Same-tenant member can read; cross-tenant member is denied
    const allowedQuestions = await listQuestionsForBank(instBank.id, {
      userId: 'student-alpha',
      tenantIds: ['inst-alpha'],
    });
    expect(allowedQuestions).toHaveLength(1);

    await expect(
      listQuestionsForBank(instBank.id, {
        userId: 'student-beta',
        tenantIds: ['inst-beta'],
      }),
    ).rejects.toMatchObject({ code: 'QUESTION_BANK_ACCESS_DENIED' });

    await expect(
      reviseQuestionEntry(
        instQ.id,
        { userId: 'teacher-beta', tenantIds: ['inst-beta'] },
        { stemRichText: 'Cross-tenant tamper attempt' },
      ),
    ).rejects.toMatchObject({ code: 'QUESTION_BANK_ACCESS_DENIED' });

    // Central EntitlementService grant unlocks read for an explicitly entitled user
    const deniedCheck = await checkQuestionBankAccessWithEntitlement({
      principalUserId: 'invited-learner',
      bankId: privateBank.id,
    });
    expect(deniedCheck.allowed).toBe(false);

    await entitlementRepo.grantEntitlement({
      idempotencyKey: 'grant-qbank-1',
      principalUserId: 'invited-learner',
      resourceType: 'question_bank',
      resourceId: privateBank.id,
      tenantId: null,
      grantSource: 'author_invitation',
      grantedBy: 'owner-1',
      status: 'active',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: null,
      usageLimit: null,
    });

    const grantedCheck = await checkQuestionBankAccessWithEntitlement({
      principalUserId: 'invited-learner',
      bankId: privateBank.id,
    });
    expect(grantedCheck.allowed).toBe(true);
    const unlocked = await listQuestionsForBank(privateBank.id, 'invited-learner');
    expect(unlocked).toHaveLength(1);
  });

  it('fails closed in FirestoreQuestionBankRepository when Firebase Admin credentials are not configured', async () => {
    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;

    try {
      const firestoreRepo = new FirestoreQuestionBankRepository();
      expect(firestoreRepo.isConfigured()).toBe(false);

      let caught: unknown;
      try {
        await firestoreRepo.listBanks();
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(QuestionBankRepositoryError);
      expect((caught as QuestionBankRepositoryError).code).toBe(
        'PERSISTENCE_NOT_CONFIGURED',
      );
    } finally {
      if (prevProjectId !== undefined) {
        process.env.FIREBASE_PROJECT_ID = prevProjectId;
      }
      if (prevClientEmail !== undefined) {
        process.env.FIREBASE_CLIENT_EMAIL = prevClientEmail;
      }
      if (prevPrivateKey !== undefined) {
        process.env.FIREBASE_PRIVATE_KEY = prevPrivateKey;
      }
    }
  });
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import {
  GET as questionBankBanksGet,
  POST as questionBankBanksPost,
} from '@/app/api/workspace/question-bank/banks/route';
import {
  GET as questionBankQuestionsGet,
  POST as questionBankQuestionsPost,
} from '@/app/api/workspace/question-bank/questions/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { QuestionBankView } from '@/components/workspace/QuestionBankView';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function createQuestionBankSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-question-bank-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-user-1';
    },
    async verifySessionCookie(sessionCookie) {
      if (sessionCookie === 'cookie-user-1') {
        return {
          uid: 'user-1',
          email: 'learner1@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner One',
          photoURL: null,
          authTime: nowSeconds,
          expiresAt: nowSeconds + 3600,
        };
      }
      if (sessionCookie === 'cookie-user-2') {
        return {
          uid: 'user-2',
          email: 'learner2@studybuddy.test',
          emailVerified: true,
          displayName: 'Learner Two',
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

function buildApiRequest(
  url: string,
  options: {
    method?: 'GET' | 'POST';
    cookieValue?: string;
    includeCsrf?: boolean;
    origin?: string;
    body?: unknown;
  } = {},
): NextRequest {
  const method = options.method ?? 'GET';
  const headers = new Headers();
  if (options.cookieValue) {
    headers.set('cookie', `${SESSION_COOKIE_NAME}=${options.cookieValue}`);
  }
  if (method === 'POST') {
    headers.set('content-type', 'application/json');
    if (options.includeCsrf !== false) {
      headers.set(CSRF_HEADER_NAME, CSRF_HEADER_VALUE);
      headers.set('origin', options.origin ?? 'http://localhost:3000');
      headers.set('host', 'localhost:3000');
    }
  }
  return new NextRequest(url, {
    method,
    headers,
    body:
      method === 'POST' && options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
  });
}

describe('Phase 8 P8-02 — Question Bank API Routes & /app/question-bank Authoring UI', () => {
  let repo: InMemoryQuestionBankRepository;
  let auditRepo: MemoryAuditRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let accessRepo: MemoryAccessRepository;

  beforeEach(() => {
    repo = new InMemoryQuestionBankRepository();
    auditRepo = new MemoryAuditRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    accessRepo = new MemoryAccessRepository();
    setQuestionBankRepositoryForTesting(repo);
    setAuditRepositoryForTesting(auditRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAccessRepositoryForTesting(accessRepo);
    setSessionServiceForTesting(
      createSessionService(createQuestionBankSessionAdapter()),
    );
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
  });

  it('rejects unauthenticated (401) and CSRF-missing (403) requests on /api/workspace/question-bank/*', async () => {
    const unauthBanks = await questionBankBanksGet(
      buildApiRequest('http://localhost:3000/api/workspace/question-bank/banks'),
    );
    expect(unauthBanks.status).toBe(401);
    expect(unauthBanks.headers.get('cache-control')).toBe('no-store');

    const unauthQuestions = await questionBankQuestionsGet(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions?bankId=bank-1',
      ),
    );
    expect(unauthQuestions.status).toBe(401);

    const noCsrfBanks = await questionBankBanksPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/banks',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          includeCsrf: false,
          body: { title: 'Blocked Bank' },
        },
      ),
    );
    expect(noCsrfBanks.status).toBe(403);
    expect(noCsrfBanks.headers.get('cache-control')).toBe('no-store');

    const noCsrfQuestions = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          includeCsrf: false,
          body: {
            action: 'create',
            bankId: 'bank-1',
            questionType: 'numerical',
            stemRichText: 'What is 1+1?',
            marks: 1,
            difficulty: 'easy',
          },
        },
      ),
    );
    expect(noCsrfQuestions.status).toBe(403);
  });

  it('creates personal and institutional question banks via POST /api/workspace/question-bank/banks and enforces active tenant membership (403)', async () => {
    const personalRes = await questionBankBanksPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/banks',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            title: 'User 1 Personal Mechanics Bank',
            scope: 'personal',
            subjectTag: 'physics-mechanics',
            syllabusId: 'syl-jee-1',
            licenceNote: 'Personal study notes',
          },
        },
      ),
    );
    expect(personalRes.status).toBe(201);
    expect(personalRes.headers.get('cache-control')).toBe('no-store');
    const personalPayload = (await personalRes.json()) as {
      bank: { id: string; title: string; scope: string; subjectId: string };
    };
    expect(personalPayload.bank.scope).toBe('personal');
    expect(personalPayload.bank.subjectId).toBe('physics-mechanics');

    // Attempt institutional bank creation without tenant membership -> 403
    const forbiddenInstRes = await questionBankBanksPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/banks',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            title: 'Unauthorized Inst Bank',
            scope: 'institution',
            tenantId: 'inst-alpha',
          },
        },
      ),
    );
    expect(forbiddenInstRes.status).toBe(403);

    // Grant active membership in inst-alpha to user-1 and create institutional bank -> 201
    const nowIso = new Date().toISOString();
    accessRepo.seedInstitution({
      id: 'inst-alpha',
      name: 'Alpha Academy',
      slug: 'alpha-academy',
      status: 'active',
    });
    await accessRepo.upsertMembership({
      institutionId: 'inst-alpha',
      userId: 'user-1',
      membershipStatus: 'active',
      joinedAt: nowIso,
    });

    const allowedInstRes = await questionBankBanksPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/banks',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            title: 'Alpha Academy Physics Bank',
            scope: 'institution',
            tenantId: 'inst-alpha',
          },
        },
      ),
    );
    expect(allowedInstRes.status).toBe(201);

    // GET /api/workspace/question-bank/banks for user-1 sees both banks; user-2 sees neither
    const user1ListRes = await questionBankBanksGet(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/banks',
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(user1ListRes.status).toBe(200);
    const user1List = (await user1ListRes.json()) as {
      banks: Array<{ id: string }>;
    };
    expect(user1List.banks).toHaveLength(2);

    const user2ListRes = await questionBankBanksGet(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/banks',
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(user2ListRes.status).toBe(200);
    const user2List = (await user2ListRes.json()) as {
      banks: Array<{ id: string }>;
    };
    expect(user2List.banks).toHaveLength(0);
  });

  it('supports create, revise (immutable snapshot preservation), and import_draft (0 AI credits, no auto-publish) on /api/workspace/question-bank/questions with non-leaking 404 cross-user isolation', async () => {
    const bankRes = await questionBankBanksPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/banks',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            title: 'Electromagnetism Bank',
            scope: 'personal',
          },
        },
      ),
    );
    const { bank } = (await bankRes.json()) as { bank: { id: string } };

    // 1. Create question (attempting officially_verified as regular learner is downgraded to draft per Principle 15)
    const createRes = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'create',
            bankId: bank.id,
            questionType: 'single_choice_mcq',
            stemRichText: 'What is the SI unit of magnetic flux?',
            options: [
              { id: 'opt-a', label: 'A', text: 'Weber (Wb)', isCorrect: true },
              { id: 'opt-b', label: 'B', text: 'Tesla (T)', isCorrect: false },
            ],
            answerKeySummary: 'A (Weber)',
            marks: 4,
            negativeMarks: 1,
            difficulty: 'medium',
            verificationStatus: 'officially_verified',
            hasOfficialEvidence: true,
            tags: ['magnetism', 'units'],
          },
        },
      ),
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get('cache-control')).toBe('no-store');
    const createdPayload = (await createRes.json()) as {
      question: {
        id: string;
        versionNumber: number;
        verificationStatus: string;
        stemRichText: string;
      };
    };
    expect(createdPayload.question.versionNumber).toBe(1);
    expect(createdPayload.question.verificationStatus).toBe('draft');

    // 2. Revise question -> increments versionNumber to 2 and returns captured snapshot
    const reviseRes = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'revise',
            questionId: createdPayload.question.id,
            stemRichText: 'What is the SI unit of magnetic flux density (B)?',
            options: [
              { id: 'opt-a', label: 'A', text: 'Tesla (T)', isCorrect: true },
              { id: 'opt-b', label: 'B', text: 'Weber (Wb)', isCorrect: false },
            ],
            answerKeySummary: 'A (Tesla)',
            verificationStatus: 'user_reviewed',
          },
        },
      ),
    );
    expect(reviseRes.status).toBe(200);
    const revisedPayload = (await reviseRes.json()) as {
      question: { id: string; versionNumber: number; verificationStatus: string };
      snapshot: { sourceQuestionId: string; sourceVersionNumber: number };
    };
    expect(revisedPayload.question.versionNumber).toBe(2);
    expect(revisedPayload.question.verificationStatus).toBe('user_reviewed');
    expect(revisedPayload.snapshot.sourceQuestionId).toBe(
      createdPayload.question.id,
    );
    expect(revisedPayload.snapshot.sourceVersionNumber).toBe(2);

    // 3. Import draft batch from Prompt Studio -> 201, imported_unverified, autoPublished: false, creditsConsumed: 0
    const importRes = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'import_draft',
            bankId: bank.id,
            sourceLabel: 'Prompt Studio Optics Batch',
            rawPayload: JSON.stringify([
              {
                question_type: 'numerical',
                stem_rich_text:
                  'A convex lens of focal length 20 cm has power in dioptres equal to:',
                answer_key_summary: '5',
                marks: 4,
                difficulty: 'easy',
                verification_status: 'officially_verified',
              },
            ]),
          },
        },
      ),
    );
    expect(importRes.status).toBe(201);
    const importPayload = (await importRes.json()) as {
      questions: Array<{ verificationStatus: string }>;
      stagedCount: number;
      autoPublished: boolean;
      creditsConsumed: number;
    };
    expect(importPayload.stagedCount).toBe(1);
    expect(importPayload.autoPublished).toBe(false);
    expect(importPayload.creditsConsumed).toBe(0);
    expect(importPayload.questions[0]?.verificationStatus).toBe(
      'imported_unverified',
    );

    // 4. Filter questions via GET /api/workspace/question-bank/questions
    const listAllRes = await questionBankQuestionsGet(
      buildApiRequest(
        `http://localhost:3000/api/workspace/question-bank/questions?bankId=${encodeURIComponent(bank.id)}`,
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(listAllRes.status).toBe(200);
    const listAll = (await listAllRes.json()) as { questions: unknown[] };
    expect(listAll.questions).toHaveLength(2);

    const listFilteredRes = await questionBankQuestionsGet(
      buildApiRequest(
        `http://localhost:3000/api/workspace/question-bank/questions?bankId=${encodeURIComponent(bank.id)}&verificationStatus=imported_unverified&query=dioptres`,
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(listFilteredRes.status).toBe(200);
    const listFiltered = (await listFilteredRes.json()) as {
      questions: unknown[];
    };
    expect(listFiltered.questions).toHaveLength(1);

    // 5. Cross-user access returns non-leaking 404
    const crossUserListRes = await questionBankQuestionsGet(
      buildApiRequest(
        `http://localhost:3000/api/workspace/question-bank/questions?bankId=${encodeURIComponent(bank.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(crossUserListRes.status).toBe(404);

    const crossUserReviseRes = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'revise',
            questionId: createdPayload.question.id,
            stemRichText: 'Unauthorized cross-user revision',
          },
        },
      ),
    );
    expect(crossUserReviseRes.status).toBe(404);
  });

  it('returns fail-closed 503 when Question Bank Firestore persistence is unconfigured', async () => {
    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    setQuestionBankRepositoryForTesting(new FirestoreQuestionBankRepository());

    try {
      const res = await questionBankBanksGet(
        buildApiRequest(
          'http://localhost:3000/api/workspace/question-bank/banks',
          { cookieValue: 'cookie-user-1' },
        ),
      );
      expect(res.status).toBe(503);
      expect(res.headers.get('cache-control')).toBe('no-store');
    } finally {
      if (prevProjectId !== undefined) {
        process.env.FIREBASE_PROJECT_ID = prevProjectId;
      }
      if (prevClientEmail !== undefined) {
        process.env.FIREBASE_CLIENT_EMAIL = prevClientEmail;
      }
      if (prevPrivateKey !== undefined) {
        process.env.FIREBASE_PRIVATE_KEY = prevPrivateKey;
      }
    }
  });

  it('wires /app/question-bank into buildLearnerWorkspaceNav and renders QuestionBankView cleanly via SSR with zero #hex literals and zero @/server/ client imports', async () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app/question-bank',
    );
    const qbItem = nav.find((item) => item.href === '/app/question-bank');
    expect(qbItem).toBeDefined();
    expect(qbItem?.label).toBe('Question Bank');
    expect(qbItem?.shortLabel).toBe('QB');
    expect(qbItem?.active).toBe(true);

    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'SSR Verification Bank',
      subjectId: 'physics',
    });
    const question = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is NewtonSecond Law of Motion?',
      options: [
        { id: 'a', label: 'A', text: 'F = dp/dt', isCorrect: true },
        { id: 'b', label: 'B', text: 'F = mv', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
    });

    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(QuestionBankView, {
          userId: 'user-1',
          activeTenantId: null,
          initialBanks: [bank],
          initialQuestions: [question],
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(populatedHtml).toContain('SSR Verification Bank');
    expect(populatedHtml).toContain('What is NewtonSecond Law of Motion?');
    expect(populatedHtml).toContain(
      'Prompt Studio JSON Draft Import (0 AI Credits)',
    );
    expect(populatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const emptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(QuestionBankView, {
          userId: 'user-1',
          activeTenantId: null,
          initialBanks: [],
          initialQuestions: [],
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(emptyHtml).toContain('No Question Banks yet');

    const unconfiguredHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(QuestionBankView, {
          userId: 'user-1',
          activeTenantId: null,
          initialBanks: [],
          initialQuestions: [],
          initialPersistenceAvailable: false,
        }),
      ),
    );
    expect(unconfiguredHtml).toContain(
      'Question Bank persistence is not configured',
    );

    const viewSource = readFileSync(
      resolve(process.cwd(), 'src/components/workspace/QuestionBankView.tsx'),
      'utf8',
    );
    const typesSource = readFileSync(
      resolve(
        process.cwd(),
        'src/components/workspace/questionBankClientTypes.ts',
      ),
      'utf8',
    );
    expect(viewSource).not.toContain('@/server/');
    expect(typesSource).not.toContain('@/server/');
    expect(viewSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(typesSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Phase 8 P8-03 — Question Bank Resilience, Multi-Revision Snapshot Immutability & Draft Import Recovery', () => {
  let repo: InMemoryQuestionBankRepository;
  let auditRepo: MemoryAuditRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let accessRepo: MemoryAccessRepository;

  beforeEach(() => {
    repo = new InMemoryQuestionBankRepository();
    auditRepo = new MemoryAuditRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    accessRepo = new MemoryAccessRepository();
    setQuestionBankRepositoryForTesting(repo);
    setAuditRepositoryForTesting(auditRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAccessRepositoryForTesting(accessRepo);
    setSessionServiceForTesting(
      createSessionService(createQuestionBankSessionAdapter()),
    );
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
  });

  it('preserves byte-for-byte immutable snapshots across multi-revision chains (v1 -> v2 -> v3) for objective, descriptive, case-study, and media questions', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'Multi-Revision Snapshot Bank',
    });

    const objectiveQ = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'v1: What is the charge of an electron?',
      options: [
        { id: 'opt-1', label: 'A', text: '-1.6e-19 C', isCorrect: true },
        { id: 'opt-2', label: 'B', text: '+1.6e-19 C', isCorrect: false },
      ],
      answerKeySummary: 'A (-1.6e-19 C)',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
      tags: ['v1-tag'],
    });

    const descriptiveQ = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'derivation',
      stemRichText: 'v1: Derive the moment of inertia of a uniform rod.',
      rubricText: 'v1: 2 marks setup, 2 marks integration.',
      marks: 4,
      difficulty: 'medium',
      evaluationMethod: 'manual_teacher',
      tags: ['mechanics-v1'],
    });

    const caseStudyQ = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'case_study',
      passageText: 'v1: A Carnot engine operates between 600K and 300K.',
      stemRichText: 'v1: Compute its maximum thermal efficiency.',
      answerKeySummary: 'v1: 50%',
      marks: 4,
      difficulty: 'hard',
      tags: ['thermo-v1'],
    });

    const mediaQ = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'media_question',
      stemRichText: 'v1: Identify the resonance curve with lowest damping.',
      mediaAttachments: [
        {
          id: 'm-1',
          filename: 'resonance_v1.svg',
          mediaType: 'diagram',
          caption: 'v1 resonance graph',
          altText: 'Three amplitude vs frequency curves A, B, C',
          targetSlot: 'stem',
        },
      ],
      options: [
        { id: 'opt-a', label: 'A', text: 'Curve A', isCorrect: true },
        { id: 'opt-b', label: 'B', text: 'Curve B', isCorrect: false },
      ],
      marks: 3,
      difficulty: 'medium',
      tags: ['oscillations-v1'],
    });

    const snapObjV1 = buildImmutableQuestionSnapshot(objectiveQ, 'snap-obj-v1');
    const snapDescV1 = buildImmutableQuestionSnapshot(
      descriptiveQ,
      'snap-desc-v1',
    );
    const snapCaseV1 = buildImmutableQuestionSnapshot(
      caseStudyQ,
      'snap-case-v1',
    );
    const snapMediaV1 = buildImmutableQuestionSnapshot(mediaQ, 'snap-media-v1');

    const snapObjV1Json = JSON.stringify(snapObjV1);
    const snapDescV1Json = JSON.stringify(snapDescV1);
    const snapCaseV1Json = JSON.stringify(snapCaseV1);
    const snapMediaV1Json = JSON.stringify(snapMediaV1);

    // Revise all 4 questions to v2
    const objV2 = await reviseQuestionEntry(objectiveQ.id, 'user-1', {
      stemRichText: 'v2: What is the magnitude of elementary charge e?',
      options: [
        { id: 'opt-1', label: 'A', text: '1.602e-19 C', isCorrect: true },
        { id: 'opt-2', label: 'B', text: '9.109e-31 C', isCorrect: false },
      ],
      marks: 5,
      tags: ['v2-tag'],
    });
    const descV2 = await reviseQuestionEntry(descriptiveQ.id, 'user-1', {
      stemRichText: 'v2: Derive moment of inertia of a thin ring about diameter.',
      rubricText: 'v2: 3 marks perpendicular axis theorem, 2 marks result.',
      marks: 5,
    });
    const caseV2 = await reviseQuestionEntry(caseStudyQ.id, 'user-1', {
      passageText: 'v2: A Carnot engine operates between 800K and 200K.',
      stemRichText: 'v2: Compute efficiency and work output for 1000J input.',
      answerKeySummary: 'v2: 75%, 750J',
      marks: 6,
    });
    const mediaV2 = await reviseQuestionEntry(mediaQ.id, 'user-1', {
      stemRichText: 'v2: Identify the overdamped response curve.',
      mediaAttachments: [
        {
          id: 'm-1',
          filename: 'resonance_v2.svg',
          mediaType: 'diagram',
          caption: 'v2 damping graph',
          altText: 'Updated damping curves',
          targetSlot: 'stem',
        },
      ],
      marks: 4,
    });

    expect(objV2.versionNumber).toBe(2);
    expect(descV2.versionNumber).toBe(2);
    expect(caseV2.versionNumber).toBe(2);
    expect(mediaV2.versionNumber).toBe(2);

    const snapObjV2 = buildImmutableQuestionSnapshot(objV2, 'snap-obj-v2');
    const snapObjV2Json = JSON.stringify(snapObjV2);

    // Revise objective question again to v3 via API route
    const reviseV3Res = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'revise',
            questionId: objectiveQ.id,
            stemRichText: 'v3: Specific charge (e/m) of an electron is approximately:',
            answerKeySummary: '1.76e11 C/kg',
            marks: 6,
          },
        },
      ),
    );
    expect(reviseV3Res.status).toBe(200);
    const v3Payload = (await reviseV3Res.json()) as {
      question: { versionNumber: number };
      snapshot: { sourceVersionNumber: number; stemRichText: string };
    };
    expect(v3Payload.question.versionNumber).toBe(3);
    expect(v3Payload.snapshot.sourceVersionNumber).toBe(3);

    // Earlier v1 and v2 snapshots across all 4 categories remain byte-for-byte identical and frozen
    expect(JSON.stringify(snapObjV1)).toBe(snapObjV1Json);
    expect(JSON.stringify(snapDescV1)).toBe(snapDescV1Json);
    expect(JSON.stringify(snapCaseV1)).toBe(snapCaseV1Json);
    expect(JSON.stringify(snapMediaV1)).toBe(snapMediaV1Json);
    expect(JSON.stringify(snapObjV2)).toBe(snapObjV2Json);
    expect(Object.isFrozen(snapObjV1)).toBe(true);
    expect(Object.isFrozen(snapMediaV1.mediaAttachments[0])).toBe(true);
  });

  it('handles draft-import malformed JSON, invalid questionType rejection, Principle 15 downgrade, and subsequent recovery cleanly', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'Draft Import Recovery Bank',
    });

    // 1. Malformed JSON string -> 400
    const malformedRes = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'import_draft',
            bankId: bank.id,
            rawPayload: '{"questions": [broken-json',
          },
        },
      ),
    );
    expect(malformedRes.status).toBe(400);
    expect(malformedRes.headers.get('cache-control')).toBe('no-store');

    // 2. Payload where all items have invalid question_type -> 400 (zero valid questions staged)
    const invalidTypeRes = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'import_draft',
            bankId: bank.id,
            rawPayload: JSON.stringify({
              questions: [
                {
                  question_type: 'unsupported_quantum_telepathy',
                  stem_rich_text: 'Invalid question type entry',
                  marks: 2,
                },
              ],
            }),
          },
        },
      ),
    );
    expect(invalidTypeRes.status).toBe(400);

    // 3. Mixed batch with valid question + invalid question_type + officially_verified claim + publishTest: true
    // Stages the valid item as imported_unverified (Principle 15), blocks auto-publish, records skipped item, and consumes 0 credits
    const mixedRecoveryRes = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'import_draft',
            bankId: bank.id,
            sourceLabel: 'Recovered Prompt Studio Batch',
            rawPayload: JSON.stringify({
              publishTest: true,
              questions: [
                {
                  question_type: 'invalid_type_to_skip',
                  stem_rich_text: 'Should be skipped cleanly',
                },
                {
                  question_type: 'assertion_reason',
                  stem_rich_text:
                    'Assertion: Current is a scalar quantity. Reason: It obeys algebraic addition.',
                  options: [
                    {
                      id: 'a',
                      label: 'A',
                      text: 'Both Assertion and Reason are true and Reason explains Assertion',
                      isCorrect: true,
                    },
                    {
                      id: 'b',
                      label: 'B',
                      text: 'Both are true',
                      isCorrect: false,
                    },
                  ],
                  verification_status: 'officially_verified',
                  marks: 4,
                  difficulty: 'medium',
                },
              ],
            }),
          },
        },
      ),
    );
    expect(mixedRecoveryRes.status).toBe(201);
    const mixedPayload = (await mixedRecoveryRes.json()) as {
      questions: Array<{
        questionType: string;
        verificationStatus: string;
        sourceAttribution: string;
      }>;
      stagedCount: number;
      autoPublished: boolean;
      skippedItems: Array<{ index: number; reason: string }>;
      warnings: string[];
      creditsConsumed: number;
    };
    expect(mixedPayload.stagedCount).toBe(1);
    expect(mixedPayload.autoPublished).toBe(false);
    expect(mixedPayload.creditsConsumed).toBe(0);
    expect(mixedPayload.skippedItems).toHaveLength(1);
    expect(mixedPayload.questions[0]?.questionType).toBe('assertion_reason');
    expect(mixedPayload.questions[0]?.verificationStatus).toBe(
      'imported_unverified',
    );
    expect(
      mixedPayload.warnings.some((w) =>
        w.includes('Auto-publish directive was blocked'),
      ),
    ).toBe(true);
    expect(
      mixedPayload.warnings.some((w) => w.includes('officially_verified')),
    ).toBe(true);
  });

  it('enforces cross-user 404 isolation across all question actions and fail-closed 503 across bank/question endpoints when persistence is unconfigured', async () => {
    const user1Bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'User 1 Isolated Bank',
    });
    const user1Question = await createQuestionEntry({
      bankId: user1Bank.id,
      ownerUserId: 'user-1',
      questionType: 'numerical',
      stemRichText: 'Find the value of g at height R above Earth surface.',
      answerKeySummary: '2.45 m/s^2',
      marks: 4,
      difficulty: 'medium',
    });

    // Cross-user create in user-1's personal bank -> 404 with Cache-Control: no-store
    const crossCreate = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'create',
            bankId: user1Bank.id,
            questionType: 'numerical',
            stemRichText: 'Cross-user injection attempt',
            marks: 2,
            difficulty: 'easy',
          },
        },
      ),
    );
    expect(crossCreate.status).toBe(404);
    expect(crossCreate.headers.get('cache-control')).toBe('no-store');

    // Cross-user import_draft in user-1's personal bank -> 404 with Cache-Control: no-store
    const crossImport = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'import_draft',
            bankId: user1Bank.id,
            rawPayload: JSON.stringify([
              {
                question_type: 'numerical',
                stem_rich_text: 'Cross-user import attempt',
              },
            ]),
          },
        },
      ),
    );
    expect(crossImport.status).toBe(404);
    expect(crossImport.headers.get('cache-control')).toBe('no-store');

    // Cross-user revise of user-1's question -> 404
    const crossRevise = await questionBankQuestionsPost(
      buildApiRequest(
        'http://localhost:3000/api/workspace/question-bank/questions',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'revise',
            questionId: user1Question.id,
            stemRichText: 'Cross-user tamper',
          },
        },
      ),
    );
    expect(crossRevise.status).toBe(404);

    // Switch to unconfigured Firestore repository -> POST /banks, GET /questions, POST /questions all fail closed with 503
    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevPrivateKey = process.env.FIREBASE_PRIVATE_KEY;
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    setQuestionBankRepositoryForTesting(new FirestoreQuestionBankRepository());

    try {
      const bankPost503 = await questionBankBanksPost(
        buildApiRequest(
          'http://localhost:3000/api/workspace/question-bank/banks',
          {
            method: 'POST',
            cookieValue: 'cookie-user-1',
            body: { title: 'Unconfigured Bank', scope: 'personal' },
          },
        ),
      );
      expect(bankPost503.status).toBe(503);
      expect(bankPost503.headers.get('cache-control')).toBe('no-store');

      const questionsGet503 = await questionBankQuestionsGet(
        buildApiRequest(
          `http://localhost:3000/api/workspace/question-bank/questions?bankId=${encodeURIComponent(user1Bank.id)}`,
          { cookieValue: 'cookie-user-1' },
        ),
      );
      expect(questionsGet503.status).toBe(503);

      const questionsPost503 = await questionBankQuestionsPost(
        buildApiRequest(
          'http://localhost:3000/api/workspace/question-bank/questions',
          {
            method: 'POST',
            cookieValue: 'cookie-user-1',
            body: {
              action: 'create',
              bankId: user1Bank.id,
              questionType: 'numerical',
              stemRichText: 'Unconfigured question write',
              marks: 2,
              difficulty: 'easy',
            },
          },
        ),
      );
      expect(questionsPost503.status).toBe(503);
    } finally {
      if (prevProjectId !== undefined) {
        process.env.FIREBASE_PROJECT_ID = prevProjectId;
      }
      if (prevClientEmail !== undefined) {
        process.env.FIREBASE_CLIENT_EMAIL = prevClientEmail;
      }
      if (prevPrivateKey !== undefined) {
        process.env.FIREBASE_PRIVATE_KEY = prevPrivateKey;
      }
    }
  });

  it('renders filtered-empty, empty-bank, and inline authoring/import error recovery states cleanly via SSR', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'Resilience SSR Bank',
    });
    const question = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'short_answer',
      stemRichText: 'Define Bohr magneton.',
      marks: 2,
      difficulty: 'easy',
    });

    // 1. Filtered-empty state renders "No questions match the current filters" and "Reset filters"
    const filteredEmptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(QuestionBankView, {
          userId: 'user-1',
          activeTenantId: null,
          initialBanks: [bank],
          initialQuestions: [question],
          initialSearchQuery: 'nonexistent-filter-keyword-xyz',
        }),
      ),
    );
    expect(filteredEmptyHtml).toContain(
      'No questions match the current filters',
    );
    expect(filteredEmptyHtml).toContain('Reset filters');

    // 2. Empty-bank (no active filters) renders "This Question Bank has no questions yet" and "Load sample draft"
    const emptyBankHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(QuestionBankView, {
          userId: 'user-1',
          activeTenantId: null,
          initialBanks: [bank],
          initialQuestions: [],
        }),
      ),
    );
    expect(emptyBankHtml).toContain('This Question Bank has no questions yet');
    expect(emptyBankHtml).toContain('Load sample draft');

    // 3. Inline authoring, draft-import, and bank loading error recovery states render retry/recovery actions without losing context
    const errorRecoveryHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(QuestionBankView, {
          userId: 'user-1',
          activeTenantId: null,
          initialBanks: [bank],
          initialQuestions: [question],
          initialError: 'Transient network error while refreshing bank.',
          initialQuestionActionError:
            'Case study questions require passageText.',
          initialImportActionError:
            'Prompt Studio draft import payload is not valid JSON.',
        }),
      ),
    );
    expect(errorRecoveryHtml).toContain('Retry loading questions');
    expect(errorRecoveryHtml).toContain(
      'Your in-progress question draft is preserved below.',
    );
    expect(errorRecoveryHtml).toContain(
      'Your pasted JSON payload is preserved below for editing.',
    );
    expect(errorRecoveryHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});


