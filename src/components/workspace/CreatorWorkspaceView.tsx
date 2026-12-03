'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Compass,
  KeyRound,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import {
  Button,
  Collapsible,
  Input,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import {
  ACCESS_MODEL_LABELS,
  CONTENT_TYPE_LABELS,
  LICENCE_KIND_LABELS,
  VERIFICATION_LABELS,
  VISIBILITY_LABELS,
  formatListPrice,
  type ContentLicenceKindClient,
  type CreatorAnalyticsSummaryClient,
  type CreatorProfileClient,
  type MarketplaceAccessModelClient,
  type MarketplaceContentTypeClient,
  type MarketplaceListingClient,
  type MarketplaceVisibilityClient,
  type MarketplaceWorkspaceScopeClient,
} from './marketplaceClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface CreatorInstitutionOption {
  readonly institutionId: string;
  readonly institutionName: string;
}

export interface CreatorWorkspaceViewProps {
  readonly userId: string;
  readonly initialProfile: CreatorProfileClient | null;
  readonly initialListings: readonly MarketplaceListingClient[];
  readonly initialAnalytics: CreatorAnalyticsSummaryClient | null;
  readonly activeInstitutions?: readonly CreatorInstitutionOption[];
  readonly initialPersistenceAvailable?: boolean;
  readonly initialError?: string | null;
}

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

const CONTENT_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: 'test', label: 'Test' },
  { value: 'test_series', label: 'Test Series' },
  { value: 'study_plan', label: 'Study Plan' },
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'question_bank', label: 'Question Bank' },
  { value: 'resource', label: 'Resource' },
  { value: 'revision_package', label: 'Revision Package' },
  { value: 'course', label: 'Course' },
];

const VISIBILITY_OPTIONS: readonly SelectOption[] = [
  { value: 'public_discoverable', label: 'Public Discoverable' },
  { value: 'unlisted', label: 'Unlisted (Share Token)' },
  { value: 'private', label: 'Private' },
  { value: 'invite_only', label: 'Invite Only' },
];

const ACCESS_MODEL_OPTIONS: readonly SelectOption[] = [
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid (Display Metadata Only — No Phase 14 Checkout)' },
  { value: 'subscription', label: 'Subscription' },
  { value: 'institution_included', label: 'Institution Included' },
];

const LICENCE_OPTIONS: readonly SelectOption[] = [
  { value: 'personal_use_only', label: 'Personal Use Only' },
  { value: 'non_commercial_share', label: 'Non-Commercial Share' },
  { value: 'cc_by_4_0', label: 'CC BY 4.0' },
  { value: 'institutional_licence', label: 'Institutional Licence' },
  { value: 'all_rights_reserved', label: 'All Rights Reserved' },
];

const GRANT_MODE_OPTIONS: readonly SelectOption[] = [
  { value: 'creator_invite', label: 'Creator Invite (author_invitation)' },
  {
    value: 'creator_complimentary',
    label: 'Creator Complimentary (complimentary_promo)',
  },
];

