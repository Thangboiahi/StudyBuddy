import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => '/app/exams',
  useSearchParams: () => new URLSearchParams(),
}));

import { ToastProvider } from '@/components/ui/Toast';
import { ExamWorkspaceView } from '@/components/workspace/ExamWorkspaceView';
import { ResultsAnalyticsView } from '@/components/workspace/ResultsAnalyticsView';
import { QuestionBankView } from '@/components/workspace/QuestionBankView';
import { TestBuilderView } from '@/components/workspace/TestBuilderView';
import { MarketplaceDiscoveryView } from '@/components/workspace/MarketplaceDiscoveryView';
import { CommerceCheckoutView } from '@/components/workspace/CommerceCheckoutView';
import { CreatorWorkspaceView } from '@/components/workspace/CreatorWorkspaceView';
import { CreatorPayoutsView } from '@/components/workspace/CreatorPayoutsView';
import type {
  ClientAccessiblePublishedTestSummary,
  ClientCandidateAttemptView,
  ClientTestAttemptRecord,
} from '@/components/workspace/examDeliveryClientTypes';
import type {
  ClientCandidateResultView,
  ClientResultsTestSummary,
  ClientSubmittedAttemptSummary,
} from '@/components/workspace/evaluationClientTypes';
import type {
  ClientQuestionBankRecord,
  ClientQuestionRecord,
} from '@/components/workspace/questionBankClientTypes';
import type {
  ClientCandidateSafeTestPreview,
  ClientPublishedTestSnapshot,
  ClientTestDefinitionRecord,
} from '@/components/workspace/testBuilderClientTypes';
import type {
  CreatorAnalyticsSummaryClient,
  CreatorProfileClient,
  MarketplaceDiscoveryCardClient,
  MarketplaceListingClient,
} from '@/components/workspace/marketplaceClientTypes';
import type {
  CommerceBundleClient,
  CommerceReconciliationReportClient,
  CouponClient,
  CreatorBalanceSummaryClient,
  CreatorPayoutClient,
  PurchaseOrderClient,
  SubscriptionPlanClient,
  SubscriptionUsageLedgerClient,
  UserSubscriptionClient,
} from '@/components/workspace/commerceClientTypes';

function renderWithToast(node: React.ReactElement): string {
  const Provider = ToastProvider as ComponentType<{
    readonly includeViewport?: boolean;
    readonly children?: ReactNode;
  }>;
  return renderToStaticMarkup(
    createElement(Provider, { includeViewport: false }, node),
  );
}

const sampleSafePreview: ClientCandidateSafeTestPreview = {
  snapshotId: 'snap-test-1-v1',
  testId: 'test-1',
  versionNumber: 1,
  publishedAt: '2026-12-01T10:00:00.000Z',
  title: 'Physics Mechanics Mock 1',
  description: 'Timed examination covering Newtonian mechanics.',
  instructions: 'Answer all mandatory questions before submitting.',
  waitingLobbyMessage: 'Please verify your rules before entering.',
  preTestCountdownSeconds: 15,
  timingMode: 'overall',
  overallDurationMinutes: 60,
  lateEntryPolicy: 'grace_window',
  graceWindowMinutes: 10,
  maxAttempts: 2,
  officialRankingFirstAttemptOnly: true,
  evaluationMode: 'hybrid',
  resultReleasePolicy: 'immediate_after_submission',
  rankingVisibility: 'public',
  totalMarks: 4,
  totalQuestions: 1,
  sections: [
    {
      id: 'sec-1',
      title: 'Section A — Kinematics',
      instructions: 'Select the best option.',
      order: 1,
      timeLimitMinutes: 30,
      shuffleQuestions: false,
      shuffleOptions: false,
      allowRevisit: true,
      lockOnExit: false,
      questions: [
        {
          snapshotId: 'q-snap-1',
          sourceQuestionId: 'q-1',
          sourceVersionNumber: 1,
          bankId: 'bank-1',
          questionType: 'single_choice_mcq',
          stemRichText: 'What is the SI unit of force?',
          passageText: null,
          mediaAttachments: [],
          options: [
            { id: 'opt-a', label: 'A', text: 'Newton' },
            { id: 'opt-b', label: 'B', text: 'Joule' },
          ],
          marks: 4,
          negativeMarks: 1,
          difficulty: 'easy',
          evaluationMethod: 'deterministic_auto',
          mandatory: true,
        },
      ],
    },
  ],
};

const samplePublishedSummary: ClientAccessiblePublishedTestSummary = {
  snapshotId: 'snap-test-1-v1',
  testId: 'test-1',
  versionNumber: 1,
  publishedAt: '2026-12-01T10:00:00.000Z',
  workspaceScope: 'personal',
  ownerUserId: 'creator-1',
  tenantId: null,
  visibility: 'public_discoverable',
  monetizationKind: 'free',
  candidatePreview: sampleSafePreview,
};

