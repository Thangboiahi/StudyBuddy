import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { POST as accessPost } from '@/app/api/workspace/marketplace/access/route';
import {
  GET as creatorGet,
  POST as creatorPost,
} from '@/app/api/workspace/marketplace/creator/route';
import { GET as discoverGet } from '@/app/api/workspace/marketplace/discover/route';
import {
  GET as reviewsGet,
  POST as reviewsPost,
} from '@/app/api/workspace/marketplace/reviews/route';
import { ToastProvider } from '@/components/ui/Toast';
import { CreatorWorkspaceView } from '@/components/workspace/CreatorWorkspaceView';
import { MarketplaceDiscoveryView } from '@/components/workspace/MarketplaceDiscoveryView';
import { setAccessRepositoryForTesting } from '@/server/access/access-service';
import { MemoryAccessRepository } from '@/server/access/memory-access-repository';
import {
  createTestDraft,
  publishTestVersion,
  setAssessmentRepositoryForTesting,
} from '@/server/assessments/assessment-service';
import { AuthServiceError, type SessionAuthAdapter } from '@/server/auth/provider';
import {
  SESSION_COOKIE_NAME,
  createSessionService,
  setSessionServiceForTesting,
} from '@/server/auth/session-service';
import { CSRF_HEADER_NAME, CSRF_HEADER_VALUE } from '@/server/security/csrf';
import { MemoryAssessmentRepository } from '@/server/assessments/memory-assessment-repository';
import { setAuditRepositoryForTesting } from '@/server/audit/audit-service';
import { MemoryAuditRepository } from '@/server/audit/memory-audit-repository';
import {
  EntitlementService,
  setEntitlementRepositoryForTesting,
} from '@/server/entitlements/entitlement-service';
import { MemoryEntitlementRepository } from '@/server/entitlements/memory-entitlement-repository';
import {
  enterWaitingLobby,
  saveAttemptAnswer,
  setAttemptRepositoryForTesting,
  startAttemptFromLobby,
  submitAttemptIdempotent,
} from '@/server/exam-delivery/exam-delivery-service';
import { MemoryAttemptRepository } from '@/server/exam-delivery/memory-attempt-repository';
import { MemoryPlannerRepository } from '@/server/learning-planner/memory-planner-repository';
import {
  adoptStudyPlan,
  createStudyPlanSource,
  setPlannerRepositoryForTesting,
} from '@/server/learning-planner/planner-service';
import { FirestoreMarketplaceRepository } from '@/server/marketplace/firestore-marketplace-repository';
import {
  createMarketplaceListing,
  discoverPublicListings,
  getCreatorAnalyticsSummary,
  getCreatorProfileByHandle,
  getCreatorProfileByUserId,
  getListingPreview,
  grantListingAccessFlow,
  listListingsForCreator,
  listReviewsForListing,
  publishMarketplaceListing,
  setMarketplaceRepositoryForTesting,
  submitMarketplaceReview,
  updateMarketplaceListing,
  upsertCreatorProfile,
} from '@/server/marketplace/marketplace-service';
import { MemoryMarketplaceRepository } from '@/server/marketplace/memory-marketplace-repository';
import { MarketplaceRepositoryError } from '@/server/marketplace/types';
import { InMemoryQuestionBankRepository } from '@/server/question-bank/memory-question-bank-repository';
import {
  createQuestionBank,
  createQuestionEntry,
  setQuestionBankRepositoryForTesting,
} from '@/server/question-bank/question-bank-service';

