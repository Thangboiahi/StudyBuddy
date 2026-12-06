import 'server-only';
import { buildImmutableQuestionSnapshot } from '@/server/question-bank/question-bank-service';
import type { QuestionRecord } from '@/server/question-bank/types';
import { DEMO_INSTITUTION_ID } from '../personas';
import type { DemoSeedContext } from '../seed-context';

export async function seedAssessments(ctx: DemoSeedContext): Promise<void> {
  const { repos, nowIso } = ctx;
  const nowMs = Date.parse(nowIso);
  const isoOffset = (hours: number) =>
    new Date(nowMs + hours * 60 * 60 * 1000).toISOString();

  // 1. Question Banks (personal, institution, community/public)
  await repos.questionBank.createBank({
    id: 'qb_maya_personal',
    scope: 'personal',
    ownerUserId: 'demo_maya_sen',
    title: 'Maya Personal Polity & Algorithms Vault',
    description: 'Self-curated revision questions for UPSC Polity and CS algorithms.',
    visibility: 'private',
    syllabusId: 'syl_upsc_polity_cs',
    subjectId: 'subj_polity',
  });

  await repos.questionBank.createBank({
    id: 'qb_apex_physics',
    scope: 'institution',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    title: 'Apex Academy Class 12 Physics Bank',
    description: 'Official institutional question bank for Electrostatics and Wave Optics.',
    visibility: 'institution_restricted',
    syllabusId: 'syl_apex_physics_12',
    subjectId: 'subj_phy_em',
  });

  await repos.questionBank.createBank({
    id: 'qb_devika_upsc',
    scope: 'community',
    ownerUserId: 'demo_devika_nair',
    title: 'Devika Nair UPSC Polity & CSAT Master Bank',
    description: 'Curated multi-format questions with rubric criteria and provenance notes.',
    visibility: 'public_paid',
    syllabusId: 'syl_devika_upsc_master',
    subjectId: 'subj_devika_polity',
    licenceNote: 'Personal study licence — no redistribution',
  });

  // 2. Multi-type Question Entries
  const qMayaMcq = await repos.questionBank.createQuestion({
    id: 'q_maya_algo_1',
    bankId: 'qb_maya_personal',
    ownerUserId: 'demo_maya_sen',
    questionType: 'single_choice_mcq',
    stemRichText:
      'Which shortest-path algorithm remains valid when a directed graph contains negative edge weights (without negative cycles)?',
    options: [
      { id: 'opt_1', label: 'A', text: 'Dijkstra with binary heap', isCorrect: false },
      { id: 'opt_2', label: 'B', text: 'Bellman-Ford algorithm', isCorrect: true },
      { id: 'opt_3', label: 'C', text: 'Prim minimum spanning tree', isCorrect: false },
      { id: 'opt_4', label: 'D', text: 'Breadth-first search', isCorrect: false },
    ],
    answerKeySummary: 'opt_2',
    explanationRichText:
      'Bellman-Ford relaxes all edges V-1 times and detects negative-weight cycles.',
    marks: 4,
    negativeMarks: 1,
    difficulty: 'medium',
    evaluationMethod: 'deterministic_auto',
    syllabusId: 'syl_upsc_polity_cs',
    subjectId: 'subj_cs_algo',
    topicId: 'topic_shortest_paths',
    tags: ['algorithms', 'graphs'],
    sourceAttribution: 'CLRS Ch. 24 personal summary',
    verificationStatus: 'user_reviewed',
  });

  const qDevikaMcq = await repos.questionBank.createQuestion({
    id: 'q_devika_polity_1',
    bankId: 'qb_devika_upsc',
    ownerUserId: 'demo_devika_nair',
    questionType: 'single_choice_mcq',
    stemRichText:
      'Which constitutional writ is issued to a lower court or tribunal to prevent it from exceeding its jurisdiction?',
    options: [
      { id: 'opt_a', label: 'A', text: 'Habeas Corpus', isCorrect: false },
      { id: 'opt_b', label: 'B', text: 'Mandamus', isCorrect: false },
      { id: 'opt_c', label: 'C', text: 'Prohibition', isCorrect: true },
      { id: 'opt_d', label: 'D', text: 'Quo Warranto', isCorrect: false },
    ],
    answerKeySummary: 'opt_c',
    explanationRichText:
      'Prohibition forbids a lower court/tribunal from continuing proceedings beyond jurisdiction.',
    marks: 4,
    negativeMarks: 1,
    difficulty: 'medium',
    evaluationMethod: 'deterministic_auto',
    syllabusId: 'syl_devika_upsc_master',
    subjectId: 'subj_devika_polity',
    topicId: 'topic_devika_writs',
    tags: ['polity', 'writs'],
    sourceAttribution: 'Constitution of India Articles 32 & 226',
    verificationStatus: 'community_reviewed',
  });

  const qDevikaMulti = await repos.questionBank.createQuestion({
    id: 'q_devika_polity_2',
    bankId: 'qb_devika_upsc',
    ownerUserId: 'demo_devika_nair',
    questionType: 'multiple_choice_mcq',
    stemRichText:
      'Which statements accurately describe High Court writ jurisdiction under Article 226?',
    options: [
      {
        id: 'opt_m1',
        label: 'A',
        text: 'It covers both fundamental rights and ordinary legal rights.',
        isCorrect: true,
      },
      {
        id: 'opt_m2',
        label: 'B',
        text: 'It is discretionary rather than a guaranteed fundamental right.',
        isCorrect: true,
      },
      {
        id: 'opt_m3',
        label: 'C',
        text: 'It can only be invoked against Union ministries in New Delhi.',
        isCorrect: false,
      },
    ],
    answerKeySummary: 'opt_m1,opt_m2',
    explanationRichText:
      'Article 226 has wider subject-matter scope than Article 32, and exercise is discretionary.',
    marks: 4,
    negativeMarks: 0,
    difficulty: 'hard',
    evaluationMethod: 'deterministic_auto',
    syllabusId: 'syl_devika_upsc_master',
    subjectId: 'subj_devika_polity',
    topicId: 'topic_devika_writs',
    tags: ['polity', 'art-226'],
    sourceAttribution: 'Constitution of India Article 226',
    verificationStatus: 'community_reviewed',
  });

  const qDevikaNumerical = await repos.questionBank.createQuestion({
    id: 'q_devika_csat_num',
    bankId: 'qb_devika_upsc',
    ownerUserId: 'demo_devika_nair',
    questionType: 'numerical',
    stemRichText:
      'A solution contains milk and water in ratio 3:2. How many litres of water must be added to 25 litres of this mixture so the ratio becomes 3:4?',
    answerKeySummary: '10',
    explanationRichText:
      '25 L has 15 L milk and 10 L water. For 15:W = 3:4, W = 20 L, so add 10 L water.',
    marks: 4,
    negativeMarks: 0,
    difficulty: 'medium',
    evaluationMethod: 'deterministic_auto',
    syllabusId: 'syl_devika_upsc_master',
    subjectId: 'subj_devika_polity',
    topicId: 'topic_devika_writs',
    tags: ['csat', 'ratios'],
    sourceAttribution: 'Devika CSAT Quant Set 2026',
    verificationStatus: 'community_reviewed',
  });

  const qDevikaShort = await repos.questionBank.createQuestion({
    id: 'q_devika_short_1',
    bankId: 'qb_devika_upsc',
    ownerUserId: 'demo_devika_nair',
    questionType: 'short_answer',
    stemRichText:
      'Briefly explain why Article 32 is called the heart and soul of the Constitution and compare its territorial reach with Article 226.',
    rubricText:
      '2 marks for direct enforceability as a Fundamental Right; 2 marks for territorial vs subject-matter scope contrast.',
    answerKeySummary:
      'Article 32 guarantees direct Supreme Court enforcement for Fundamental Rights across India; Article 226 is discretionary and state-territorial but covers legal rights too.',
    marks: 8,
    negativeMarks: 0,
    difficulty: 'medium',
    evaluationMethod: 'ai_assisted_rubric',
    syllabusId: 'syl_devika_upsc_master',
    subjectId: 'subj_devika_polity',
    topicId: 'topic_devika_writs',
    tags: ['polity', 'descriptive'],
    sourceAttribution: 'Constituent Assembly Debates (Dr. B.R. Ambedkar)',
    verificationStatus: 'community_reviewed',
  });

  const qApexAssertion = await repos.questionBank.createQuestion({
    id: 'q_apex_gauss_ar',
    bankId: 'qb_apex_physics',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    questionType: 'assertion_reason',
    stemRichText:
      'Assertion (A): Net electric flux through a closed spherical surface enclosing a dipole is zero. Reason (R): Total enclosed charge inside the Gaussian surface is zero.',
    options: [
      {
        id: 'opt_ar1',
        label: 'A',
        text: 'Both A and R are true, and R is the correct explanation of A.',
        isCorrect: true,
      },
      {
        id: 'opt_ar2',
        label: 'B',
        text: 'Both A and R are true, but R is not the correct explanation of A.',
        isCorrect: false,
      },
      {
        id: 'opt_ar3',
        label: 'C',
        text: 'A is true, but R is false.',
        isCorrect: false,
      },
      {
        id: 'opt_ar4',
        label: 'D',
        text: 'A is false, but R is true.',
        isCorrect: false,
      },
    ],
    answerKeySummary: 'opt_ar1',
    explanationRichText: 'By Gauss Law, flux = q_enclosed / epsilon_0 = 0.',
    marks: 5,
    negativeMarks: 1,
    difficulty: 'easy',
    evaluationMethod: 'deterministic_auto',
    syllabusId: 'syl_apex_physics_12',
    subjectId: 'subj_phy_em',
    topicId: 'topic_gauss_law',
    tags: ['electrostatics', 'gauss-law'],
    sourceAttribution: 'NCERT Class 12 Physics Ch. 1',
    verificationStatus: 'officially_verified',
    hasOfficialEvidence: true,
  });

  const qApexDerivation = await repos.questionBank.createQuestion({
    id: 'q_apex_gauss_deriv',
    bankId: 'qb_apex_physics',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    questionType: 'derivation',
    stemRichText:
      'Derive the electric field intensity at a perpendicular distance r from an infinitely long uniformly charged straight wire of linear charge density lambda.',
    rubricText:
      '5 marks: cylindrical Gaussian surface construction; 5 marks: zero flux on end caps + curved surface integral; 5 marks: final vector expression E = lambda / (2 * pi * epsilon_0 * r).',
    answerKeySummary:
      'Construct coaxial cylinder of radius r and length L; E * 2*pi*r*L = lambda*L / epsilon_0 => E = lambda / (2*pi*epsilon_0*r).',
    marks: 15,
    negativeMarks: 0,
    difficulty: 'medium',
    evaluationMethod: 'manual_teacher',
    syllabusId: 'syl_apex_physics_12',
    subjectId: 'subj_phy_em',
    topicId: 'topic_gauss_law',
    tags: ['electrostatics', 'derivation'],
    sourceAttribution: 'Apex Academy Physics Midterm Rubric',
    verificationStatus: 'officially_verified',
    hasOfficialEvidence: true,
  });

  // Keep reference to Maya's personal question so no unused lint warning
  void qMayaMcq;

  // 3. Test Definitions & Immutable Published Snapshots
  const buildSnapshotFromQuestions = (params: {
    readonly testId: string;
    readonly snapshotId: string;
    readonly workspaceScope: 'personal' | 'institution' | 'public';
    readonly ownerUserId: string;
    readonly tenantId: string | null;
    readonly title: string;
    readonly description: string;
    readonly visibility: 'public_discoverable' | 'institution_restricted';
    readonly monetizationKind: 'paid' | 'institution_included';
    readonly evaluationMode: 'hybrid' | 'deterministic_auto';
    readonly resultReleasePolicy:
      | 'immediate_after_submission'
      | 'manual_after_review';
    readonly durationMinutes: number;
    readonly sectionId: string;
    readonly sectionTitle: string;
    readonly questions: readonly QuestionRecord[];
  }) => {
    const snapshots = params.questions.map((q) => ({
      mandatory: true,
      snapshot: buildImmutableQuestionSnapshot(
        q,
        `qsnap-${params.testId}-v1-${params.sectionId}-${q.id}`,
      ),
    }));
    const totalMarks = params.questions.reduce((acc, q) => acc + q.marks, 0);

    return {
      id: params.snapshotId,
      schemaVersion: 1 as const,
      testId: params.testId,
      versionNumber: 1,
      publishedAt: isoOffset(-240),
      publishedByUserId: params.ownerUserId,
      workspaceScope: params.workspaceScope,
      ownerUserId: params.ownerUserId,
      tenantId: params.tenantId,
      title: params.title,
      description: params.description,
      instructions: 'Read every prompt carefully before locking your final submission.',
      waitingLobbyMessage: 'Assessment lobby open. Timers remain server-authoritative.',
      preTestCountdownSeconds: 10,
      timingMode: 'overall' as const,
      overallDurationMinutes: params.durationMinutes,
      lateEntryPolicy: 'grace_window' as const,
      graceWindowMinutes: 5,
      maxAttempts: 3,
      officialRankingFirstAttemptOnly: true,
      visibility: params.visibility,
      monetizationKind: params.monetizationKind,
      evaluationMode: params.evaluationMode,
      resultReleasePolicy: params.resultReleasePolicy,
      rankingVisibility: 'anonymous' as const,
      totalMarks,
      totalQuestions: params.questions.length,
      sections: [
        {
          id: params.sectionId,
          title: params.sectionTitle,
          instructions: 'Attempt all mandatory items.',
          order: 1,
          timeLimitMinutes: null,
          shuffleQuestions: false,
          shuffleOptions: false,
          allowRevisit: true,
          lockOnExit: false,
          questions: snapshots,
        },
      ],
    };
  };

  // Test 1: Devika's UPSC CSAT & Polity Mock (unlocked for Maya)
  const devikaTest = await repos.assessments.createTest({
    id: 'test_devika_upsc_csat',
    workspaceScope: 'public',
    ownerUserId: 'demo_devika_nair',
    tenantId: null,
    title: 'UPSC Prelims Polity & CSAT Mock #1',
    description:
      'Combined objective + rubric-evaluated short descriptive mock test by Devika Nair.',
    categoryTag: 'UPSC CSE',
    subjectTag: 'Polity & CSAT',
    language: 'en',
    timingMode: 'overall',
    overallDurationMinutes: 45,
    visibility: 'public_discoverable',
    monetizationKind: 'paid',
    evaluationMode: 'hybrid',
    resultReleasePolicy: 'immediate_after_submission',
    rankingVisibility: 'anonymous',
    sections: [
      {
        id: 'sec_upsc_1',
        title: 'Section A — Polity & Reasoning',
        instructions: 'Includes MCQ, Numerical, and Short Descriptive.',
        order: 1,
        questionRefs: [
          { bankId: 'qb_devika_upsc', questionId: 'q_devika_polity_1', mandatory: true },
          { bankId: 'qb_devika_upsc', questionId: 'q_devika_polity_2', mandatory: true },
          { bankId: 'qb_devika_upsc', questionId: 'q_devika_csat_num', mandatory: true },
          { bankId: 'qb_devika_upsc', questionId: 'q_devika_short_1', mandatory: true },
        ],
        timeLimitMinutes: null,
        marksPerQuestionDefault: 4,
        negativeMarksDefault: 1,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowRevisit: true,
        lockOnExit: false,
      },
    ],
  });

  const devikaSnapshot = buildSnapshotFromQuestions({
    testId: devikaTest.id,
    snapshotId: 'tsnap-test_devika_upsc_csat-v1',
    workspaceScope: 'public',
    ownerUserId: 'demo_devika_nair',
    tenantId: null,
    title: devikaTest.title,
    description: devikaTest.description,
    visibility: 'public_discoverable',
    monetizationKind: 'paid',
    evaluationMode: 'hybrid',
    resultReleasePolicy: 'immediate_after_submission',
    durationMinutes: 45,
    sectionId: 'sec_upsc_1',
    sectionTitle: 'Section A — Polity & Reasoning',
    questions: [qDevikaMcq, qDevikaMulti, qDevikaNumerical, qDevikaShort],
  });

  await repos.assessments.savePublishedSnapshot(devikaSnapshot);
  await repos.assessments.saveTest({
    ...devikaTest,
    status: 'published',
    currentVersionNumber: 1,
    latestPublishedSnapshotId: devikaSnapshot.id,
  });

  // Test 2: Apex Academy Electrostatics Midterm (Dr. Kavita Rao -> Arjun Verma)
  const apexTest = await repos.assessments.createTest({
    id: 'test_apex_physics_midterm',
    workspaceScope: 'institution',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    title: 'Class 12 Electrostatics & Gauss Law Midterm',
    description:
      'Institutional timed midterm combining assertion-reason and manual derivation evaluation.',
    categoryTag: 'Class 12 Physics',
    subjectTag: 'Electrostatics',
    language: 'en',
    timingMode: 'overall',
    overallDurationMinutes: 40,
    visibility: 'institution_restricted',
    monetizationKind: 'institution_included',
    evaluationMode: 'hybrid',
    resultReleasePolicy: 'manual_after_review',
    rankingVisibility: 'private',
    sections: [
      {
        id: 'sec_apex_1',
        title: 'Electrostatics Core',
        instructions: 'Show complete Gaussian surface justification for full derivation credit.',
        order: 1,
        questionRefs: [
          { bankId: 'qb_apex_physics', questionId: 'q_apex_gauss_ar', mandatory: true },
          { bankId: 'qb_apex_physics', questionId: 'q_apex_gauss_deriv', mandatory: true },
        ],
        timeLimitMinutes: null,
        marksPerQuestionDefault: 5,
        negativeMarksDefault: 1,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowRevisit: true,
        lockOnExit: false,
      },
    ],
  });

  const apexSnapshot = buildSnapshotFromQuestions({
    testId: apexTest.id,
    snapshotId: 'tsnap-test_apex_physics_midterm-v1',
    workspaceScope: 'institution',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    title: apexTest.title,
    description: apexTest.description,
    visibility: 'institution_restricted',
    monetizationKind: 'institution_included',
    evaluationMode: 'hybrid',
    resultReleasePolicy: 'manual_after_review',
    durationMinutes: 40,
    sectionId: 'sec_apex_1',
    sectionTitle: 'Electrostatics Core',
    questions: [qApexAssertion, qApexDerivation],
  });

  await repos.assessments.savePublishedSnapshot(apexSnapshot);
  await repos.assessments.saveTest({
    ...apexTest,
    status: 'published',
    currentVersionNumber: 1,
    latestPublishedSnapshotId: apexSnapshot.id,
  });

  // Test 3: Locked Paid Test (intentionally no entitlement granted to Maya/Arjun)
  const lockedTest = await repos.assessments.createTest({
    id: 'test_devika_locked_premium',
    workspaceScope: 'public',
    ownerUserId: 'demo_devika_nair',
    tenantId: null,
    title: 'UPSC Mains Comprehensive Mock Series (Premium Locked)',
    description:
      'Locked paid assessment demonstrating ADR-0009 discoverability vs entitlement isolation.',
    categoryTag: 'UPSC Mains',
    subjectTag: 'Governance & Ethics',
    language: 'en',
    timingMode: 'overall',
    overallDurationMinutes: 90,
    visibility: 'public_discoverable',
    monetizationKind: 'paid',
    evaluationMode: 'hybrid',
    resultReleasePolicy: 'manual_after_review',
    rankingVisibility: 'anonymous',
    sections: [
      {
        id: 'sec_locked_1',
        title: 'Mains Paper II',
        instructions: 'Requires active premium entitlement.',
        order: 1,
        questionRefs: [
          { bankId: 'qb_devika_upsc', questionId: 'q_devika_short_1', mandatory: true },
        ],
        timeLimitMinutes: null,
        marksPerQuestionDefault: 8,
        negativeMarksDefault: 0,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowRevisit: true,
        lockOnExit: false,
      },
    ],
  });

  const lockedSnapshot = buildSnapshotFromQuestions({
    testId: lockedTest.id,
    snapshotId: 'tsnap-test_devika_locked_premium-v1',
    workspaceScope: 'public',
    ownerUserId: 'demo_devika_nair',
    tenantId: null,
    title: lockedTest.title,
    description: lockedTest.description,
    visibility: 'public_discoverable',
    monetizationKind: 'paid',
    evaluationMode: 'hybrid',
    resultReleasePolicy: 'manual_after_review',
    durationMinutes: 90,
    sectionId: 'sec_locked_1',
    sectionTitle: 'Mains Paper II',
    questions: [qDevikaShort],
  });

  await repos.assessments.savePublishedSnapshot(lockedSnapshot);
  await repos.assessments.saveTest({
    ...lockedTest,
    status: 'published',
    currentVersionNumber: 1,
    latestPublishedSnapshotId: lockedSnapshot.id,
  });

  // Test 4: Draft test for Dr. Kavita Rao
  await repos.assessments.createTest({
    id: 'test_kavita_optics_draft',
    workspaceScope: 'institution',
    ownerUserId: 'demo_kavita_rao',
    tenantId: DEMO_INSTITUTION_ID,
    title: 'Wave Optics & Diffraction Quiz (Draft)',
    description: 'Upcoming Class 12 quiz currently in draft configuration.',
    categoryTag: 'Class 12 Physics',
    subjectTag: 'Wave Optics',
    language: 'en',
    timingMode: 'overall',
    overallDurationMinutes: 25,
    visibility: 'institution_restricted',
    monetizationKind: 'institution_included',
    evaluationMode: 'deterministic_auto',
    resultReleasePolicy: 'immediate_after_submission',
    rankingVisibility: 'private',
    sections: [
      {
        id: 'sec_draft_1',
        title: 'Interference Basics',
        instructions: 'Draft section.',
        order: 1,
        questionRefs: [
          { bankId: 'qb_apex_physics', questionId: 'q_apex_gauss_ar', mandatory: true },
        ],
        timeLimitMinutes: null,
        marksPerQuestionDefault: 5,
        negativeMarksDefault: 1,
        shuffleQuestions: false,
        shuffleOptions: false,
        allowRevisit: true,
        lockOnExit: false,
      },
    ],
  });

  // 4. Exam Attempts (Completed + In-Progress)
  const qSnapUpsc1 = 'qsnap-test_devika_upsc_csat-v1-sec_upsc_1-q_devika_polity_1';
  const qSnapUpsc2 = 'qsnap-test_devika_upsc_csat-v1-sec_upsc_1-q_devika_polity_2';
  const qSnapUpsc3 = 'qsnap-test_devika_upsc_csat-v1-sec_upsc_1-q_devika_csat_num';
  const qSnapUpsc4 = 'qsnap-test_devika_upsc_csat-v1-sec_upsc_1-q_devika_short_1';

  await repos.examDelivery.createAttempt({
    id: 'att_maya_upsc_1',
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    tenantId: null,
    testId: devikaTest.id,
    publishedSnapshotId: devikaSnapshot.id,
    snapshotVersionNumber: 1,
    mode: 'examination',
    attemptNumber: 1,
    isFirstEligibleRankingAttempt: true,
    status: 'submitted',
    waitingLobbyEnteredAt: isoOffset(-30),
    lobbyCountdownEndsAt: isoOffset(-30),
    startedAt: isoOffset(-29.9),
    officialDeadlineAt: isoOffset(-29.1),
    graceDeadlineAt: isoOffset(-29.0),
    submittedAt: isoOffset(-29.2),
    activeSectionId: 'sec_upsc_1',
    sectionRuntimes: [
      {
        sectionId: 'sec_upsc_1',
        order: 1,
        status: 'locked',
        startedAt: isoOffset(-29.9),
        deadlineAt: isoOffset(-29.1),
        lockedAt: isoOffset(-29.2),
        allowRevisit: true,
        lockOnExit: false,
      },
    ],
    answersByQuestionSnapshotId: {
      [qSnapUpsc1]: {
        questionSnapshotId: qSnapUpsc1,
        sectionId: 'sec_upsc_1',
        value: { selectedOptionIds: ['opt_c'] },
        savedAt: isoOffset(-29.7),
        saveRevision: 1,
      },
      [qSnapUpsc2]: {
        questionSnapshotId: qSnapUpsc2,
        sectionId: 'sec_upsc_1',
        value: { selectedOptionIds: ['opt_m1'] },
        savedAt: isoOffset(-29.6),
        saveRevision: 1,
      },
      [qSnapUpsc3]: {
        questionSnapshotId: qSnapUpsc3,
        sectionId: 'sec_upsc_1',
        value: { numericAnswer: 12 },
        savedAt: isoOffset(-29.5),
        saveRevision: 1,
      },
      [qSnapUpsc4]: {
        questionSnapshotId: qSnapUpsc4,
        sectionId: 'sec_upsc_1',
        value: {
          textAnswer:
            'Article 32 guarantees direct Supreme Court recourse for Fundamental Rights; Article 226 gives High Courts discretionary writ power covering both fundamental and statutory legal rights.',
        },
        savedAt: isoOffset(-29.3),
        saveRevision: 1,
      },
    },
    submissionIdempotencyKey: 'demo_sub_maya_upsc_1',
    clientDisconnectEvents: 0,
    createdAt: isoOffset(-30),
    updatedAt: isoOffset(-29.2),
  });

  // In-progress practice attempt for Maya
  await repos.examDelivery.createAttempt({
    id: 'att_maya_upsc_2_active',
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    tenantId: null,
    testId: devikaTest.id,
    publishedSnapshotId: devikaSnapshot.id,
    snapshotVersionNumber: 1,
    mode: 'practice',
    attemptNumber: 2,
    isFirstEligibleRankingAttempt: false,
    status: 'in_progress',
    waitingLobbyEnteredAt: isoOffset(-0.2),
    lobbyCountdownEndsAt: isoOffset(-0.2),
    startedAt: isoOffset(-0.15),
    officialDeadlineAt: isoOffset(0.6),
    graceDeadlineAt: isoOffset(0.7),
    submittedAt: null,
    activeSectionId: 'sec_upsc_1',
    sectionRuntimes: [
      {
        sectionId: 'sec_upsc_1',
        order: 1,
        status: 'active',
        startedAt: isoOffset(-0.15),
        deadlineAt: isoOffset(0.6),
        lockedAt: null,
        allowRevisit: true,
        lockOnExit: false,
      },
    ],
    answersByQuestionSnapshotId: {
      [qSnapUpsc1]: {
        questionSnapshotId: qSnapUpsc1,
        sectionId: 'sec_upsc_1',
        value: { selectedOptionIds: ['opt_c'] },
        savedAt: isoOffset(-0.1),
        saveRevision: 1,
      },
    },
    submissionIdempotencyKey: null,
    clientDisconnectEvents: 0,
    createdAt: isoOffset(-0.2),
    updatedAt: isoOffset(-0.1),
  });

  // Arjun's completed institutional attempt awaiting Dr. Kavita's manual derivation grade
  const qSnapApex1 = 'qsnap-test_apex_physics_midterm-v1-sec_apex_1-q_apex_gauss_ar';
  const qSnapApex2 = 'qsnap-test_apex_physics_midterm-v1-sec_apex_1-q_apex_gauss_deriv';

  await repos.examDelivery.createAttempt({
    id: 'att_arjun_apex_midterm',
    schemaVersion: 1,
    workspaceScope: 'institution',
    ownerUserId: 'demo_arjun_verma',
    tenantId: DEMO_INSTITUTION_ID,
    testId: apexTest.id,
    publishedSnapshotId: apexSnapshot.id,
    snapshotVersionNumber: 1,
    mode: 'examination',
    attemptNumber: 1,
    isFirstEligibleRankingAttempt: true,
    status: 'submitted',
    waitingLobbyEnteredAt: isoOffset(-26),
    lobbyCountdownEndsAt: isoOffset(-26),
    startedAt: isoOffset(-25.9),
    officialDeadlineAt: isoOffset(-25.2),
    graceDeadlineAt: isoOffset(-25.1),
    submittedAt: isoOffset(-25.3),
    activeSectionId: 'sec_apex_1',
    sectionRuntimes: [
      {
        sectionId: 'sec_apex_1',
        order: 1,
        status: 'locked',
        startedAt: isoOffset(-25.9),
        deadlineAt: isoOffset(-25.2),
        lockedAt: isoOffset(-25.3),
        allowRevisit: true,
        lockOnExit: false,
      },
    ],
    answersByQuestionSnapshotId: {
      [qSnapApex1]: {
        questionSnapshotId: qSnapApex1,
        sectionId: 'sec_apex_1',
        value: { selectedOptionIds: ['opt_ar1'] },
        savedAt: isoOffset(-25.6),
        saveRevision: 1,
      },
      [qSnapApex2]: {
        questionSnapshotId: qSnapApex2,
        sectionId: 'sec_apex_1',
        value: {
          textAnswer:
            'Coaxial cylindrical Gaussian surface of radius r and length L: flux through flat caps is 0 (E perpendicular to dA); curved surface gives E * 2*pi*r*L = lambda*L / epsilon_0.',
        },
        savedAt: isoOffset(-25.4),
        saveRevision: 1,
      },
    },
    submissionIdempotencyKey: 'demo_sub_arjun_apex_1',
    clientDisconnectEvents: 0,
    createdAt: isoOffset(-26),
    updatedAt: isoOffset(-25.3),
  });

  // 5. Evaluations (Released w/ human override + Pending manual teacher review)
  await repos.evaluation.createEvaluation({
    id: 'eval_maya_upsc_1',
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    tenantId: null,
    attemptId: 'att_maya_upsc_1',
    testId: devikaTest.id,
    publishedSnapshotId: devikaSnapshot.id,
    snapshotVersionNumber: 1,
    mode: 'examination',
    isFirstEligibleRankingAttempt: true,
    mandatoryHumanReview: false,
    evaluationStatus: 'finalized',
    releaseStatus: 'released',
    releasedAt: isoOffset(-24),
    releasedByUserId: 'demo_devika_nair',
    totalObtainedMarks: 11,
    totalMaxMarks: 20,
    totalNegativeMarks: 0,
    accuracyPercent: 55,
    completionPercent: 100,
    timeSpentSeconds: 2100,
    questionEvaluations: [
      {
        questionSnapshotId: qSnapUpsc1,
        sectionId: 'sec_upsc_1',
        questionType: 'single_choice_mcq',
        evaluationMethod: 'deterministic_auto',
        maxMarks: 4,
        negativeMarks: 1,
        originalAnswerSnapshot: { selectedOptionIds: ['opt_c'] },
        deterministicOutcome: {
          status: 'correct',
          awardedMarks: 4,
          negativeDeduction: 0,
        },
        aiEvaluation: null,
        humanReviews: [],
        effectiveAwardedMarks: 4,
        finalSource: 'deterministic',
        needsHumanReview: false,
      },
      {
        questionSnapshotId: qSnapUpsc2,
        sectionId: 'sec_upsc_1',
        questionType: 'multiple_choice_mcq',
        evaluationMethod: 'deterministic_auto',
        maxMarks: 4,
        negativeMarks: 0,
        originalAnswerSnapshot: { selectedOptionIds: ['opt_m1'] },
        deterministicOutcome: {
          status: 'incorrect',
          awardedMarks: 0,
          negativeDeduction: 0,
        },
        aiEvaluation: null,
        humanReviews: [],
        effectiveAwardedMarks: 0,
        finalSource: 'deterministic',
        needsHumanReview: false,
      },
      {
        questionSnapshotId: qSnapUpsc3,
        sectionId: 'sec_upsc_1',
        questionType: 'numerical',
        evaluationMethod: 'deterministic_auto',
        maxMarks: 4,
        negativeMarks: 0,
        originalAnswerSnapshot: { numericAnswer: 12 },
        deterministicOutcome: {
          status: 'incorrect',
          awardedMarks: 0,
          negativeDeduction: 0,
        },
        aiEvaluation: null,
        humanReviews: [],
        effectiveAwardedMarks: 0,
        finalSource: 'deterministic',
        needsHumanReview: false,
      },
      {
        questionSnapshotId: qSnapUpsc4,
        sectionId: 'sec_upsc_1',
        questionType: 'short_answer',
        evaluationMethod: 'ai_assisted_rubric',
        maxMarks: 8,
        negativeMarks: 0,
        originalAnswerSnapshot: {
          textAnswer:
            'Article 32 guarantees direct Supreme Court recourse for Fundamental Rights; Article 226 gives High Courts discretionary writ power covering both fundamental and statutory legal rights.',
        },
        deterministicOutcome: null,
        aiEvaluation: {
          suggestedMarks: 6,
          maxMarks: 8,
          confidenceScore: 0.82,
          uncertaintyNote: null,
          rubricMatches: ['Direct enforcement cited', 'Art 226 scope contrasted'],
          flaggedForHumanReview: false,
          evaluatedAt: isoOffset(-28),
          modelMetadata: 'gemini-rubric-assist-v1',
        },
        humanReviews: [
          {
            evaluatorUserId: 'demo_devika_nair',
            awardedMarks: 7,
            comment: 'Clear distinction of discretionary vs fundamental right nature (+1).',
            approved: true,
            reviewedAt: isoOffset(-25),
          },
        ],
        effectiveAwardedMarks: 7,
        finalSource: 'human_override',
        needsHumanReview: false,
      },
    ],
    recalculationHistory: [
      {
        revisionNumber: 1,
        triggeredByUserId: 'demo_devika_nair',
        reason: 'Human rubric override on short descriptive Q4 (+1 mark over AI suggestion).',
        previousTotalScore: 10,
        newTotalScore: 11,
        recalculatedAt: isoOffset(-25),
      },
    ],
    createdAt: isoOffset(-28),
    updatedAt: isoOffset(-24),
  });

  // Arjun's institutional evaluation: pending manual descriptive review by Dr. Kavita Rao
  await repos.evaluation.createEvaluation({
    id: 'eval_arjun_apex_midterm',
    schemaVersion: 1,
    workspaceScope: 'institution',
    ownerUserId: 'demo_arjun_verma',
    tenantId: DEMO_INSTITUTION_ID,
    attemptId: 'att_arjun_apex_midterm',
    testId: apexTest.id,
    publishedSnapshotId: apexSnapshot.id,
    snapshotVersionNumber: 1,
    mode: 'examination',
    isFirstEligibleRankingAttempt: true,
    mandatoryHumanReview: true,
    evaluationStatus: 'pending_review',
    releaseStatus: 'unreleased',
    releasedAt: null,
    releasedByUserId: null,
    totalObtainedMarks: 5,
    totalMaxMarks: 20,
    totalNegativeMarks: 0,
    accuracyPercent: 100,
    completionPercent: 100,
    timeSpentSeconds: 1800,
    questionEvaluations: [
      {
        questionSnapshotId: qSnapApex1,
        sectionId: 'sec_apex_1',
        questionType: 'assertion_reason',
        evaluationMethod: 'deterministic_auto',
        maxMarks: 5,
        negativeMarks: 1,
        originalAnswerSnapshot: { selectedOptionIds: ['opt_ar1'] },
        deterministicOutcome: {
          status: 'correct',
          awardedMarks: 5,
          negativeDeduction: 0,
        },
        aiEvaluation: null,
        humanReviews: [],
        effectiveAwardedMarks: 5,
        finalSource: 'deterministic',
        needsHumanReview: false,
      },
      {
        questionSnapshotId: qSnapApex2,
        sectionId: 'sec_apex_1',
        questionType: 'derivation',
        evaluationMethod: 'manual_teacher',
        maxMarks: 15,
        negativeMarks: 0,
        originalAnswerSnapshot: {
          textAnswer:
            'Coaxial cylindrical Gaussian surface of radius r and length L: flux through flat caps is 0 (E perpendicular to dA); curved surface gives E * 2*pi*r*L = lambda*L / epsilon_0.',
        },
        deterministicOutcome: null,
        aiEvaluation: null,
        humanReviews: [],
        effectiveAwardedMarks: 0,
        finalSource: 'ungraded',
        needsHumanReview: true,
      },
    ],
    recalculationHistory: [],
    createdAt: isoOffset(-25),
    updatedAt: isoOffset(-25),
  });

  // 6. Learning Loop Links & Topic Mastery Records
  await repos.learningLoop.saveLink({
    id: 'pal_maya_upsc_mock',
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    instanceId: 'pplan_maya_upsc',
    scheduleItemId: 'sch_maya_today_1',
    kind: 'examination',
    testId: devikaTest.id,
    publishedSnapshotId: devikaSnapshot.id,
    externalAssignmentRef: null,
    titleSnapshot: devikaTest.title,
    createdAt: isoOffset(-48),
    updatedAt: isoOffset(-24),
  });

  await repos.learningLoop.upsertTopicMastery({
    id: 'tm_maya_polity',
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    topicKey: 'Constitutional Polity',
    syllabusId: 'syl_upsc_polity_cs',
    subjectId: 'subj_polity',
    selfReportedCoveragePercent: 75,
    measuredAssessmentMasteryPercent: 68.75,
    assessedQuestionCount: 3,
    correctQuestionCount: 2,
    practiceAccuracyPercent: 90,
    examinationAccuracyPercent: 68.75,
    syncedEvaluationIds: ['eval_maya_upsc_1'],
    lastAssessedAt: isoOffset(-24),
    updatedAt: isoOffset(-24),
  });

  await repos.learningLoop.upsertTopicMastery({
    id: 'tm_maya_csat',
    schemaVersion: 1,
    workspaceScope: 'personal',
    ownerUserId: 'demo_maya_sen',
    topicKey: 'CSAT Reasoning',
    syllabusId: 'syl_upsc_polity_cs',
    subjectId: 'subj_cs_algo',
    selfReportedCoveragePercent: 60,
    measuredAssessmentMasteryPercent: 35,
    assessedQuestionCount: 2,
    correctQuestionCount: 0,
    practiceAccuracyPercent: 50,
    examinationAccuracyPercent: 35,
    syncedEvaluationIds: ['eval_maya_upsc_1'],
    lastAssessedAt: isoOffset(-24),
    updatedAt: isoOffset(-24),
  });
}
