import fs from 'node:fs';
import path from 'node:path';
import { createElement, type ComponentProps } from 'react';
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
import { CommerceCheckoutView } from '@/components/workspace/CommerceCheckoutView';
import { CreatorPayoutsView } from '@/components/workspace/CreatorPayoutsView';
import { CreatorWorkspaceView } from '@/components/workspace/CreatorWorkspaceView';
import { ExamWorkspaceView } from '@/components/workspace/ExamWorkspaceView';
import { MarketplaceDiscoveryView } from '@/components/workspace/MarketplaceDiscoveryView';
import { QuestionBankView } from '@/components/workspace/QuestionBankView';
import { ResultsAnalyticsView } from '@/components/workspace/ResultsAnalyticsView';
import { TestBuilderView } from '@/components/workspace/TestBuilderView';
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
import type {
  ClientCandidateResultView,
  ClientResultsTestSummary,
  ClientSubmittedAttemptSummary,
} from '@/components/workspace/evaluationClientTypes';
import type {
  ClientAccessiblePublishedTestSummary,
  ClientTestAttemptRecord,
} from '@/components/workspace/examDeliveryClientTypes';
import type {
  CreatorAnalyticsSummaryClient,
  CreatorProfileClient,
  MarketplaceDiscoveryCardClient,
  MarketplaceListingClient,
} from '@/components/workspace/marketplaceClientTypes';
import type {
  ClientQuestionBankRecord,
  ClientQuestionRecord,
} from '@/components/workspace/questionBankClientTypes';
import type {
  ClientCandidateSafeTestPreview,
  ClientPublishedTestVersion,
  ClientTestDefinitionRecord,
} from '@/components/workspace/testBuilderClientTypes';

const ROOT_DIR = process.cwd();

const PHASE_26_03_VIEW_FILES = [
  'src/components/workspace/ExamWorkspaceView.tsx',
  'src/components/workspace/ResultsAnalyticsView.tsx',
  'src/components/workspace/QuestionBankView.tsx',
  'src/components/workspace/TestBuilderView.tsx',
  'src/components/workspace/MarketplaceDiscoveryView.tsx',
  'src/components/workspace/CommerceCheckoutView.tsx',
  'src/components/workspace/CreatorWorkspaceView.tsx',
  'src/components/workspace/CreatorPayoutsView.tsx',
] as const;

const FORBIDDEN_INTERNAL_JARGON =
  /ADR-00\d*|Principle 15|ImmutableQuestionSnapshot|PublishedTestSnapshot|Zero-PII|zero learner PII|Zero Private Buyer PII|fail[- ]closed|Non-Transitivity|non-transitive|server-authoritative/i;