export function CreatorWorkspaceView({
  userId,
  initialProfile,
  initialListings,
  initialAnalytics,
  activeInstitutions = [],
  initialPersistenceAvailable = true,
  initialError = null,
}: CreatorWorkspaceViewProps) {
  const { pushToast } = useToast();

  const [profile, setProfile] = useState<CreatorProfileClient | null>(
    initialProfile,
  );
  const [listings, setListings] = useState<readonly MarketplaceListingClient[]>(
    initialListings,
  );
  const [analytics, setAnalytics] =
    useState<CreatorAnalyticsSummaryClient | null>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<string>('listings');

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(
    initialError,
  );

  // Profile form state (draft-preserving)
  const [handleInput, setHandleInput] = useState(initialProfile?.handle ?? '');
  const [displayNameInput, setDisplayNameInput] = useState(
    initialProfile?.displayName ?? '',
  );
  const [headlineInput, setHeadlineInput] = useState(
    initialProfile?.headline ?? '',
  );
  const [bioInput, setBioInput] = useState(initialProfile?.bio ?? '');
  const [expertiseTagsInput, setExpertiseTagsInput] = useState(
    initialProfile?.expertiseTags.join(', ') ?? '',
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Listing create/edit form state (draft-preserving)
  const [editingListingId, setEditingListingId] = useState<string | null>(null);
  const [workspaceScope, setWorkspaceScope] =
    useState<MarketplaceWorkspaceScopeClient>('personal');
  const [tenantId, setTenantId] = useState<string>(
    activeInstitutions[0]?.institutionId ?? '',
  );
  const [contentType, setContentType] =
    useState<MarketplaceContentTypeClient>('study_plan');
  const [sourceResourceId, setSourceResourceId] = useState('');
  const [sourceVersionNumber, setSourceVersionNumber] = useState('1');
  const [titleInput, setTitleInput] = useState('');
  const [summaryInput, setSummaryInput] = useState('');
  const [subjectTagInput, setSubjectTagInput] = useState('');
  const [examOrGoalTagInput, setExamOrGoalTagInput] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [visibilityInput, setVisibilityInput] =
    useState<MarketplaceVisibilityClient>('public_discoverable');
  const [accessModelInput, setAccessModelInput] =
    useState<MarketplaceAccessModelClient>('free');
  const [priceMinorUnitsInput, setPriceMinorUnitsInput] = useState('');
  const [currencyCodeInput, setCurrencyCodeInput] = useState('USD');
  const [previewDescriptionInput, setPreviewDescriptionInput] = useState('');
  const [previewHighlightsInput, setPreviewHighlightsInput] = useState('');
  const [licenceKindInput, setLicenceKindInput] =
    useState<ContentLicenceKindClient>('personal_use_only');
  const [attributionTextInput, setAttributionTextInput] = useState('');
  const [isSavingListing, setIsSavingListing] = useState(false);
  const [publishingListingId, setPublishingListingId] = useState<string | null>(
    null,
  );
  const [listingError, setListingError] = useState<string | null>(null);

  // Access grant form state
  const [grantListingId, setGrantListingId] = useState<string>(
    initialListings[0]?.id ?? '',
  );
  const [grantMode, setGrantMode] = useState<
    'creator_invite' | 'creator_complimentary'
  >('creator_invite');
  const [targetUserIdInput, setTargetUserIdInput] = useState('');
  const [expiresAtInput, setExpiresAtInput] = useState('');
  const [isIssuingGrant, setIsIssuingGrant] = useState(false);
  const [grantError, setGrantError] = useState<string | null>(null);
  const [lastGrantReceipt, setLastGrantReceipt] = useState<string | null>(null);

  async function refreshCreatorWorkspace() {
    setIsRefreshing(true);
    setWorkspaceError(null);
    try {
      const response = await fetch('/api/workspace/marketplace/creator', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => ({}))) as {
        profile?: CreatorProfileClient | null;
        listings?: MarketplaceListingClient[];
        analytics?: CreatorAnalyticsSummaryClient | null;
      } & ApiErrorPayload;

      if (!response.ok) {
        throw new Error(
          payload.error?.message ?? 'Unable to refresh creator workspace.',
        );
      }

      const nextProfile = payload.profile ?? null;
      const nextListings = Array.isArray(payload.listings)
        ? payload.listings
        : [];
      setProfile(nextProfile);
      setListings(nextListings);
      setAnalytics(payload.analytics ?? null);
      if (nextListings.length > 0 && !grantListingId) {
        setGrantListingId(nextListings[0]?.id ?? '');
      }
    } catch (error) {
      setWorkspaceError(
        error instanceof Error
          ? error.message
          : 'Unable to refresh creator workspace.',
      );
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingProfile) return;

    setIsSavingProfile(true);
    setProfileError(null);
    try {
      const expertiseTags = expertiseTagsInput
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);

      const response = await fetch('/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'upsert_profile',
          handle: handleInput.trim(),
          displayName: displayNameInput.trim(),
          headline: headlineInput.trim(),
          bio: bioInput.trim(),
          expertiseTags,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        profile?: CreatorProfileClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.profile) {
        throw new Error(
          payload.error?.message ?? 'Unable to save creator profile.',
        );
      }

      setProfile(payload.profile);
      setHandleInput(payload.profile.handle);
      pushToast({
        variant: 'success',
        title: 'Creator profile saved',
        description: `Active handle @${payload.profile.handle} (${VERIFICATION_LABELS[payload.profile.verificationStatus]}).`,
      });
      await refreshCreatorWorkspace();
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : 'Unable to save creator profile.',
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  function populateListingForEdit(listing: MarketplaceListingClient) {
    setEditingListingId(listing.id);
    setWorkspaceScope(listing.workspaceScope);
    setTenantId(listing.tenantId ?? '');
    setContentType(listing.contentType);
    setSourceResourceId(listing.sourceResourceId);
    setSourceVersionNumber(String(listing.sourceVersionNumber));
    setTitleInput(listing.title);
    setSummaryInput(listing.summary);
    setSubjectTagInput(listing.subjectTag);
    setExamOrGoalTagInput(listing.examOrGoalTag);
    setTagsInput(listing.tags.join(', '));
    setVisibilityInput(listing.visibility);
    setAccessModelInput(listing.accessModel);
    setPriceMinorUnitsInput(
      listing.listPriceMinorUnits !== null
        ? String(listing.listPriceMinorUnits)
        : '',
    );
    setCurrencyCodeInput(listing.currencyCode ?? 'USD');
    setPreviewDescriptionInput(listing.previewDescription);
    setPreviewHighlightsInput(listing.previewSampleHighlights.join('\n'));
    setLicenceKindInput(listing.licenceKind);
    setAttributionTextInput(listing.attributionText);
    setListingError(null);
  }

  function resetListingForm() {
    setEditingListingId(null);
    setWorkspaceScope('personal');
    setSourceResourceId('');
    setSourceVersionNumber('1');
    setTitleInput('');
    setSummaryInput('');
    setSubjectTagInput('');
    setExamOrGoalTagInput('');
    setTagsInput('');
    setVisibilityInput('public_discoverable');
    setAccessModelInput('free');
    setPriceMinorUnitsInput('');
    setCurrencyCodeInput('USD');
    setPreviewDescriptionInput('');
    setPreviewHighlightsInput('');
    setLicenceKindInput('personal_use_only');
    setAttributionTextInput('');
    setListingError(null);
  }

  async function handleSaveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingListing) return;

    setIsSavingListing(true);
    setListingError(null);
    try {
      const tags = tagsInput
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
      const previewSampleHighlights = previewHighlightsInput
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      const parsedPrice =
        accessModelInput === 'free'
          ? null
          : priceMinorUnitsInput.trim().length > 0
            ? Number.parseInt(priceMinorUnitsInput.trim(), 10)
            : null;
      const resolvedCurrency =
        accessModelInput === 'free'
          ? null
          : parsedPrice !== null
            ? currencyCodeInput.trim().toUpperCase()
            : null;

      const parsedVersion = Number.parseInt(sourceVersionNumber.trim(), 10);

      const body = editingListingId
        ? {
            action: 'update_listing' as const,
            listingId: editingListingId,
            title: titleInput.trim(),
            summary: summaryInput.trim(),
            subjectTag: subjectTagInput.trim(),
            examOrGoalTag: examOrGoalTagInput.trim(),
            tags,
            visibility: visibilityInput,
            accessModel: accessModelInput,
            listPriceMinorUnits: parsedPrice,
            currencyCode: resolvedCurrency,
            previewDescription: previewDescriptionInput.trim(),
            previewSampleHighlights,
            licenceKind: licenceKindInput,
            attributionText: attributionTextInput.trim(),
            sourceVersionNumber: Number.isNaN(parsedVersion) ? 1 : parsedVersion,
            redistributionAllowed: false as const,
          }
        : {
            action: 'create_listing' as const,
            workspaceScope,
            tenantId: workspaceScope === 'institution' ? tenantId || null : null,
            contentType,
            sourceResourceId: sourceResourceId.trim(),
            sourceVersionNumber: Number.isNaN(parsedVersion) ? 1 : parsedVersion,
            title: titleInput.trim(),
            summary: summaryInput.trim(),
            subjectTag: subjectTagInput.trim(),
            examOrGoalTag: examOrGoalTagInput.trim(),
            tags,
            visibility: visibilityInput,
            accessModel: accessModelInput,
            listPriceMinorUnits: parsedPrice,
            currencyCode: resolvedCurrency,
            previewDescription: previewDescriptionInput.trim(),
            previewSampleHighlights,
            licenceKind: licenceKindInput,
            attributionText: attributionTextInput.trim(),
            redistributionAllowed: false as const,
          };

      const response = await fetch('/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        listing?: MarketplaceListingClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.listing) {
        throw new Error(
          payload.error?.message ?? 'Unable to save marketplace listing.',
        );
      }

      const saved = payload.listing;
      setListings((prev) => {
        const exists = prev.some((item) => item.id === saved.id);
        return exists
          ? prev.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...prev];
      });
      if (!grantListingId) {
        setGrantListingId(saved.id);
      }
      resetListingForm();
      pushToast({
        variant: 'success',
        title: editingListingId ? 'Listing updated' : 'Listing draft created',
        description: `"${saved.title}" saved with non-transferable licensing.`,
      });
      await refreshCreatorWorkspace();
    } catch (error) {
      setListingError(
        error instanceof Error
          ? error.message
          : 'Unable to save marketplace listing.',
      );
    } finally {
      setIsSavingListing(false);
    }
  }

  async function handlePublishListing(listingId: string) {
    if (publishingListingId) return;
    setPublishingListingId(listingId);
    setListingError(null);
    try {
      const response = await fetch('/api/workspace/marketplace/creator', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          action: 'publish_listing',
          listingId,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        listing?: MarketplaceListingClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.listing) {
        throw new Error(
          payload.error?.message ?? 'Unable to publish marketplace listing.',
        );
      }

      const published = payload.listing;
      setListings((prev) =>
        prev.map((item) => (item.id === published.id ? published : item)),
      );
      pushToast({
        variant: 'success',
        title: 'Listing published',
        description: `"${published.title}" is now published under visibility: ${VISIBILITY_LABELS[published.visibility]}.`,
      });
      await refreshCreatorWorkspace();
    } catch (error) {
      setListingError(
        error instanceof Error
          ? error.message
          : 'Unable to publish marketplace listing.',
      );
    } finally {
      setPublishingListingId(null);
    }
  }

  async function handleIssueGrant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isIssuingGrant) return;

    if (!grantListingId || !targetUserIdInput.trim()) {
      setGrantError('Select a listing and enter a target learner account ID.');
      return;
    }

    setIsIssuingGrant(true);
    setGrantError(null);
    setLastGrantReceipt(null);
    try {
      const response = await fetch('/api/workspace/marketplace/access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          listingId: grantListingId,
          grantMode,
          targetUserId: targetUserIdInput.trim(),
          expiresAt: expiresAtInput.trim() ? expiresAtInput.trim() : null,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        grant?: { id: string; principalUserId: string; resourceType: string };
        alreadyGranted?: boolean;
      } & ApiErrorPayload;

      if (!response.ok || !payload.grant) {
        throw new Error(
          payload.error?.message ?? 'Unable to issue scoped access grant.',
        );
      }

      setLastGrantReceipt(
        `Grant ${payload.grant.id} issued for ${payload.grant.principalUserId} (${payload.grant.resourceType}; non-transferable, non-transitive).`,
      );
      setTargetUserIdInput('');
      setExpiresAtInput('');
      pushToast({
        variant: 'success',
        title: payload.alreadyGranted
          ? 'Existing grant reused'
          : 'Access grant issued',
        description: 'Scoped ADR-0009 entitlement recorded.',
      });
      await refreshCreatorWorkspace();
    } catch (error) {
      setGrantError(
        error instanceof Error
          ? error.message
          : 'Unable to issue scoped access grant.',
      );
    } finally {
      setIsIssuingGrant(false);
    }
  }

  if (!initialPersistenceAvailable) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant="empty"
          badgeLabel="Persistence setup needed"
          title="Creator workspace persistence is not configured"
          description="Configure Firebase Admin credentials and Firestore to manage your creator profile, publish listings, issue invitations, and view aggregated creator analytics."
          actionLabel="Open Discovery Catalog"
          actionHref="/app/discover"
          secondaryActionLabel="Back to Learner Overview"
          secondaryActionHref="/app"
        />
      </div>
    );
  }

  const listingSelectOptions: SelectOption[] = listings.map((item) => ({
    value: item.id,
    label: `${item.title} (${CONTENT_TYPE_LABELS[item.contentType]} · ${item.status})`,
  }));

  const profilePanel = (
    <section
      aria-labelledby="creator-profile-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <UserCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
            aria-hidden="true"
          />
          <div>
            <h2
              id="creator-profile-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Creator Profile &amp; Public Handle
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Create or update your Study Buddy creator profile on your
              Universal Account ({userId}).
            </p>
          </div>
        </div>
        {profile ? (
          <span className="text-xs font-medium text-[var(--color-text)]">
            Status: {VERIFICATION_LABELS[profile.verificationStatus]}
          </span>
        ) : null}
      </div>

      <div
        role="note"
        className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]"
      >
        <ShieldCheck
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
          aria-hidden="true"
        />
        <span>
          Principle 15 Anti-Auto-Verification: new creator profiles always start
          as <strong className="text-[var(--color-text)]">Unverified Creator</strong>.
          Verification badges are never self-assigned through profile edits.
        </span>
      </div>

      {profileError ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-danger)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text)]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle
              className="h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
              aria-hidden="true"
            />
            <span>{profileError}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void handleSaveProfile({
                  preventDefault: () => {},
                } as FormEvent<HTMLFormElement>)
              }
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Dismiss profile error"
              onClick={() => setProfileError(null)}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dismiss</span>
            </Button>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={(event) => void handleSaveProfile(event)}
        className="mt-4 grid gap-4 sm:grid-cols-2"
        noValidate
      >
        <Input
          label="Creator handle"
          name="creatorHandle"
          placeholder="e.g. physics-mentor"
          hint="3–32 lowercase letters, digits, hyphens, or underscores."
          value={handleInput}
          onChange={(event) => setHandleInput(event.target.value)}
        />
        <Input
          label="Display name"
          name="creatorDisplayName"
          placeholder="e.g. Dr. Maya Rao"
          value={displayNameInput}
          onChange={(event) => setDisplayNameInput(event.target.value)}
        />
        <Input
          label="Headline"
          name="creatorHeadline"
          placeholder="e.g. STEM Educator & Exam Strategist"
          value={headlineInput}
          onChange={(event) => setHeadlineInput(event.target.value)}
        />
        <Input
          label="Expertise tags (comma-separated)"
          name="creatorExpertiseTags"
          placeholder="Physics, Calculus, JEE Prep"
          value={expertiseTagsInput}
          onChange={(event) => setExpertiseTagsInput(event.target.value)}
        />
        <div className="sm:col-span-2">
          <Textarea
            label="Creator bio"
            name="creatorBio"
            rows={3}
            placeholder="Share your teaching approach and content focus."
            value={bioInput}
            onChange={(event) => setBioInput(event.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Button
            type="submit"
            variant="primary"
            isLoading={isSavingProfile}
            loadingLabel="Saving profile..."
          >
            {profile ? 'Update Creator Profile' : 'Create Creator Profile'}
          </Button>
        </div>
      </form>
    </section>
  );

  const listingsPanel = (
    <div className="space-y-6">
      {!profile ? (
        <StateSurface
          variant="empty"
          badgeLabel="Profile required"
          title="Create your creator profile before authoring listings"
          description="Set your unique creator handle and display name in the Creator Profile tab to unlock listing authoring and publishing."
          actionLabel="Go to Creator Profile"
          onAction={() => setActiveTab('profile')}
          secondaryActionLabel="Explore Community Discovery"
          secondaryActionHref="/app/discover"
        />
      ) : (
        <>
          <section
            aria-labelledby="listing-authoring-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="listing-authoring-heading"
                  className="text-base font-semibold text-[var(--color-text)]"
                >
                  {editingListingId
                    ? 'Edit Marketplace Listing'
                    : 'Create Marketplace Listing Draft'}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
                  Creator ownership and non-redistribution (
                  <code className="font-mono">redistributionAllowed: false</code>
                  ) are enforced on every listing.
                </p>
              </div>
              {editingListingId ? (
                <Button size="sm" variant="ghost" onClick={resetListingForm}>
                  Cancel edit
                </Button>
              ) : null}
            </div>

            {listingError ? (
              <div
                role="alert"
                className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-danger)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text)]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle
                    className="h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
                    aria-hidden="true"
                  />
                  <span>{listingError}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void handleSaveListing({
                        preventDefault: () => {},
                      } as FormEvent<HTMLFormElement>)
                    }
                  >
                    Retry
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Dismiss listing error"
                    onClick={() => setListingError(null)}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Dismiss</span>
                  </Button>
                </div>
              </div>
            ) : null}

            <form
              onSubmit={(event) => void handleSaveListing(event)}
              className="mt-4 grid gap-4 sm:grid-cols-2"
              noValidate
            >
              <Select
                label="Content type"
                name="listingContentType"
                options={CONTENT_TYPE_OPTIONS}
                disabled={Boolean(editingListingId)}
                value={contentType}
                onChange={(event) =>
                  setContentType(
                    event.target.value as MarketplaceContentTypeClient,
                  )
                }
              />
              <Input
                label="Source resource ID"
                name="listingSourceResourceId"
                disabled={Boolean(editingListingId)}
                placeholder="e.g. plan-calculus-101 or test-phys-01"
                value={sourceResourceId}
                onChange={(event) => setSourceResourceId(event.target.value)}
              />
              <Input
                label="Listing title"
                name="listingTitle"
                placeholder="e.g. 6-Week Classical Mechanics Study Plan"
                value={titleInput}
                onChange={(event) => setTitleInput(event.target.value)}
              />
              <Input
                label="Source version number"
                name="listingSourceVersion"
                type="number"
                min={1}
                value={sourceVersionNumber}
                onChange={(event) => setSourceVersionNumber(event.target.value)}
              />
              <Input
                label="Subject tag"
                name="listingSubjectTag"
                placeholder="e.g. Physics"
                value={subjectTagInput}
                onChange={(event) => setSubjectTagInput(event.target.value)}
              />
              <Input
                label="Exam or goal tag"
                name="listingExamOrGoalTag"
                placeholder="e.g. AP Physics 1"
                value={examOrGoalTagInput}
                onChange={(event) => setExamOrGoalTagInput(event.target.value)}
              />
              <Select
                label="Visibility (discoverability)"
                name="listingVisibility"
                options={VISIBILITY_OPTIONS}
                value={visibilityInput}
                onChange={(event) =>
                  setVisibilityInput(
                    event.target.value as MarketplaceVisibilityClient,
                  )
                }
              />
              <Select
                label="Access model (monetisation)"
                name="listingAccessModel"
                options={ACCESS_MODEL_OPTIONS}
                value={accessModelInput}
                onChange={(event) =>
                  setAccessModelInput(
                    event.target.value as MarketplaceAccessModelClient,
                  )
                }
              />
              {accessModelInput !== 'free' ? (
                <>
                  <Input
                    label="List price (minor units, display only)"
                    name="listingPriceMinorUnits"
                    type="number"
                    min={0}
                    placeholder="e.g. 1999 for 19.99"
                    hint="Display metadata only in Phase 13; payment checkout arrives in Phase 14."
                    value={priceMinorUnitsInput}
                    onChange={(event) =>
                      setPriceMinorUnitsInput(event.target.value)
                    }
                  />
                  <Input
                    label="Currency code (3-letter ISO)"
                    name="listingCurrencyCode"
                    maxLength={3}
                    placeholder="USD"
                    value={currencyCodeInput}
                    onChange={(event) =>
                      setCurrencyCodeInput(event.target.value.toUpperCase())
                    }
                  />
                </>
              ) : null}

              {activeInstitutions.length > 0 && !editingListingId ? (
                <>
                  <Select
                    label="Workspace scope"
                    name="listingWorkspaceScope"
                    options={[
                      { value: 'personal', label: 'Personal Creator' },
                      { value: 'institution', label: 'Institution Scoped' },
                    ]}
                    value={workspaceScope}
                    onChange={(event) =>
                      setWorkspaceScope(
                        event.target.value as MarketplaceWorkspaceScopeClient,
                      )
                    }
                  />
                  {workspaceScope === 'institution' ? (
                    <Select
                      label="Institution tenant"
                      name="listingTenantId"
                      options={activeInstitutions.map((inst) => ({
                        value: inst.institutionId,
                        label: `${inst.institutionName} (${inst.institutionId})`,
                      }))}
                      value={tenantId}
                      onChange={(event) => setTenantId(event.target.value)}
                    />
                  ) : null}
                </>
              ) : null}

              <Select
                label="Content licence"
                name="listingLicenceKind"
                options={LICENCE_OPTIONS}
                value={licenceKindInput}
                onChange={(event) =>
                  setLicenceKindInput(
                    event.target.value as ContentLicenceKindClient,
                  )
                }
              />
              <Input
                label="Attribution notice (required)"
                name="listingAttributionText"
                placeholder="© 2026 Dr. Maya Rao — Personal study use only"
                value={attributionTextInput}
                onChange={(event) =>
                  setAttributionTextInput(event.target.value)
                }
              />
              <Input
                label="Tags (comma-separated)"
                name="listingTags"
                placeholder="mechanics, kinematics, practice"
                value={tagsInput}
                onChange={(event) => setTagsInput(event.target.value)}
              />
              <div className="sm:col-span-2">
                <Textarea
                  label="Catalog summary"
                  name="listingSummary"
                  rows={2}
                  placeholder="Concise summary displayed on discovery cards."
                  value={summaryInput}
                  onChange={(event) => setSummaryInput(event.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Textarea
                  label="Candidate-safe preview description"
                  name="listingPreviewDescription"
                  rows={3}
                  placeholder="Describe structure, coverage, and expectations without exposing protected answer keys."
                  value={previewDescriptionInput}
                  onChange={(event) =>
                    setPreviewDescriptionInput(event.target.value)
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Textarea
                  label="Preview sample highlights (one per line)"
                  name="listingPreviewHighlights"
                  rows={3}
                  placeholder={'Week 1: Kinematics fundamentals\nWeek 2: Newton laws drill set'}
                  value={previewHighlightsInput}
                  onChange={(event) =>
                    setPreviewHighlightsInput(event.target.value)
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSavingListing}
                  loadingLabel="Saving listing..."
                >
                  <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {editingListingId ? 'Save Listing Changes' : 'Save Listing Draft'}
                  </span>
                </Button>
              </div>
            </form>
          </section>

          <section
            aria-labelledby="creator-listings-heading"
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <h2
              id="creator-listings-heading"
              className="text-base font-semibold text-[var(--color-text)]"
            >
              Your Marketplace Listings ({listings.length})
            </h2>

            {listings.length === 0 ? (
              <div className="mt-4">
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No listings yet"
                  title="No marketplace listings created yet"
                  description="Save your first draft above, then publish it as public, unlisted, private, or invite-only."
                  secondaryActionLabel="Explore Community Discovery"
                  secondaryActionHref="/app/discover"
                />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--color-divider)]">
                {listings.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs text-[var(--color-text-muted)]">
                          {CONTENT_TYPE_LABELS[item.contentType]} · Status:{' '}
                          <span className="font-semibold text-[var(--color-text)]">
                            {item.status}
                          </span>{' '}
                          · {VISIBILITY_LABELS[item.visibility]} ·{' '}
                          {ACCESS_MODEL_LABELS[item.accessModel]}
                          {item.listPriceMinorUnits !== null
                            ? ` (${formatListPrice(item.listPriceMinorUnits, item.currencyCode)})`
                            : ''}
                        </p>
                        <h3 className="text-sm font-semibold text-[var(--color-text)]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          Licence: {LICENCE_KIND_LABELS[item.licenceKind]} ·{' '}
                          {item.attributionText}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => populateListingForEdit(item)}
                        >
                          Edit
                        </Button>
                        {item.status !== 'published' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            isLoading={publishingListingId === item.id}
                            loadingLabel="Publishing..."
                            onClick={() => void handlePublishListing(item.id)}
                          >
                            Publish
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-success-ink)]">
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Published</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {item.visibility === 'unlisted' && item.unlistedShareToken ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-2 text-xs">
                        <KeyRound
                          className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-primary-ink)]"
                          aria-hidden="true"
                        />
                        <span className="font-medium text-[var(--color-text)]">
                          Owner-only unlisted share token:
                        </span>
                        <code className="break-all font-mono text-[var(--color-text)]">
                          {item.unlistedShareToken}
                        </code>
                        <span className="text-[var(--color-text-muted)]">
                          (Listing ID: <code className="font-mono">{item.id}</code>)
                        </span>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );

  const grantsPanel = (
    <section
      aria-labelledby="creator-grants-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div className="flex items-start gap-2.5">
        <Send
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
          aria-hidden="true"
        />
        <div>
          <h2
            id="creator-grants-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Issue Invite or Complimentary Access Grants
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Grant scoped access to an owned listing via Study Buddy&apos;s
            central entitlement engine (no Phase 14 payment execution).
          </p>
        </div>
      </div>

      <div
        role="note"
        className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]"
      >
        <strong className="text-[var(--color-text)]">
          ADR-0009 Non-Transitivity Notice:
        </strong>{' '}
        Granting access to a study plan or syllabus listing never automatically
        unlocks referenced paid tests, question banks, or private resources.
        Ownership and redistribution restrictions remain unchanged.
      </div>

      {listings.length === 0 ? (
        <div className="mt-4">
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No listings available"
            title="Create a listing before issuing access grants"
            description="Once you author a listing in the Listings tab, you can invite learners or issue complimentary access here."
            actionLabel="Go to Listings & Publishing"
            onAction={() => setActiveTab('listings')}
            secondaryActionLabel="Explore Community Discovery"
            secondaryActionHref="/app/discover"
          />
        </div>
      ) : (
        <>
          {grantError ? (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-danger)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text)]"
            >
              <div className="flex items-center gap-2">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
                  aria-hidden="true"
                />
                <span>{grantError}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    void handleIssueGrant({
                      preventDefault: () => {},
                    } as FormEvent<HTMLFormElement>)
                  }
                >
                  Retry
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Dismiss grant error"
                  onClick={() => setGrantError(null)}
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dismiss</span>
                </Button>
              </div>
            </div>
          ) : null}

          {lastGrantReceipt ? (
            <div
              role="status"
              className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs font-medium text-[var(--color-success-ink)]"
            >
              {lastGrantReceipt}
            </div>
          ) : null}

          <form
            onSubmit={(event) => void handleIssueGrant(event)}
            className="mt-4 grid gap-4 sm:grid-cols-2"
            noValidate
          >
            <Select
              label="Owned listing"
              name="grantListingId"
              options={listingSelectOptions}
              value={grantListingId}
              onChange={(event) => setGrantListingId(event.target.value)}
            />
            <Select
              label="Grant mode"
              name="grantMode"
              options={GRANT_MODE_OPTIONS}
              value={grantMode}
              onChange={(event) =>
                setGrantMode(
                  event.target.value as
                    | 'creator_invite'
                    | 'creator_complimentary',
                )
              }
            />
            <Input
              label="Target learner account ID"
              name="grantTargetUserId"
              placeholder="e.g. user-learner-42"
              value={targetUserIdInput}
              onChange={(event) => setTargetUserIdInput(event.target.value)}
            />
            <Input
              label="Optional expiration (ISO-8601 UTC)"
              name="grantExpiresAt"
              placeholder="e.g. 2027-06-30T23:59:59.000Z"
              value={expiresAtInput}
              onChange={(event) => setExpiresAtInput(event.target.value)}
            />
            <div className="sm:col-span-2">
              <Button
                type="submit"
                variant="primary"
                isLoading={isIssuingGrant}
                loadingLabel="Issuing grant..."
              >
                Issue Scoped Access Grant
              </Button>
            </div>
          </form>
        </>
      )}
    </section>
  );

  const analyticsPanel = (
    <section
      aria-labelledby="creator-analytics-heading"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
    >
      <div className="flex items-start gap-2.5">
        <BarChart3
          className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
          aria-hidden="true"
        />
        <div>
          <h2
            id="creator-analytics-heading"
            className="text-base font-semibold text-[var(--color-text)]"
          >
            Owner-Only Creator Analytics (Zero Learner PII)
          </h2>
          <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
            Aggregated counts across your owned listings only. Private learner
            emails, notes, and personal goals are never exposed.
          </p>
        </div>
      </div>

      {!analytics ? (
        <div className="mt-4">
          <StateSurface
            compact
            variant="empty"
            badgeLabel="No creator profile"
            title="Creator analytics will appear once your profile is active"
            description="Create your profile and publish a listing to track aggregated views, previews, active grants, and verified ratings."
            actionLabel="Go to Creator Profile"
            onAction={() => setActiveTab('profile')}
            secondaryActionLabel="Explore Community Discovery"
            secondaryActionHref="/app/discover"
          />
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Total listings
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)] tabular-nums">
                {analytics.totalListings}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Published
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)] tabular-nums">
                {analytics.publishedListings}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Total views
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)] tabular-nums">
                {analytics.totalViews}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Previews
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)] tabular-nums">
                {analytics.totalPreviews}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Active grants
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)] tabular-nums">
                {analytics.totalActiveGrants}
              </dd>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3">
              <dt className="text-xs text-[var(--color-text-muted)]">
                Avg rating ({analytics.totalReviews})
              </dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-text)] tabular-nums">
                {analytics.averageRatingAcrossListings !== null
                  ? analytics.averageRatingAcrossListings.toFixed(2)
                  : '—'}
              </dd>
            </div>
          </dl>

          {analytics.listings.length === 0 ? (
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No listings yet"
              title="Per-listing metrics will populate once you add listings"
              description="Author your first listing in the Listings tab to track aggregated performance."
              actionLabel="Go to Listings & Publishing"
              onAction={() => setActiveTab('listings')}
              secondaryActionLabel="Explore Community Discovery"
              secondaryActionHref="/app/discover"
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]">
                    <th className="px-3 py-2.5 font-medium">Listing</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">Visibility</th>
                    <th className="px-3 py-2.5 text-right font-medium">Views</th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Previews
                    </th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Grants
                    </th>
                    <th className="px-3 py-2.5 text-right font-medium">
                      Rating
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-divider)]">
                  {analytics.listings.map((row) => (
                    <tr key={row.listingId}>
                      <td className="px-3 py-2.5 font-medium text-[var(--color-text)]">
                        {row.title}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--color-text-muted)]">
                        {row.status}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--color-text-muted)]">
                        {VISIBILITY_LABELS[row.visibility]}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--color-text)]">
                        {row.viewCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--color-text)]">
                        {row.previewCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--color-text)]">
                        {row.grantCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[var(--color-text)]">
                        {row.averageRating !== null
                          ? `${row.averageRating.toFixed(2)} (${row.reviewCount})`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );

  const tabItems: readonly TabItem[] = [
    {
      id: 'listings',
      label: 'Listings & Publishing',
      content: listingsPanel,
    },
    {
      id: 'profile',
      label: 'Creator Profile',
      content: profilePanel,
    },
    {
      id: 'grants',
      label: 'Access Grants',
      content: grantsPanel,
    },
    {
      id: 'analytics',
      label: 'Owner Analytics',
      content: analyticsPanel,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {workspaceError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-danger)] bg-[var(--color-surface)] p-4"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-danger-ink)]"
              aria-hidden="true"
            />
            <p className="text-sm text-[var(--color-text)]">{workspaceError}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void refreshCreatorWorkspace()}
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Dismiss workspace error"
              onClick={() => setWorkspaceError(null)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      <section
        aria-labelledby="creator-workspace-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <p className="text-xs font-medium text-[var(--color-brand-primary-ink)]">
              Marketplace Creator Workspace
            </p>
            <h1
              id="creator-workspace-heading"
              className="text-2xl font-semibold tracking-tight text-[var(--color-text)]"
            >
              {profile ? `${profile.displayName} (@${profile.handle})` : 'Creator Workspace'}
            </h1>
            <p className="max-w-3xl text-sm text-[var(--color-text-muted)]">
              Publish study plans, tests, question banks, and resources with
              clear ownership and licensing, issue scoped invite or complimentary
              grants, and track aggregated metrics without exposing learner PII.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              isLoading={isRefreshing}
              loadingLabel="Refreshing..."
              onClick={() => void refreshCreatorWorkspace()}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <Link
              href="/app/discover"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Community Discovery</span>
            </Link>
          </div>
        </div>
      </section>

      <Tabs
        ariaLabel="Creator workspace sections"
        items={tabItems}
        value={activeTab}
        onValueChange={setActiveTab}
      />

      <Collapsible
        title="Creator Ownership, Privacy & Monetisation Boundaries"
        description="Core Phase 13 invariants protecting creators and learners."
      >
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-5 text-[var(--color-text-muted)]">
          <li>
            Unlisted share tokens are displayed strictly inside the owner&apos;s
            Creator Workspace and omitted from all public discovery and preview
            responses.
          </li>
          <li>
            Pricing fields store display metadata only in Phase 13; payment
            checkout, coupons, and payouts are delivered in Phase 14.
          </li>
          <li>
            Your creator role runs concurrently on your Universal Account without
            merging or exposing your personal learner records.
          </li>
        </ul>
      </Collapsible>
    </div>
  );
}
