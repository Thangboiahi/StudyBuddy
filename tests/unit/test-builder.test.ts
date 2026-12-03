import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AuditEventLogger,
  setAuditRepositoryForTesting,
} from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import {
  EntitlementService,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  createQuestionBank,
  createQuestionEntry,
  reviseQuestionEntry,
  setQuestionBankRepositoryForTesting,
} from '@/server/question-bank/question-bank-service';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import {
  buildCandidateSafePreview,
  checkTestAccessWithEntitlement,
  createTestDraft,
  getPublishedSnapshotById,
  getTestById,
  listPublishedSnapshotsForTest,
  listTestsForOwner,
  publishTestVersion,
  setAssessmentRepositoryForTesting,
  updateTestDraft,
} from '@/server/assessments/assessment-service';
import { FirestoreAssessmentRepository } from '@/server/assessments/firestore-assessment-repository';
import { MemoryAssessmentRepository } from '@/server/assessments/memory-assessment-repository';
import { AssessmentRepositoryError } from '@/server/assessments/types';

describe('Phase 9 Test Builder & Immutable Published Snapshot Core Contracts (P9-01)', () => {
  let assessmentRepo: MemoryAssessmentRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;

  beforeEach(() => {
    assessmentRepo = new MemoryAssessmentRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();

    setAssessmentRepositoryForTesting(assessmentRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setAssessmentRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('creates and validates test drafts across personal, institution, and public scopes while enforcing section and timing rules', async () => {
    const personalBank = await createQuestionBank({
      id: 'bank-phys-1',
      scope: 'personal',
      ownerUserId: 'user-author-1',
      title: 'Mechanics Bank',
    });
    const q1 = await createQuestionEntry({
      id: 'q-kinematics-1',
      bankId: personalBank.id,
      ownerUserId: 'user-author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is the SI unit of acceleration?',
      options: [
        { id: 'opt-a', label: 'A', text: 'm/s^2', isCorrect: true },
        { id: 'opt-b', label: 'B', text: 'm/s', isCorrect: false },
      ],
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
    });

    const personalDraft = await createTestDraft({
      id: 'test-personal-1',
      workspaceScope: 'personal',
      ownerUserId: 'user-author-1',
      title: 'Personal Kinematics Mock',
      overallDurationMinutes: 45,
      timingMode: 'overall',
      sections: [
        {
          id: 'sec-1',
          title: 'Section A — Objective',
          questionRefs: [
            {
              bankId: personalBank.id,
              questionId: q1.id,
              mandatory: true,
            },
          ],
        },
      ],
    });

    expect(personalDraft.schemaVersion).toBe(1);
    expect(personalDraft.status).toBe('draft');
    expect(personalDraft.currentVersionNumber).toBe(0);
    expect(personalDraft.latestPublishedSnapshotId).toBeNull();
    expect(personalDraft.visibility).toBe('private');
    expect(personalDraft.monetizationKind).toBe('free');
    expect(personalDraft.officialRankingFirstAttemptOnly).toBe(true);

    const instDraft = await createTestDraft({
      id: 'test-inst-1',
      workspaceScope: 'institution',
      ownerUserId: 'teacher-1',
      tenantId: 'tenant-oxford-1',
      title: 'Midterm Physics Benchmark',
      overallDurationMinutes: 90,
      timingMode: 'combined',
      sections: [
        {
          id: 'sec-inst-1',
          title: 'Part I — Timed Section',
          timeLimitMinutes: 45,
          questionRefs: [
            {
              bankId: personalBank.id,
              questionId: q1.id,
              mandatory: true,
            },
          ],
        },
      ],
    });
    expect(instDraft.tenantId).toBe('tenant-oxford-1');
    expect(instDraft.visibility).toBe('institution_restricted');
    expect(instDraft.monetizationKind).toBe('institution_included');

    const publicDraft = await createTestDraft({
      id: 'test-public-1',
      workspaceScope: 'public',
      ownerUserId: 'creator-1',
      title: 'Open Physics Challenge',
      overallDurationMinutes: 60,
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      sections: [
        {
          id: 'sec-pub-1',
          title: 'Challenge Section',
          questionRefs: [
            {
              bankId: personalBank.id,
              questionId: q1.id,
              mandatory: true,
            },
          ],
        },
      ],
    });
    expect(publicDraft.visibility).toBe('public_discoverable');
    expect(publicDraft.monetizationKind).toBe('paid');

    // Reject empty sections
    await expect(
      createTestDraft({
        workspaceScope: 'personal',
        ownerUserId: 'user-author-1',
        title: 'Invalid Empty Sections Test',
        overallDurationMinutes: 30,
        sections: [],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_ASSESSMENT_INPUT',
    });

    // Reject sectional timing mode when section timeLimitMinutes is missing
    await expect(
      createTestDraft({
        workspaceScope: 'personal',
        ownerUserId: 'user-author-1',
        title: 'Invalid Sectional Timer Test',
        overallDurationMinutes: 30,
        timingMode: 'sectional',
        sections: [
          {
            title: 'Untimed Section',
            timeLimitMinutes: null,
            questionRefs: [
              {
                bankId: personalBank.id,
                questionId: q1.id,
                mandatory: true,
              },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_ASSESSMENT_INPUT',
    });

    // Reject negative duration or invalid maxAttempts
    await expect(
      createTestDraft({
        workspaceScope: 'personal',
        ownerUserId: 'user-author-1',
        title: 'Negative Duration Test',
        overallDurationMinutes: -15,
        sections: [
          {
            title: 'Section 1',
            questionRefs: [
              {
                bankId: personalBank.id,
                questionId: q1.id,
                mandatory: true,
              },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_ASSESSMENT_INPUT',
    });

    await expect(
      createTestDraft({
        workspaceScope: 'personal',
        ownerUserId: 'user-author-1',
        title: 'Zero Attempts Test',
        overallDurationMinutes: 30,
        maxAttempts: 0,
        sections: [
          {
            title: 'Section 1',
            questionRefs: [
              {
                bankId: personalBank.id,
                questionId: q1.id,
                mandatory: true,
              },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_ASSESSMENT_INPUT',
    });

    // Reject institution scope without tenantId and personal scope with tenantId
    await expect(
      createTestDraft({
        workspaceScope: 'institution',
        ownerUserId: 'teacher-1',
        tenantId: null,
        title: 'Missing Tenant Institutional Test',
        overallDurationMinutes: 60,
        sections: [
          {
            title: 'Section 1',
            questionRefs: [
              {
                bankId: personalBank.id,
                questionId: q1.id,
                mandatory: true,
              },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_ASSESSMENT_INPUT',
    });

    await expect(
      createTestDraft({
        workspaceScope: 'personal',
        ownerUserId: 'user-author-1',
        tenantId: 'tenant-leak',
        title: 'Personal Test With Tenant Leak',
        overallDurationMinutes: 60,
        sections: [
          {
            title: 'Section 1',
            questionRefs: [
              {
                bankId: personalBank.id,
                questionId: q1.id,
                mandatory: true,
              },
            ],
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'INVALID_ASSESSMENT_INPUT',
    });
  });

  it('guarantees published snapshot immutability when both source Question Bank questions and the test draft are subsequently revised, and produces v2 on re-publish', async () => {
    const bank = await createQuestionBank({
      id: 'bank-imm-1',
      scope: 'personal',
      ownerUserId: 'author-1',
      title: 'Thermodynamics Question Bank',
    });

    const qMcq = await createQuestionEntry({
      id: 'q-thermo-mcq',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Original v1 stem: First Law of Thermodynamics states conservation of?',
      options: [
        { id: 'opt-1', label: 'A', text: 'Energy', isCorrect: true },
        { id: 'opt-2', label: 'B', text: 'Entropy', isCorrect: false },
      ],
      answerKeySummary: 'Option A (Energy)',
      explanationRichText: 'Internal energy change equals heat minus work.',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
    });

    const qEssay = await createQuestionEntry({
      id: 'q-thermo-essay',
      bankId: bank.id,
      ownerUserId: 'author-1',
      questionType: 'short_answer',
      stemRichText: 'Original v1 stem: Derive work done in an isothermal process.',
      rubricText: 'Award 3 marks for ideal gas substitution, 3 marks for integration limits.',
      marks: 6,
      negativeMarks: 0,
      difficulty: 'hard',
      evaluationMethod: 'ai_assisted_rubric',
    });

    const draft = await createTestDraft({
      id: 'test-thermo-1',
      workspaceScope: 'personal',
      ownerUserId: 'author-1',
      title: 'Thermodynamics Unit Test v1',
      instructions: 'Original v1 instructions.',
      overallDurationMinutes: 60,
      timingMode: 'sectional',
      sections: [
        {
          id: 'sec-obj',
          title: 'Section 1: Objective',
          timeLimitMinutes: 25,
          questionRefs: [
            {
              bankId: bank.id,
              questionId: qMcq.id,
              mandatory: true,
              marksOverride: 5,
              negativeMarksOverride: 1.25,
            },
          ],
        },
        {
          id: 'sec-desc',
          title: 'Section 2: Derivations',
          timeLimitMinutes: 35,
          questionRefs: [
            {
              bankId: bank.id,
              questionId: qEssay.id,
              mandatory: true,
            },
          ],
        },
      ],
    });

    // Publish v1
    const snapshotV1 = await publishTestVersion(draft.id, 'author-1');
    const snapshotV1SerializedBefore = JSON.stringify(snapshotV1);

    expect(snapshotV1.versionNumber).toBe(1);
    expect(snapshotV1.totalQuestions).toBe(2);
    expect(snapshotV1.totalMarks).toBe(11); // 5 (override) + 6 (source)
    expect(Object.isFrozen(snapshotV1)).toBe(true);
    expect(Object.isFrozen(snapshotV1.sections)).toBe(true);
    expect(
      Object.isFrozen(snapshotV1.sections[0]?.questions[0]?.snapshot),
    ).toBe(true);

    const updatedDraftAfterV1 = await getTestById(draft.id, 'author-1');
    expect(updatedDraftAfterV1?.status).toBe('published');
    expect(updatedDraftAfterV1?.currentVersionNumber).toBe(1);
    expect(updatedDraftAfterV1?.latestPublishedSnapshotId).toBe(snapshotV1.id);

    // Now revise BOTH source Question Bank questions AND the draft TestDefinitionRecord
    await reviseQuestionEntry(qMcq.id, 'author-1', {
      stemRichText: 'Revised v2 stem: What quantity is conserved in an isolated system?',
      options: [
        { id: 'opt-1', label: 'A', text: 'Total Energy (Revised)', isCorrect: true },
        { id: 'opt-2', label: 'B', text: 'Temperature', isCorrect: false },
      ],
      marks: 8,
    });

    await reviseQuestionEntry(qEssay.id, 'author-1', {
      stemRichText: 'Revised v2 stem: Derive work done in an adiabatic expansion.',
      rubricText: 'Revised v2 rubric for adiabatic PV^gamma = const.',
      marks: 10,
    });

    await updateTestDraft(draft.id, 'author-1', {
      title: 'Thermodynamics Unit Test v2 (Revised Draft)',
      instructions: 'Updated v2 instructions.',
      overallDurationMinutes: 75,
      sections: [
        {
          id: 'sec-obj',
          title: 'Section 1: Objective (Updated)',
          timeLimitMinutes: 30,
          questionRefs: [
            {
              bankId: bank.id,
              questionId: qMcq.id,
              mandatory: true,
              marksOverride: 8,
              negativeMarksOverride: 2,
            },
          ],
        },
        {
          id: 'sec-desc',
          title: 'Section 2: Derivations (Updated)',
          timeLimitMinutes: 45,
          questionRefs: [
            {
              bankId: bank.id,
              questionId: qEssay.id,
              mandatory: true,
            },
          ],
        },
      ],
    });

    // Verify v1 PublishedTestSnapshot is byte-for-byte unchanged
    const reloadedV1 = await getPublishedSnapshotById(
      snapshotV1.id,
      'author-1',
    );
    expect(reloadedV1).not.toBeNull();
    expect(JSON.stringify(reloadedV1)).toBe(snapshotV1SerializedBefore);
    expect(
      reloadedV1?.sections[0]?.questions[0]?.snapshot.stemRichText,
    ).toBe(
      'Original v1 stem: First Law of Thermodynamics states conservation of?',
    );
    expect(
      reloadedV1?.sections[0]?.questions[0]?.snapshot.sourceVersionNumber,
    ).toBe(1);
    expect(reloadedV1?.totalMarks).toBe(11);

    // Publish again -> produces v2 alongside v1
    const snapshotV2 = await publishTestVersion(draft.id, 'author-1');
    expect(snapshotV2.versionNumber).toBe(2);
    expect(snapshotV2.id).not.toBe(snapshotV1.id);
    expect(snapshotV2.title).toBe('Thermodynamics Unit Test v2 (Revised Draft)');
    expect(snapshotV2.totalMarks).toBe(18); // 8 + 10
    expect(
      snapshotV2.sections[0]?.questions[0]?.snapshot.sourceVersionNumber,
    ).toBe(2);
    expect(
      snapshotV2.sections[0]?.questions[0]?.snapshot.stemRichText,
    ).toContain('Revised v2 stem');

    const allSnapshots = await listPublishedSnapshotsForTest(
      draft.id,
      'author-1',
    );
    expect(allSnapshots).toHaveLength(2);
    expect(JSON.stringify(allSnapshots[0])).toBe(snapshotV1SerializedBefore);
    expect(allSnapshots[1]?.versionNumber).toBe(2);

    // Verify audit events were emitted cleanly
    const auditEvents = await AuditEventLogger.listEvents(20);
    const eventTypes = auditEvents.map((e) => e.eventType);
    expect(eventTypes).toContain('assessment.test.created');
    expect(eventTypes).toContain('assessment.test.updated');
    expect(eventTypes).toContain('assessment.test.published');
  });

  it('strips all answer keys, isCorrect flags, rubrics, and explanation fields/media in buildCandidateSafePreview', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'author-preview',
      title: 'Organic Chemistry Bank',
    });

    const qWithSecrets = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'author-preview',
      questionType: 'case_study',
      stemRichText: 'Identify the major product of the SN2 reaction shown.',
      passageText: 'Consider a primary alkyl halide reacting with NaOH in aprotic solvent.',
      options: [
        {
          id: 'opt-sn2-a',
          label: 'A',
          text: 'Inverted alcohol product',
          isCorrect: true,
        },
        {
          id: 'opt-sn2-b',
          label: 'B',
          text: 'Racemic mixture',
          isCorrect: false,
        },
      ],
      mediaAttachments: [
        {
          id: 'media-stem-1',
          filename: 'reaction-scheme.png',
          mediaType: 'diagram',
          caption: 'Reaction scheme',
          altText: 'Alkyl halide + OH-',
          targetSlot: 'stem',
        },
        {
          id: 'media-expl-secret',
          filename: 'Confidential-Answer-Mechanism.png',
          mediaType: 'diagram',
          caption: 'Walden inversion solution key',
          altText: 'Secret transition state answer',
          targetSlot: 'explanation',
        },
      ],
      answerKeySummary: 'SECRET_ANSWER_KEY_A_WALDEN_INVERSION',
      explanationRichText: 'SECRET_EXPLANATION_BACKSIDE_ATTACK',
      rubricText: 'SECRET_RUBRIC_AWARD_4_MARKS_FOR_STEREOCENTER_INVERSION',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'hard',
    });

    const draft = await createTestDraft({
      workspaceScope: 'personal',
      ownerUserId: 'author-preview',
      title: 'Organic Chemistry Pre-Release Test',
      overallDurationMinutes: 40,
      resultReleasePolicy: 'manual_after_review',
      sections: [
        {
          title: 'Reaction Mechanisms',
          questionRefs: [
            {
              bankId: bank.id,
              questionId: qWithSecrets.id,
              mandatory: true,
            },
          ],
        },
      ],
    });

    const snapshot = await publishTestVersion(draft.id, 'author-preview');
    const preview = buildCandidateSafePreview(snapshot);
    const serializedPreview = JSON.stringify(preview);

    expect(preview.totalQuestions).toBe(1);
    expect(preview.totalMarks).toBe(4);
    expect(preview.sections[0]?.questions[0]?.stemRichText).toBe(
      'Identify the major product of the SN2 reaction shown.',
    );
    expect(preview.sections[0]?.questions[0]?.mediaAttachments).toHaveLength(1);
    expect(
      preview.sections[0]?.questions[0]?.mediaAttachments[0]?.id,
    ).toBe('media-stem-1');

    // Verify zero pre-release leakage of answer keys, rubrics, or explanations
    const previewQuestion = preview.sections[0]?.questions[0] as unknown as Record<
      string,
      unknown
    >;
    expect('answerKeySummary' in previewQuestion).toBe(false);
    expect('acceptedAnswers' in previewQuestion).toBe(false);
    expect('numericalRange' in previewQuestion).toBe(false);
    expect('rubricText' in previewQuestion).toBe(false);
    expect('rubricSummary' in previewQuestion).toBe(false);
    expect('explanationRichText' in previewQuestion).toBe(false);
    expect('explanation' in previewQuestion).toBe(false);

    for (const opt of preview.sections[0]?.questions[0]?.options ?? []) {
      expect('isCorrect' in (opt as unknown as Record<string, unknown>)).toBe(
        false,
      );
    }

    expect(serializedPreview).not.toContain('isCorrect');
    expect(serializedPreview).not.toContain('SECRET_ANSWER_KEY');
    expect(serializedPreview).not.toContain('SECRET_EXPLANATION');
    expect(serializedPreview).not.toContain('SECRET_RUBRIC');
    expect(serializedPreview).not.toContain('Confidential-Answer-Mechanism.png');
  });

  it('enforces ADR-0009 discoverability vs entitlement separation and resource non-transitivity', async () => {
    const bank = await createQuestionBank({
      scope: 'community',
      ownerUserId: 'creator-9',
      title: 'Creator Bank',
    });
    const q = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'creator-9',
      questionType: 'true_false',
      stemRichText: 'Light is a transverse electromagnetic wave.',
      options: [
        { id: 'tf-1', label: 'T', text: 'True', isCorrect: true },
        { id: 'tf-2', label: 'F', text: 'False', isCorrect: false },
      ],
      marks: 2,
      difficulty: 'easy',
    });

    const freePublicTest = await createTestDraft({
      id: 'test-pub-free',
      workspaceScope: 'public',
      ownerUserId: 'creator-9',
      title: 'Free Public Discovery Test',
      overallDurationMinutes: 20,
      visibility: 'public_discoverable',
      monetizationKind: 'free',
      sections: [
        {
          title: 'Main Section',
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });

    const paidPublicTest = await createTestDraft({
      id: 'test-pub-paid',
      workspaceScope: 'public',
      ownerUserId: 'creator-9',
      title: 'Paid Publicly Discoverable Test',
      overallDurationMinutes: 60,
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      sections: [
        {
          title: 'Main Section',
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });

    // Free public_discoverable allows read even before entitlement grant
    const freeAccess = await checkTestAccessWithEntitlement({
      principalUserId: 'learner-77',
      testId: freePublicTest.id,
      action: 'read',
    });
    expect(freeAccess.allowed).toBe(true);
    expect(freeAccess.reasonCode).toBe('GRANTED_PUBLIC_FREE');

    // Paid public_discoverable denies unauthenticated and unentitled users
    const unauthPaidAccess = await checkTestAccessWithEntitlement({
      principalUserId: null,
      testId: paidPublicTest.id,
      action: 'read',
    });
    expect(unauthPaidAccess.allowed).toBe(false);
    expect(unauthPaidAccess.reasonCode).toBe('DENIED_UNAUTHENTICATED');

    const unentitledPaidAccess = await checkTestAccessWithEntitlement({
      principalUserId: 'learner-77',
      testId: paidPublicTest.id,
      action: 'read',
    });
    expect(unentitledPaidAccess.allowed).toBe(false);
    expect(unentitledPaidAccess.reasonCode).toBe('DENIED_NO_ENTITLEMENT');

    // Non-transitivity: granting a study_plan entitlement with the same ID or referencing it NEVER unlocks the test
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-77',
      resourceType: 'study_plan',
      resourceId: paidPublicTest.id,
      grantSource: 'purchase',
      grantedBy: 'system',
      tenantId: null,
      status: 'active',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'idem-plan-not-test',
    });

    const afterPlanGrant = await checkTestAccessWithEntitlement({
      principalUserId: 'learner-77',
      testId: paidPublicTest.id,
      action: 'read',
    });
    expect(afterPlanGrant.allowed).toBe(false);
    expect(afterPlanGrant.reasonCode).toBe('DENIED_NO_ENTITLEMENT');

    // Explicit test entitlement grant unlocks read and attempt
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'learner-77',
      resourceType: 'test',
      resourceId: paidPublicTest.id,
      grantSource: 'purchase',
      grantedBy: 'system',
      tenantId: null,
      status: 'active',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: null,
      usageLimit: 3,
      idempotencyKey: 'idem-test-purchase-1',
    });

    const afterTestGrant = await checkTestAccessWithEntitlement({
      principalUserId: 'learner-77',
      testId: paidPublicTest.id,
      action: 'attempt',
    });
    expect(afterTestGrant.allowed).toBe(true);
    expect(afterTestGrant.reasonCode).toBe('GRANTED_ENTITLEMENT');
    expect(afterTestGrant.remainingUsage).toBe(3);
  });

  it('enforces cross-user and cross-tenant isolation and fails closed when FirestoreAssessmentRepository is unconfigured', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'owner-alice',
      title: 'Alice Private Bank',
    });
    const q = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'owner-alice',
      questionType: 'numerical',
      stemRichText: 'Compute 12 * 12.',
      answerKeySummary: '144',
      marks: 3,
      difficulty: 'easy',
    });

    const aliceTest = await createTestDraft({
      id: 'alice-private-test',
      workspaceScope: 'personal',
      ownerUserId: 'owner-alice',
      title: 'Alice Private Assessment',
      overallDurationMinutes: 30,
      sections: [
        {
          title: 'Section 1',
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });

    // Another user cannot read, update, or publish Alice's private test
    await expect(getTestById(aliceTest.id, 'intruder-bob')).rejects.toMatchObject({
      code: 'ASSESSMENT_ACCESS_DENIED',
    });

    await expect(
      updateTestDraft(aliceTest.id, 'intruder-bob', {
        title: 'Tampered Title',
      }),
    ).rejects.toMatchObject({
      code: 'ASSESSMENT_ACCESS_DENIED',
    });

    await expect(
      publishTestVersion(aliceTest.id, 'intruder-bob'),
    ).rejects.toMatchObject({
      code: 'ASSESSMENT_ACCESS_DENIED',
    });

    const aliceSnapshot = await publishTestVersion(aliceTest.id, 'owner-alice');
    await expect(
      getPublishedSnapshotById(aliceSnapshot.id, 'intruder-bob'),
    ).rejects.toMatchObject({
      code: 'ASSESSMENT_ACCESS_DENIED',
    });

    const bobList = await listTestsForOwner('intruder-bob');
    expect(bobList).toHaveLength(0);

    // Unconfigured FirestoreAssessmentRepository fails closed across all methods
    const firestoreRepo = new FirestoreAssessmentRepository();
    if (!firestoreRepo.isConfigured()) {
      await expect(
        firestoreRepo.createTest({
          workspaceScope: 'personal',
          ownerUserId: 'owner-alice',
          title: 'Unconfigured Test',
          overallDurationMinutes: 30,
          sections: [
            {
              title: 'S1',
              questionRefs: [
                { bankId: bank.id, questionId: q.id, mandatory: true },
              ],
            },
          ],
        }),
      ).rejects.toThrowError(AssessmentRepositoryError);

      await expect(
        firestoreRepo.getTestById('alice-private-test'),
      ).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });

      await expect(firestoreRepo.listTests()).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });

      await expect(
        firestoreRepo.getPublishedSnapshotById(aliceSnapshot.id),
      ).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });

      await expect(
        firestoreRepo.listPublishedSnapshotsForTest(aliceTest.id),
      ).rejects.toMatchObject({
        code: 'PERSISTENCE_NOT_CONFIGURED',
      });
    }
  });
});

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { GET as assessmentPreviewGet } from '@/app/api/workspace/assessments/preview/route';
import {
  GET as assessmentTestsGet,
  POST as assessmentTestsPost,
} from '@/app/api/workspace/assessments/tests/route';
import { buildLearnerWorkspaceNav } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui/Toast';
import { TestBuilderView } from '@/components/workspace/TestBuilderView';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import {
  AuthServiceError,
  type SessionAuthAdapter,
} from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';

function createTestBuilderSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return {
    providerName: 'mock-test-builder-session-adapter',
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

function buildTestBuilderApiRequest(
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

describe('Phase 9 P9-02 — Test Builder API Routes & /app/tests Configuration, Preview & Publish UI', () => {
  let assessmentRepo: MemoryAssessmentRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;

  beforeEach(() => {
    assessmentRepo = new MemoryAssessmentRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();

    setAssessmentRepositoryForTesting(assessmentRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setAccessRepositoryForTesting(accessRepo);
    setSessionServiceForTesting(
      createSessionService(createTestBuilderSessionAdapter()),
    );
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('rejects unauthenticated (401) and CSRF-missing (403) requests on /api/workspace/assessments/*', async () => {
    const unauthTests = await assessmentTestsGet(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
      ),
    );
    expect(unauthTests.status).toBe(401);
    expect(unauthTests.headers.get('cache-control')).toBe('no-store');

    const unauthPreview = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/preview?snapshotId=snap-1',
      ),
    );
    expect(unauthPreview.status).toBe(401);
    expect(unauthPreview.headers.get('cache-control')).toBe('no-store');

    const noCsrfPost = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          includeCsrf: false,
          body: {
            action: 'create',
            title: 'Blocked Test',
            overallDurationMinutes: 60,
            sections: [{ title: 'Sec 1', questionRefs: [] }],
          },
        },
      ),
    );
    expect(noCsrfPost.status).toBe(403);
    expect(noCsrfPost.headers.get('cache-control')).toBe('no-store');
  });

  it('supports create, update, publish (v1 and v2 immutable snapshots), and cross-user 404 isolation on /api/workspace/assessments/tests', async () => {
    const bank = await createQuestionBank({
      id: 'bank-api-1',
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'User 1 Physics Bank',
    });

    const q1 = await createQuestionEntry({
      id: 'q-api-1',
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'v1 stem: What is escape velocity on Earth?',
      options: [
        { id: 'opt-1', label: 'A', text: '11.2 km/s', isCorrect: true },
        { id: 'opt-2', label: 'B', text: '7.9 km/s', isCorrect: false },
      ],
      answerKeySummary: 'A (11.2 km/s)',
      rubricText: 'SECRET_RUBRIC_ESCAPE_VELOCITY',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
    });

    // Unauthorized institution scope returns 403
    const forbiddenInstRes = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'create',
            workspaceScope: 'institution',
            tenantId: 'tenant-unauthorized',
            title: 'Unauthorized Institutional Test',
            overallDurationMinutes: 60,
            sections: [
              {
                title: 'Section 1',
                questionRefs: [
                  { bankId: bank.id, questionId: q1.id, mandatory: true },
                ],
              },
            ],
          },
        },
      ),
    );
    expect(forbiddenInstRes.status).toBe(403);

    // Invalid sectional timing without timeLimitMinutes returns 400
    const badTimingRes = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'create',
            workspaceScope: 'personal',
            title: 'Invalid Sectional Timer Draft',
            timingMode: 'sectional',
            overallDurationMinutes: 45,
            sections: [
              {
                title: 'Untimed Section',
                timeLimitMinutes: null,
                questionRefs: [
                  { bankId: bank.id, questionId: q1.id, mandatory: true },
                ],
              },
            ],
          },
        },
      ),
    );
    expect(badTimingRes.status).toBe(400);

    // Valid personal draft create -> 201
    const createRes = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'create',
            workspaceScope: 'personal',
            title: 'Gravitation Mock Test',
            timingMode: 'combined',
            overallDurationMinutes: 60,
            sections: [
              {
                id: 'sec-grav-1',
                title: 'Section A · Orbital Mechanics',
                timeLimitMinutes: 30,
                questionRefs: [
                  {
                    bankId: bank.id,
                    questionId: q1.id,
                    mandatory: true,
                    marksOverride: 5,
                  },
                ],
              },
            ],
          },
        },
      ),
    );
    expect(createRes.status).toBe(201);
    expect(createRes.headers.get('cache-control')).toBe('no-store');
    const createdBody = (await createRes.json()) as {
      test: { id: string; title: string; currentVersionNumber: number };
    };
    expect(createdBody.test.currentVersionNumber).toBe(0);

    // Publish v1 -> 201
    const publishV1Res = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'publish',
            testId: createdBody.test.id,
          },
        },
      ),
    );
    expect(publishV1Res.status).toBe(201);
    const publishV1Body = (await publishV1Res.json()) as {
      snapshot: {
        id: string;
        versionNumber: number;
        totalMarks: number;
        sections: Array<{
          questions: Array<{
            snapshot: { stemRichText: string; sourceVersionNumber: number };
          }>;
        }>;
      };
      test: { status: string; currentVersionNumber: number };
    };
    expect(publishV1Body.snapshot.versionNumber).toBe(1);
    expect(publishV1Body.snapshot.totalMarks).toBe(5);
    expect(publishV1Body.test.status).toBe('published');
    expect(publishV1Body.test.currentVersionNumber).toBe(1);
    const v1JsonBefore = JSON.stringify(publishV1Body.snapshot);

    // Revise source question AND update test draft
    await reviseQuestionEntry(q1.id, 'user-1', {
      stemRichText: 'v2 stem: What is orbital velocity at Earth surface?',
    });

    const updateRes = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'update',
            testId: createdBody.test.id,
            title: 'Gravitation Mock Test (Updated Draft)',
            overallDurationMinutes: 75,
          },
        },
      ),
    );
    expect(updateRes.status).toBe(200);

    // Publish v2 -> 201
    const publishV2Res = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'publish',
            testId: createdBody.test.id,
          },
        },
      ),
    );
    expect(publishV2Res.status).toBe(201);
    const publishV2Body = (await publishV2Res.json()) as {
      snapshot: {
        id: string;
        versionNumber: number;
        sections: Array<{
          questions: Array<{
            snapshot: { stemRichText: string; sourceVersionNumber: number };
          }>;
        }>;
      };
    };
    expect(publishV2Body.snapshot.versionNumber).toBe(2);
    expect(
      publishV2Body.snapshot.sections[0]?.questions[0]?.snapshot
        .sourceVersionNumber,
    ).toBe(2);

    // GET single test with snapshots
    const getSingleRes = await assessmentTestsGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/tests?testId=${encodeURIComponent(createdBody.test.id)}`,
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(getSingleRes.status).toBe(200);
    const singleBody = (await getSingleRes.json()) as {
      test: { id: string; currentVersionNumber: number };
      snapshots: unknown[];
    };
    expect(singleBody.snapshots).toHaveLength(2);
    expect(JSON.stringify(singleBody.snapshots[0])).toBe(v1JsonBefore);

    // Cross-user GET or update returns non-leaking 404
    const crossGetRes = await assessmentTestsGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/tests?testId=${encodeURIComponent(createdBody.test.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(crossGetRes.status).toBe(404);

    const crossUpdateRes = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-2',
          body: {
            action: 'update',
            testId: createdBody.test.id,
            title: 'Intruder Edit',
          },
        },
      ),
    );
    expect(crossUpdateRes.status).toBe(404);
  });

  it('enforces entitlement checks and strips all answer keys, rubrics, and explanations on GET /api/workspace/assessments/preview', async () => {
    const bank = await createQuestionBank({
      scope: 'community',
      ownerUserId: 'user-1',
      title: 'Public Series Bank',
    });
    const qSecret = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'Which particle mediates the electromagnetic force?',
      options: [
        { id: 'opt-photon', label: 'A', text: 'Photon', isCorrect: true },
        { id: 'opt-gluon', label: 'B', text: 'Gluon', isCorrect: false },
      ],
      answerKeySummary: 'TOP_SECRET_ANSWER_PHOTON',
      explanationRichText: 'TOP_SECRET_EXPLANATION_QED',
      rubricText: 'TOP_SECRET_RUBRIC_TEXT',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'easy',
    });

    const paidTest = await createTestDraft({
      id: 'paid-series-test-1',
      workspaceScope: 'public',
      ownerUserId: 'user-1',
      title: 'Paid Particle Physics Test',
      overallDurationMinutes: 45,
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      sections: [
        {
          title: 'Gauge Bosons',
          questionRefs: [
            { bankId: bank.id, questionId: qSecret.id, mandatory: true },
          ],
        },
      ],
    });
    const paidSnap = await publishTestVersion(paidTest.id, 'user-1');

    // Missing snapshotId -> 400
    const missingParamRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/preview',
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(missingParamRes.status).toBe(400);

    // Unknown snapshotId -> 404
    const notFoundRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/preview?snapshotId=non-existent-snap',
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(notFoundRes.status).toBe(404);

    // Unentitled user-2 requesting public_discoverable + paid snapshot -> 403
    const unentitledRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(paidSnap.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(unentitledRes.status).toBe(403);

    // Grant test entitlement to user-2 -> now 200 with zero answer keys or rubrics
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'user-2',
      resourceType: 'test',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'system',
      tenantId: null,
      status: 'active',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: null,
      usageLimit: 2,
      idempotencyKey: 'idem-preview-entitlement-1',
    });

    const entitledRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(paidSnap.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(entitledRes.status).toBe(200);
    expect(entitledRes.headers.get('cache-control')).toBe('no-store');
    const previewBodyText = await entitledRes.text();
    expect(previewBodyText).not.toContain('isCorrect');
    expect(previewBodyText).not.toContain('TOP_SECRET_ANSWER_PHOTON');
    expect(previewBodyText).not.toContain('TOP_SECRET_EXPLANATION_QED');
    expect(previewBodyText).not.toContain('TOP_SECRET_RUBRIC_TEXT');
  });

  it('returns fail-closed 503 when Assessment Firestore persistence is unconfigured', async () => {
    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    setAssessmentRepositoryForTesting(new FirestoreAssessmentRepository());

    try {
      const res = await assessmentTestsGet(
        buildTestBuilderApiRequest(
          'http://localhost:3000/api/workspace/assessments/tests',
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

  it('wires /app/tests into buildLearnerWorkspaceNav and renders TestBuilderView cleanly via SSR across populated, empty, filtered, error, and 503 states with zero #hex literals and zero @/server/ client imports', async () => {
    const nav = buildLearnerWorkspaceNav(
      { roles: ['independent_learner'], memberships: [] },
      '/app/tests',
    );
    const tbItem = nav.find((item) => item.href === '/app/tests');
    expect(tbItem).toBeDefined();
    expect(tbItem?.label).toBe('Test Builder');
    expect(tbItem?.shortLabel).toBe('TB');
    expect(tbItem?.active).toBe(true);

    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'SSR Mechanics Bank',
    });
    const q = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is Newton second law of motion?',
      options: [
        { id: 'opt-a', label: 'A', text: 'F = dp/dt', isCorrect: true },
        { id: 'opt-b', label: 'B', text: 'F = mv', isCorrect: false },
      ],
      answerKeySummary: 'SECRET_SSR_ANSWER_KEY',
      rubricText: 'SECRET_SSR_RUBRIC',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
    });

    const test = await createTestDraft({
      workspaceScope: 'personal',
      ownerUserId: 'user-1',
      title: 'SSR Classical Mechanics Mock',
      overallDurationMinutes: 60,
      sections: [
        {
          id: 'sec-ssr-1',
          title: 'Dynamics Section',
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });
    const snapshot = await publishTestVersion(test.id, 'user-1');
    const preview = buildCandidateSafePreview(snapshot);

    const populatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(TestBuilderView, {
          userId: 'user-1',
          activeTenantId: null,
          initialTests: [test],
          initialSnapshotsByTestId: { [test.id]: [snapshot] },
          initialBanks: [bank],
          initialQuestionsByBankId: { [bank.id]: [q] },
          initialPreview: preview,
        }),
      ),
    );

    expect(populatedHtml).toContain('SSR Classical Mechanics Mock');
    expect(populatedHtml).toContain('Snapshot v1');
    expect(populatedHtml).toContain(
      'Candidate-Safe Preview · Answer Keys, Rubrics &amp; Explanations Stripped Pre-Release',
    );
    expect(populatedHtml).not.toContain('SECRET_SSR_ANSWER_KEY');
    expect(populatedHtml).not.toContain('SECRET_SSR_RUBRIC');

    // Filtered-empty state renders Reset filters recovery action
    const filteredEmptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(TestBuilderView, {
          userId: 'user-1',
          activeTenantId: null,
          initialTests: [test],
          initialSnapshotsByTestId: { [test.id]: [snapshot] },
          initialBanks: [bank],
          initialQuestionsByBankId: { [bank.id]: [q] },
          initialSearchQuery: 'non-existent-keyword-xyz',
        }),
      ),
    );
    expect(filteredEmptyHtml).toContain('No tests match your current filters');
    expect(filteredEmptyHtml).toContain('Reset filters');

    // Persistence unavailable state
    const unconfiguredHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(TestBuilderView, {
          userId: 'user-1',
          activeTenantId: null,
          initialTests: [],
          initialSnapshotsByTestId: {},
          initialBanks: [],
          initialQuestionsByBankId: {},
          initialPersistenceAvailable: false,
        }),
      ),
    );
    expect(unconfiguredHtml).toContain(
      'Assessment persistence is not configured',
    );

    // Verify zero #hex literals and zero @/server/ imports in client files
    const viewSource = readFileSync(
      resolve(process.cwd(), 'src/components/workspace/TestBuilderView.tsx'),
      'utf8',
    );
    const typesSource = readFileSync(
      resolve(
        process.cwd(),
        'src/components/workspace/testBuilderClientTypes.ts',
      ),
      'utf8',
    );
    expect(viewSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(typesSource).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(viewSource).not.toContain('@/server/');
    expect(typesSource).not.toContain('@/server/');
  });
});

describe('Phase 9 P9-03 — Test Builder Resilience, Multi-Version Snapshot Immutability & Zero-Leakage Preview Matrix', () => {
  let assessmentRepo: MemoryAssessmentRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;

  beforeEach(() => {
    assessmentRepo = new MemoryAssessmentRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();

    setAssessmentRepositoryForTesting(assessmentRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setAccessRepositoryForTesting(accessRepo);
    setSessionServiceForTesting(
      createSessionService(createTestBuilderSessionAdapter()),
    );
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('preserves multi-version (v1 -> v2 -> v3) snapshot immutability byte-for-byte across source Question Bank revisions and POST /api/workspace/assessments/tests draft updates', async () => {
    const bank = await createQuestionBank({
      id: 'bank-p9-03-multi',
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'Electrodynamics Question Bank',
    });

    const qMcq = await createQuestionEntry({
      id: 'q-p9-03-mcq',
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'v1 stem: Gauss law relates electric flux to?',
      options: [
        { id: 'opt-a', label: 'A', text: 'Enclosed charge', isCorrect: true },
        { id: 'opt-b', label: 'B', text: 'Magnetic dipole', isCorrect: false },
      ],
      answerKeySummary: 'A (Enclosed charge)',
      marks: 4,
      negativeMarks: 1,
      difficulty: 'medium',
    });

    const qNum = await createQuestionEntry({
      id: 'q-p9-03-num',
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'numerical',
      stemRichText: 'v1 stem: Calculate capacitance (uF) for Q=10uC, V=2V.',
      answerKeySummary: '5 uF (4.99 - 5.01)',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'medium',
    });

    // Create draft via API
    const createRes = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'create',
            workspaceScope: 'personal',
            title: 'Electrodynamics Benchmark v1',
            timingMode: 'overall',
            overallDurationMinutes: 45,
            sections: [
              {
                id: 'sec-electro-1',
                title: 'Section 1 · Electrostatics',
                questionRefs: [
                  {
                    bankId: bank.id,
                    questionId: qMcq.id,
                    mandatory: true,
                    marksOverride: 4,
                  },
                ],
              },
            ],
          },
        },
      ),
    );
    expect(createRes.status).toBe(201);
    const { test: createdTest } = (await createRes.json()) as {
      test: { id: string };
    };

    // Publish v1
    const pubV1Res = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: { action: 'publish', testId: createdTest.id },
        },
      ),
    );
    expect(pubV1Res.status).toBe(201);
    const { snapshot: snapV1 } = (await pubV1Res.json()) as {
      snapshot: {
        id: string;
        versionNumber: number;
        totalMarks: number;
        totalQuestions: number;
      };
    };
    const snapV1Json = JSON.stringify(snapV1);
    expect(snapV1.versionNumber).toBe(1);
    expect(snapV1.totalQuestions).toBe(1);
    expect(snapV1.totalMarks).toBe(4);

    // Revise qMcq in Question Bank and update draft sections/timing/marks for v2
    await reviseQuestionEntry(qMcq.id, 'user-1', {
      stemRichText:
        'v2 stem: Differential form of Gauss law involves divergence of E equal to?',
      marks: 6,
    });

    const updateForV2Res = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'update',
            testId: createdTest.id,
            title: 'Electrodynamics Benchmark v2',
            timingMode: 'sectional',
            overallDurationMinutes: 60,
            sections: [
              {
                id: 'sec-electro-1',
                title: 'Section 1 · Electrostatics (Timed)',
                timeLimitMinutes: 30,
                questionRefs: [
                  {
                    bankId: bank.id,
                    questionId: qMcq.id,
                    mandatory: true,
                    marksOverride: 6,
                  },
                ],
              },
              {
                id: 'sec-electro-2',
                title: 'Section 2 · Capacitance Numerical',
                timeLimitMinutes: 30,
                questionRefs: [
                  {
                    bankId: bank.id,
                    questionId: qNum.id,
                    mandatory: true,
                    marksOverride: 5,
                  },
                ],
              },
            ],
          },
        },
      ),
    );
    expect(updateForV2Res.status).toBe(200);

    // Publish v2
    const pubV2Res = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: { action: 'publish', testId: createdTest.id },
        },
      ),
    );
    expect(pubV2Res.status).toBe(201);
    const { snapshot: snapV2 } = (await pubV2Res.json()) as {
      snapshot: {
        id: string;
        versionNumber: number;
        totalMarks: number;
        totalQuestions: number;
      };
    };
    const snapV2Json = JSON.stringify(snapV2);
    expect(snapV2.versionNumber).toBe(2);
    expect(snapV2.totalQuestions).toBe(2);
    expect(snapV2.totalMarks).toBe(11);

    // Revise qNum and update draft again for v3
    await reviseQuestionEntry(qNum.id, 'user-1', {
      stemRichText:
        'v2 stem: Calculate energy stored (uJ) in a 5uF capacitor at 2V.',
      answerKeySummary: '10 uJ (9.99 - 10.01)',
      marks: 8,
    });

    await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: {
            action: 'update',
            testId: createdTest.id,
            title: 'Electrodynamics Benchmark v3',
            overallDurationMinutes: 90,
          },
        },
      ),
    );

    const pubV3Res = await assessmentTestsPost(
      buildTestBuilderApiRequest(
        'http://localhost:3000/api/workspace/assessments/tests',
        {
          method: 'POST',
          cookieValue: 'cookie-user-1',
          body: { action: 'publish', testId: createdTest.id },
        },
      ),
    );
    expect(pubV3Res.status).toBe(201);

    // Verify all 3 snapshots coexist and v1 & v2 remain byte-for-byte identical
    const getTestRes = await assessmentTestsGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/tests?testId=${encodeURIComponent(createdTest.id)}`,
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(getTestRes.status).toBe(200);
    const { snapshots } = (await getTestRes.json()) as {
      snapshots: Array<{ id: string; versionNumber: number }>;
    };
    expect(snapshots).toHaveLength(3);
    expect(JSON.stringify(snapshots[0])).toBe(snapV1Json);
    expect(JSON.stringify(snapshots[1])).toBe(snapV2Json);
    expect(snapshots[2]?.versionNumber).toBe(3);
  });

  it('guarantees zero pre-release leakage across objective MCQ, numerical range, descriptive rubric, and explanation-slot media on GET /api/workspace/assessments/preview', async () => {
    const bank = await createQuestionBank({
      id: 'bank-zero-leak',
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'Zero Leakage Verification Bank',
    });

    const qObjective = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'multiple_choice_mcq',
      stemRichText: 'Select all conserved quantities in an elastic collision.',
      options: [
        {
          id: 'opt-mom',
          label: 'A',
          text: 'Linear Momentum',
          isCorrect: true,
        },
        {
          id: 'opt-ke',
          label: 'B',
          text: 'Kinetic Energy',
          isCorrect: true,
        },
        {
          id: 'opt-vel',
          label: 'C',
          text: 'Relative speed reversal with same direction',
          isCorrect: false,
        },
      ],
      answerKeySummary: 'LEAK_CHECK_OBJECTIVE_KEY_A_AND_B',
      explanationRichText: 'LEAK_CHECK_OBJECTIVE_EXPLANATION',
      marks: 4,
      negativeMarks: 2,
      difficulty: 'medium',
    });

    const qNumerical = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'numerical',
      stemRichText: 'Find the wavelength (nm) of a 2 eV photon (use hc = 1240 eV·nm).',
      answerKeySummary: 'LEAK_CHECK_NUMERICAL_620_NM (619.5 - 620.5)',
      explanationRichText: 'LEAK_CHECK_NUMERICAL_EXPLANATION_1240_DIV_2',
      marks: 4,
      negativeMarks: 0,
      difficulty: 'easy',
    });

    const qDescriptive = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'derivation',
      stemRichText: 'Derive the time period of a physical pendulum.',
      rubricText: 'LEAK_CHECK_DESCRIPTIVE_RUBRIC_TORQUE_SMALL_ANGLE',
      answerKeySummary: 'LEAK_CHECK_DESCRIPTIVE_KEY_2PI_SQRT_I_MGD',
      explanationRichText: 'LEAK_CHECK_DESCRIPTIVE_EXPLANATION',
      mediaAttachments: [
        {
          id: 'stem-diagram-pendulum',
          filename: 'pendulum-pivot.svg',
          mediaType: 'diagram',
          caption: 'Pendulum pivot diagram',
          altText: 'Rigid body pivoted at point O',
          targetSlot: 'stem',
        },
        {
          id: 'expl-diagram-secret',
          filename: 'LEAK_CHECK_EXPLANATION_MEDIA.svg',
          mediaType: 'diagram',
          caption: 'LEAK_CHECK_EXPLANATION_CAPTION',
          altText: 'Solution derivation steps',
          targetSlot: 'explanation',
        },
      ],
      marks: 8,
      negativeMarks: 0,
      difficulty: 'hard',
      evaluationMethod: 'manual_teacher',
    });

    const test = await createTestDraft({
      workspaceScope: 'personal',
      ownerUserId: 'user-1',
      title: 'Comprehensive Zero-Leakage Assessment',
      overallDurationMinutes: 60,
      resultReleasePolicy: 'scheduled_release',
      sections: [
        {
          title: 'All Question Categories',
          questionRefs: [
            { bankId: bank.id, questionId: qObjective.id, mandatory: true },
            { bankId: bank.id, questionId: qNumerical.id, mandatory: true },
            { bankId: bank.id, questionId: qDescriptive.id, mandatory: true },
          ],
        },
      ],
    });

    const snapshot = await publishTestVersion(test.id, 'user-1');

    const previewRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(snapshot.id)}`,
        { cookieValue: 'cookie-user-1' },
      ),
    );
    expect(previewRes.status).toBe(200);
    expect(previewRes.headers.get('cache-control')).toBe('no-store');

    const rawJson = await previewRes.text();
    expect(rawJson).not.toContain('isCorrect');
    expect(rawJson).not.toContain('answerKeySummary');
    expect(rawJson).not.toContain('acceptedAnswers');
    expect(rawJson).not.toContain('numericalRange');
    expect(rawJson).not.toContain('rubricText');
    expect(rawJson).not.toContain('rubricSummary');
    expect(rawJson).not.toContain('explanationRichText');
    expect(rawJson).not.toContain('LEAK_CHECK_');
    expect(rawJson).toContain('pendulum-pivot.svg');
  });

  it('enforces the full ADR-0009 entitlement & non-transitivity matrix on GET /api/workspace/assessments/preview and fails closed with 503 when persistence is unconfigured', async () => {
    const bank = await createQuestionBank({
      scope: 'community',
      ownerUserId: 'user-1',
      title: 'Matrix Community Bank',
    });
    const q = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'true_false',
      stemRichText: 'Entropy of an isolated system never decreases.',
      options: [
        { id: 't', label: 'T', text: 'True', isCorrect: true },
        { id: 'f', label: 'F', text: 'False', isCorrect: false },
      ],
      marks: 2,
      difficulty: 'easy',
    });

    const freeTest = await createTestDraft({
      id: 'matrix-free-test',
      workspaceScope: 'public',
      ownerUserId: 'user-1',
      title: 'Public Discoverable Free Test',
      overallDurationMinutes: 20,
      visibility: 'public_discoverable',
      monetizationKind: 'free',
      sections: [
        {
          title: 'Main',
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });
    const freeSnap = await publishTestVersion(freeTest.id, 'user-1');

    const paidTest = await createTestDraft({
      id: 'matrix-paid-test',
      workspaceScope: 'public',
      ownerUserId: 'user-1',
      title: 'Public Discoverable Paid Test',
      overallDurationMinutes: 45,
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      sections: [
        {
          title: 'Main',
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });
    const paidSnap = await publishTestVersion(paidTest.id, 'user-1');

    // 1. public_discoverable + free allows another authenticated learner (user-2) to preview (200)
    const freePreviewRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(freeSnap.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(freePreviewRes.status).toBe(200);
    expect(freePreviewRes.headers.get('cache-control')).toBe('no-store');

    // 2. Granting a study_plan entitlement with the same resourceId does NOT unlock the paid test (ADR-0009 non-transitivity -> 403)
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'user-2',
      resourceType: 'study_plan',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'system',
      tenantId: null,
      status: 'active',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: null,
      usageLimit: null,
      idempotencyKey: 'idem-non-transitive-study-plan-p9-03',
    });

    const nonTransitiveRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(paidSnap.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(nonTransitiveRes.status).toBe(403);
    expect(nonTransitiveRes.headers.get('cache-control')).toBe('no-store');

    // 3. Granting an explicit "test" entitlement unlocks preview (200)
    await EntitlementService.grantEntitlementIdempotent({
      principalUserId: 'user-2',
      resourceType: 'test',
      resourceId: paidTest.id,
      grantSource: 'purchase',
      grantedBy: 'system',
      tenantId: null,
      status: 'active',
      startsAt: new Date(Date.now() - 60_000).toISOString(),
      endsAt: null,
      usageLimit: 5,
      idempotencyKey: 'idem-explicit-test-grant-p9-03',
    });

    const unlockedRes = await assessmentPreviewGet(
      buildTestBuilderApiRequest(
        `http://localhost:3000/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(paidSnap.id)}`,
        { cookieValue: 'cookie-user-2' },
      ),
    );
    expect(unlockedRes.status).toBe(200);
    expect(unlockedRes.headers.get('cache-control')).toBe('no-store');

    // 4. Unconfigured Firestore fails closed with 503 on both /tests POST and /preview GET
    const prevProjectId = process.env.FIREBASE_PROJECT_ID;
    const prevClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const prevPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.FIREBASE_CLIENT_EMAIL;
    delete process.env.FIREBASE_PRIVATE_KEY;
    setAssessmentRepositoryForTesting(new FirestoreAssessmentRepository());

    try {
      const preview503 = await assessmentPreviewGet(
        buildTestBuilderApiRequest(
          `http://localhost:3000/api/workspace/assessments/preview?snapshotId=${encodeURIComponent(freeSnap.id)}`,
          { cookieValue: 'cookie-user-1' },
        ),
      );
      expect(preview503.status).toBe(503);
      expect(preview503.headers.get('cache-control')).toBe('no-store');

      const post503 = await assessmentTestsPost(
        buildTestBuilderApiRequest(
          'http://localhost:3000/api/workspace/assessments/tests',
          {
            method: 'POST',
            cookieValue: 'cookie-user-1',
            body: {
              action: 'publish',
              testId: freeTest.id,
            },
          },
        ),
      );
      expect(post503.status).toBe(503);
      expect(post503.headers.get('cache-control')).toBe('no-store');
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

  it('renders TestBuilderView zero-tests, zero-question-banks, and inline error-recovery states while preserving unsaved author draft inputs', async () => {
    const bank = await createQuestionBank({
      scope: 'personal',
      ownerUserId: 'user-1',
      title: 'Resilience Bank',
    });
    const q = await createQuestionEntry({
      bankId: bank.id,
      ownerUserId: 'user-1',
      questionType: 'single_choice_mcq',
      stemRichText: 'What is Hooke law?',
      options: [
        { id: 'opt-1', label: 'A', text: 'F = -kx', isCorrect: true },
        { id: 'opt-2', label: 'B', text: 'F = kx^2', isCorrect: false },
      ],
      marks: 4,
      difficulty: 'easy',
    });
    const draftTest = await createTestDraft({
      workspaceScope: 'personal',
      ownerUserId: 'user-1',
      title: 'Unsaved Author Draft Preservation Test',
      overallDurationMinutes: 55,
      visibility: 'public_discoverable',
      monetizationKind: 'paid',
      sections: [
        {
          id: 'sec-preserve-1',
          title: 'Elasticity Section A',
          questionRefs: [{ bankId: bank.id, questionId: q.id, mandatory: true }],
        },
      ],
    });

    // Zero tests + zero banks empty state recovery
    const zeroTestsAndBanksHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(TestBuilderView, {
          userId: 'user-1',
          activeTenantId: null,
          initialTests: [],
          initialSnapshotsByTestId: {},
          initialBanks: [],
          initialQuestionsByBankId: {},
        }),
      ),
    );
    expect(zeroTestsAndBanksHtml).toContain('No test drafts created yet');
    expect(zeroTestsAndBanksHtml).toContain('Create Test Draft');

    // Populated test with zero question banks + inline errors (workspace error, create error, editor error, preview error)
    const errorRecoveryHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(TestBuilderView, {
          userId: 'user-1',
          activeTenantId: null,
          initialTests: [draftTest],
          initialSnapshotsByTestId: { [draftTest.id]: [] },
          initialBanks: [],
          initialQuestionsByBankId: {},
          initialError: 'Transient network timeout while refreshing workspace.',
          initialCreateError: 'Sectional timer required for sectional mode.',
          initialEditorError: 'Could not publish snapshot without valid question.',
          initialPreviewError: 'Temporary preview fetch error.',
        }),
      ),
    );

    // Verify all recovery actions and inline dismissible alerts render WITHOUT discarding draftTest title/section
    expect(errorRecoveryHtml).toContain('Retry refresh');
    expect(errorRecoveryHtml).toContain('Retry preview');
    expect(errorRecoveryHtml).toContain('Dismiss');
    expect(errorRecoveryHtml).toContain(
      'No accessible Question Banks available',
    );
    expect(errorRecoveryHtml).toContain('/app/question-bank');
    expect(errorRecoveryHtml).toContain(
      'Unsaved Author Draft Preservation Test',
    );
    expect(errorRecoveryHtml).toContain('Elasticity Section A');
    expect(errorRecoveryHtml).toContain('Discoverability:');
    expect(errorRecoveryHtml).toContain('Monetisation:');
  });
});


