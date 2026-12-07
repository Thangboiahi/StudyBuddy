'use client';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  Code2,
  GraduationCap,
  LogOut,
  RotateCcw,
  ServerCog,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import {
  DEMO_UPDATED_EVENT,
  PUBLIC_DEMO_PERSONA_LIST,
  type DemoPersonaId,
  type PublicDemoPersonaMeta,
} from '@/lib/demo/personas';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';

interface DemoStatusResponse {
  readonly enabled: boolean;
  readonly activePersonaId: DemoPersonaId | null;
  readonly personas?: readonly PublicDemoPersonaMeta[];
}

function PersonaIcon({
  id,
  className,
}: {
  readonly id: DemoPersonaId;
  readonly className?: string;
}) {
  const iconClass = cn('h-4 w-4 shrink-0', className);
  switch (id) {
    case 'independent_learner':
      return <User className={iconClass} aria-hidden="true" />;
    case 'student':
      return <GraduationCap className={iconClass} aria-hidden="true" />;
    case 'teacher':
      return <BookOpen className={iconClass} aria-hidden="true" />;
    case 'institution_admin':
      return <Building2 className={iconClass} aria-hidden="true" />;
    case 'guardian_observer':
      return <Shield className={iconClass} aria-hidden="true" />;
    case 'creator':
      return <Sparkles className={iconClass} aria-hidden="true" />;
    case 'developer':
      return <Code2 className={iconClass} aria-hidden="true" />;
    case 'platform_operator':
      return <ServerCog className={iconClass} aria-hidden="true" />;
  }
}

