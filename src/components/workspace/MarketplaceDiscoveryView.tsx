'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  X,
} from 'lucide-react';
import { StateSurface } from '@/components/feedback/StateSurface';
import {
  Button,
  Collapsible,
  Drawer,
  Input,
  Select,
  Textarea,
  useToast,
  type SelectOption,
} from '@/components/ui';
import {
  ActionDrawerForm,
  WorkspacePageHeader,
} from '@/components/workspace/WorkspaceChrome';
import { cn } from '@/lib/cn';
import {
  ACCESS_MODEL_LABELS,
  CONTENT_TYPE_LABELS,
  ELIGIBILITY_SOURCE_LABELS,
  LICENCE_KIND_LABELS,
  VERIFICATION_LABELS,
  VISIBILITY_LABELS,
  formatListPrice,
  type MarketplaceDiscoveryCardClient,
  type MarketplaceReviewClient,
} from './marketplaceClientTypes';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface MarketplaceDiscoveryViewProps {
  readonly userId: string;
  readonly initialListings: readonly MarketplaceDiscoveryCardClient[];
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
  { value: '', label: 'All content types' },
  { value: 'test', label: 'Test' },
  { value: 'test_series', label: 'Test Series' },
  { value: 'study_plan', label: 'Study Plan' },
  { value: 'syllabus', label: 'Syllabus' },
  { value: 'question_bank', label: 'Question Bank' },
  { value: 'resource', label: 'Resource' },
  { value: 'revision_package', label: 'Revision Package' },
  { value: 'course', label: 'Course' },
];

const ACCESS_MODEL_OPTIONS: readonly SelectOption[] = [
  { value: '', label: 'All access models' },
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid (Display Only)' },
  { value: 'subscription', label: 'Subscription' },
  { value: 'institution_included', label: 'Institution Included' },
];

const RATING_OPTIONS: readonly SelectOption[] = [
  { value: '5', label: '5 — Excellent' },
  { value: '4', label: '4 — Very helpful' },
  { value: '3', label: '3 — Good' },
  { value: '2', label: '2 — Needs work' },
  { value: '1', label: '1 — Poor' },
];

