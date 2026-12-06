'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CloudUpload,
  Download,
  KeyRound,
  Palette,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { StateSurface } from '@/components/feedback/StateSurface';
import { WorkspaceIcon } from '@/components/layout/WorkspaceIcons';
import { useTheme } from '@/components/theme/ThemeProvider';
import { Button, Input, Select, useToast, type SelectOption } from '@/components/ui';
import { MetricStatTile } from '@/components/ui/DataViz';
import { WorkspacePageHeader } from '@/components/workspace/WorkspaceChrome';
import type { ThemePreferenceDocument } from '@/lib/theme';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

export interface AccountProfileView {
  readonly userId: string;
  readonly ownerUserId: string;
  readonly workspaceScope: 'personal';
  readonly schemaVersion: 1;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly displayName: string | null;
  readonly preferredLocale: string;
  readonly timezone: string;
  readonly updatedAt: string;
}

export interface AccountMembershipSummary {
  readonly institutionId: string;
  readonly membershipStatus?: string;
  readonly roles?: readonly string[];
}

export interface AccountPreferencesPanelProps {
  readonly initialProfile: AccountProfileView | null;
  readonly initialSavedTheme: ThemePreferenceDocument | null;
  readonly persistenceConfigured: boolean;
  readonly initialError?: string | null;
  readonly sessionRoles?: readonly string[];
  readonly memberships?: readonly AccountMembershipSummary[];
}

