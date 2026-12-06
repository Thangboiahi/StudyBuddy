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
  Wallet,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import {
  Button,
  Collapsible,
  Input,
  MetricStatTile,
  Select,
  Tabs,
  Textarea,
  useToast,
  type SelectOption,
  type TabItem,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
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

  // Progressive-disclosure drawers
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const [isListingDrawerOpen, setIsListingDrawerOpen] = useState(false);
  const [isGrantDrawerOpen, setIsGrantDrawerOpen] = useState(false);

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
      setIsProfileDrawerOpen(false);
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
      setIsListingDrawerOpen(false);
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
      setIsGrantDrawerOpen(false);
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

  const publishedCount =
    analytics?.publishedListings ??
    listings.filter((l) => l.status === 'published').length;
  const activeEnrollmentsCount = analytics?.totalActiveGrants ?? 0;
  const avgRatingDisplay =
    analytics?.averageRatingAcrossListings !== null &&
    analytics?.averageRatingAcrossListings !== undefined
      ? analytics.averageRatingAcrossListings.toFixed(2)
      : '—';
  const inviteOnlyOrDraftCount = listings.filter(
    (l) => l.visibility === 'invite_only' || l.status === 'draft',
  ).length;

  const listingsPanel = (
    <div className="space-y-6">
      {!profile ? (
        <StateSurface
          variant="empty"
          badgeLabel="Profile required"
          title="Create your creator profile before authoring listings"
          description="Set your unique creator handle and display name in your Creator Profile to unlock listing authoring and publishing."
          actionLabel="Create Creator Profile"
          onAction={() => setIsProfileDrawerOpen(true)}
          secondaryActionLabel="Explore Community Discovery"
          secondaryActionHref="/app/discover"
        />
      ) : (
        <>
          {/* Profile Summary Card */}
          <section
            aria-labelledby="creator-profile-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text)]">
                    <UserCheck
                      className="h-4 w-4 text-[var(--color-brand-primary-ink)]"
                      aria-hidden="true"
                    />
                    <span id="creator-profile-heading">
                      {profile.displayName} (@{profile.handle})
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-xs font-medium text-[var(--color-text)]">
                    <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{VERIFICATION_LABELS[profile.verificationStatus]}</span>
                  </span>
                </div>
                {profile.headline ? (
                  <p className="text-xs font-medium text-[var(--color-text-muted)]">
                    {profile.headline}
                  </p>
                ) : null}
                {profile.bio ? (
                  <p className="max-w-3xl text-xs leading-5 text-[var(--color-text-muted)]">
                    {profile.bio}
                  </p>
                ) : null}
                {profile.expertiseTags.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {profile.expertiseTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 text-[11px] text-[var(--color-text-muted)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setIsProfileDrawerOpen(true)}
              >
                Edit Profile
              </Button>
            </div>
            <p className="mt-3 flex items-center gap-1.5 border-t border-[var(--color-divider)] pt-2.5 text-xs text-[var(--color-text-muted)]">
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-secondary-ink)]"
                aria-hidden="true"
              />
              <span>
                Principle 15 Anti-Auto-Verification: new creator profiles start
                as Unverified Creator and verification badges cannot be
                self-assigned.
              </span>
            </p>
          </section>

          {lastGrantReceipt ? (
            <div
              role="status"
              className="rounded-[var(--radius-md)] border border-[var(--color-success)] bg-[var(--color-success-subtle)] p-3 text-xs font-medium text-[var(--color-success-ink)]"
            >
              {lastGrantReceipt}
            </div>
          ) : null}

          <section
            aria-labelledby="creator-listings-heading"
            className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2
                  id="creator-listings-heading"
                  className="text-base font-semibold text-[var(--color-text)]"
                >
                  Your Marketplace Listings ({listings.length})
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Creator ownership and non-redistribution (
                  <code className="font-mono">redistributionAllowed: false</code>
                  ) are enforced on every listing.
                </p>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  resetListingForm();
                  setIsListingDrawerOpen(true);
                }}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>New Listing</span>
              </Button>
            </div>

            {listings.length === 0 ? (
              <StateSurface
                compact
                variant="empty"
                badgeLabel="No listings yet"
                title="No marketplace listings created yet"
                description="Publish your first listing as public, unlisted, private, or invite-only."
                actionLabel="Publish Listing"
                onAction={() => {
                  resetListingForm();
                  setIsListingDrawerOpen(true);
                }}
                secondaryActionLabel="Explore Community Discovery"
                secondaryActionHref="/app/discover"
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {listings.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 font-semibold text-[var(--color-brand-primary-ink)]">
                          {CONTENT_TYPE_LABELS[item.contentType]}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 font-semibold ${
                            item.status === 'published'
                              ? 'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]'
                              : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]'
                          }`}
                        >
                          {item.status === 'published' ? (
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : null}
                          <span className="capitalize">{item.status}</span>
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        {item.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[var(--color-text-muted)]">
                          {VISIBILITY_LABELS[item.visibility]}
                        </span>
                        <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-medium text-[var(--color-text)] tabular-nums">
                          {ACCESS_MODEL_LABELS[item.accessModel]}
                          {item.listPriceMinorUnits !== null
                            ? ` (${formatListPrice(item.listPriceMinorUnits, item.currencyCode)})`
                            : ''}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--color-text-muted)]">
                        Licence: {LICENCE_KIND_LABELS[item.licenceKind]} ·{' '}
                        {item.attributionText}
                      </p>

                      {item.visibility === 'unlisted' &&
                      item.unlistedShareToken ? (
                        <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs">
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
                            (Listing ID:{' '}
                            <code className="font-mono">{item.id}</code>)
                          </span>
                        </div>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--color-divider)] pt-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          populateListingForEdit(item);
                          setIsListingDrawerOpen(true);
                        }}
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
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );

  const analyticsPanel = (
    <section
      aria-labelledby="creator-analytics-heading"
      className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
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
            actionLabel="Create Creator Profile"
            onAction={() => setIsProfileDrawerOpen(true)}
            secondaryActionLabel="Explore Community Discovery"
            secondaryActionHref="/app/discover"
          />
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {analytics.listings.length === 0 ? (
            <StateSurface
              compact
              variant="empty"
              badgeLabel="No listings yet"
              title="Per-listing metrics will populate once you add listings"
              description="Author your first listing to track aggregated performance."
              actionLabel="Publish Listing"
              onAction={() => {
                resetListingForm();
                setIsListingDrawerOpen(true);
              }}
              secondaryActionLabel="Explore Community Discovery"
              secondaryActionHref="/app/discover"
            />
          ) : (
            <>
              <ul className="space-y-2.5 sm:hidden">
                {analytics.listings.map((row) => (
                  <li
                    key={`mob-${row.listingId}`}
                    className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs"
                  >
                    <p className="font-semibold text-[var(--color-text)]">
                      {row.title}
                    </p>
                    <p className="mt-1 text-[var(--color-text-muted)]">
                      {row.status} · {VISIBILITY_LABELS[row.visibility]}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3 font-mono text-[var(--color-text)] tabular-nums">
                      <span>Views: {row.viewCount}</span>
                      <span>Previews: {row.previewCount}</span>
                      <span>Grants: {row.grantCount}</span>
                      <span>
                        Rating:{' '}
                        {row.averageRating !== null
                          ? `${row.averageRating.toFixed(2)} (${row.reviewCount})`
                          : '—'}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] sm:block">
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
            </>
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
      id: 'analytics',
      label: 'Owner Analytics (Zero PII)',
      content: analyticsPanel,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {workspaceError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <p className="text-sm">{workspaceError}</p>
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
              <span>Dismiss</span>
            </Button>
          </div>
        </div>
      ) : null}

      <WorkspacePageHeader
        groupLabel="Marketplace & Creator"
        title={
          profile
            ? `${profile.displayName} (@${profile.handle})`
            : 'Creator Workspace'
        }
        subtitle="Publish study plans, tests, question banks, and resources with clear ownership and licensing, issue scoped invite or complimentary grants, and track aggregated zero-PII metrics."
        actions={
          <>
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
            <Link
              href="/app/creator/payouts"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Payouts</span>
            </Link>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsGrantDrawerOpen(true)}
            >
              <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Send Invite</span>
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                if (!profile) {
                  setIsProfileDrawerOpen(true);
                  return;
                }
                resetListingForm();
                setIsListingDrawerOpen(true);
              }}
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Publish Listing</span>
            </Button>
          </>
        }
      />

      {/* Top Zero-PII Creator Analytics Strip */}
      <section
        aria-label="Zero-PII creator analytics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricStatTile
          label="Published Listings"
          value={publishedCount}
          caption={`of ${listings.length} total · Zero learner PII exposed`}
          icon={<WorkspaceIcon id="layers" />}
          tone="primary"
        />
        <MetricStatTile
          label="Active Enrollments"
          value={activeEnrollmentsCount}
          caption="Scoped ADR-0009 grants · Aggregate only"
          icon={<WorkspaceIcon id="shield" />}
          tone="success"
        />
        <MetricStatTile
          label="Average Rating"
          value={avgRatingDisplay}
          caption={`${analytics?.totalReviews ?? 0} verified review(s)`}
          icon={<WorkspaceIcon id="award" />}
          tone="secondary"
        />
        <MetricStatTile
          label="Pending Invites"
          value={inviteOnlyOrDraftCount}
          caption={`${analytics?.totalViews ?? 0} views · ${analytics?.totalPreviews ?? 0} previews`}
          icon={<WorkspaceIcon id="chart" />}
          tone="accent"
        />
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
            Creator analytics expose zero learner PII—only aggregate views,
            previews, active grants, and verified ratings.
          </li>
          <li>
            Your creator role runs concurrently on your Universal Account without
            merging or exposing your personal learner records.
          </li>
        </ul>
      </Collapsible>

      {/* Drawer 1: Creator Profile (Principle 15 Anti-Auto-Verification) */}
      <ActionDrawerForm
        open={isProfileDrawerOpen}
        onClose={() => setIsProfileDrawerOpen(false)}
        title="Creator Profile & Public Handle"
        description={`Universal Account (${userId}) · Verification badges cannot be self-assigned.`}
        submitLabel={profile ? 'Update Creator Profile' : 'Create Creator Profile'}
        isSubmitting={isSavingProfile}
        onSubmit={(event) => void handleSaveProfile(event)}
      >
        <div
          role="note"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text-muted)]"
        >
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-brand-secondary-ink)]"
            aria-hidden="true"
          />
          <span>
            Principle 15 Anti-Auto-Verification: new creator profiles start as{' '}
            <strong className="text-[var(--color-text)]">Unverified Creator</strong>.
          </span>
        </div>

        {profileError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            {profileError}
          </div>
        ) : null}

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
        <Textarea
          label="Creator bio"
          name="creatorBio"
          rows={3}
          placeholder="Share your teaching approach and content focus."
          value={bioInput}
          onChange={(event) => setBioInput(event.target.value)}
        />
      </ActionDrawerForm>

      {/* Drawer 2: Publish / Edit Listing */}
      <ActionDrawerForm
        open={isListingDrawerOpen}
        onClose={() => setIsListingDrawerOpen(false)}
        title={
          editingListingId
            ? 'Edit Marketplace Listing'
            : 'Create Marketplace Listing Draft'
        }
        description="Creator ownership and non-redistribution (redistributionAllowed: false) are enforced on every listing."
        submitLabel={
          editingListingId ? 'Save Listing Changes' : 'Save Listing Draft'
        }
        isSubmitting={isSavingListing}
        onSubmit={(event) => void handleSaveListing(event)}
        className="sm:max-w-xl"
      >
        {listingError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            {listingError}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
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
            placeholder="e.g. plan-calculus-101"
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
                label="List price (minor units)"
                name="listingPriceMinorUnits"
                type="number"
                min={0}
                placeholder="e.g. 1999 for 19.99"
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
            onChange={(event) => setAttributionTextInput(event.target.value)}
          />
        </div>

        <Input
          label="Tags (comma-separated)"
          name="listingTags"
          placeholder="mechanics, kinematics, practice"
          value={tagsInput}
          onChange={(event) => setTagsInput(event.target.value)}
        />
        <Textarea
          label="Catalog summary"
          name="listingSummary"
          rows={2}
          placeholder="Concise summary displayed on discovery cards."
          value={summaryInput}
          onChange={(event) => setSummaryInput(event.target.value)}
        />
        <Textarea
          label="Candidate-safe preview description"
          name="listingPreviewDescription"
          rows={3}
          placeholder="Describe structure and coverage without exposing answer keys."
          value={previewDescriptionInput}
          onChange={(event) => setPreviewDescriptionInput(event.target.value)}
        />
        <Textarea
          label="Preview sample highlights (one per line)"
          name="listingPreviewHighlights"
          rows={3}
          placeholder={'Week 1: Kinematics fundamentals\nWeek 2: Newton laws drill set'}
          value={previewHighlightsInput}
          onChange={(event) => setPreviewHighlightsInput(event.target.value)}
        />
      </ActionDrawerForm>

      {/* Drawer 3: Send Invite / Complimentary Access Grant */}
      <ActionDrawerForm
        open={isGrantDrawerOpen}
        onClose={() => setIsGrantDrawerOpen(false)}
        title="Issue Invite or Complimentary Access Grant"
        description="Grant scoped access to an owned listing via Study Buddy's central entitlement engine (ADR-0009 non-transitive)."
        submitLabel="Issue Scoped Access Grant"
        isSubmitting={isIssuingGrant}
        submitDisabled={listings.length === 0}
        onSubmit={(event) => void handleIssueGrant(event)}
      >
        {grantError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            {grantError}
          </div>
        ) : null}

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
              event.target.value as 'creator_invite' | 'creator_complimentary',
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
      </ActionDrawerForm>
    </div>
  );
}