function renderWithToast(node: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(
    createElement(
      ToastProvider,
      { includeViewport: false } as ComponentProps<typeof ToastProvider>,
      node,
    ),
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
      aiEvaluation: null,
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
  releasedQuestions: [],
  recalculationHistory: [],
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
  tags: ['mechanics'],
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

const sampleSnapshot: ClientPublishedTestVersion = {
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
  sections: [],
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
  tags: ['physics'],
  visibility: 'public_discoverable',
  accessModel: 'paid',
  listPriceMinorUnits: 99900,
  currencyCode: 'INR',
  previewDescription: 'Includes sample mechanics chapter test.',
  previewSampleHighlights: ['12 Mock Tests'],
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
  priceMinorUnits: 49900,
  currencyCode: 'INR',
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
  currencyCode: 'INR',
  serverListPriceMinorUnits: 99900,
  couponId: null,
  couponCode: null,
  discountMinorUnits: 0,
  netAmountMinorUnits: 99900,
  refundedMinorUnits: 0,
  platformFeeBps: 1500,
  platformFeeMinorUnits: 14985,
  creatorNetShareMinorUnits: 84915,
  status: 'paid',
  gatewayProvider: 'sandbox_test_adapter',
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
  expertiseTags: ['physics'],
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
  listPriceMinorUnits: 99900,
  currencyCode: 'INR',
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
  updatedAt: '2026-12-01T00:00:00.000Z',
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
  listings: [],
};

const sampleBalanceSummary: CreatorBalanceSummaryClient = {
  creatorUserId: 'creator-1',
  currencyCode: 'INR',
  totalAccruedMinorUnits: 250000,
  totalReversedMinorUnits: 15000,
  totalSettledPayoutsMinorUnits: 150000,
  availableForPayoutMinorUnits: 85000,
};

const samplePayout: CreatorPayoutClient = {
  id: 'pay-1',
  schemaVersion: 1,
  idempotencyKey: 'pay-idem-1',
  creatorUserId: 'creator-1',
  currencyCode: 'INR',
  grossSalesMinorUnits: 180000,
  platformFeeMinorUnits: 27000,
  refundReversalsMinorUnits: 3000,
  netPayoutMinorUnits: 150000,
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
  priceMinorUnits: 149900,
  currencyCode: 'INR',
  status: 'draft',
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
  currencyCode: 'INR',
  totalPaidOrdersNetMinorUnits: 250000,
  totalOrdersRefundedMinorUnits: 15000,
  ledgerPurchaseSettledMinorUnits: 250000,
  ledgerRefundsAndChargebacksMinorUnits: 15000,
  ledgerCreatorAccruedMinorUnits: 250000,
  ledgerCreatorReversedMinorUnits: 15000,
  ledgerPayoutsSettledMinorUnits: 150000,
  discrepancyMinorUnits: 0,
  balanced: true,
};

describe('P26-03 Assessments, Marketplace, Commerce & Creator Studio — Plain-Language Clarity & Progressive Disclosure', () => {
  it('renders all 8 views in populated and empty states with WorkspacePageHeader, infoPopover, More menu, and zero internal jargon', () => {
    // 1. /app/exams (ExamWorkspaceView)
    const examPopulated = renderWithToast(
      createElement(ExamWorkspaceView, {
        userId: 'learner-1',
        activeTenantId: null,
        initialPublishedTests: [samplePublishedSummary],
        initialAttempts: [sampleAttempt],
        initialActiveView: null,
        initialPersistenceAvailable: true,
      }),
    );
    expect(examPopulated).toContain('Fair, locked-in exam rules');
    expect(examPopulated).toContain('aria-label="More actions"');
    expect(examPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const examEmpty = renderWithToast(
      createElement(ExamWorkspaceView, {
        userId: 'learner-1',
        activeTenantId: null,
        initialPublishedTests: [],
        initialAttempts: [],
        initialActiveView: null,
        initialPersistenceAvailable: true,
      }),
    );
    expect(examEmpty).toContain('Fair, locked-in exam rules');
    expect(examEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    // 2. /app/results (ResultsAnalyticsView)
    const resultsPopulated = renderWithToast(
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
    expect(resultsPopulated).toContain('Human marks stay final');
    expect(resultsPopulated).toContain('aria-label="More actions"');
    expect(resultsPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const resultsEmpty = renderWithToast(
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
    expect(resultsEmpty).toContain('Human marks stay final');
    expect(resultsEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    // 3. /app/question-bank (QuestionBankView)
    const qbPopulated = renderWithToast(
      createElement(QuestionBankView, {
        userId: 'teacher-1',
        activeTenantId: null,
        initialBanks: [sampleBank],
        initialQuestions: [sampleQuestion],
        initialPersistenceAvailable: true,
      }),
    );
    expect(qbPopulated).toContain('Edits never change active tests');
    expect(qbPopulated).toContain('aria-label="More actions"');
    expect(qbPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const qbEmpty = renderWithToast(
      createElement(QuestionBankView, {
        userId: 'teacher-1',
        activeTenantId: null,
        initialBanks: [],
        initialQuestions: [],
        initialPersistenceAvailable: true,
      }),
    );
    expect(qbEmpty).toContain('Edits never change active tests');
    expect(qbEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    // 4. /app/tests (TestBuilderView)
    const tbPopulated = renderWithToast(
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
    expect(tbPopulated).toContain('Published versions stay locked');
    expect(tbPopulated).toContain('aria-label="More actions"');
    expect(tbPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const tbEmpty = renderWithToast(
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
    expect(tbEmpty).toContain('Published versions stay locked');
    expect(tbEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    // 5. /app/discover (MarketplaceDiscoveryView)
    const discoverPopulated = renderWithToast(
      createElement(MarketplaceDiscoveryView, {
        userId: 'learner-1',
        initialListings: [sampleListingCard],
      }),
    );
    expect(discoverPopulated).toContain('Creators keep ownership');
    expect(discoverPopulated).toContain('aria-label="More actions"');
    expect(discoverPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const discoverEmpty = renderWithToast(
      createElement(MarketplaceDiscoveryView, {
        userId: 'learner-1',
        initialListings: [],
      }),
    );
    expect(discoverEmpty).toContain('Creators keep ownership');
    expect(discoverEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    // 6. /app/checkout (CommerceCheckoutView)
    const checkoutPopulated = renderWithToast(
      createElement(CommerceCheckoutView, {
        userId: 'learner-1',
        initialOrders: [sampleOrder],
        initialPlans: [samplePlan],
        initialSubscriptions: [sampleSubscription],
        initialUsageLedgers: [sampleUsageLedger],
        initialGatewayConfigured: false,
      }),
    );
    expect(checkoutPopulated).toContain('Each paid pack &amp; AI credit balance stays separate');
    expect(checkoutPopulated).toContain('aria-label="More actions"');
    expect(checkoutPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const checkoutEmpty = renderWithToast(
      createElement(CommerceCheckoutView, {
        userId: 'learner-1',
        initialOrders: [],
        initialPlans: [],
        initialSubscriptions: [],
        initialUsageLedgers: [],
        initialGatewayConfigured: true,
      }),
    );
    expect(checkoutEmpty).toContain('Each paid pack &amp; AI credit balance stays separate');
    expect(checkoutEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    // 7. /app/creator (CreatorWorkspaceView)
    const creatorPopulated = renderWithToast(
      createElement(CreatorWorkspaceView, {
        userId: 'creator-1',
        initialProfile: sampleCreatorProfile,
        initialListings: [sampleCreatorListing],
        initialAnalytics: sampleCreatorAnalytics,
      }),
    );
    expect(creatorPopulated).toContain('You keep ownership');
    expect(creatorPopulated).toContain('aria-label="More actions"');
    expect(creatorPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const creatorEmpty = renderWithToast(
      createElement(CreatorWorkspaceView, {
        userId: 'creator-2',
        initialProfile: null,
        initialListings: [],
        initialAnalytics: null,
      }),
    );
    expect(creatorEmpty).toContain('You keep ownership');
    expect(creatorEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    // 8. /app/creator/payouts (CreatorPayoutsView)
    const payoutsPopulated = renderWithToast(
      createElement(CreatorPayoutsView, {
        userId: 'creator-1',
        initialBalanceSummary: sampleBalanceSummary,
        initialPayouts: [samplePayout],
        initialBundles: [sampleBundle],
        initialCoupons: [sampleCoupon],
        initialReconciliation: sampleReconciliation,
      }),
    );
    expect(payoutsPopulated).toContain('Earnings &amp; payout schedule');
    expect(payoutsPopulated).toContain('Create Bundle');
    expect(payoutsPopulated).toContain('Request Payout');
    expect(payoutsPopulated).toContain('aria-label="More actions"');
    expect(payoutsPopulated).toContain('₹');
    expect(payoutsPopulated).not.toMatch(FORBIDDEN_INTERNAL_JARGON);

    const payoutsEmpty = renderWithToast(
      createElement(CreatorPayoutsView, {
        userId: 'creator-1',
        initialBalanceSummary: null,
        initialPayouts: [],
        initialBundles: [],
        initialCoupons: [],
        initialReconciliation: null,
      }),
    );
    expect(payoutsEmpty).toContain('Earnings &amp; payout schedule');
    expect(payoutsEmpty).toContain('₹');
    expect(payoutsEmpty).not.toMatch(FORBIDDEN_INTERNAL_JARGON);
  });

  it('enforces static hygiene and zero internal jargon across all 8 Phase 26-03 view files', () => {
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

    for (const relPath of PHASE_26_03_VIEW_FILES) {
      const content = fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');
      expect(content, `${relPath} must not contain #hex literals`).not.toMatch(
        /#[0-9a-fA-F]{3,8}\b/,
      );
      expect(content, `${relPath} must not import @/server/`).not.toContain(
        '@/server/',
      );
      expect(
        content,
        `${relPath} must not reference non-existent --color-status-* tokens`,
      ).not.toContain('--color-status-');
      expect(
        content,
        `${relPath} must not leak internal engineering jargon`,
      ).not.toMatch(FORBIDDEN_INTERNAL_JARGON);
      expect(
        content,
        `${relPath} must not use emoji characters as UI icons`,
      ).not.toMatch(emojiPattern);
    }
  });
});