const sampleAttempt: ClientTestAttemptRecord = {
  id: 'attempt-1',
  schemaVersion: 1,
  workspaceScope: 'personal',
  ownerUserId: 'learner-1',
  tenantId: null,
  testId: 'test-1',
  publishedSnapshotId: 'snap-test-1-v1',
  snapshotVersionNumber: 1,
  mode: 'examination',
  attemptNumber: 1,
  isFirstEligibleRankingAttempt: true,
  status: 'in_progress',
  waitingLobbyEnteredAt: '2026-12-06T09:59:00.000Z',
  lobbyCountdownEndsAt: '2026-12-06T09:59:15.000Z',
  startedAt: '2026-12-06T10:00:00.000Z',
  officialDeadlineAt: '2026-12-06T11:00:00.000Z',
  graceDeadlineAt: '2026-12-06T11:10:00.000Z',
  submittedAt: null,
  activeSectionId: 'sec-1',
  sectionRuntimes: [
    {
      sectionId: 'sec-1',
      order: 1,
      status: 'active',
      startedAt: '2026-12-06T10:00:00.000Z',
      deadlineAt: null,
      lockedAt: null,
      allowRevisit: true,
      lockOnExit: false,
    },
  ],
  answersByQuestionSnapshotId: {},
  submissionIdempotencyKey: null,
  clientDisconnectEvents: 0,
  createdAt: '2026-12-06T09:59:00.000Z',
  updatedAt: '2026-12-06T10:00:00.000Z',
};

const sampleActiveView: ClientCandidateAttemptView = {
  attempt: sampleAttempt,
  timer: {
    serverNowIso: '2026-12-06T10:05:00.000Z',
    status: 'in_progress',
    lobbyRemainingSeconds: 0,
    overallRemainingSeconds: 3300,
    activeSectionRemainingSeconds: null,
    inGraceWindow: false,
    expired: false,
  },
  candidatePreview: sampleSafePreview,
  answersByQuestionSnapshotId: {},
  resultReleaseAllowed: false,
};

const sampleSubmittedAttempt: ClientSubmittedAttemptSummary = {
  attemptId: 'attempt-1',
  testId: 'test-1',
  publishedSnapshotId: 'snap-test-1-v1',
  snapshotVersionNumber: 1,
  mode: 'examination',
  status: 'submitted',
  attemptNumber: 1,
  isFirstEligibleRankingAttempt: true,
  startedAt: '2026-12-06T10:00:00.000Z',
  submittedAt: '2026-12-06T10:25:00.000Z',
  hasEvaluation: true,
};

const sampleResultView: ClientCandidateResultView = {
  evaluationId: 'eval-1',
  attemptId: 'attempt-1',
  testId: 'test-1',
  publishedSnapshotId: 'snap-test-1-v1',
  snapshotVersionNumber: 1,
  mode: 'examination',
  isFirstEligibleRankingAttempt: true,
  evaluationStatus: 'human_reviewed',
  releaseStatus: 'released',
  resultReleasePolicy: 'immediate_after_submission',
  releasedAt: '2026-12-06T10:30:00.000Z',
  totalMaxMarks: 10,
  timeSpentSeconds: 1500,
  completionPercent: 100,
  totalObtainedMarks: 8,
  totalNegativeMarks: 0,
  accuracyPercent: 80,
  analytics: {
    attemptId: 'attempt-1',
    testId: 'test-1',
    totalObtainedMarks: 8,
    totalMaxMarks: 10,
    percentage: 80,
    accuracyPercent: 80,
    completionPercent: 100,
    negativeMarkingImpact: 0,
    timeSpentSeconds: 1500,
    sections: [
      {
        sectionId: 'sec-1',
        title: 'Section A — Kinematics',
        obtainedMarks: 8,
        maxMarks: 10,
        negativeMarks: 0,
        correctCount: 2,
        incorrectCount: 0,
        unattemptedCount: 0,
        accuracyPercent: 100,
      },
    ],
    difficultyBreakdown: [
      { difficulty: 'easy', obtainedMarks: 8, maxMarks: 10, count: 2 },
    ],
    topicBreakdown: [
      { topicKey: 'mechanics', obtainedMarks: 8, maxMarks: 10, count: 2 },
    ],
  },
  questionEvaluations: [
    {
      questionSnapshotId: 'q-snap-1',
      sectionId: 'sec-1',
      questionType: 'short_answer',
      evaluationMethod: 'hybrid',
      maxMarks: 10,
      negativeMarks: 0,
      originalAnswerSnapshot: { textAnswer: 'F = ma' },
      deterministicOutcome: null,
      aiEvaluation: {
        suggestedMarks: 7,
        maxMarks: 10,
        confidenceScore: 0.85,
        uncertaintyNote: 'Verify unit notation.',
        rubricMatches: ['Stated F=ma'],
        flaggedForHumanReview: true,
        evaluatedAt: '2026-12-06T10:26:00.000Z',
        modelMetadata: 'gemini-test',
      },
      humanReviews: [
        {
          evaluatorUserId: 'teacher-1',
          awardedMarks: 8,
          comment: 'Clear derivation.',
          approved: true,
          reviewedAt: '2026-12-06T10:28:00.000Z',
        },
      ],
      effectiveAwardedMarks: 8,
      finalSource: 'human_override',
      needsHumanReview: false,
    },
  ],
  releasedQuestions: [
    {
      questionSnapshotId: 'q-snap-1',
      sectionId: 'sec-1',
      questionType: 'short_answer',
      evaluationMethod: 'hybrid',
      maxMarks: 10,
      negativeMarks: 0,
      originalAnswerSnapshot: { textAnswer: 'F = ma' },
      deterministicOutcome: null,
      aiEvaluation: null,
      humanReviews: [],
      effectiveAwardedMarks: 8,
      finalSource: 'human_override',
      needsHumanReview: false,
      answerKeySummary: 'Newton second law',
      acceptedAnswers: ['F = ma'],
      explanationRichText: 'Force equals mass times acceleration.',
      rubricText: 'State law and symbols.',
      sourceAttribution: 'Author curated',
    },
  ],
  recalculationHistory: [
    {
      revisionNumber: 1,
      triggeredByUserId: 'teacher-1',
      reason: 'Rubric clarified',
      previousTotalScore: 7,
      newTotalScore: 8,
      recalculatedAt: '2026-12-06T10:29:00.000Z',
    },
  ],
};