export function MarketplaceDiscoveryView({
  userId,
  initialListings,
  initialPersistenceAvailable = true,
  initialError = null,
}: MarketplaceDiscoveryViewProps) {
  const { pushToast } = useToast();

  const [listings, setListings] = useState<readonly MarketplaceDiscoveryCardClient[]>(
    initialListings,
  );
  const [isPreviewDrawerOpen, setIsPreviewDrawerOpen] = useState(false);
  const [isUnlistedDrawerOpen, setIsUnlistedDrawerOpen] = useState(false);

  // Filter state
  const [queryText, setQueryText] = useState('');
  const [contentTypeFilter, setContentTypeFilter] = useState('');
  const [accessModelFilter, setAccessModelFilter] = useState('');
  const [subjectTagFilter, setSubjectTagFilter] = useState('');
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(initialError);

  // Unlisted share link preview state
  const [unlistedListingId, setUnlistedListingId] = useState('');
  const [unlistedShareToken, setUnlistedShareToken] = useState('');
  const [isLoadingUnlisted, setIsLoadingUnlisted] = useState(false);
  const [unlistedError, setUnlistedError] = useState<string | null>(null);

  // Active preview + reviews state
  const [selectedPreview, setSelectedPreview] =
    useState<MarketplaceDiscoveryCardClient | null>(initialListings[0] ?? null);
  const [activeShareToken, setActiveShareToken] = useState<string | undefined>(
    undefined,
  );
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<readonly MarketplaceReviewClient[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);

  // Access enrolment state
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [enrolError, setEnrolError] = useState<string | null>(null);

  // Review draft state (preserved across inline errors)
  const [reviewRating, setReviewRating] = useState('5');
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const hasActiveFilters =
    queryText.trim().length > 0 ||
    contentTypeFilter.length > 0 ||
    accessModelFilter.length > 0 ||
    subjectTagFilter.trim().length > 0;

  async function fetchDiscoveryCatalog(overrideFilters?: {
    query?: string;
    contentType?: string;
    accessModel?: string;
    subjectTag?: string;
  }) {
    setIsLoadingCatalog(true);
    setCatalogError(null);
    try {
      const q = (overrideFilters?.query ?? queryText).trim();
      const ct = overrideFilters?.contentType ?? contentTypeFilter;
      const am = overrideFilters?.accessModel ?? accessModelFilter;
      const st = (overrideFilters?.subjectTag ?? subjectTagFilter).trim();

      const params = new URLSearchParams();
      if (q) params.set('query', q);
      if (ct) params.set('contentType', ct);
      if (am) params.set('accessModel', am);
      if (st) params.set('subjectTag', st);

      const url = params.toString()
        ? `/api/workspace/marketplace/discover?${params.toString()}`
        : '/api/workspace/marketplace/discover';

      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => ({}))) as {
        listings?: MarketplaceDiscoveryCardClient[];
      } & ApiErrorPayload;

      if (!response.ok || !Array.isArray(payload.listings)) {
        throw new Error(
          payload.error?.message ?? 'Unable to load community discovery listings.',
        );
      }

      setListings(payload.listings);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to load community discovery listings.';
      setCatalogError(message);
    } finally {
      setIsLoadingCatalog(false);
    }
  }

  async function handleFilterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await fetchDiscoveryCatalog();
  }

  async function handleResetFilters() {
    setQueryText('');
    setContentTypeFilter('');
    setAccessModelFilter('');
    setSubjectTagFilter('');
    await fetchDiscoveryCatalog({
      query: '',
      contentType: '',
      accessModel: '',
      subjectTag: '',
    });
  }

  async function loadListingReviews(listingId: string, shareToken?: string) {
    setIsLoadingReviews(true);
    try {
      const params = new URLSearchParams({ listingId });
      if (shareToken) {
        params.set('shareToken', shareToken);
      }
      const response = await fetch(
        `/api/workspace/marketplace/reviews?${params.toString()}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        reviews?: MarketplaceReviewClient[];
      } & ApiErrorPayload;

      if (!response.ok || !Array.isArray(payload.reviews)) {
        throw new Error(
          payload.error?.message ?? 'Unable to load reviews for this listing.',
        );
      }
      setReviews(payload.reviews);
    } catch (error) {
      setReviews([]);
      setPreviewError(
        error instanceof Error
          ? error.message
          : 'Unable to load reviews for this listing.',
      );
    } finally {
      setIsLoadingReviews(false);
    }
  }

  async function openListingPreview(listingId: string, shareToken?: string) {
    setIsLoadingPreview(true);
    setPreviewError(null);
    setEnrolError(null);
    setReviewError(null);
    try {
      const params = new URLSearchParams({ listingId });
      if (shareToken) {
        params.set('shareToken', shareToken);
      }
      const response = await fetch(
        `/api/workspace/marketplace/discover?${params.toString()}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        preview?: MarketplaceDiscoveryCardClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.preview) {
        throw new Error(
          payload.error?.message ??
            'Listing preview is unavailable or requires a valid share token.',
        );
      }

      setSelectedPreview(payload.preview);
      setActiveShareToken(shareToken);
      setIsPreviewDrawerOpen(true);
      await loadListingReviews(payload.preview.id, shareToken);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to open listing preview.';
      setPreviewError(message);
    } finally {
      setIsLoadingPreview(false);
    }
  }

  async function handleOpenUnlistedSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedId = unlistedListingId.trim();
    const trimmedToken = unlistedShareToken.trim();
    if (!trimmedId) {
      setUnlistedError('Enter a listing ID to open an unlisted preview.');
      return;
    }

    setIsLoadingUnlisted(true);
    setUnlistedError(null);
    try {
      const params = new URLSearchParams({ listingId: trimmedId });
      if (trimmedToken) {
        params.set('shareToken', trimmedToken);
      }
      const response = await fetch(
        `/api/workspace/marketplace/discover?${params.toString()}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        preview?: MarketplaceDiscoveryCardClient;
      } & ApiErrorPayload;

      if (!response.ok || !payload.preview) {
        throw new Error(
          payload.error?.message ??
            'Unlisted listing not found or share token did not match.',
        );
      }

      setSelectedPreview(payload.preview);
      setActiveShareToken(trimmedToken || undefined);
      setPreviewError(null);
      setEnrolError(null);
      setReviewError(null);
      setIsUnlistedDrawerOpen(false);
      setIsPreviewDrawerOpen(true);
      await loadListingReviews(payload.preview.id, trimmedToken || undefined);
      pushToast({
        variant: 'success',
        title: 'Unlisted preview loaded',
        description: `Opened "${payload.preview.title}" via verified share link.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to verify unlisted share link.';
      setUnlistedError(message);
    } finally {
      setIsLoadingUnlisted(false);
    }
  }

  async function handleFreeEnrolment(card: MarketplaceDiscoveryCardClient) {
    if (isEnrolling) return;
    setIsEnrolling(true);
    setEnrolError(null);
    try {
      const response = await fetch('/api/workspace/marketplace/access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          listingId: card.id,
          grantMode: 'self_enrol_free',
          ...(activeShareToken ? { shareToken: activeShareToken } : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        listing?: MarketplaceDiscoveryCardClient;
        alreadyGranted?: boolean;
      } & ApiErrorPayload;

      if (!response.ok || !payload.listing) {
        throw new Error(
          payload.error?.message ?? 'Unable to complete free enrolment.',
        );
      }

      const updatedCard = payload.listing;
      setSelectedPreview(updatedCard);
      setListings((prev) =>
        prev.map((item) => (item.id === updatedCard.id ? updatedCard : item)),
      );
      pushToast({
        variant: 'success',
        title: payload.alreadyGranted
          ? 'Access already active'
          : 'Free access granted',
        description:
          'Scoped entitlement issued. Ownership and redistribution rights remain with the creator.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to complete free enrolment.';
      setEnrolError(message);
    } finally {
      setIsEnrolling(false);
    }
  }

  async function handleReviewSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPreview || isSubmittingReview) return;

    const trimmedTitle = reviewTitle.trim();
    const trimmedBody = reviewBody.trim();
    const numericRating = Number.parseInt(reviewRating, 10);

    if (!trimmedTitle || !trimmedBody) {
      setReviewError('Enter both a review title and review summary before submitting.');
      return;
    }

    setIsSubmittingReview(true);
    setReviewError(null);
    try {
      const response = await fetch('/api/workspace/marketplace/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          listingId: selectedPreview.id,
          rating: numericRating,
          title: trimmedTitle,
          body: trimmedBody,
          ...(activeShareToken ? { shareToken: activeShareToken } : {}),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        review?: MarketplaceReviewClient;
        listing?: Partial<MarketplaceDiscoveryCardClient>;
      } & ApiErrorPayload;

      if (!response.ok || !payload.review) {
        throw new Error(
          payload.error?.message ??
            'Unable to submit review. Verify you hold an eligible grant, completed attempt, or adopted plan.',
        );
      }

      const savedReview = payload.review;
      setReviews((prev) => {
        const filtered = prev.filter((item) => item.id !== savedReview.id);
        return [savedReview, ...filtered];
      });

      if (payload.listing) {
        const nextAverage =
          payload.listing.averageRating ?? selectedPreview.averageRating;
        const nextCount =
          payload.listing.reviewCount ?? selectedPreview.reviewCount;
        setSelectedPreview((prev) =>
          prev
            ? {
                ...prev,
                averageRating: nextAverage,
                reviewCount: nextCount,
              }
            : prev,
        );
        setListings((prev) =>
          prev.map((item) =>
            item.id === selectedPreview.id
              ? {
                  ...item,
                  averageRating: nextAverage,
                  reviewCount: nextCount,
                }
              : item,
          ),
        );
      }

      setReviewTitle('');
      setReviewBody('');
      pushToast({
        variant: 'success',
        title: 'Verified review saved',
        description: `Recorded with eligibility: ${ELIGIBILITY_SOURCE_LABELS[savedReview.eligibilitySource]}.`,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to submit review.';
      setReviewError(message);
    } finally {
      setIsSubmittingReview(false);
    }
  }

  if (!initialPersistenceAvailable) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <StateSurface
          variant="empty"
          badgeLabel="Persistence setup needed"
          title="Marketplace discovery persistence is not configured"
          description="Configure Firebase Admin credentials and Firestore to browse published community listings, preview unlisted share links, and record eligible reviews."
          actionLabel="Open Creator Workspace"
          actionHref="/app/creator"
          secondaryActionLabel="Back to Learner Overview"
          secondaryActionHref="/app"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <WorkspacePageHeader
        groupLabel="Marketplace & Creator"
        title="Discover Community Study Content"
        subtitle="Explore published tests, study plans, syllabi, question banks, and revision packages. Discoverability is strictly separated from access entitlements and monetisation."
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsUnlistedDrawerOpen(true)}
            >
              <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Open Share Link</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              isLoading={isLoadingCatalog}
              loadingLabel="Refreshing..."
              onClick={() => void fetchDiscoveryCatalog()}
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Refresh</span>
            </Button>
            <Link
              href="/app/creator"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
            >
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Creator Workspace</span>
            </Link>
          </>
        }
      />

      {/* Compact Discovery Filter Strip */}
      <section
        aria-labelledby="discover-filters-heading"
        className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)] sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="discover-filters-heading"
              className="text-sm font-semibold text-[var(--color-text)]"
            >
              Filter Public Community Catalog
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Only published public listings appear here. Unlisted, private, and
              invite-only resources remain isolated.
            </p>
          </div>
          {hasActiveFilters ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void handleResetFilters()}
            >
              Reset filters
            </Button>
          ) : null}
        </div>

        <form
          onSubmit={(event) => void handleFilterSubmit(event)}
          className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
        >
          <Input
            label="Search catalog"
            name="discoverQuery"
            placeholder="Title, topic, or creator..."
            value={queryText}
            onChange={(event) => setQueryText(event.target.value)}
          />
          <Select
            label="Content type"
            name="discoverContentType"
            options={CONTENT_TYPE_OPTIONS}
            value={contentTypeFilter}
            onChange={(event) => setContentTypeFilter(event.target.value)}
          />
          <Select
            label="Access model"
            name="discoverAccessModel"
            options={ACCESS_MODEL_OPTIONS}
            value={accessModelFilter}
            onChange={(event) => setAccessModelFilter(event.target.value)}
          />
          <Input
            label="Subject tag"
            name="discoverSubjectTag"
            placeholder="e.g. Physics"
            value={subjectTagFilter}
            onChange={(event) => setSubjectTagFilter(event.target.value)}
          />
          <Button
            type="submit"
            variant="primary"
            isLoading={isLoadingCatalog}
            loadingLabel="Filtering..."
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Apply filters</span>
          </Button>
        </form>
      </section>

      {catalogError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-[var(--color-danger-ink)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <p className="text-sm">{catalogError}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void fetchDiscoveryCatalog()}
            >
              Retry
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Dismiss catalog error"
              onClick={() => setCatalogError(null)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Dismiss</span>
            </Button>
          </div>
        </div>
      ) : null}

      {/* Commercial Storefront Card Grid */}
      {listings.length === 0 ? (
        <StateSurface
          variant="empty"
          badgeLabel={hasActiveFilters ? 'No matching listings' : 'Catalog empty'}
          title={
            hasActiveFilters
              ? 'No public listings matched your current filters'
              : 'No published public listings are available yet'
          }
          description={
            hasActiveFilters
              ? 'Reset your filters to view all published public listings, or open a direct unlisted share link.'
              : 'Create a creator profile and publish your first public study plan, test, or question bank in the Creator Workspace.'
          }
          actionLabel={
            hasActiveFilters ? 'Reset filters' : 'Open Creator Workspace'
          }
          onAction={
            hasActiveFilters ? () => void handleResetFilters() : undefined
          }
          actionHref={hasActiveFilters ? undefined : '/app/creator'}
          secondaryActionLabel={
            hasActiveFilters
              ? 'Open Creator Workspace'
              : 'Back to Learner Overview'
          }
          secondaryActionHref={hasActiveFilters ? '/app/creator' : '/app'}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {listings.map((card) => {
            const isSelected = selectedPreview?.id === card.id;
            return (
              <article
                key={card.id}
                className={cn(
                  'flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] transition-colors',
                  isSelected
                    ? 'border-[var(--color-brand-primary)]'
                    : 'border-[var(--color-border)]',
                )}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 font-semibold text-[var(--color-brand-primary-ink)]">
                      {CONTENT_TYPE_LABELS[card.contentType]}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--color-text)] tabular-nums">
                      <Star
                        className="h-3.5 w-3.5 text-[var(--color-warning-ink)]"
                        aria-hidden="true"
                      />
                      <span>
                        {card.averageRating !== null
                          ? `${card.averageRating.toFixed(1)} (${card.reviewCount})`
                          : 'Unrated'}
                      </span>
                    </span>
                  </div>

                  <div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {card.subjectTag} · {card.examOrGoalTag}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-[var(--color-text)]">
                      {card.title}
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-[var(--color-text-muted)]">
                      <span>By</span>
                      <span className="font-medium text-[var(--color-text)]">
                        {card.creator.displayName}
                      </span>
                      <span>(@{card.creator.handle})</span>
                      <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-1.5 py-0.5 text-[11px]">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {VERIFICATION_LABELS[card.creator.verificationStatus]}
                        </span>
                      </span>
                    </p>
                  </div>

                  <p className="line-clamp-3 text-sm leading-6 text-[var(--color-text-muted)]">
                    {card.summary}
                  </p>

                  {/* Distinct Non-Colour Visibility vs Access Model Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--color-divider)] pt-3 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-medium text-[var(--color-text)]">
                      <Eye className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{VISIBILITY_LABELS[card.visibility]}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-secondary-subtle)] px-2 py-0.5 font-semibold text-[var(--color-brand-secondary-ink)] tabular-nums">
                      <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        {ACCESS_MODEL_LABELS[card.accessModel]}
                        {card.accessModel === 'paid' &&
                        card.listPriceMinorUnits !== null
                          ? ` (${formatListPrice(card.listPriceMinorUnits, card.currencyCode)})`
                          : ''}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 font-semibold',
                        card.entitlementAllowed
                          ? 'bg-[var(--color-success-subtle)] text-[var(--color-success-ink)]'
                          : 'border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)]',
                      )}
                    >
                      {card.entitlementAllowed ? (
                        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {card.entitlementAllowed
                          ? 'Access Granted'
                          : 'Entitlement Required'}
                      </span>
                    </span>
                  </div>

                  {card.accessModel !== 'free' && !card.entitlementAllowed ? (
                    <p className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1.5 text-xs text-[var(--color-text-muted)]">
                      Paid / Invite-Only — Requires Creator Invite or Phase 14
                      Checkout
                    </p>
                  ) : null}

                  <p className="text-xs text-[var(--color-text-muted)]">
                    Licence: {LICENCE_KIND_LABELS[card.licenceKind]} · No
                    redistribution — creator retains ownership
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void openListingPreview(card.id)}
                  >
                    <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Inspect &amp; Reviews</span>
                  </Button>
                  {card.accessModel === 'free' && !card.entitlementAllowed ? (
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={isEnrolling}
                      loadingLabel="Enrolling..."
                      onClick={() => void handleFreeEnrolment(card)}
                    >
                      Enrol for Free
                    </Button>
                  ) : !card.entitlementAllowed ? (
                    <Link
                      href="/app/checkout"
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Unlock via Checkout</span>
                    </Link>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Collapsible
        title="Marketplace Access & Ownership Boundaries (ADR-0009)"
        description="How discovery, licensing, and entitlements interact in Phase 13."
      >
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-5 text-[var(--color-text-muted)]">
          <li>
            Visibility (<code className="font-mono">public_discoverable</code>,{' '}
            <code className="font-mono">unlisted</code>,{' '}
            <code className="font-mono">private</code>,{' '}
            <code className="font-mono">invite_only</code>) is strictly separate
            from access model and paid entitlements.
          </li>
          <li>
            Enrolling or receiving an invitation grants scoped usage rights only
            — creator ownership and redistribution restrictions remain intact.
          </li>
          <li>
            Access grants are non-transitive: adopting or unlocking a study plan
            never automatically unlocks referenced paid tests or question banks.
          </li>
        </ul>
      </Collapsible>

      {/* Progressive-Disclosure Inspect & Reviews Drawer */}
      <Drawer
        open={isPreviewDrawerOpen && selectedPreview !== null}
        onClose={() => setIsPreviewDrawerOpen(false)}
        side="right"
        bottomSheetOnMobile
        title={selectedPreview ? selectedPreview.title : 'Listing Preview'}
        description={
          selectedPreview
            ? `Candidate-Safe Preview · ${CONTENT_TYPE_LABELS[selectedPreview.contentType]} · v${selectedPreview.sourceVersionNumber}`
            : undefined
        }
        className="sm:max-w-xl"
      >
        {selectedPreview ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-divider)] pb-3">
              <p className="text-xs text-[var(--color-text-muted)]">
                Creator:{' '}
                <span className="font-medium text-[var(--color-text)]">
                  {selectedPreview.creator.displayName}
                </span>{' '}
                (@{selectedPreview.creator.handle}) ·{' '}
                {VERIFICATION_LABELS[selectedPreview.creator.verificationStatus]}
              </p>
              {selectedPreview.entitlementAllowed ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-success-ink)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Access Granted ({selectedPreview.entitlementReason})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text-muted)]">
                  <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Entitlement Required ({selectedPreview.entitlementReason})
                  </span>
                </span>
              )}
            </div>

            {previewError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{previewError}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      void openListingPreview(
                        selectedPreview.id,
                        activeShareToken,
                      )
                    }
                  >
                    Retry
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Dismiss preview error"
                    onClick={() => setPreviewError(null)}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--color-text)]">
                Preview Overview
              </h3>
              <p className="text-sm leading-6 text-[var(--color-text-muted)]">
                {selectedPreview.previewDescription}
              </p>
            </div>

            {selectedPreview.previewSampleHighlights.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Sample Highlights
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--color-text-muted)]">
                  {selectedPreview.previewSampleHighlights.map((highlight) => (
                    <li key={highlight}>{highlight}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5 text-xs">
              <p className="font-semibold text-[var(--color-text)]">
                Licence &amp; Attribution — No redistribution — creator retains
                ownership
              </p>
              <p className="mt-1 text-[var(--color-text-muted)]">
                Licence: {LICENCE_KIND_LABELS[selectedPreview.licenceKind]} ·{' '}
                Attribution: {selectedPreview.attributionText}
              </p>
              <p className="mt-1 text-[var(--color-text-muted)]">
                {selectedPreview.ownershipNotice}
              </p>
            </div>

            {enrolError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
              >
                <span>{enrolError}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEnrolError(null)}
                >
                  Dismiss
                </Button>
              </div>
            ) : null}

            {selectedPreview.accessModel === 'free' ? (
              <Button
                variant="primary"
                className="w-full"
                isLoading={isEnrolling}
                loadingLabel="Enrolling..."
                onClick={() => void handleFreeEnrolment(selectedPreview)}
              >
                Enrol for Free
              </Button>
            ) : (
              <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3 text-xs text-[var(--color-text)]">
                <p>
                  Paid / Invite-Only — Requires Creator Invite or Phase 14
                  Checkout
                </p>
                {!selectedPreview.entitlementAllowed ? (
                  <Link
                    href="/app/checkout"
                    className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--color-brand-primary-fg)]"
                  >
                    Unlock via Checkout
                  </Link>
                ) : null}
              </div>
            )}

            <div className="space-y-4 border-t border-[var(--color-divider)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--color-text)]">
                  Eligible Ratings &amp; Reviews
                </h3>
                <Button
                  size="sm"
                  variant="ghost"
                  isLoading={isLoadingReviews || isLoadingPreview}
                  loadingLabel="Loading..."
                  onClick={() =>
                    void loadListingReviews(
                      selectedPreview.id,
                      activeShareToken,
                    )
                  }
                >
                  Reload reviews
                </Button>
              </div>

              {reviews.length === 0 ? (
                <StateSurface
                  compact
                  variant="empty"
                  badgeLabel="No reviews yet"
                  title="No verified reviews on this listing yet"
                  description="Enrol or complete the linked resource to leave the first eligible review."
                />
              ) : (
                <ul className="divide-y divide-[var(--color-divider)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5">
                  {reviews.map((review) => (
                    <li key={review.id} className="space-y-1 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[var(--color-text)]">
                          {review.title}
                        </p>
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[var(--color-text)] tabular-nums">
                          <Star className="h-3 w-3" aria-hidden="true" />
                          <span>{review.rating} / 5</span>
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--color-text-muted)]">
                        Eligibility:{' '}
                        {ELIGIBILITY_SOURCE_LABELS[review.eligibilitySource]}
                      </p>
                      <p className="text-xs text-[var(--color-text)]">
                        {review.body}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <form
                onSubmit={(event) => void handleReviewSubmit(event)}
                className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4"
                noValidate
              >
                <h4 className="text-sm font-semibold text-[var(--color-text)]">
                  Submit or Update Your Eligible Review
                </h4>
                {reviewError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--color-danger)] bg-[var(--color-surface)] p-2.5 text-xs text-[var(--color-text)]"
                  >
                    <span>{reviewError}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setReviewError(null)}
                    >
                      Dismiss
                    </Button>
                  </div>
                ) : null}
                <Select
                  label="Rating (1 to 5)"
                  name="reviewRating"
                  options={RATING_OPTIONS}
                  value={reviewRating}
                  onChange={(event) => setReviewRating(event.target.value)}
                />
                <Input
                  label="Review headline"
                  name="reviewTitle"
                  maxLength={140}
                  placeholder="Summarize your learning experience"
                  value={reviewTitle}
                  onChange={(event) => setReviewTitle(event.target.value)}
                />
                <Textarea
                  label="Detailed review"
                  name="reviewBody"
                  maxLength={2000}
                  rows={3}
                  placeholder="What helped most, and who should use this resource?"
                  value={reviewBody}
                  onChange={(event) => setReviewBody(event.target.value)}
                />
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSubmittingReview}
                  loadingLabel="Submitting..."
                >
                  Submit Eligible Review
                </Button>
              </form>
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Open Unlisted Share Link ActionDrawerForm */}
      <ActionDrawerForm
        open={isUnlistedDrawerOpen}
        onClose={() => setIsUnlistedDrawerOpen(false)}
        title="Open Unlisted Share Link"
        description="Enter a listing ID and share token shared directly by a creator. Invalid tokens return a non-leaking not-found response."
        submitLabel="Open Unlisted Preview"
        isSubmitting={isLoadingUnlisted}
        onSubmit={(event) => void handleOpenUnlistedSubmit(event)}
      >
        {unlistedError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger-ink)]"
          >
            <span>{unlistedError}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setUnlistedError(null)}
            >
              Dismiss
            </Button>
          </div>
        ) : null}
        <Input
          label="Listing ID"
          name="unlistedListingId"
          placeholder="e.g. mkt-list-..."
          value={unlistedListingId}
          onChange={(event) => setUnlistedListingId(event.target.value)}
        />
        <Input
          label="Share token"
          name="unlistedShareToken"
          placeholder="sb_mkt_..."
          value={unlistedShareToken}
          onChange={(event) => setUnlistedShareToken(event.target.value)}
        />
      </ActionDrawerForm>
    </div>
  );
}