describe('Phase 13 — Community Sharing, Content Discovery & Marketplace Core (P13-01)', () => {
  let marketplaceRepo: MemoryMarketplaceRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let plannerRepo: MemoryPlannerRepository;
  let questionBankRepo: InMemoryQuestionBankRepository;
  let assessmentRepo: MemoryAssessmentRepository;
  let attemptRepo: MemoryAttemptRepository;

  beforeEach(() => {
    marketplaceRepo = new MemoryMarketplaceRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    plannerRepo = new MemoryPlannerRepository();
    questionBankRepo = new InMemoryQuestionBankRepository();
    assessmentRepo = new MemoryAssessmentRepository();
    attemptRepo = new MemoryAttemptRepository();

    setMarketplaceRepositoryForTesting(marketplaceRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
    setPlannerRepositoryForTesting(plannerRepo);
    setQuestionBankRepositoryForTesting(questionBankRepo);
    setAssessmentRepositoryForTesting(assessmentRepo);
    setAttemptRepositoryForTesting(attemptRepo);
  });

  afterEach(() => {
    setMarketplaceRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
    setPlannerRepositoryForTesting(null);
    setQuestionBankRepositoryForTesting(null);
    setAssessmentRepositoryForTesting(null);
    setAttemptRepositoryForTesting(null);
  });

  async function seedCreator(
    userId: string,
    handle: string,
    displayName: string,
  ) {
    return upsertCreatorProfile({
      userId,
      handle,
      displayName,
      headline: 'Educator & Exam Strategist',
      bio: 'Authoring high-clarity practice tests and study plans.',
      expertiseTags: ['Physics', 'Calculus'],
    });
  }

  it('enforces creator profile handle normalization/uniqueness and Principle 15 anti-auto-verification', async () => {
    // Attempt self-promotion to officially_verified on creation -> MUST stay unverified
    const alice = await upsertCreatorProfile({
      userId: 'creator-alice',
      handle: '  Alice_Physics  ',
      displayName: 'Alice Sharma',
      headline: 'STEM Educator',
      bio: 'Independent science creator.',
      expertiseTags: ['Physics', 'physics', 'Mechanics'],
      verificationStatus: 'officially_verified',
    });

    expect(alice.handle).toBe('alice_physics');
    expect(alice.verificationStatus).toBe('unverified');
    expect(alice.expertiseTags).toEqual(['Physics', 'Mechanics']);
    expect(alice.publishedListingCount).toBe(0);

    // Lookup by userId and handle (case-insensitive)
    const byUser = await getCreatorProfileByUserId('creator-alice');
    const byHandle = await getCreatorProfileByHandle('ALICE_PHYSICS');
    expect(byUser?.id).toBe(alice.id);
    expect(byHandle?.id).toBe(alice.id);

    // Updating own profile still cannot self-promote to officially_verified or community_reviewed
    const updatedAlice = await upsertCreatorProfile({
      userId: 'creator-alice',
      handle: 'alice-physics-pro',
      displayName: 'Alice Sharma, MSc',
      headline: 'Senior STEM Educator',
      bio: 'Updated bio.',
      verificationStatus: 'community_reviewed',
    });
    expect(updatedAlice.id).toBe(alice.id);
    expect(updatedAlice.handle).toBe('alice-physics-pro');
    expect(updatedAlice.verificationStatus).toBe('unverified');

    // Old handle is freed; new handle is blocked for another user
    await expect(
      upsertCreatorProfile({
        userId: 'creator-bob',
        handle: 'ALICE-PHYSICS-PRO',
        displayName: 'Bob Imposter',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'HANDLE_TAKEN' &&
        err.statusCode === 409,
    );

    // Invalid handles are rejected with VALIDATION_ERROR
    await expect(
      upsertCreatorProfile({
        userId: 'creator-bob',
        handle: '-bad',
        displayName: 'Bob',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'VALIDATION_ERROR' &&
        err.statusCode === 400,
    );
  });

  it('enforces strict discovery and preview isolation across all 4 visibilities without leaking unlistedShareToken', async () => {
    await seedCreator('creator-alice', 'alice_stem', 'Alice STEM');

    // 1. Draft public_discoverable listing (must NOT appear in discovery or non-owner preview)
    const draftPublic = await createMarketplaceListing({
      ownerUserId: 'creator-alice',
      contentType: 'revision_package',
      sourceResourceId: 'rev-pkg-draft',
      title: 'Draft Revision Pack',
      summary: 'Not published yet.',
      subjectTag: 'Physics',
      examOrGoalTag: 'JEE',
      previewDescription: 'Draft preview.',
      attributionText: 'Created by Alice STEM',
      visibility: 'public_discoverable',
      accessModel: 'free',
    });

    // 2. Published public_discoverable free listing
    const pubFreeDraft = await createMarketplaceListing({
      ownerUserId: 'creator-alice',
      contentType: 'syllabus',
      sourceResourceId: 'syl-kinematics',
      title: 'Kinematics Core Syllabus',
      summary: 'Structured roadmap for 1D and 2D motion.',
      subjectTag: 'Physics',
      examOrGoalTag: 'JEE',
      tags: ['kinematics', 'mechanics'],
      previewDescription: 'Covers 12 core topics with objectives.',
      previewSampleHighlights: ['1D motion graphs', 'Projectile trajectories'],
      attributionText: 'Created by Alice STEM',
      licenceKind: 'cc_by_4_0',
      visibility: 'public_discoverable',
      accessModel: 'free',
    });
    const pubFree = await publishMarketplaceListing(
      pubFreeDraft.id,
      'creator-alice',
    );
    expect(pubFree.unlistedShareToken).toBeNull();

    // 3. Published unlisted free listing (must generate opaque share token)
    const unlistedDraft = await createMarketplaceListing({
      ownerUserId: 'creator-alice',
      contentType: 'resource',
      sourceResourceId: 'res-formula-sheet',
      title: 'Unlisted Formula Sheet',
      summary: 'Shared by direct link only.',
      subjectTag: 'Physics',
      examOrGoalTag: 'JEE',
      previewDescription: 'Compact formula reference.',
      attributionText: 'Created by Alice STEM',
      visibility: 'unlisted',
      accessModel: 'free',
    });
    expect(unlistedDraft.unlistedShareToken).toMatch(/^sb_mkt_/);
    const unlistedPub = await publishMarketplaceListing(
      unlistedDraft.id,
      'creator-alice',
    );
    const validShareToken = unlistedPub.unlistedShareToken!;

    // 4. Published private listing
    const privateDraft = await createMarketplaceListing({
      ownerUserId: 'creator-alice',
      contentType: 'question_bank',
      sourceResourceId: 'qb-private-1',
      title: 'Private Question Bank',
      summary: 'Internal personal bank.',
      subjectTag: 'Physics',
      examOrGoalTag: 'Personal',
      previewDescription: 'Private preview.',
      attributionText: 'Created by Alice STEM',
      visibility: 'private',
      accessModel: 'free',
    });
    const privatePub = await publishMarketplaceListing(
      privateDraft.id,
      'creator-alice',
    );

    // 5. Published invite_only listing
    const inviteDraft = await createMarketplaceListing({
      ownerUserId: 'creator-alice',
      contentType: 'course',
      sourceResourceId: 'course-cohort-1',
      title: 'Invite-Only Mentorship Cohort',
      summary: 'Restricted to invited learners.',
      subjectTag: 'Physics',
      examOrGoalTag: 'Olympiad',
      previewDescription: 'Cohort curriculum overview.',
      attributionText: 'Created by Alice STEM',
      visibility: 'invite_only',
      accessModel: 'paid',
      listPriceMinorUnits: 4900,
      currencyCode: 'USD',
    });
    const invitePub = await publishMarketplaceListing(
      inviteDraft.id,
      'creator-alice',
    );

    // Public discovery returns ONLY published public_discoverable listing
    const discoveredAnon = await discoverPublicListings(null, {
      subjectTag: 'Physics',
    });
    expect(discoveredAnon).toHaveLength(1);
    expect(discoveredAnon[0]?.id).toBe(pubFree.id);
    expect(discoveredAnon[0]?.entitlementAllowed).toBe(true);
    expect(discoveredAnon[0]?.entitlementReason).toBe('GRANTED_PUBLIC_FREE');
    expect(discoveredAnon[0]?.redistributionAllowed).toBe(false);
    expect('unlistedShareToken' in (discoveredAnon[0] ?? {})).toBe(false);

    // Non-owner cannot preview draft, private, invite_only, or unlisted without valid token
    await expect(
      getListingPreview(draftPublic.id, 'learner-zoe'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError && err.code === 'NOT_FOUND',
    );
    await expect(
      getListingPreview(privatePub.id, 'learner-zoe'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError && err.code === 'NOT_FOUND',
    );
    await expect(
      getListingPreview(invitePub.id, 'learner-zoe'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError && err.code === 'NOT_FOUND',
    );
    await expect(
      getListingPreview(unlistedPub.id, 'learner-zoe'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError && err.code === 'NOT_FOUND',
    );
    await expect(
      getListingPreview(unlistedPub.id, 'learner-zoe', {
        shareToken: 'wrong-token-value',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError && err.code === 'NOT_FOUND',
    );

    // Unlisted preview SUCCEEDS with matching shareToken and NEVER leaks unlistedShareToken
    const unlistedPreview = await getListingPreview(
      unlistedPub.id,
      'learner-zoe',
      { shareToken: validShareToken },
    );
    expect(unlistedPreview.id).toBe(unlistedPub.id);
    expect(unlistedPreview.visibility).toBe('unlisted');
    expect(JSON.stringify(unlistedPreview)).not.toContain(validShareToken);
    expect('unlistedShareToken' in unlistedPreview).toBe(false);

    // Owner can preview their own private & draft listings
    const ownerPrivatePreview = await getListingPreview(
      privatePub.id,
      'creator-alice',
    );
    expect(ownerPrivatePreview.id).toBe(privatePub.id);
    expect(ownerPrivatePreview.entitlementAllowed).toBe(true);
    expect(ownerPrivatePreview.entitlementReason).toBe('GRANTED_OWNER');

    // Creator profile publishedListingCount tracks published count accurately
    const refreshedProfile = await getCreatorProfileByUserId('creator-alice');
    expect(refreshedProfile?.publishedListingCount).toBe(4);
  });

  it('enforces central entitlement access grant flows and strict ADR-0009 non-transitivity', async () => {
    await seedCreator('creator-alice', 'alice_mentor', 'Alice Mentor');

    // Free public study plan listing
    const freePlanListing = await publishMarketplaceListing(
      (
        await createMarketplaceListing({
          ownerUserId: 'creator-alice',
          contentType: 'study_plan',
          sourceResourceId: 'shared-res-01',
          title: '30-Day Mechanics Study Plan',
          summary: 'Free structured study schedule.',
          subjectTag: 'Physics',
          examOrGoalTag: 'JEE',
          previewDescription: 'Daily study milestones.',
          attributionText: 'Alice Mentor',
          visibility: 'public_discoverable',
          accessModel: 'free',
        })
      ).id,
      'creator-alice',
    );

    // Separate paid test listing with the SAME sourceResourceId to verify strict ADR-0009 non-transitivity!
    const paidTestListing = await publishMarketplaceListing(
      (
        await createMarketplaceListing({
          ownerUserId: 'creator-alice',
          contentType: 'test',
          sourceResourceId: 'shared-res-01',
          title: 'Mock Exam: Mechanics Grand Test',
          summary: 'Full timed examination.',
          subjectTag: 'Physics',
          examOrGoalTag: 'JEE',
          previewDescription: '60 questions, 180 minutes.',
          attributionText: 'Alice Mentor',
          visibility: 'public_discoverable',
          accessModel: 'paid',
          listPriceMinorUnits: 1999,
          currencyCode: 'INR',
        })
      ).id,
      'creator-alice',
    );

    // Invite-only paid test series
    const inviteOnlyListing = await publishMarketplaceListing(
      (
        await createMarketplaceListing({
          ownerUserId: 'creator-alice',
          contentType: 'test_series',
          sourceResourceId: 'series-olympiad-1',
          title: 'Olympiad Elite Series',
          summary: 'Invite-only weekly tests.',
          subjectTag: 'Physics',
          examOrGoalTag: 'IPhO',
          previewDescription: '5 progressive full papers.',
          attributionText: 'Alice Mentor',
          visibility: 'invite_only',
          accessModel: 'paid',
          listPriceMinorUnits: 9900,
          currencyCode: 'USD',
        })
      ).id,
      'creator-alice',
    );

    // 1. self_enrol_free succeeds on published free listing & is idempotent on replay
    const enrol1 = await grantListingAccessFlow({
      listingId: freePlanListing.id,
      actorUserId: 'learner-leo',
      grantMode: 'self_enrol_free',
    });
    expect(enrol1.alreadyGranted).toBe(false);
    expect(enrol1.grant.resourceType).toBe('study_plan');
    expect(enrol1.grant.resourceId).toBe('shared-res-01');
    expect(enrol1.ownershipTransferred).toBe(false);
    expect(enrol1.redistributionAllowed).toBe(false);

    const enrol2 = await grantListingAccessFlow({
      listingId: freePlanListing.id,
      actorUserId: 'learner-leo',
      grantMode: 'self_enrol_free',
    });
    expect(enrol2.alreadyGranted).toBe(true);
    expect(enrol2.grant.id).toBe(enrol1.grant.id);

    const storedPlanListing = await marketplaceRepo.getListingById(
      freePlanListing.id,
    );
    expect(storedPlanListing?.grantCount).toBe(1);

    // 2. ADR-0009 non-transitivity: granting the study_plan listing MUST NOT unlock the paid test listing
    const paidTestPreviewBefore = await getListingPreview(
      paidTestListing.id,
      'learner-leo',
    );
    expect(paidTestPreviewBefore.entitlementAllowed).toBe(false);
    expect(paidTestPreviewBefore.entitlementReason).toBe(
      'DENIED_NO_ENTITLEMENT',
    );

    const directTestCheck = await EntitlementService.evaluateAccess({
      principalUserId: 'learner-leo',
      resourceType: 'test',
      resourceId: 'shared-res-01',
      action: 'attempt',
      resourceOwnerUserId: 'creator-alice',
      resourceVisibility: 'public_paid',
    });
    expect(directTestCheck.allowed).toBe(false);
    expect(directTestCheck.reasonCode).toBe('DENIED_NO_ENTITLEMENT');

    // 3. self_enrol_free strictly FAILS CLOSED for paid listings (PAYMENT_OR_INVITE_REQUIRED / 403)
    await expect(
      grantListingAccessFlow({
        listingId: paidTestListing.id,
        actorUserId: 'learner-leo',
        grantMode: 'self_enrol_free',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'PAYMENT_OR_INVITE_REQUIRED' &&
        err.statusCode === 403,
    );

    // 4. Non-owner CANNOT issue creator_invite or creator_complimentary
    await expect(
      grantListingAccessFlow({
        listingId: inviteOnlyListing.id,
        actorUserId: 'learner-leo',
        grantMode: 'creator_invite',
        targetUserId: 'learner-leo',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'FORBIDDEN' &&
        err.statusCode === 403,
    );

    // 5. Owner issues creator_invite -> unlocks entitlement AND invite_only preview for invited user
    const inviteGrant = await grantListingAccessFlow({
      listingId: inviteOnlyListing.id,
      actorUserId: 'creator-alice',
      grantMode: 'creator_invite',
      targetUserId: 'learner-leo',
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(inviteGrant.grant.grantSource).toBe('author_invitation');
    expect(inviteGrant.listing.entitlementAllowed).toBe(true);
    expect(inviteGrant.listing.entitlementReason).toBe('GRANTED_ENTITLEMENT');

    const invitedPreview = await getListingPreview(
      inviteOnlyListing.id,
      'learner-leo',
    );
    expect(invitedPreview.id).toBe(inviteOnlyListing.id);
    expect(invitedPreview.entitlementAllowed).toBe(true);

    // Owner issues creator_complimentary on paid test listing -> unlocks test entitlement
    const compGrant = await grantListingAccessFlow({
      listingId: paidTestListing.id,
      actorUserId: 'creator-alice',
      grantMode: 'creator_complimentary',
      targetUserId: 'learner-leo',
    });
    expect(compGrant.grant.grantSource).toBe('complimentary_promo');

    const directTestCheckAfter = await EntitlementService.evaluateAccess({
      principalUserId: 'learner-leo',
      resourceType: 'test',
      resourceId: 'shared-res-01',
      action: 'attempt',
      resourceOwnerUserId: 'creator-alice',
      resourceVisibility: 'public_paid',
    });
    expect(directTestCheckAfter.allowed).toBe(true);
    expect(directTestCheckAfter.reasonCode).toBe('GRANTED_ENTITLEMENT');
  });

  it('enforces eligible-user-only ratings & reviews across entitlement_grant, completed_attempt, and adopted_plan', async () => {
    await seedCreator('creator-alice', 'alice_reviews', 'Alice Reviews');

    // Create a real published test so learner-maya can complete an attempt
    const bank = await createQuestionBank({
      ownerUserId: 'creator-alice',
      scope: 'personal',
      title: 'Marketplace Review Bank',
      subjectId: 'physics',
    });
    const q1 = await createQuestionEntry(
      {
        bankId: bank.id,
        ownerUserId: 'creator-alice',
        questionType: 'single_choice_mcq',
        stemRichText: 'SI unit of force?',
        options: [
          { id: 'opt-a', label: 'A', text: 'Newton', isCorrect: true },
          { id: 'opt-b', label: 'B', text: 'Joule', isCorrect: false },
        ],
        marks: 4,
        negativeMarks: 1,
        difficulty: 'easy',
        subjectId: 'physics',
        topicId: 'dynamics',
      },
      'creator-alice',
    );
    const testDraft = await createTestDraft({
      workspaceScope: 'public',
      ownerUserId: 'creator-alice',
      title: 'Dynamics Diagnostic',
      overallDurationMinutes: 30,
      visibility: 'public_discoverable',
      monetizationKind: 'free',
      preTestCountdownSeconds: 0,
      sections: [
        {
          id: 'sec-1',
          title: 'Section A',
          questionRefs: [{ bankId: bank.id, questionId: q1.id, mandatory: true }],
        },
      ],
    });
    const publishedSnap = await publishTestVersion(
      testDraft.id,
      'creator-alice',
    );

    const testListing = await publishMarketplaceListing(
      (
        await createMarketplaceListing({
          ownerUserId: 'creator-alice',
          contentType: 'test',
          sourceResourceId: testDraft.id,
          title: 'Dynamics Diagnostic Listing',
          summary: 'Timed diagnostic assessment.',
          subjectTag: 'Physics',
          examOrGoalTag: 'JEE',
          previewDescription: 'Includes objective questions.',
          attributionText: 'Alice Reviews',
          visibility: 'public_discoverable',
          accessModel: 'free',
        })
      ).id,
      'creator-alice',
    );

    // Create a real study plan so learner-nina can adopt it
    const sourcePlan = await createStudyPlanSource({
      ownerUserId: 'creator-alice',
      workspaceScope: 'public',
      visibility: 'public_free',
      title: 'Dynamics 7-Day Sprint',
      objective: 'Master Newton laws',
      startDate: '2026-12-02',
      endDate: '2026-12-09',
      dailyTargetMinutes: 45,
      sourceItems: [
        {
          title: 'Day 1: Free Body Diagrams',
          scheduledDate: '2026-12-02',
          durationMinutes: 45,
        },
      ],
    });
    const planListing = await publishMarketplaceListing(
      (
        await createMarketplaceListing({
          ownerUserId: 'creator-alice',
          contentType: 'study_plan',
          sourceResourceId: sourcePlan.id,
          title: 'Dynamics 7-Day Sprint Plan',
          summary: 'Focused 1-week schedule.',
          subjectTag: 'Physics',
          examOrGoalTag: 'JEE',
          previewDescription: '7 days of daily milestones.',
          attributionText: 'Alice Reviews',
          visibility: 'public_discoverable',
          accessModel: 'free',
        })
      ).id,
      'creator-alice',
    );

    // 1. Listing owner self-review is rejected (SELF_REVIEW_NOT_ALLOWED / 403)
    await expect(
      submitMarketplaceReview({
        listingId: testListing.id,
        reviewerUserId: 'creator-alice',
        rating: 5,
        title: 'My own test is great',
        body: 'Self review attempt.',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'SELF_REVIEW_NOT_ALLOWED' &&
        err.statusCode === 403,
    );

    // 2. Unrelated user without grant/attempt/adopted plan is rejected (REVIEW_NOT_ELIGIBLE / 403)
    await expect(
      submitMarketplaceReview({
        listingId: testListing.id,
        reviewerUserId: 'random-stranger',
        rating: 1,
        title: 'Drive-by spam',
        body: 'Never tried this content.',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'REVIEW_NOT_ELIGIBLE' &&
        err.statusCode === 403,
    );

    // 3. User with explicit entitlement_grant can review
    await grantListingAccessFlow({
      listingId: testListing.id,
      actorUserId: 'learner-leo',
      grantMode: 'self_enrol_free',
    });
    const leoReview = await submitMarketplaceReview({
      listingId: testListing.id,
      reviewerUserId: 'learner-leo',
      rating: 4,
      title: 'Clear concepts',
      body: 'Well-balanced questions.',
    });
    expect(leoReview.review.eligibilitySource).toBe('entitlement_grant');
    expect(leoReview.updatedExisting).toBe(false);
    expect(leoReview.reviewCount).toBe(1);
    expect(leoReview.averageRating).toBe(4);

    // 4. User who completed an attempt on the test (without calling grantListingAccessFlow) can review
    const now = new Date('2026-12-01T10:00:00.000Z');
    const lobby = await enterWaitingLobby({
      ownerUserId: 'learner-maya',
      publishedSnapshotId: publishedSnap.id,
      mode: 'examination',
      now,
    });
    const started = await startAttemptFromLobby({
      attemptId: lobby.id,
      actorUserId: 'learner-maya',
      now: new Date(now.getTime() + 1000),
    });
    const firstQSnapId =
      publishedSnap.sections[0]!.questions[0]!.snapshot.snapshotId;
    await saveAttemptAnswer({
      attemptId: started.id,
      actorUserId: 'learner-maya',
      sectionId: 'sec-1',
      questionSnapshotId: firstQSnapId,
      value: { selectedOptionIds: ['opt-a'] },
      now: new Date(now.getTime() + 5000),
    });
    await submitAttemptIdempotent({
      attemptId: started.id,
      actorUserId: 'learner-maya',
      idempotencyKey: 'maya-submit-1',
      now: new Date(now.getTime() + 10_000),
    });

    const mayaReview = await submitMarketplaceReview({
      listingId: testListing.id,
      reviewerUserId: 'learner-maya',
      rating: 5,
      title: 'Accurate difficulty',
      body: 'Matched exam conditions closely.',
    });
    expect(mayaReview.review.eligibilitySource).toBe('completed_attempt');
    expect(mayaReview.reviewCount).toBe(2);
    expect(mayaReview.averageRating).toBe(4.5);

    // 5. Re-submitting by learner-leo updates existing review without duplicating reviewCount
    const leoUpdated = await submitMarketplaceReview({
      listingId: testListing.id,
      reviewerUserId: 'learner-leo',
      rating: 5,
      title: 'Even better after practice',
      body: 'Updated rating after completing review.',
    });
    expect(leoUpdated.updatedExisting).toBe(true);
    expect(leoUpdated.review.id).toBe(leoReview.review.id);
    expect(leoUpdated.reviewCount).toBe(2);
    expect(leoUpdated.averageRating).toBe(5);

    const listedReviews = await listReviewsForListing(
      testListing.id,
      'random-stranger',
    );
    expect(listedReviews).toHaveLength(2);

    // 6. User who adopted the study plan via LearningPlannerService can review the study_plan listing
    await adoptStudyPlan(sourcePlan.id, 'learner-nina');
    const ninaReview = await submitMarketplaceReview({
      listingId: planListing.id,
      reviewerUserId: 'learner-nina',
      rating: 5,
      title: 'Realistic daily schedule',
      body: 'Easy to follow without burnout.',
    });
    expect(ninaReview.review.eligibilitySource).toBe('adopted_plan');
    expect(ninaReview.reviewCount).toBe(1);
    expect(ninaReview.averageRating).toBe(5);

    // Invalid rating rejected
    await expect(
      submitMarketplaceReview({
        listingId: planListing.id,
        reviewerUserId: 'learner-nina',
        rating: 6,
        title: 'Out of bounds',
        body: 'Invalid rating.',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'VALIDATION_ERROR',
    );
  });

  it('enforces owner-only creator analytics with zero learner PII, licence/scope/pricing guards, audit trail, and fail-closed Firestore persistence', async () => {
    const profile = await seedCreator(
      'creator-alice',
      'alice_analytics',
      'Alice Analytics',
    );

    // Licence & ownership invariants: redistributionAllowed: true rejected
    await expect(
      createMarketplaceListing({
        ownerUserId: 'creator-alice',
        contentType: 'resource',
        sourceResourceId: 'res-bad-1',
        title: 'Bad Licence',
        summary: 'Attempt to allow redistribution.',
        subjectTag: 'Math',
        examOrGoalTag: 'SAT',
        previewDescription: 'Preview.',
        attributionText: 'Alice',
        redistributionAllowed: true,
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'VALIDATION_ERROR',
    );

    // Scope invariant: institutional requires tenantId; personal forbids tenantId
    await expect(
      createMarketplaceListing({
        ownerUserId: 'creator-alice',
        workspaceScope: 'institution',
        tenantId: null,
        contentType: 'course',
        sourceResourceId: 'course-inst-1',
        title: 'Missing Tenant',
        summary: 'Should fail.',
        subjectTag: 'Math',
        examOrGoalTag: 'CBSE',
        previewDescription: 'Preview.',
        attributionText: 'Alice',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'VALIDATION_ERROR',
    );

    // Pricing invariant: paid requires positive integer price + 3-letter currency; free forbids price
    await expect(
      createMarketplaceListing({
        ownerUserId: 'creator-alice',
        contentType: 'course',
        sourceResourceId: 'course-paid-bad',
        title: 'Paid Without Price',
        summary: 'Should fail.',
        subjectTag: 'Math',
        examOrGoalTag: 'SAT',
        previewDescription: 'Preview.',
        attributionText: 'Alice',
        accessModel: 'paid',
        listPriceMinorUnits: 0,
        currencyCode: 'USD',
      }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'VALIDATION_ERROR',
    );

    // Create two listings (1 published, 1 draft) and generate activity
    const l1 = await publishMarketplaceListing(
      (
        await createMarketplaceListing({
          ownerUserId: 'creator-alice',
          contentType: 'revision_package',
          sourceResourceId: 'rev-pack-1',
          title: 'Calculus Sprint Pack',
          summary: 'Concise calculus notes.',
          subjectTag: 'Math',
          examOrGoalTag: 'AP Calc',
          previewDescription: 'Covers limits, derivatives, integrals.',
          attributionText: 'Copyright Alice Analytics — Personal Use Only',
          licenceKind: 'all_rights_reserved',
          visibility: 'public_discoverable',
          accessModel: 'free',
        })
      ).id,
      'creator-alice',
    );
    await createMarketplaceListing({
      ownerUserId: 'creator-alice',
      contentType: 'resource',
      sourceResourceId: 'res-draft-2',
      title: 'Draft Notes',
      summary: 'Work in progress.',
      subjectTag: 'Math',
      examOrGoalTag: 'AP Calc',
      previewDescription: 'WIP.',
      attributionText: 'Alice Analytics',
      visibility: 'private',
      accessModel: 'free',
    });

    // Updating by non-owner fails with FORBIDDEN
    await expect(
      updateMarketplaceListing(l1.id, 'intruder-user', { title: 'Hijacked' }),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'FORBIDDEN' &&
        err.statusCode === 403,
    );

    // Generate preview, access grant, and review from learner-sam
    await getListingPreview(l1.id, 'learner-sam');
    await grantListingAccessFlow({
      listingId: l1.id,
      actorUserId: 'learner-sam',
      grantMode: 'self_enrol_free',
    });
    await submitMarketplaceReview({
      listingId: l1.id,
      reviewerUserId: 'learner-sam',
      rating: 4,
      title: 'Great summary',
      body: 'Private learner review body text should not leak into analytics or audit logs.',
    });

    // Non-owner DENIED creator analytics
    await expect(
      getCreatorAnalyticsSummary(profile.id, 'learner-sam'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'FORBIDDEN' &&
        err.statusCode === 403,
    );

    // Owner succeeds & analytics contains zero private learner PII
    const analytics = await getCreatorAnalyticsSummary(
      profile.id,
      'creator-alice',
    );
    expect(analytics.creatorProfileId).toBe(profile.id);
    expect(analytics.totalListings).toBe(2);
    expect(analytics.publishedListings).toBe(1);
    expect(analytics.totalViews).toBe(1);
    expect(analytics.totalPreviews).toBe(1);
    expect(analytics.totalActiveGrants).toBe(1);
    expect(analytics.totalReviews).toBe(1);
    expect(analytics.averageRatingAcrossListings).toBe(4);
    expect(analytics.listings).toHaveLength(2);
    expect(JSON.stringify(analytics)).not.toContain('learner-sam');

    // Creator can list all own listings including draft
    const ownerListings = await listListingsForCreator('creator-alice');
    expect(ownerListings).toHaveLength(2);

    // Audit trail contains all 5 marketplace event types without leaking review body text
    const events = await auditRepo.listRecent(50);
    const eventTypes = new Set(events.map((e) => e.eventType));
    expect(eventTypes.has('marketplace.creator.updated')).toBe(true);
    expect(eventTypes.has('marketplace.listing.created')).toBe(true);
    expect(eventTypes.has('marketplace.listing.published')).toBe(true);
    expect(eventTypes.has('marketplace.access.granted')).toBe(true);
    expect(eventTypes.has('marketplace.review.submitted')).toBe(true);
    expect(JSON.stringify(events)).not.toContain(
      'Private learner review body text',
    );

    // Fail-closed FirestoreMarketplaceRepository when Firebase Admin is unconfigured
    const firestoreRepo = new FirestoreMarketplaceRepository();
    expect(firestoreRepo.isConfigured()).toBe(false);
    await expect(
      firestoreRepo.listPublicPublishedListings(),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'PERSISTENCE_NOT_CONFIGURED' &&
        err.statusCode === 503,
    );
    await expect(
      firestoreRepo.getCreatorProfileByUserId('creator-alice'),
    ).rejects.toSatisfy(
      (err: unknown) =>
        err instanceof MarketplaceRepositoryError &&
        err.code === 'PERSISTENCE_NOT_CONFIGURED' &&
        err.statusCode === 503,
    );
  });
});

function createMarketplaceSessionAdapter(): SessionAuthAdapter {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const users: Record<
    string,
    { uid: string; email: string; displayName: string }
  > = {
    'cookie-alice': {
      uid: 'creator-alice',
      email: 'alice@studybuddy.test',
      displayName: 'Alice Sharma',
    },
    'cookie-bob': {
      uid: 'learner-bob',
      email: 'bob@studybuddy.test',
      displayName: 'Bob Patel',
    },
    'cookie-carol': {
      uid: 'learner-carol',
      email: 'carol@studybuddy.test',
      displayName: 'Carol Nguyen',
    },
    'cookie-dave': {
      uid: 'learner-dave',
      email: 'dave@studybuddy.test',
      displayName: 'Dave Kim',
    },
  };

  return {
    providerName: 'mock-marketplace-session-adapter',
    isConfigured: () => true,
    async createSessionCookie() {
      return 'cookie-alice';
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

function makeMarketplaceAuthedHeaders(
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

describe('Phase 13 — Marketplace API Routes & Discovery/Creator UI (P13-02)', () => {
  let marketplaceRepo: MemoryMarketplaceRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;

  beforeEach(() => {
    marketplaceRepo = new MemoryMarketplaceRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();

    setSessionServiceForTesting(
      createSessionService(createMarketplaceSessionAdapter()),
    );
    setAccessRepositoryForTesting(accessRepo);
    setMarketplaceRepositoryForTesting(marketplaceRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setMarketplaceRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('enforces 401 unauthenticated, 403 CSRF/origin, 400 Zod validation, 409 HANDLE_TAKEN, 503 fail-closed persistence, and Cache-Control: no-store', async () => {
    // 401 unauthenticated across all 4 route families
    const unauthDiscover = await discoverGet(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/discover'),
    );
    expect(unauthDiscover.status).toBe(401);
    expect(unauthDiscover.headers.get('cache-control')).toBe('no-store');

    const unauthCreator = await creatorGet(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator'),
    );
    expect(unauthCreator.status).toBe(401);
    expect(unauthCreator.headers.get('cache-control')).toBe('no-store');

    const unauthAccess = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: {
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          listingId: 'list-1',
          grantMode: 'self_enrol_free',
        }),
      }),
    );
    expect(unauthAccess.status).toBe(401);
    expect(unauthAccess.headers.get('cache-control')).toBe('no-store');

    const unauthReviews = await reviewsGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/marketplace/reviews?listingId=list-1',
      ),
    );
    expect(unauthReviews.status).toBe(401);
    expect(unauthReviews.headers.get('cache-control')).toBe('no-store');

    // 403 CSRF missing header / bad origin on POST routes
    const missingCsrfCreator = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', false),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'alice-stem',
          displayName: 'Alice Sharma',
        }),
      }),
    );
    expect(missingCsrfCreator.status).toBe(403);
    expect(missingCsrfCreator.headers.get('cache-control')).toBe('no-store');

    const badOriginAccess = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          host: 'localhost:3000',
          cookie: `${SESSION_COOKIE_NAME}=cookie-bob`,
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          listingId: 'list-1',
          grantMode: 'self_enrol_free',
        }),
      }),
    );
    expect(badOriginAccess.status).toBe(403);

    const missingCsrfReview = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', false),
        body: JSON.stringify({
          listingId: 'list-1',
          rating: 5,
          title: 'Great',
          body: 'Loved it',
        }),
      }),
    );
    expect(missingCsrfReview.status).toBe(403);

    // 400 Zod validation errors (invalid filter, extra fields, out-of-range rating, missing listingId)
    const badDiscoverFilter = await discoverGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/marketplace/discover?contentType=invalid_type',
        { headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` } },
      ),
    );
    expect(badDiscoverFilter.status).toBe(400);

    const badCreatorSelfVerify = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'alice-stem',
          displayName: 'Alice Sharma',
          verificationStatus: 'officially_verified',
        }),
      }),
    );
    expect(badCreatorSelfVerify.status).toBe(400);

    const badReviewRating = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: 'list-1',
          rating: 6,
          title: 'Too high',
          body: 'Invalid score',
        }),
      }),
    );
    expect(badReviewRating.status).toBe(400);

    const missingReviewListingId = await reviewsGet(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(missingReviewListingId.status).toBe(400);

    // 409 HANDLE_TAKEN when Bob tries to claim Alice's handle
    const aliceProfileRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'alice-stem',
          displayName: 'Alice Sharma',
          headline: 'STEM Educator',
        }),
      }),
    );
    expect(aliceProfileRes.status).toBe(200);
    const aliceProfilePayload = (await aliceProfileRes.json()) as {
      profile: { handle: string; verificationStatus: string };
    };
    expect(aliceProfilePayload.profile.handle).toBe('alice-stem');
    expect(aliceProfilePayload.profile.verificationStatus).toBe('unverified');

    const duplicateHandleRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'ALICE-STEM',
          displayName: 'Bob Duplicate',
        }),
      }),
    );
    expect(duplicateHandleRes.status).toBe(409);
    const dupBody = (await duplicateHandleRes.json()) as {
      error: { code: string };
    };
    expect(dupBody.error.code).toBe('HANDLE_TAKEN');

    // 403 unauthorized institutional listing creation (Alice is not an active member of inst-xyz)
    const unauthorizedInstRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          workspaceScope: 'institution',
          tenantId: 'inst-xyz',
          contentType: 'study_plan',
          sourceResourceId: 'plan-inst-1',
          title: 'Unauthorized Institution Plan',
          summary: 'Should be rejected.',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP',
          previewDescription: 'Preview text',
          attributionText: '© Alice',
        }),
      }),
    );
    expect(unauthorizedInstRes.status).toBe(403);

    // 503 fail-closed when Firestore persistence is unconfigured
    setMarketplaceRepositoryForTesting(null);
    const unconfiguredDiscover = await discoverGet(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/discover', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(unconfiguredDiscover.status).toBe(503);
    expect(unconfiguredDiscover.headers.get('cache-control')).toBe('no-store');

    const unconfiguredCreator = await creatorGet(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-alice` },
      }),
    );
    expect(unconfiguredCreator.status).toBe(503);
  });

  it('executes end-to-end discovery, unlisted token isolation, free/invite grants (ADR-0009 non-transitivity), eligible reviews, and owner analytics', async () => {
    // 1. Creator Alice creates profile
    const profileRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'alice-physics',
          displayName: 'Alice Sharma',
          headline: 'Physics Author',
          bio: 'Structured study plans and practice exams.',
          expertiseTags: ['Physics', 'Mechanics'],
        }),
      }),
    );
    expect(profileRes.status).toBe(200);

    // 2. Alice creates & publishes a public_discoverable + free study_plan listing
    const createPublicRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'study_plan',
          sourceResourceId: 'plan-shared-1',
          title: 'Kinematics 4-Week Study Plan',
          summary: 'Step-by-step kinematics drills.',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP Physics 1',
          visibility: 'public_discoverable',
          accessModel: 'free',
          previewDescription: 'Covers 1D/2D motion and projectile graphs.',
          previewSampleHighlights: ['Week 1: Vectors', 'Week 2: Projectiles'],
          licenceKind: 'personal_use_only',
          attributionText: '© 2026 Alice Sharma',
        }),
      }),
    );
    expect(createPublicRes.status).toBe(201);
    const { listing: publicDraft } = (await createPublicRes.json()) as {
      listing: { id: string; status: string; redistributionAllowed: boolean };
    };
    expect(publicDraft.status).toBe('draft');
    expect(publicDraft.redistributionAllowed).toBe(false);

    // Non-owner Bob cannot update or publish Alice's draft -> non-leaking 404
    const bobUpdateRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          action: 'update_listing',
          listingId: publicDraft.id,
          title: 'Hijacked',
        }),
      }),
    );
    expect(bobUpdateRes.status).toBe(404);

    const publishPublicRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'publish_listing',
          listingId: publicDraft.id,
        }),
      }),
    );
    expect(publishPublicRes.status).toBe(200);

    // 3. Alice creates & publishes an unlisted + paid test listing (referenced by plan but strictly non-transitive!)
    const createUnlistedRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'test',
          sourceResourceId: 'test-paid-99',
          title: 'Mechanics Mock Exam Pro',
          summary: 'Timed diagnostic exam with rubric.',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP Physics 1',
          visibility: 'unlisted',
          accessModel: 'paid',
          listPriceMinorUnits: 1999,
          currencyCode: 'USD',
          previewDescription: '20 timed questions with detailed breakdown.',
          previewSampleHighlights: ['Section A: MCQ', 'Section B: Numerical'],
          licenceKind: 'all_rights_reserved',
          attributionText: '© 2026 Alice Sharma',
        }),
      }),
    );
    expect(createUnlistedRes.status).toBe(201);
    const { listing: unlistedDraft } = (await createUnlistedRes.json()) as {
      listing: { id: string; unlistedShareToken: string | null };
    };
    expect(unlistedDraft.unlistedShareToken).toMatch(/^sb_mkt_/);
    const shareToken = unlistedDraft.unlistedShareToken as string;

    const publishUnlistedRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'publish_listing',
          listingId: unlistedDraft.id,
        }),
      }),
    );
    expect(publishUnlistedRes.status).toBe(200);

    // 4. GET /discover returns ONLY the public listing and NEVER leaks unlistedShareToken
    const discoverRes = await discoverGet(
      new NextRequest(
        'http://localhost:3000/api/workspace/marketplace/discover?subjectTag=Physics',
        { headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` } },
      ),
    );
    expect(discoverRes.status).toBe(200);
    expect(discoverRes.headers.get('cache-control')).toBe('no-store');
    const discoverText = await discoverRes.text();
    expect(discoverText).not.toContain(shareToken);
    expect(discoverText).not.toContain('unlistedShareToken');
    const discoverBody = JSON.parse(discoverText) as {
      listings: Array<{ id: string; visibility: string }>;
    };
    expect(discoverBody.listings.map((l) => l.id)).toEqual([publicDraft.id]);

    // 5. Unlisted listing without token or wrong token -> 404 on both /discover and /reviews
    const unlistedNoToken = await discoverGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/marketplace/discover?listingId=${unlistedDraft.id}`,
        { headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` } },
      ),
    );
    expect(unlistedNoToken.status).toBe(404);

    const unlistedReviewsNoToken = await reviewsGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/marketplace/reviews?listingId=${unlistedDraft.id}`,
        { headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` } },
      ),
    );
    expect(unlistedReviewsNoToken.status).toBe(404);

    // Unlisted preview WITH valid shareToken -> 200 without leaking shareToken in payload
    const unlistedWithToken = await discoverGet(
      new NextRequest(
        `http://localhost:3000/api/workspace/marketplace/discover?listingId=${unlistedDraft.id}&shareToken=${encodeURIComponent(shareToken)}`,
        { headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` } },
      ),
    );
    expect(unlistedWithToken.status).toBe(200);
    const previewRaw = await unlistedWithToken.text();
    expect(previewRaw).not.toContain(shareToken);
    expect(previewRaw).not.toContain('unlistedShareToken');
    const previewPayload = JSON.parse(previewRaw) as {
      preview: { id: string; entitlementAllowed: boolean };
    };
    expect(previewPayload.preview.id).toBe(unlistedDraft.id);
    expect(previewPayload.preview.entitlementAllowed).toBe(false);

    // 6. Paid self_enrol_free strictly rejected with 403 PAYMENT_OR_INVITE_REQUIRED
    const paidSelfEnrol = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: unlistedDraft.id,
          grantMode: 'self_enrol_free',
          shareToken,
        }),
      }),
    );
    expect(paidSelfEnrol.status).toBe(403);
    const paidSelfEnrolBody = (await paidSelfEnrol.json()) as {
      error: { code: string };
    };
    expect(paidSelfEnrolBody.error.code).toBe('PAYMENT_OR_INVITE_REQUIRED');

    // Non-owner Bob cannot issue creator_invite -> 403 FORBIDDEN
    const bobInviteDenied = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: unlistedDraft.id,
          grantMode: 'creator_invite',
          targetUserId: 'learner-carol',
        }),
      }),
    );
    expect(bobInviteDenied.status).toBe(403);

    // 7. Bob self-enrols on the free study_plan listing -> 201 (and ADR-0009 non-transitivity holds!)
    const freeEnrolRes = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: publicDraft.id,
          grantMode: 'self_enrol_free',
        }),
      }),
    );
    expect(freeEnrolRes.status).toBe(201);
    const freeEnrolPayload = (await freeEnrolRes.json()) as {
      grant: { resourceType: string; resourceId: string };
      ownershipTransferred: boolean;
      redistributionAllowed: boolean;
    };
    expect(freeEnrolPayload.grant.resourceType).toBe('study_plan');
    expect(freeEnrolPayload.ownershipTransferred).toBe(false);
    expect(freeEnrolPayload.redistributionAllowed).toBe(false);

    // Non-transitivity: Bob's study_plan grant NEVER unlocks the paid test
    const paidTestCheck = await EntitlementService.evaluateAccess({
      principalUserId: 'learner-bob',
      resourceType: 'test',
      resourceId: 'test-paid-99',
      action: 'read',
      resourceOwnerUserId: 'creator-alice',
      resourceVisibility: 'public_paid',
    });
    expect(paidTestCheck.allowed).toBe(false);

    // 8. Creator Alice invites Bob to the paid unlisted test -> 201
    const inviteRes = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          listingId: unlistedDraft.id,
          grantMode: 'creator_invite',
          targetUserId: 'learner-bob',
        }),
      }),
    );
    expect(inviteRes.status).toBe(201);

    // 9. Reviews: Creator self-review -> 403 SELF_REVIEW_NOT_ALLOWED; ineligible Carol -> 403 REVIEW_NOT_ELIGIBLE; eligible Bob -> 201
    const selfReviewRes = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          listingId: publicDraft.id,
          rating: 5,
          title: 'My own plan',
          body: 'Should be blocked.',
        }),
      }),
    );
    expect(selfReviewRes.status).toBe(403);
    expect(
      ((await selfReviewRes.json()) as { error: { code: string } }).error.code,
    ).toBe('SELF_REVIEW_NOT_ALLOWED');

    const ineligibleReviewRes = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          listingId: publicDraft.id,
          rating: 4,
          title: 'Unentitled review',
          body: 'Carol never enrolled.',
        }),
      }),
    );
    expect(ineligibleReviewRes.status).toBe(403);
    expect(
      ((await ineligibleReviewRes.json()) as { error: { code: string } }).error
        .code,
    ).toBe('REVIEW_NOT_ELIGIBLE');

    const eligibleReviewRes = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: publicDraft.id,
          rating: 5,
          title: 'Clear kinematics progression',
          body: 'Helped me master projectile motion.',
        }),
      }),
    );
    expect(eligibleReviewRes.status).toBe(201);
    const eligibleReviewPayload = (await eligibleReviewRes.json()) as {
      review: { rating: number; eligibilitySource: string };
      listing: { averageRating: number; reviewCount: number };
    };
    expect(eligibleReviewPayload.review.rating).toBe(5);
    expect(eligibleReviewPayload.review.eligibilitySource).toBe(
      'entitlement_grant',
    );
    expect(eligibleReviewPayload.listing.averageRating).toBe(5);
    expect(eligibleReviewPayload.listing.reviewCount).toBe(1);

    // 10. Creator GET /creator returns owner's profile, listings (with own shareToken), and zero-PII analytics
    const creatorGetRes = await creatorGet(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-alice` },
      }),
    );
    expect(creatorGetRes.status).toBe(200);
    expect(creatorGetRes.headers.get('cache-control')).toBe('no-store');
    const creatorPayload = (await creatorGetRes.json()) as {
      profile: { handle: string };
      listings: Array<{ id: string }>;
      analytics: {
        totalListings: number;
        publishedListings: number;
        totalActiveGrants: number;
        totalReviews: number;
        averageRatingAcrossListings: number | null;
      };
    };
    expect(creatorPayload.profile.handle).toBe('alice-physics');
    expect(creatorPayload.listings).toHaveLength(2);
    expect(creatorPayload.analytics.totalListings).toBe(2);
    expect(creatorPayload.analytics.publishedListings).toBe(2);
    expect(creatorPayload.analytics.totalActiveGrants).toBe(2);
    expect(creatorPayload.analytics.totalReviews).toBe(1);
    expect(creatorPayload.analytics.averageRatingAcrossListings).toBe(5);
    expect(JSON.stringify(creatorPayload.analytics)).not.toContain('learner-bob');
    expect(JSON.stringify(creatorPayload.analytics)).not.toContain(
      'bob@studybuddy.test',
    );
  });

  it('renders MarketplaceDiscoveryView and CreatorWorkspaceView cleanly in populated & empty SSR states with zero @/server/ client imports and zero #hex literals', () => {
    // Verify zero @/server/ imports in marketplace client files
    for (const relPath of [
      'src/components/workspace/marketplaceClientTypes.ts',
      'src/components/workspace/MarketplaceDiscoveryView.tsx',
      'src/components/workspace/CreatorWorkspaceView.tsx',
    ]) {
      const source = readFileSync(resolve(process.cwd(), relPath), 'utf8');
      expect(source).not.toContain('@/server/');
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }

    const discoveryPopulatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(MarketplaceDiscoveryView, {
          userId: 'learner-bob',
          initialListings: [
            {
              id: 'mkt-1',
              workspaceScope: 'personal',
              creator: {
                profileId: 'cp-1',
                handle: 'alice-physics',
                displayName: 'Alice Sharma',
                headline: 'Physics Author',
                verificationStatus: 'unverified',
              },
              contentType: 'study_plan',
              sourceResourceId: 'plan-1',
              sourceVersionNumber: 1,
              title: 'Kinematics 4-Week Study Plan',
              summary: 'Step-by-step kinematics drills.',
              subjectTag: 'Physics',
              examOrGoalTag: 'AP Physics 1',
              language: 'en',
              tags: ['kinematics'],
              visibility: 'public_discoverable',
              accessModel: 'free',
              listPriceMinorUnits: null,
              currencyCode: null,
              previewDescription: 'Covers 1D and 2D motion.',
              previewSampleHighlights: ['Week 1: Vectors'],
              licenceKind: 'personal_use_only',
              attributionText: '© 2026 Alice Sharma',
              redistributionAllowed: false,
              ownershipNotice:
                'Access grants permit scoped use under the listed licence only.',
              status: 'published',
              publishedAt: '2026-12-01T00:00:00.000Z',
              averageRating: 5,
              reviewCount: 2,
              entitlementAllowed: false,
              entitlementReason: 'DENIED_NO_ENTITLEMENT',
            },
          ],
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(discoveryPopulatedHtml).toContain('Discover Community Study Content');
    expect(discoveryPopulatedHtml).toContain('Kinematics 4-Week Study Plan');
    expect(discoveryPopulatedHtml).toContain('No redistribution — creator retains ownership');
    expect(discoveryPopulatedHtml).toContain('Enrol for Free');
    expect(discoveryPopulatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const discoveryEmptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(MarketplaceDiscoveryView, {
          userId: 'learner-bob',
          initialListings: [],
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(discoveryEmptyHtml).toContain(
      'No published public listings are available yet',
    );

    const creatorPopulatedHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(CreatorWorkspaceView, {
          userId: 'creator-alice',
          initialProfile: {
            id: 'cp-1',
            schemaVersion: 1,
            userId: 'creator-alice',
            handle: 'alice-physics',
            displayName: 'Alice Sharma',
            headline: 'Physics Author',
            bio: 'STEM mentor',
            expertiseTags: ['Physics'],
            verificationStatus: 'unverified',
            publishedListingCount: 1,
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
          initialListings: [
            {
              id: 'mkt-unlisted-1',
              schemaVersion: 1,
              workspaceScope: 'personal',
              ownerUserId: 'creator-alice',
              tenantId: null,
              creatorProfileId: 'cp-1',
              contentType: 'test',
              sourceResourceId: 'test-1',
              sourceVersionNumber: 1,
              title: 'Mechanics Mock Exam Pro',
              summary: 'Timed diagnostic exam.',
              subjectTag: 'Physics',
              examOrGoalTag: 'AP Physics 1',
              language: 'en',
              tags: ['mechanics'],
              visibility: 'unlisted',
              unlistedShareToken: 'sb_mkt_owner_token_demo',
              accessModel: 'paid',
              listPriceMinorUnits: 1999,
              currencyCode: 'USD',
              previewDescription: '20 timed questions.',
              previewSampleHighlights: ['Section A'],
              licenceKind: 'all_rights_reserved',
              attributionText: '© 2026 Alice Sharma',
              redistributionAllowed: false,
              status: 'published',
              publishedAt: '2026-12-01T00:00:00.000Z',
              averageRating: 5,
              reviewCount: 1,
              viewCount: 10,
              previewCount: 4,
              grantCount: 2,
              createdAt: '2026-12-01T00:00:00.000Z',
              updatedAt: '2026-12-01T00:00:00.000Z',
            },
          ],
          initialAnalytics: {
            creatorProfileId: 'cp-1',
            creatorHandle: 'alice-physics',
            totalListings: 1,
            publishedListings: 1,
            totalViews: 10,
            totalPreviews: 4,
            totalActiveGrants: 2,
            totalReviews: 1,
            averageRatingAcrossListings: 5,
            listings: [
              {
                listingId: 'mkt-unlisted-1',
                title: 'Mechanics Mock Exam Pro',
                contentType: 'test',
                status: 'published',
                visibility: 'unlisted',
                accessModel: 'paid',
                viewCount: 10,
                previewCount: 4,
                grantCount: 2,
                reviewCount: 1,
                averageRating: 5,
              },
            ],
          },
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(creatorPopulatedHtml).toContain('Alice Sharma (@alice-physics)');
    expect(creatorPopulatedHtml).toContain('Mechanics Mock Exam Pro');
    expect(creatorPopulatedHtml).toContain('sb_mkt_owner_token_demo');
    expect(creatorPopulatedHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const creatorEmptyHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(CreatorWorkspaceView, {
          userId: 'creator-new',
          initialProfile: null,
          initialListings: [],
          initialAnalytics: null,
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(creatorEmptyHtml).toContain(
      'Create your creator profile before authoring listings',
    );
  });
});

describe('Phase 13 — Resilience, ADR-0009 Dynamic Revocation, Eligible Reviews & SSR Hardening (P13-03)', () => {
  let marketplaceRepo: MemoryMarketplaceRepository;
  let entitlementRepo: MemoryEntitlementRepository;
  let auditRepo: MemoryAuditRepository;
  let accessRepo: MemoryAccessRepository;

  beforeEach(() => {
    marketplaceRepo = new MemoryMarketplaceRepository();
    entitlementRepo = new MemoryEntitlementRepository();
    auditRepo = new MemoryAuditRepository();
    accessRepo = new MemoryAccessRepository();

    setSessionServiceForTesting(
      createSessionService(createMarketplaceSessionAdapter()),
    );
    setAccessRepositoryForTesting(accessRepo);
    setMarketplaceRepositoryForTesting(marketplaceRepo);
    setEntitlementRepositoryForTesting(entitlementRepo);
    setAuditRepositoryForTesting(auditRepo);
  });

  afterEach(() => {
    setSessionServiceForTesting(null);
    setAccessRepositoryForTesting(null);
    setMarketplaceRepositoryForTesting(null);
    setEntitlementRepositoryForTesting(null);
    setAuditRepositoryForTesting(null);
  });

  it('enforces visibility isolation and zero unlistedShareToken leakage across draft, archived, private, invite-only, and unlisted listings', async () => {
    // 1. Setup creator profile for Alice
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'alice-resilience',
          displayName: 'Alice Resilience',
        }),
      }),
    );

    // 2. Create listings across all visibilities
    // a. Draft public listing (must not appear in discovery)
    const draftRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'test',
          sourceResourceId: 'res-draft-1',
          title: 'Draft Mechanics Quiz',
          summary: 'In progress quiz',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP',
          visibility: 'public_discoverable',
          accessModel: 'free',
          previewDescription: 'Draft preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: draftListing } = (await draftRes.json()) as { listing: { id: string } };

    // b. Published public listing (should appear in discovery)
    const pubRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'syllabus',
          sourceResourceId: 'res-pub-1',
          title: 'Published Mechanics Syllabus',
          summary: 'Comprehensive syllabus',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP',
          visibility: 'public_discoverable',
          accessModel: 'free',
          previewDescription: 'Published preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: pubDraft } = (await pubRes.json()) as { listing: { id: string } };
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: pubDraft.id }),
      }),
    );

    // c. Published unlisted listing (should have shareToken, but not appear in discover catalog)
    const unlistedRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'question_bank',
          sourceResourceId: 'res-unlisted-1',
          title: 'Unlisted Question Bank',
          summary: 'Direct link only bank',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP',
          visibility: 'unlisted',
          accessModel: 'free',
          previewDescription: 'Unlisted bank preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: unlistedDraft } = (await unlistedRes.json()) as { listing: { id: string; unlistedShareToken: string } };
    const unlistedToken = unlistedDraft.unlistedShareToken;
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: unlistedDraft.id }),
      }),
    );

    // d. Published private listing
    const privateRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'resource',
          sourceResourceId: 'res-priv-1',
          title: 'Private Teacher Notes',
          summary: 'Teacher only',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP',
          visibility: 'private',
          accessModel: 'free',
          previewDescription: 'Private preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: privDraft } = (await privateRes.json()) as { listing: { id: string } };
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: privDraft.id }),
      }),
    );

    // e. Published invite_only listing
    const inviteRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'course',
          sourceResourceId: 'res-invite-1',
          title: 'Invite-Only Physics Intensive',
          summary: 'By invitation only',
          subjectTag: 'Physics',
          examOrGoalTag: 'AP',
          visibility: 'invite_only',
          accessModel: 'free',
          previewDescription: 'Invite only preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: inviteDraft } = (await inviteRes.json()) as { listing: { id: string } };
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: inviteDraft.id }),
      }),
    );

    // Query GET /discover as learner Bob
    const catRes = await discoverGet(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/discover', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(catRes.status).toBe(200);
    const catPayload = (await catRes.json()) as { listings: Array<{ id: string; title: string }> };
    expect(catPayload.listings).toHaveLength(1);
    expect(catPayload.listings[0]!.id).toBe(pubDraft.id);
    expect(catPayload.listings[0]!.title).toBe('Published Mechanics Syllabus');

    // Confirm that draft, unlisted, private, invite_only listings are completely excluded from discover
    for (const forbiddenId of [draftListing.id, unlistedDraft.id, privDraft.id, inviteDraft.id]) {
      expect(catPayload.listings.some((l) => l.id === forbiddenId)).toBe(false);
    }

    // Direct preview lookups for unentitled non-owner Bob -> must return non-leaking 404
    for (const hiddenId of [draftListing.id, privDraft.id, inviteDraft.id]) {
      const resp = await discoverGet(
        new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${hiddenId}`, {
          headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
        }),
      );
      expect(resp.status).toBe(404);
    }

    // Unlisted preview without token or with bad token -> 404
    const noTokenRes = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${unlistedDraft.id}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(noTokenRes.status).toBe(404);

    const badTokenRes = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${unlistedDraft.id}&shareToken=wrong`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(badTokenRes.status).toBe(404);

    // Unlisted preview with valid token -> 200, but NEVER leaks unlistedShareToken in output
    const validTokenRes = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${unlistedDraft.id}&shareToken=${encodeURIComponent(unlistedToken)}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(validTokenRes.status).toBe(200);
    const validTokenText = await validTokenRes.text();
    expect(validTokenText).not.toContain(unlistedToken);
    expect(validTokenText).not.toContain('unlistedShareToken');
  });

  it('enforces ADR-0009 entitlement non-transitivity, dynamic revocation, and fail-closed non-free self-enrolment', async () => {
    // Setup creator Alice
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'alice-entitlements',
          displayName: 'Alice Entitlements',
        }),
      }),
    );

    // Create a free study_plan and paid test sharing same sourceResourceId
    const sharedResourceId = 'shared-course-unit-1';
    const planListingRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'study_plan',
          sourceResourceId: sharedResourceId,
          title: 'Unit 1 Study Plan',
          summary: 'Free schedule for Unit 1',
          subjectTag: 'Math',
          examOrGoalTag: 'Calculus',
          visibility: 'public_discoverable',
          accessModel: 'free',
          previewDescription: 'Study plan overview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: planListing } = (await planListingRes.json()) as { listing: { id: string } };
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: planListing.id }),
      }),
    );

    const paidTestRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'test',
          sourceResourceId: sharedResourceId,
          title: 'Unit 1 Mastery Test',
          summary: 'Paid mastery test for Unit 1',
          subjectTag: 'Math',
          examOrGoalTag: 'Calculus',
          visibility: 'public_discoverable',
          accessModel: 'paid',
          listPriceMinorUnits: 1500,
          currencyCode: 'USD',
          previewDescription: 'Test preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: testListing } = (await paidTestRes.json()) as { listing: { id: string } };
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: testListing.id }),
      }),
    );

    // Create subscription and institution_included listings to verify self_enrol_free rejection
    const subListingRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'resource',
          sourceResourceId: 'sub-res-2',
          title: 'Subscribed Workbook',
          summary: 'Workbook for subscribers',
          subjectTag: 'Math',
          examOrGoalTag: 'Calculus',
          visibility: 'public_discoverable',
          accessModel: 'subscription',
          previewDescription: 'Workbook preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: subListing } = (await subListingRes.json()) as { listing: { id: string } };
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: subListing.id }),
      }),
    );

    // Fail-closed self_enrol_free on paid and subscription listings -> 403 PAYMENT_OR_INVITE_REQUIRED
    for (const nonFreeId of [testListing.id, subListing.id]) {
      const nonFreeEnrol = await accessPost(
        new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
          method: 'POST',
          headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
          body: JSON.stringify({
            listingId: nonFreeId,
            grantMode: 'self_enrol_free',
          }),
        }),
      );
      expect(nonFreeEnrol.status).toBe(403);
      const errPayload = (await nonFreeEnrol.json()) as { error: { code: string } };
      expect(errPayload.error.code).toBe('PAYMENT_OR_INVITE_REQUIRED');
    }

    // Bob self-enrols on free plan listing
    const enrolBob = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: planListing.id,
          grantMode: 'self_enrol_free',
        }),
      }),
    );
    expect(enrolBob.status).toBe(201);
    const enrolPayload = (await enrolBob.json()) as {
      grant: { id: string; resourceType: string };
      ownershipTransferred: boolean;
      redistributionAllowed: boolean;
    };
    expect(enrolPayload.grant.resourceType).toBe('study_plan');
    expect(enrolPayload.ownershipTransferred).toBe(false);
    expect(enrolPayload.redistributionAllowed).toBe(false);

    // Bob sees public free access for the free plan
    const bobPlanPreview = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${planListing.id}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(bobPlanPreview.status).toBe(200);
    const { preview: bobPlanCard } = (await bobPlanPreview.json()) as { preview: { entitlementAllowed: boolean; entitlementReason: string } };
    expect(bobPlanCard.entitlementAllowed).toBe(true);
    expect(bobPlanCard.entitlementReason).toBe('GRANTED_PUBLIC_FREE');

    // Bob initially has no entitlement to paid testListing
    const initialBobTest = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${testListing.id}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(initialBobTest.status).toBe(200);
    const { preview: initialTestCard } = (await initialBobTest.json()) as { preview: { entitlementAllowed: boolean; entitlementReason: string } };
    expect(initialTestCard.entitlementAllowed).toBe(false);
    expect(initialTestCard.entitlementReason).toBe('DENIED_NO_ENTITLEMENT');

    // Creator Alice grants Bob a creator_invite for paid testListing
    const grantRes = await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          listingId: testListing.id,
          grantMode: 'creator_invite',
          targetUserId: 'learner-bob',
        }),
      }),
    );
    expect(grantRes.status).toBe(201);
    const grantPayload = (await grantRes.json()) as {
      grant: { id: string; resourceType: string };
      ownershipTransferred: boolean;
      redistributionAllowed: boolean;
    };
    expect(grantPayload.grant.resourceType).toBe('test');
    expect(grantPayload.ownershipTransferred).toBe(false);
    expect(grantPayload.redistributionAllowed).toBe(false);

    // Bob now sees entitlementAllowed: true (GRANTED_ENTITLEMENT) for testListing
    const bobTestPreview = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${testListing.id}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(bobTestPreview.status).toBe(200);
    const { preview: bobTestCard } = (await bobTestPreview.json()) as { preview: { entitlementAllowed: boolean; entitlementReason: string } };
    expect(bobTestCard.entitlementAllowed).toBe(true);
    expect(bobTestCard.entitlementReason).toBe('GRANTED_ENTITLEMENT');

    // ADR-0009 Non-transitivity: Bob's grant for test does NOT grant access to subListing (resource)
    const bobSubPreview = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${subListing.id}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(bobSubPreview.status).toBe(200);
    const { preview: bobSubCard } = (await bobSubPreview.json()) as { preview: { entitlementAllowed: boolean; entitlementReason: string } };
    expect(bobSubCard.entitlementAllowed).toBe(false);
    expect(bobSubCard.entitlementReason).toBe('DENIED_NO_ENTITLEMENT');

    // Dynamic revocation: revoke Bob's test entitlement
    await entitlementRepo.revokeEntitlement(grantPayload.grant.id, new Date().toISOString());

    // Bob checks test preview again -> immediately flips to false
    const revokedTestPreview = await discoverGet(
      new NextRequest(`http://localhost:3000/api/workspace/marketplace/discover?listingId=${testListing.id}`, {
        headers: { cookie: `${SESSION_COOKIE_NAME}=cookie-bob` },
      }),
    );
    expect(revokedTestPreview.status).toBe(200);
    const { preview: revokedTestCard } = (await revokedTestPreview.json()) as { preview: { entitlementAllowed: boolean; entitlementReason: string } };
    expect(revokedTestCard.entitlementAllowed).toBe(false);
    expect(revokedTestCard.entitlementReason).toBe('DENIED_REVOKED');
  });

  it('enforces eligible-user-only reviews with rating recalculation, idempotency, and multi-user average', async () => {
    // Creator Alice setup
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: 'alice-ratings',
          displayName: 'Alice Ratings',
        }),
      }),
    );

    // Create and publish free listing
    const listingRes = await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          action: 'create_listing',
          contentType: 'revision_package',
          sourceResourceId: 'rev-calc-1',
          title: 'Calculus Review Package',
          summary: 'Comprehensive calculus review',
          subjectTag: 'Math',
          examOrGoalTag: 'Calculus',
          visibility: 'public_discoverable',
          accessModel: 'free',
          previewDescription: 'Package preview',
          attributionText: '© Alice',
        }),
      }),
    );
    const { listing: reviewListing } = (await listingRes.json()) as { listing: { id: string } };
    await creatorPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({ action: 'publish_listing', listingId: reviewListing.id }),
      }),
    );

    // Ineligible user Carol attempts review -> 403 REVIEW_NOT_ELIGIBLE
    const carolIneligible = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          rating: 5,
          title: 'Unauthorized review',
          body: 'Not enrolled',
        }),
      }),
    );
    expect(carolIneligible.status).toBe(403);
    expect(((await carolIneligible.json()) as { error: { code: string } }).error.code).toBe('REVIEW_NOT_ELIGIBLE');

    // Creator Alice attempts self review -> 403 SELF_REVIEW_NOT_ALLOWED
    const aliceSelfReview = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          rating: 5,
          title: 'My own package',
          body: 'Self review',
        }),
      }),
    );
    expect(aliceSelfReview.status).toBe(403);
    expect(((await aliceSelfReview.json()) as { error: { code: string } }).error.code).toBe('SELF_REVIEW_NOT_ALLOWED');

    // Bob self-enrols
    await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          grantMode: 'self_enrol_free',
        }),
      }),
    );

    // Bob submits rating 2
    const bobReview1 = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          rating: 2,
          title: 'Needs improvement',
          body: 'Found some missing formulas.',
        }),
      }),
    );
    expect(bobReview1.status).toBe(201);
    const bobPayload1 = (await bobReview1.json()) as {
      listing: { averageRating: number; reviewCount: number };
      updatedExisting: boolean;
    };
    expect(bobPayload1.listing.averageRating).toBe(2);
    expect(bobPayload1.listing.reviewCount).toBe(1);
    expect(bobPayload1.updatedExisting).toBe(false);

    // Bob updates his rating to 4 -> idempotent reviewCount preserved
    const bobReview2 = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-bob', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          rating: 4,
          title: 'Revised after study',
          body: 'Actually quite helpful with the practice sets.',
        }),
      }),
    );
    expect(bobReview2.status).toBe(201);
    const bobPayload2 = (await bobReview2.json()) as {
      listing: { averageRating: number; reviewCount: number };
      updatedExisting: boolean;
    };
    expect(bobPayload2.listing.averageRating).toBe(4);
    expect(bobPayload2.listing.reviewCount).toBe(1);
    expect(bobPayload2.updatedExisting).toBe(true);

    // Carol is granted creator_invite by Alice
    await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          grantMode: 'creator_invite',
          targetUserId: 'learner-carol',
        }),
      }),
    );

    // Carol submits rating 5 -> average should be (4 + 5) / 2 = 4.5
    const carolReview = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-carol', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          rating: 5,
          title: 'Superb resource',
          body: 'Very thorough derivations.',
        }),
      }),
    );
    expect(carolReview.status).toBe(201);
    const carolPayload = (await carolReview.json()) as {
      listing: { averageRating: number; reviewCount: number };
    };
    expect(carolPayload.listing.averageRating).toBe(4.5);
    expect(carolPayload.listing.reviewCount).toBe(2);

    // Dave is granted creator_complimentary by Alice
    await accessPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/access', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-alice', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          grantMode: 'creator_complimentary',
          targetUserId: 'learner-dave',
        }),
      }),
    );

    // Dave submits rating 3 -> average should be (4 + 5 + 3) / 3 = 4
    const daveReview = await reviewsPost(
      new NextRequest('http://localhost:3000/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: makeMarketplaceAuthedHeaders('cookie-dave', true),
        body: JSON.stringify({
          listingId: reviewListing.id,
          rating: 3,
          title: 'Decent review',
          body: 'Good coverage overall.',
        }),
      }),
    );
    expect(daveReview.status).toBe(201);
    const davePayload = (await daveReview.json()) as {
      listing: { averageRating: number; reviewCount: number };
    };
    expect(davePayload.listing.averageRating).toBe(4);
    expect(davePayload.listing.reviewCount).toBe(3);
  });

  it('renders MarketplaceDiscoveryView and CreatorWorkspaceView error recovery and resilience states in SSR markup', () => {
    // 1. MarketplaceDiscoveryView with catalog error -> renders Retry and Dismiss
    const discoveryErrorHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(MarketplaceDiscoveryView, {
          userId: 'learner-bob',
          initialListings: [],
          initialError: 'Simulated discovery network failure',
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(discoveryErrorHtml).toContain('Simulated discovery network failure');
    expect(discoveryErrorHtml).toContain('Retry');
    expect(discoveryErrorHtml).toContain('Dismiss');

    // 2. MarketplaceDiscoveryView with paid listing preview -> shows Paid / Invite-Only notice
    const discoveryPaidPreviewHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(MarketplaceDiscoveryView, {
          userId: 'learner-bob',
          initialListings: [
            {
              id: 'mkt-paid-1',
              workspaceScope: 'personal',
              creator: {
                profileId: 'cp-alice',
                handle: 'alice-resilience',
                displayName: 'Alice Resilience',
                headline: 'Author',
                verificationStatus: 'unverified',
              },
              contentType: 'test',
              sourceResourceId: 'test-res-1',
              sourceVersionNumber: 1,
              title: 'Advanced Calculus Diagnostics',
              summary: 'Challenging calculus problems',
              subjectTag: 'Math',
              examOrGoalTag: 'Calculus',
              language: 'en',
              tags: ['calculus'],
              visibility: 'public_discoverable',
              accessModel: 'paid',
              listPriceMinorUnits: 2999,
              currencyCode: 'USD',
              previewDescription: 'Full diagnostic exam',
              previewSampleHighlights: ['Limits and continuity', 'Multivariable integration'],
              licenceKind: 'personal_use_only',
              attributionText: '© Alice Resilience',
              redistributionAllowed: false,
              ownershipNotice: 'Access grants permit scoped use under the listed licence only.',
              status: 'published',
              publishedAt: '2026-12-01T00:00:00.000Z',
              averageRating: 4.8,
              reviewCount: 5,
              entitlementAllowed: false,
              entitlementReason: 'DENIED_NO_ENTITLEMENT',
            },
          ],
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(discoveryPaidPreviewHtml).toContain('Advanced Calculus Diagnostics');
    expect(discoveryPaidPreviewHtml).toContain(
      'Paid / Invite-Only — Requires Creator Invite or Phase 14 Checkout',
    );
    expect(discoveryPaidPreviewHtml).toContain('No redistribution — creator retains ownership');
    expect(discoveryPaidPreviewHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    // 3. CreatorWorkspaceView with workspace error -> renders Retry and Dismiss
    const creatorErrorHtml = renderToStaticMarkup(
      createElement(
        ToastProvider,
        { includeViewport: false } as ComponentProps<typeof ToastProvider>,
        createElement(CreatorWorkspaceView, {
          userId: 'creator-alice',
          initialProfile: {
            id: 'cp-alice',
            schemaVersion: 1,
            userId: 'creator-alice',
            handle: 'alice-resilience',
            displayName: 'Alice Resilience',
            headline: 'STEM Creator',
            bio: 'Bio text',
            expertiseTags: ['Math'],
            verificationStatus: 'unverified',
            publishedListingCount: 0,
            createdAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
          initialListings: [],
          initialAnalytics: null,
          initialError: 'Simulated creator workspace timeout',
          initialPersistenceAvailable: true,
        }),
      ),
    );
    expect(creatorErrorHtml).toContain('Simulated creator workspace timeout');
    expect(creatorErrorHtml).toContain('Retry');
    expect(creatorErrorHtml).toContain('Dismiss');
    expect(creatorErrorHtml).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});