const sampleResultsTest: ClientResultsTestSummary = {
  testId: 'test-1',
  snapshotId: 'snap-test-1-v1',
  title: 'Physics Mechanics Mock 1',
  versionNumber: 1,
  workspaceScope: 'personal',
  ownerUserId: 'teacher-1',
  tenantId: null,
  rankingVisibility: 'public',
  resultReleasePolicy: 'immediate_after_submission',
  isOwnedByCurrentUser: true,
  sections: [{ id: 'sec-1', title: 'Section A — Kinematics' }],
};

const sampleBank: ClientQuestionBankRecord = {
  id: 'bank-1',
  schemaVersion: 1,
  scope: 'personal',
  ownerUserId: 'teacher-1',
  tenantId: null,
  title: 'Classical Mechanics Bank',
  description: 'Curated mechanics problems.',
  visibility: 'private',
  subjectId: 'physics',
  syllabusId: null,
  licenceNote: 'Personal study only',
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const sampleQuestion: ClientQuestionRecord = {
  id: 'q-1',
  schemaVersion: 1,
  bankId: 'bank-1',
  ownerUserId: 'teacher-1',
  tenantId: null,
  questionType: 'single_choice_mcq',
  stemRichText: 'What is the SI unit of force?',
  passageText: null,
  mediaAttachments: [],
  options: [
    { id: 'opt-a', label: 'A', text: 'Newton', isCorrect: true },
    { id: 'opt-b', label: 'B', text: 'Joule', isCorrect: false },
  ],
  answerKeySummary: 'Newton',
  explanationRichText: 'Force is measured in Newtons.',
  rubricText: null,
  marks: 4,
  negativeMarks: 1,
  difficulty: 'easy',
  evaluationMethod: 'deterministic_auto',
  syllabusId: null,
  subjectId: 'physics',
  topicId: 'kinematics',
  subtopicId: null,
  tags: ['mechanics', 'si-units'],
  sourceAttribution: 'Self-authored (2026)',
  verificationStatus: 'user_reviewed',
  versionNumber: 1,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const sampleTestDef: ClientTestDefinitionRecord = {
  id: 'test-1',
  schemaVersion: 1,
  workspaceScope: 'personal',
  ownerUserId: 'teacher-1',
  tenantId: null,
  title: 'Physics Mechanics Mock 1',
  description: 'Timed mock test.',
  categoryTag: 'jee',
  subjectTag: 'physics',
  language: 'en',
  instructions: 'Attempt carefully.',
  waitingLobbyMessage: 'Waiting room open.',
  preTestCountdownSeconds: 15,
  timingMode: 'overall',
  overallDurationMinutes: 60,
  availabilityStartAt: null,
  availabilityEndAt: null,
  timezone: 'Asia/Kolkata',
  registrationDeadlineAt: null,
  lateEntryPolicy: 'grace_window',
  graceWindowMinutes: 10,
  maxAttempts: 2,
  officialRankingFirstAttemptOnly: true,
  visibility: 'public_discoverable',
  monetizationKind: 'free',
  evaluationMode: 'deterministic_auto',
  resultReleasePolicy: 'immediate_after_submission',
  rankingVisibility: 'public',
  status: 'published',
  currentVersionNumber: 1,
  latestPublishedSnapshotId: 'snap-test-1-v1',
  sections: [
    {
      id: 'sec-1',
      title: 'Section A',
      instructions: 'Pick one',
      order: 1,
      questionRefs: [{ bankId: 'bank-1', questionId: 'q-1', mandatory: true }],
      timeLimitMinutes: 30,
      marksPerQuestionDefault: 4,
      negativeMarksDefault: 1,
      shuffleQuestions: false,
      shuffleOptions: false,
      allowRevisit: true,
      lockOnExit: false,
    },
  ],
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
};

const sampleSnapshot: ClientPublishedTestSnapshot = {
  id: 'snap-test-1-v1',
  schemaVersion: 1,
  testId: 'test-1',
  versionNumber: 1,
  publishedAt: '2026-12-01T10:00:00.000Z',
  publishedByUserId: 'teacher-1',
  workspaceScope: 'personal',
  ownerUserId: 'teacher-1',
  tenantId: null,
  title: 'Physics Mechanics Mock 1',
  description: 'Timed mock test.',
  instructions: 'Attempt carefully.',
  waitingLobbyMessage: 'Waiting room open.',
  preTestCountdownSeconds: 15,
  timingMode: 'overall',
  overallDurationMinutes: 60,
  lateEntryPolicy: 'grace_window',
  graceWindowMinutes: 10,
  maxAttempts: 2,
  officialRankingFirstAttemptOnly: true,
  visibility: 'public_discoverable',
  monetizationKind: 'free',
  evaluationMode: 'deterministic_auto',
  resultReleasePolicy: 'immediate_after_submission',
  rankingVisibility: 'public',
  totalMarks: 4,
  totalQuestions: 1,
  sections: [
    {
      id: 'sec-1',
      title: 'Section A',
      instructions: 'Pick one',
      order: 1,
      timeLimitMinutes: 30,
      shuffleQuestions: false,
      shuffleOptions: false,
      allowRevisit: true,
      lockOnExit: false,
      questions: [
        {
          mandatory: true,
          snapshot: {
            snapshotId: 'q-snap-1',
            sourceQuestionId: 'q-1',
            sourceVersionNumber: 1,
            bankId: 'bank-1',
            questionType: 'single_choice_mcq',
            stemRichText: 'What is the SI unit of force?',
            passageText: null,
            mediaAttachments: [],
            options: [
              { id: 'opt-a', label: 'A', text: 'Newton', isCorrect: true },
            ],
            answerKeySummary: 'Newton',
            explanationRichText: 'Force unit is Newton.',
            rubricText: null,
            marks: 4,
            negativeMarks: 1,
            difficulty: 'easy',
            evaluationMethod: 'deterministic_auto',
            sourceAttribution: 'Self-authored',
            capturedAt: '2026-12-01T10:00:00.000Z',
          },
        },
      ],
    },
  ],
};

const sampleListingCard: MarketplaceDiscoveryCardClient = {
  id: 'list-1',
  workspaceScope: 'personal',
  creator: {
    profileId: 'cp-1',
    handle: 'devika-nair',
    displayName: 'Devika Nair',
    headline: 'Physics & Calculus Educator',
    verificationStatus: 'community_reviewed',
  },
  contentType: 'test_series',
  sourceResourceId: 'test-1',
  sourceVersionNumber: 1,
  title: 'Complete JEE Physics Sprint',
  summary: '12 full-length timed mock exams with derivations.',
  subjectTag: 'physics',
  examOrGoalTag: 'jee-advanced',
  language: 'English',
  tags: ['physics', 'mechanics'],
  visibility: 'public_discoverable',
  accessModel: 'paid',
  listPriceMinorUnits: 999,
  currencyCode: 'USD',
  previewDescription: 'Includes sample mechanics chapter test.',
  previewSampleHighlights: ['12 Mock Tests', 'Rubric Guides'],
  licenceKind: 'personal_use_only',
  attributionText: 'Curated by Devika Nair',
  redistributionAllowed: false,
  ownershipNotice: 'No redistribution — creator retains ownership.',
  status: 'published',
  publishedAt: '2026-12-01T10:00:00.000Z',
  averageRating: 4.8,
  reviewCount: 24,
  entitlementAllowed: false,
  entitlementReason: 'Requires active purchase entitlement.',
};

const samplePlan: SubscriptionPlanClient = {
  id: 'plan-pro',
  schemaVersion: 1,
  slug: 'pro-learner',
  title: 'Pro Learner Monthly',
  description: 'Metered AI tutoring credits and included curated packs.',
  billingInterval: 'monthly',
  priceMinorUnits: 1200,
  currencyCode: 'USD',
  includedListingIds: ['list-1'],
  aiCreditMonthlyAllowance: 500,
  apiRequestMonthlyAllowance: 5000,
  active: true,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleSubscription: UserSubscriptionClient = {
  id: 'sub-1',
  schemaVersion: 1,
  userId: 'learner-1',
  planId: 'plan-pro',
  status: 'active',
  currentPeriodStartAt: '2026-12-01T00:00:00.000Z',
  currentPeriodEndAt: '2027-01-01T00:00:00.000Z',
  cancelAtPeriodEnd: false,
  grantedEntitlementIds: ['ent-1'],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleUsageLedger: SubscriptionUsageLedgerClient = {
  id: 'usage-1',
  schemaVersion: 1,
  userId: 'learner-1',
  subscriptionId: 'sub-1',
  periodKey: '2026-12',
  aiCreditsConsumed: 120,
  aiCreditsLimit: 500,
  apiRequestsConsumed: 450,
  apiRequestsLimit: 5000,
  updatedAt: '2026-12-06T09:00:00.000Z',
};

const sampleOrder: PurchaseOrderClient = {
  id: 'ord-1',
  schemaVersion: 1,
  idempotencyKey: 'idem-1',
  buyerUserId: 'learner-1',
  sellerUserId: 'creator-1',
  itemKind: 'marketplace_listing',
  listingId: 'list-1',
  bundleId: null,
  subscriptionPlanId: null,
  currencyCode: 'USD',
  serverListPriceMinorUnits: 999,
  couponId: null,
  couponCode: null,
  discountMinorUnits: 0,
  netAmountMinorUnits: 999,
  refundedMinorUnits: 0,
  platformFeeBps: 1500,
  platformFeeMinorUnits: 150,
  creatorNetShareMinorUnits: 849,
  status: 'paid',
  gatewayProvider: 'sandbox_fail_closed',
  gatewayTransactionId: null,
  grantedEntitlementIds: ['ent-1'],
  createdAt: '2026-12-05T12:00:00.000Z',
  updatedAt: '2026-12-05T12:00:00.000Z',
};

const sampleCreatorProfile: CreatorProfileClient = {
  id: 'cp-1',
  schemaVersion: 1,
  userId: 'creator-1',
  handle: 'devika-nair',
  displayName: 'Devika Nair',
  headline: 'Physics & Calculus Educator',
  bio: 'Authoring high-rigour problem sets.',
  expertiseTags: ['physics', 'calculus'],
  verificationStatus: 'community_reviewed',
  publishedListingCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleCreatorListing: MarketplaceListingClient = {
  id: 'list-1',
  schemaVersion: 1,
  workspaceScope: 'personal',
  ownerUserId: 'creator-1',
  tenantId: null,
  creatorProfileId: 'cp-1',
  contentType: 'test_series',
  sourceResourceId: 'test-1',
  sourceVersionNumber: 1,
  title: 'Complete JEE Physics Sprint',
  summary: '12 full-length timed mock exams with derivations.',
  subjectTag: 'physics',
  examOrGoalTag: 'jee-advanced',
  language: 'English',
  tags: ['physics'],
  visibility: 'unlisted',
  unlistedShareToken: 'share-tok-123',
  accessModel: 'paid',
  listPriceMinorUnits: 999,
  currencyCode: 'USD',
  previewDescription: 'Includes sample mechanics chapter test.',
  previewSampleHighlights: ['12 Mock Tests'],
  licenceKind: 'personal_use_only',
  attributionText: 'Curated by Devika Nair',
  redistributionAllowed: false,
  status: 'published',
  publishedAt: '2026-12-01T10:00:00.000Z',
  averageRating: 4.8,
  reviewCount: 24,
  viewCount: 300,
  previewCount: 95,
  grantCount: 28,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

const sampleCreatorAnalytics: CreatorAnalyticsSummaryClient = {
  creatorProfileId: 'cp-1',
  creatorHandle: 'devika-nair',
  totalListings: 1,
  publishedListings: 1,
  totalViews: 300,
  totalPreviews: 95,
  totalActiveGrants: 28,
  totalReviews: 24,
  averageRatingAcrossListings: 4.8,
  listings: [
    {
      listingId: 'list-1',
      title: 'Complete JEE Physics Sprint',
      contentType: 'test_series',
      status: 'published',
      visibility: 'unlisted',
      accessModel: 'paid',
      viewCount: 300,
      previewCount: 95,
      grantCount: 28,
      reviewCount: 24,
      averageRating: 4.8,
    },
  ],
};

const sampleBalanceSummary: CreatorBalanceSummaryClient = {
  creatorUserId: 'creator-1',
  currencyCode: 'USD',
  totalAccruedMinorUnits: 25000,
  totalReversedMinorUnits: 1500,
  totalSettledPayoutsMinorUnits: 15000,
  availableForPayoutMinorUnits: 8500,
};

const samplePayout: CreatorPayoutClient = {
  id: 'pay-1',
  schemaVersion: 1,
  idempotencyKey: 'pay-idem-1',
  creatorUserId: 'creator-1',
  currencyCode: 'USD',
  grossSalesMinorUnits: 18000,
  platformFeeMinorUnits: 2700,
  refundReversalsMinorUnits: 300,
  netPayoutMinorUnits: 15000,
  status: 'settled',
  settledAt: '2026-12-04T15:00:00.000Z',
  createdAt: '2026-12-04T14:00:00.000Z',
  updatedAt: '2026-12-04T15:00:00.000Z',
};

const sampleBundle: CommerceBundleClient = {
  id: 'bun-1',
  schemaVersion: 1,
  ownerUserId: 'creator-1',
  workspaceScope: 'personal',
  tenantId: null,
  creatorProfileId: 'cp-1',
  title: 'STEM Full Exam Bundle',
  description: 'Physics + Calculus series bundle.',
  listingIds: ['list-1'],
  priceMinorUnits: 1499,
  currencyCode: 'USD',
  status: 'published',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleCoupon: CouponClient = {
  id: 'cpn-1',
  schemaVersion: 1,
  code: 'WINTER20',
  ownerUserId: 'creator-1',
  discountType: 'percentage',
  discountValue: 20,
  currencyCode: null,
  applicableListingIds: ['list-1'],
  applicableBundleIds: null,
  maxRedemptions: 100,
  redeemedCount: 12,
  validFrom: '2026-12-01T00:00:00.000Z',
  validUntil: '2027-01-01T00:00:00.000Z',
  active: true,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleReconciliation: CommerceReconciliationReportClient = {
  generatedAt: '2026-12-06T09:00:00.000Z',
  currencyCode: 'USD',
  totalPaidOrdersNetMinorUnits: 25000,
  totalOrdersRefundedMinorUnits: 1500,
  ledgerPurchaseSettledMinorUnits: 25000,
  ledgerRefundsAndChargebacksMinorUnits: 1500,
  ledgerCreatorAccruedMinorUnits: 25000,
  ledgerCreatorReversedMinorUnits: 1500,
  ledgerPayoutsSettledMinorUnits: 15000,
  discrepancyMinorUnits: 0,
  balanced: true,
};

describe('P22-03 Assessments, Marketplace, Commerce & Creator Studio Redesign', () => {
  it('renders ExamWorkspaceView directory & distraction-free runner without pre-release answer-key leakage', () => {
    const dirHtml = renderWithToast(
      createElement(ExamWorkspaceView, {
        userId: 'learner-1',
        activeTenantId: null,
        initialPublishedTests: [samplePublishedSummary],
        initialAttempts: [sampleAttempt],
        initialActiveView: null,
        initialPersistenceAvailable: true,
      }),
    );
    expect(dirHtml).toContain('Examinations, Timed Lobby &amp; Practice Runner');
    expect(dirHtml).toContain('Available Tests');
    expect(dirHtml).toContain('In-Progress Attempts');
    expect(dirHtml).toContain('Submitted Attempts');
    expect(dirHtml).toContain('Enter Waiting Lobby');
    expect(dirHtml).toContain('Resume Attempt');
    expect(dirHtml).toContain('First Eligible Ranking Attempt');

    const activeHtml = renderWithToast(
      createElement(ExamWorkspaceView, {
        userId: 'learner-1',
        activeTenantId: null,
        initialPublishedTests: [samplePublishedSummary],
        initialAttempts: [sampleAttempt],
        initialActiveView: sampleActiveView,
        initialPersistenceAvailable: true,
      }),
    );
    expect(activeHtml).toContain('Sync Server Clock');
    expect(activeHtml).toContain('Submit Exam');
    expect(activeHtml).toContain('Question Palette');
    expect(activeHtml).toContain('[Blank]');
    expect(activeHtml).not.toContain('Force is measured in Newtons.');

    const emptyHtml = renderWithToast(
      createElement(ExamWorkspaceView, {
        userId: 'learner-1',
        activeTenantId: null,
        initialPublishedTests: [],
        initialAttempts: [],
        initialActiveView: null,
        initialPersistenceAvailable: true,
      }),
    );
    expect(emptyHtml).toContain('No accessible published test snapshots found');
  });

  it('renders ResultsAnalyticsView with ProgressRing, MasteryBar, AI vs Human separation, and Official Rankings', () => {
    const html = renderWithToast(
      createElement(ResultsAnalyticsView, {
        userId: 'teacher-1',
        activeTenantId: null,
        initialSubmittedAttempts: [sampleSubmittedAttempt],
        initialResultViews: [sampleResultView],
        initialOwnedTests: [sampleResultsTest],
        initialRankableTests: [sampleResultsTest],
        initialPersistenceAvailable: true,
      }),
    );
    expect(html).toContain('Results, Evaluation &amp; Official Rankings');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Source: Human Override');
    expect(html).toContain('Recalculation Audit History');
    expect(html).toContain('Examiner Review &amp; Release');
    expect(html).toContain('Official Rankings');
    expect(html).toContain('First Eligible Examination Attempt Only');
    const resultsSource = readFileSync(
      path.resolve(
        process.cwd(),
        'src/components/workspace/ResultsAnalyticsView.tsx',
      ),
      'utf8',
    );
    expect(resultsSource).toContain('AI-Assisted Suggestion');
    expect(resultsSource).toContain('Human Examiner Override / Final Marks');

    const emptyHtml = renderWithToast(
      createElement(ResultsAnalyticsView, {
        userId: 'learner-1',
        activeTenantId: null,
        initialSubmittedAttempts: [],
        initialResultViews: [],
        initialOwnedTests: [],
        initialRankableTests: [],
        initialPersistenceAvailable: true,
      }),
    );
    expect(emptyHtml).toContain('No submitted attempts or scorecards yet');
  });

  it('renders QuestionBankView and TestBuilderView with progressive disclosure drawers and immutable snapshot controls', () => {
    const qbHtml = renderWithToast(
      createElement(QuestionBankView, {
        userId: 'teacher-1',
        activeTenantId: null,
        initialBanks: [sampleBank],
        initialQuestions: [sampleQuestion],
        initialPersistenceAvailable: true,
      }),
    );
    expect(qbHtml).toContain('Question Bank &amp; Authoring');
    expect(qbHtml).toContain('New Question');
    expect(qbHtml).toContain('New Bank');
    expect(qbHtml).toContain('Import JSON Draft (0 Credits)');
    expect(qbHtml).toContain('Supported Question Types');
    expect(qbHtml).toContain('Revise / Snapshot History');

    const qbEmptyHtml = renderWithToast(
      createElement(QuestionBankView, {
        userId: 'teacher-1',
        activeTenantId: null,
        initialBanks: [],
        initialQuestions: [],
        initialPersistenceAvailable: true,
      }),
    );
    expect(qbEmptyHtml).toContain('No Question Banks yet');
    expect(qbEmptyHtml).toContain('No Question Bank selected');

    const tbHtml = renderWithToast(
      createElement(TestBuilderView, {
        userId: 'teacher-1',
        activeTenantId: null,
        initialTests: [sampleTestDef],
        initialSnapshotsByTestId: { 'test-1': [sampleSnapshot] },
        initialBanks: [sampleBank],
        initialQuestionsByBankId: { 'bank-1': [sampleQuestion] },
        initialPreview: sampleSafePreview,
      }),
    );
    expect(tbHtml).toContain('Test Builder &amp; Immutable Snapshots');
    expect(tbHtml).toContain('New Test Draft');
    expect(tbHtml).toContain('Sections &amp; Rules');
    expect(tbHtml).toContain('Immutable Snapshot History');
    expect(tbHtml).toContain('Candidate-Safe Preview');
    expect(tbHtml).toContain('Publish Immutable Snapshot');

    const tbEmptyHtml = renderWithToast(
      createElement(TestBuilderView, {
        userId: 'teacher-1',
        activeTenantId: null,
        initialTests: [],
        initialSnapshotsByTestId: {},
        initialBanks: [],
        initialQuestionsByBankId: {},
        initialPreview: null,
      }),
    );
    expect(tbEmptyHtml).toContain(
      'Select or create a test to configure sections and publish snapshots',
    );
  });

  it('renders MarketplaceDiscoveryView and CommerceCheckoutView with storefront cards, ADR-0010 banner & MasteryBar', () => {
    const discHtml = renderWithToast(
      createElement(MarketplaceDiscoveryView, {
        userId: 'learner-1',
        initialListings: [sampleListingCard],
      }),
    );
    expect(discHtml).toContain('Discover Community Study Content');
    expect(discHtml).toContain('Open Share Link');
    expect(discHtml).toContain('Inspect &amp; Reviews');
    expect(discHtml).toContain('Unlock via Checkout');
    expect(discHtml).toContain('No redistribution');

    const discEmptyHtml = renderWithToast(
      createElement(MarketplaceDiscoveryView, {
        userId: 'learner-1',
        initialListings: [],
      }),
    );
    expect(discEmptyHtml).toContain(
      'No published public listings are available yet',
    );

    const coHtml = renderWithToast(
      createElement(CommerceCheckoutView, {
        userId: 'learner-1',
        initialOrders: [sampleOrder],
        initialPlans: [samplePlan],
        initialSubscriptions: [sampleSubscription],
        initialUsageLedgers: [sampleUsageLedger],
        initialGatewayConfigured: false,
      }),
    );
    expect(coHtml).toContain('Commerce &amp; Subscriptions');
    expect(coHtml).toContain('New Checkout Order');
    expect(coHtml).toContain('Payment Gateway Not Configured');
    expect(coHtml).toContain('Protected Test Mode');
    expect(coHtml).toContain('Unlocked Entitlements');
    expect(coHtml).toContain('Metered AI Credits');
    expect(coHtml).toContain('role="progressbar"');
  });

  it('renders CreatorWorkspaceView and CreatorPayoutsView with Zero-PII guardrails and responsive revenue cards', () => {
    const crHtml = renderWithToast(
      createElement(CreatorWorkspaceView, {
        userId: 'creator-1',
        initialProfile: sampleCreatorProfile,
        initialListings: [sampleCreatorListing],
        initialAnalytics: sampleCreatorAnalytics,
      }),
    );
    expect(crHtml).toContain('Devika Nair (@devika-nair)');
    expect(crHtml).toContain('Publish Listing');
    expect(crHtml).toContain('Send Invite');
    expect(crHtml).toContain('Aggregate metrics only');
    expect(crHtml).toContain('share-tok-123');
    const crEmptyHtml = renderWithToast(
      createElement(CreatorWorkspaceView, {
        userId: 'creator-2',
        initialProfile: null,
        initialListings: [],
        initialAnalytics: null,
      }),
    );
    expect(crEmptyHtml).toContain('Creator Workspace');

    const payHtml = renderWithToast(
      createElement(CreatorPayoutsView, {
        userId: 'creator-1',
        initialBalanceSummary: sampleBalanceSummary,
        initialPayouts: [samplePayout],
        initialBundles: [sampleBundle],
        initialCoupons: [sampleCoupon],
        initialReconciliation: sampleReconciliation,
      }),
    );
    expect(payHtml).toContain('Creator Monetisation &amp; Payouts');
    expect(payHtml).toContain('Request Payout');
    expect(payHtml).toContain('Create Bundle');
    expect(payHtml).toContain('Gross Accrued Share');
    expect(payHtml).toContain('Pending Balance');
    expect(payHtml).toContain('Owner-Scoped');

    const payEmptyHtml = renderWithToast(
      createElement(CreatorPayoutsView, {
        userId: 'creator-1',
        initialBalanceSummary: null,
        initialPayouts: [],
        initialBundles: [],
        initialCoupons: [],
        initialReconciliation: null,
      }),
    );
    expect(payEmptyHtml).toContain('No Payouts Disbursed Yet');
  });

  it('satisfies static hygiene: zero #hex literals, zero --color-status-*, zero @/server/ imports, zero legacy tokens', () => {
    const workspaceFiles = [
      'src/components/workspace/ExamWorkspaceView.tsx',
      'src/components/workspace/ResultsAnalyticsView.tsx',
      'src/components/workspace/QuestionBankView.tsx',
      'src/components/workspace/TestBuilderView.tsx',
      'src/components/workspace/MarketplaceDiscoveryView.tsx',
      'src/components/workspace/CommerceCheckoutView.tsx',
      'src/components/workspace/CreatorWorkspaceView.tsx',
      'src/components/workspace/CreatorPayoutsView.tsx',
    ];

    const pageFiles = [
      'src/app/(app)/app/exams/page.tsx',
      'src/app/(app)/app/results/page.tsx',
      'src/app/(app)/app/question-bank/page.tsx',
      'src/app/(app)/app/tests/page.tsx',
      'src/app/(app)/app/discover/page.tsx',
      'src/app/(app)/app/checkout/page.tsx',
      'src/app/(app)/app/creator/page.tsx',
      'src/app/(app)/app/creator/payouts/page.tsx',
    ];

    for (const relPath of [...workspaceFiles, ...pageFiles]) {
      const content = readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
      expect(content, `${relPath} must not contain inline #hex literals`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
      expect(content, `${relPath} must not reference invalid --color-status-*`).not.toContain(
        '--color-status-',
      );
      expect(content, `${relPath} must not use legacy bg-surface-elevated`).not.toContain(
        'bg-surface-elevated',
      );
      expect(content, `${relPath} must not use legacy bg-surface-subtle`).not.toContain(
        'bg-surface-subtle',
      );
      expect(content, `${relPath} must not use legacy text-text-primary`).not.toContain(
        'text-text-primary',
      );
      expect(content, `${relPath} must not use legacy text-status-`).not.toContain(
        'text-status-',
      );
      expect(content, `${relPath} must not use unmapped border-border`).not.toMatch(
        /\bborder-border\b/,
      );
    }

    for (const relPath of workspaceFiles) {
      const content = readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
      expect(content, `${relPath} must not import @/server/`).not.toContain(
        '@/server/',
      );
    }
  });
});