function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) {
    return 'Not recorded';
  }
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) {
    return iso;
  }
  return `${new Date(ts).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

const LOCALE_OPTIONS: readonly SelectOption[] = [
  { value: 'en', label: 'English (Universal · en)' },
  { value: 'en-IN', label: 'English — India (en-IN)' },
  { value: 'en-US', label: 'English — United States (en-US)' },
  { value: 'en-GB', label: 'English — United Kingdom (en-GB)' },
  { value: 'hi-IN', label: 'Hindi — India (hi-IN)' },
  { value: 'es', label: 'Spanish (es)' },
  { value: 'fr', label: 'French (fr)' },
];

const TIMEZONE_OPTIONS: readonly SelectOption[] = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
  { value: 'America/New_York', label: 'America/New_York (ET)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PT)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST/AEDT)' },
];

interface ApiErrorPayload {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

function buildOptionsWithCurrent(
  baseOptions: readonly SelectOption[],
  currentValue: string,
): readonly SelectOption[] {
  if (baseOptions.some((option) => option.value === currentValue)) {
    return baseOptions;
  }
  return [{ value: currentValue, label: currentValue }, ...baseOptions];
}

export function AccountPreferencesPanel({
  initialProfile,
  initialSavedTheme,
  persistenceConfigured,
  initialError,
  sessionRoles = ['independent_learner'],
  memberships = [],
}: AccountPreferencesPanelProps) {
  const { pushToast } = useToast();
  const { preference, resolvedMode, presets, replacePreference } = useTheme();

  const [profile, setProfile] = useState<AccountProfileView | null>(initialProfile);
  const [displayName, setDisplayName] = useState(
    initialProfile?.displayName ?? '',
  );
  const [preferredLocale, setPreferredLocale] = useState(
    initialProfile?.preferredLocale ?? 'en',
  );
  const [timezone, setTimezone] = useState(initialProfile?.timezone ?? 'UTC');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [savedTheme, setSavedTheme] = useState<ThemePreferenceDocument | null>(
    initialSavedTheme,
  );
  const [isSyncingTheme, setIsSyncingTheme] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [failedOperation, setFailedOperation] = useState<'profile' | 'theme' | null>(
    null,
  );

  if (!persistenceConfigured || !profile) {
    return (
      <div className="space-y-6">
        <StateSurface
          variant={initialError ? 'error' : 'empty'}
          badgeLabel={initialError ? 'Persistence error' : 'Persistence setup needed'}
          title={
            initialError
              ? 'Unable to load your personal account profile'
              : 'Firestore persistence is not configured in this environment'
          }
          description={
            initialError ??
            'Configure server Firebase Admin credentials and Firestore to sync personal profile settings and theme preferences under users/{userId}.'
          }
          actionLabel="Return to Learner Overview"
          actionHref="/app"
          secondaryActionLabel="Open Appearance Studio"
          secondaryActionHref="/theme"
        />
      </div>
    );
  }

  const localeOptions = buildOptionsWithCurrent(LOCALE_OPTIONS, preferredLocale);
  const timezoneOptions = buildOptionsWithCurrent(TIMEZONE_OPTIONS, timezone);
  const activePreset = preference.presetId
    ? presets.find((item) => item.id === preference.presetId)
    : undefined;
  const distinctRoles = Array.from(
    new Set([
      ...sessionRoles,
      ...memberships.flatMap((membership) => membership.roles ?? []),
    ]),
  );

  async function saveProfileChanges() {
    if (isSavingProfile) {
      return;
    }

    setIsSavingProfile(true);
    setActionError(null);
    setFailedOperation(null);
    try {
      const trimmedName = displayName.trim();
      const response = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({
          displayName: trimmedName.length > 0 ? trimmedName : null,
          preferredLocale,
          timezone,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        profile?: AccountProfileView;
      } & ApiErrorPayload;

      if (!response.ok || !data.profile) {
        throw new Error(
          data.error?.message ?? 'Could not save account profile changes.',
        );
      }

      setProfile(data.profile);
      setDisplayName(data.profile.displayName ?? '');
      setPreferredLocale(data.profile.preferredLocale);
      setTimezone(data.profile.timezone);

      pushToast({
        variant: 'success',
        title: 'Profile updated',
        description:
          'Saved to your personal Universal Account record (workspaceScope: personal).',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Please verify your inputs and retry.';
      setActionError(message);
      setFailedOperation('profile');
      pushToast({
        variant: 'danger',
        title: 'Profile update failed',
        description: message,
      });
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await saveProfileChanges();
  }

  async function handleSyncThemeToAccount() {
    if (isSyncingTheme) {
      return;
    }

    setIsSyncingTheme(true);
    setActionError(null);
    setFailedOperation(null);
    try {
      const response = await fetch('/api/account/preferences/theme', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ preference }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        preference?: ThemePreferenceDocument | null;
      } & ApiErrorPayload;

      if (!response.ok || !data.preference) {
        throw new Error(
          data.error?.message ?? 'Could not sync theme preference to your account.',
        );
      }

      setSavedTheme(data.preference);
      pushToast({
        variant: 'success',
        title: 'Theme synced to account',
        description:
          'Your personal three-channel theme preference is stored under your Universal Account.',
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to sync personal theme preference.';
      setActionError(message);
      setFailedOperation('theme');
      pushToast({
        variant: 'danger',
        title: 'Theme sync failed',
        description: message,
      });
    } finally {
      setIsSyncingTheme(false);
    }
  }

  function handleApplySavedTheme() {
    if (!savedTheme) {
      return;
    }
    replacePreference(savedTheme);
    pushToast({
      variant: 'info',
      title: 'Saved account theme applied',
      description: 'Updated this browser session to match your synced account theme.',
    });
  }

  return (
    <div className="space-y-6">
      <WorkspacePageHeader
        groupLabel="Universal Account"
        title="Account & Security"
        subtitle="Manage your personal Universal Account profile, cross-device three-channel theme sync, active multi-role grants, and session security controls."
        badges={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
              <UserCog className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>workspaceScope: {profile.workspaceScope}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-text)]">
              <CheckCircle2
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-success-ink)]"
                aria-hidden="true"
              />
              <span>
                {profile.emailVerified ? 'Verified identity' : 'Unverified email'}
              </span>
            </span>
          </>
        }
        actions={
          <Link
            href="/theme"
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
          >
            <Palette className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Open Theme Studio</span>
          </Link>
        }
      />

      <section
        aria-label="Universal account overview metrics"
        className="grid gap-3 sm:grid-cols-3"
      >
        <MetricStatTile
          label="Account Scope"
          value={profile.workspaceScope}
          caption={profile.email ?? 'No email linked'}
          icon={<WorkspaceIcon id="user" size={16} />}
          tone="primary"
        />
        <MetricStatTile
          label="Active Roles"
          value={distinctRoles.length}
          caption="Concurrent universal grants"
          icon={<WorkspaceIcon id="shield" size={16} />}
          tone="secondary"
        />
        <MetricStatTile
          label="Institution Links"
          value={memberships.length}
          caption="Isolated tenant memberships"
          icon={<WorkspaceIcon id="building" size={16} />}
          tone="accent"
        />
      </section>

      {actionError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger-ink)]"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="break-words">{actionError}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {failedOperation ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (failedOperation === 'profile') {
                    void saveProfileChanges();
                  } else {
                    void handleSyncThemeToAccount();
                  }
                }}
              >
                Retry
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setActionError(null);
                setFailedOperation(null);
              }}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section
            aria-labelledby="personal-profile-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
              <div className="min-w-0 space-y-1">
                <h2
                  id="personal-profile-heading"
                  className="text-lg font-semibold tracking-tight text-[var(--color-text)]"
                >
                  Personal Account &amp; Preferences
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Owned exclusively by your personal Universal Account (
                  <code className="font-mono text-[var(--color-text)]">
                    {profile.userId}
                  </code>
                  ).
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-3 py-1.5 text-xs text-[var(--color-text-muted)]">
                <p className="font-medium text-[var(--color-text)]">
                  {profile.email ?? 'No email linked'}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Input
                    label="Display name"
                    name="displayName"
                    type="text"
                    maxLength={80}
                    placeholder="Enter your preferred Study Buddy name"
                    hint="Visible on your personal workspaces. Clearing this field removes your custom display name."
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    disabled={isSavingProfile}
                  />
                </div>

                <Select
                  label="Preferred locale"
                  name="preferredLocale"
                  options={localeOptions}
                  value={preferredLocale}
                  onChange={(event) => setPreferredLocale(event.target.value)}
                  disabled={isSavingProfile}
                />

                <Select
                  label="Time zone"
                  name="timezone"
                  options={timezoneOptions}
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                  disabled={isSavingProfile}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
                <p className="text-xs text-[var(--color-text-muted)]">
                  Last saved:{' '}
                  <span className="font-mono">
                    {formatUtcTimestamp(profile.updatedAt)}
                  </span>
                </p>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSavingProfile}
                  loadingLabel="Saving profile..."
                >
                  Save personal profile
                </Button>
              </div>
            </form>
          </section>

          <section
            aria-labelledby="theme-sync-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <p className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] bg-[var(--color-brand-secondary-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-brand-secondary-ink)]">
                  <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Personal Theme Sync (ADR-0005)</span>
                </p>
                <h2
                  id="theme-sync-heading"
                  className="text-lg font-semibold tracking-tight text-[var(--color-text)]"
                >
                  Three-Channel Theme Persistence
                </h2>
                <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                  Sync your active browser theme across devices under your personal
                  account record without affecting any institution workspace.
                </p>
              </div>

              <Link
                href="/theme"
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)]"
              >
                <Palette className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Theme Studio</span>
              </Link>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                  Active Browser Theme
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[var(--color-text)]">
                  {activePreset ? activePreset.name : 'Custom 3-channel theme'} (
                  {preference.mode} · {resolvedMode})
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span
                    className="inline-block h-6 w-6 rounded-md border border-[var(--color-border)]"
                    style={{ backgroundColor: 'var(--color-brand-primary)' }}
                    title="Primary brand channel"
                  />
                  <span
                    className="inline-block h-6 w-6 rounded-md border border-[var(--color-border)]"
                    style={{ backgroundColor: 'var(--color-brand-secondary)' }}
                    title="Secondary brand channel"
                  />
                  <span
                    className="inline-block h-6 w-6 rounded-md border border-[var(--color-border)]"
                    style={{ backgroundColor: 'var(--color-brand-accent)' }}
                    title="Accent brand channel"
                  />
                  <span className="truncate font-mono text-xs text-[var(--color-text-muted)]">
                    {preference.channels.primary} · {preference.channels.secondary} ·{' '}
                    {preference.channels.accent}
                  </span>
                </div>
              </div>

              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                  Synced Account Theme
                </p>
                {savedTheme ? (
                  <>
                    <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text)]">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-[var(--color-success-ink)]"
                        aria-hidden="true"
                      />
                      <span>
                        {savedTheme.presetId ?? 'Custom'} ({savedTheme.mode})
                      </span>
                    </p>
                    <p className="mt-1 font-mono text-xs text-[var(--color-text-muted)]">
                      Updated {formatUtcTimestamp(savedTheme.updatedAt)}
                    </p>
                  </>
                ) : (
                  <p className="mt-1.5 text-xs leading-5 text-[var(--color-text-muted)]">
                    No server theme synced yet. Save your active browser theme to store
                    a copy under your Universal Account.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Button
                type="button"
                variant="primary"
                isLoading={isSyncingTheme}
                loadingLabel="Syncing theme..."
                onClick={handleSyncThemeToAccount}
              >
                <CloudUpload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sync active theme to account</span>
              </Button>

              {savedTheme ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isSyncingTheme}
                  onClick={handleApplySavedTheme}
                >
                  <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Apply synced account theme</span>
                </Button>
              ) : null}
            </div>
          </section>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <section
            aria-labelledby="account-ownership-heading"
            className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <ShieldCheck
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-brand-primary-ink)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1.5">
              <h2
                id="account-ownership-heading"
                className="text-sm font-semibold text-[var(--color-text)]"
              >
                Independent Ownership Guarantee
              </h2>
              <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                Your Universal Account record (
                <code className="font-mono text-[var(--color-text)]">
                  ownerUserId: {profile.ownerUserId}
                </code>
                ) works without any school or institution membership. Joining or
                leaving an institution never modifies or deletes your personal
                profile or saved preferences.
              </p>
            </div>
          </section>

          <section
            aria-labelledby="active-roles-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex items-center gap-2">
              <Building2
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <h2
                id="active-roles-heading"
                className="text-sm font-semibold text-[var(--color-text)]"
              >
                Active Roles &amp; Concurrent Grants
              </h2>
            </div>
            <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
              Hold multiple roles on one Universal Account without splitting logins or
              exposing private notes to institutions.
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {distinctRoles.map((role) => (
                <span
                  key={role}
                  className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-0.5 font-mono text-xs font-medium text-[var(--color-text)]"
                >
                  {role}
                </span>
              ))}
            </div>
            {memberships.length > 0 ? (
              <ul className="mt-3 space-y-2 border-t border-[var(--color-border)] pt-3">
                {memberships.map((membership) => (
                  <li
                    key={membership.institutionId}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-mono text-[var(--color-text)]">
                      {membership.institutionId}
                    </span>
                    <span className="text-[var(--color-text-muted)]">
                      {membership.roles?.join(', ') ??
                        membership.membershipStatus ??
                        'active'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-text-muted)]">
                No institutional tenant links active.
              </p>
            )}
          </section>

          <section
            aria-labelledby="session-security-heading"
            className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]"
          >
            <div className="flex items-center gap-2">
              <KeyRound
                className="h-4 w-4 shrink-0 text-[var(--color-brand-primary-ink)]"
                aria-hidden="true"
              />
              <h2
                id="session-security-heading"
                className="text-sm font-semibold text-[var(--color-text)]"
              >
                Session Security
              </h2>
            </div>
            <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
              End your active browser session or revoke refresh tokens across all
              signed-in devices.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <SignOutButton label="Sign out current session" variant="secondary" />
              <SignOutButton
                revokeAllDevices
                label="Revoke all devices"
                variant="danger"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