export function DemoSignInSwitcher() {
  const { pushToast } = useToast();
  const [personas, setPersonas] = useState<readonly PublicDemoPersonaMeta[]>(
    PUBLIC_DEMO_PERSONA_LIST,
  );
  const [activePersonaId, setActivePersonaId] = useState<DemoPersonaId | null>(
    null,
  );
  const [busyPersonaId, setBusyPersonaId] = useState<DemoPersonaId | null>(
    null,
  );
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/demo/status', {
      credentials: 'include',
      cache: 'no-store',
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: DemoStatusResponse | null) => {
        if (cancelled || !data?.enabled) {
          return;
        }
        setActivePersonaId(data.activePersonaId ?? null);
        if (Array.isArray(data.personas) && data.personas.length > 0) {
          setPersonas(data.personas);
        }
      })
      .catch(() => {
        // Keep client-side fallback list cleanly without blocking sign-in
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const activePersona =
    personas.find((persona) => persona.id === activePersonaId) ?? null;

  const isAnyBusy = Boolean(busyPersonaId) || isSigningOut || isResetting;

  async function handleSelectPersona(persona: PublicDemoPersonaMeta) {
    if (isAnyBusy) {
      return;
    }

    setBusyPersonaId(persona.id);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/demo/persona', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId: persona.id }),
      });

      const payload = (await response.json().catch(() => null)) as {
        readonly redirectTo?: string;
        readonly error?:
          | string
          | {
              readonly message?: string;
            };
      } | null;

      if (!response.ok) {
        const message =
          (typeof payload?.error === 'string'
            ? payload.error
            : payload?.error?.message) ??
          `Could not sign in as ${persona.displayName} (HTTP ${response.status}).`;
        setErrorMessage(message);
        pushToast({
          variant: 'danger',
          title: 'Demo sign-in failed',
          description: message,
        });
        return;
      }

      const targetRoute = payload?.redirectTo ?? persona.defaultRoute;
      setActivePersonaId(persona.id);
      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: `Signed in as ${persona.displayName}`,
        description: `Opening ${persona.badge} workspace.`,
      });
      window.location.assign(targetRoute);
    } catch {
      const message =
        'Network error while switching demo persona. Please retry.';
      setErrorMessage(message);
      pushToast({
        variant: 'danger',
        title: 'Demo sign-in failed',
        description: message,
      });
    } finally {
      setBusyPersonaId(null);
    }
  }

  async function handleDemoSignOut() {
    if (isAnyBusy) {
      return;
    }

    setIsSigningOut(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/demo/persona', {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });

      if (!response.ok) {
        const message = `Could not clear active demo persona (HTTP ${response.status}).`;
        setErrorMessage(message);
        pushToast({
          variant: 'danger',
          title: 'Sign-out failed',
          description: message,
        });
        return;
      }

      setActivePersonaId(null);
      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: 'Signed out of Demo Mode',
        description: 'Select any persona below to start a new preview session.',
      });
    } catch {
      const message = 'Network error while signing out of Demo Mode.';
      setErrorMessage(message);
      pushToast({
        variant: 'danger',
        title: 'Sign-out failed',
        description: message,
      });
    } finally {
      setIsSigningOut(false);
    }
  }

  async function handleResetDataset() {
    if (isAnyBusy) {
      return;
    }

    setIsResetting(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/demo/reset', {
        method: 'POST',
        credentials: 'include',
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });

      if (!response.ok) {
        const message = `Could not reset demo dataset (HTTP ${response.status}).`;
        setErrorMessage(message);
        pushToast({
          variant: 'danger',
          title: 'Demo reset failed',
          description: message,
        });
        return;
      }

      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'success',
        title: 'Demo dataset restored',
        description:
          'All seeded syllabuses, study plans, assessments, and institutional records have been reset.',
      });
    } catch {
      const message = 'Network error while resetting the demo dataset.';
      setErrorMessage(message);
      pushToast({
        variant: 'danger',
        title: 'Demo reset failed',
        description: message,
      });
    } finally {
      setIsResetting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-sm font-medium text-[var(--color-text)]">
          Choose a role to explore Study Buddy immediately
        </p>
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          Each persona uses realistic seeded data with server-enforced role,
          privacy, and entitlement boundaries. Switch roles anytime from the
          workspace topbar or Command Palette.
        </p>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--color-danger)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
        >
          {errorMessage}
        </div>
      ) : null}

      {activePersona ? (
        <div className="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--color-brand-primary-ink)]">
              Active Demo Session
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-[var(--color-text)]">
              {activePersona.displayName}{' '}
              <span className="font-normal text-[var(--color-text-muted)]">
                · {activePersona.badge}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isAnyBusy}
              onClick={() => window.location.assign(activePersona.defaultRoute)}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-brand-primary)] px-4 py-2 text-xs font-semibold whitespace-nowrap text-[var(--color-brand-primary-fg)] transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <span>Continue as {activePersona.displayName}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isAnyBusy}
              onClick={handleDemoSignOut}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isSigningOut ? 'Signing out...' : 'Sign Out of Demo'}</span>
            </button>
          </div>
        </div>
      ) : null}

      <div
        role="list"
        aria-label="Interactive demo personas"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {personas.map((persona) => {
          const isCurrent = persona.id === activePersonaId;
          const isLoadingThis = busyPersonaId === persona.id;

          return (
            <article
              key={persona.id}
              role="listitem"
              className={cn(
                'flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border p-4 transition-colors motion-reduce:transition-none',
                isCurrent
                  ? 'border-[var(--color-brand-primary)] bg-[var(--color-surface-raised)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)]',
              )}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-brand-primary-ink)]">
                      <PersonaIcon id={persona.id} />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-[var(--color-text)]">
                        {persona.displayName}
                      </h2>
                      <p className="truncate text-xs font-medium text-[var(--color-text-muted)]">
                        {persona.badge}
                      </p>
                    </div>
                  </div>
                  {isCurrent ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-brand-primary-ink)]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Active</span>
                    </span>
                  ) : null}
                </div>

                <p className="text-xs leading-5 text-[var(--color-text-muted)]">
                  {persona.description}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--color-divider)] pt-3">
                <span className="truncate font-mono text-xs text-[var(--color-text-muted)]">
                  {persona.defaultRoute}
                </span>
                <button
                  type="button"
                  disabled={isAnyBusy}
                  onClick={() => handleSelectPersona(persona)}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none',
                    isCurrent
                      ? 'border border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary-ink)] hover:opacity-95'
                      : 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)] hover:opacity-95',
                  )}
                >
                  <span>
                    {isLoadingThis
                      ? 'Signing in...'
                      : `Sign in as ${persona.displayName}`}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-divider)] bg-[var(--color-surface-raised)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-[var(--color-text-muted)]">
          Demo Mode is active in this preview/local environment. In production,
          this screen renders standard Firebase authentication.
        </p>
        <button
          type="button"
          disabled={isAnyBusy}
          onClick={handleResetDataset}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-bg)] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{isResetting ? 'Resetting...' : 'Reset Demo Dataset'}</span>
        </button>
      </div>
    </div>
  );
}
