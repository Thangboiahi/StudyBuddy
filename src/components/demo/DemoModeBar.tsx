'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronUp,
  LogOut,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { isPublicDemoModeEnabled } from '@/lib/env/public';

const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
const CSRF_HEADER_VALUE = '1';
export const DEMO_UPDATED_EVENT = 'studybuddy:demo-updated';

interface PublicDemoPersonaClient {
  readonly id: string;
  readonly displayName: string;
  readonly badge: string;
  readonly description: string;
  readonly defaultRoute: string;
}

interface DemoStatusResponse {
  readonly enabled: boolean;
  readonly activePersonaId: string | null;
  readonly personas: PublicDemoPersonaClient[];
}

export function DemoModeBar() {
  const isPublicFlagEnabled = isPublicDemoModeEnabled();

  const router = useRouter();
  const { pushToast } = useToast();
  const barRef = useRef<HTMLElement | null>(null);

  const [status, setStatus] = useState<DemoStatusResponse | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!isPublicFlagEnabled) {
      return;
    }
    try {
      const response = await fetch('/api/demo/status', {
        cache: 'no-store',
      });
      if (!response.ok) {
        setStatus(null);
        return;
      }
      const data = (await response.json()) as DemoStatusResponse;
      setStatus(data.enabled ? data : null);
    } catch {
      setStatus(null);
    }
  }, [isPublicFlagEnabled]);

  useEffect(() => {
    if (!isPublicFlagEnabled) {
      return;
    }
    let cancelled = false;
    fetch('/api/demo/status', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: DemoStatusResponse | null) => {
        if (!cancelled) {
          setStatus(data?.enabled ? data : null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus(null);
        }
      });

    const handleUpdated = () => {
      void refreshStatus();
    };
    window.addEventListener(DEMO_UPDATED_EVENT, handleUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(DEMO_UPDATED_EVENT, handleUpdated);
    };
  }, [isPublicFlagEnabled, refreshStatus]);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }

    const root = document.documentElement;
    const node = barRef.current;

    if (!isPublicFlagEnabled || !status?.enabled || !node) {
      root.style.setProperty('--sb-demo-bar-height', '0px');
      return;
    }

    const syncHeight = () => {
      const measured = Math.ceil(node.getBoundingClientRect().height);
      root.style.setProperty('--sb-demo-bar-height', `${measured}px`);
    };

    syncHeight();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncHeight);
      observer.observe(node);
    }

    window.addEventListener('resize', syncHeight);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncHeight);
      root.style.setProperty('--sb-demo-bar-height', '0px');
    };
  }, [isPublicFlagEnabled, status?.enabled, mobileExpanded]);

  if (!isPublicFlagEnabled || !status?.enabled) {
    return null;
  }

  const activePersona =
    status.personas.find((item) => item.id === status.activePersonaId) ?? null;

  async function handleSelectPersona(personaId: string) {
    if (busyAction !== null) {
      return;
    }
    setBusyAction(personaId);
    try {
      const response = await fetch('/api/demo/persona', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
        body: JSON.stringify({ personaId }),
      });

      if (!response.ok) {
        throw new Error('Failed to switch demo persona.');
      }

      const data = (await response.json()) as {
        readonly persona: PublicDemoPersonaClient;
        readonly redirectTo: string;
      };

      setStatus((prev) =>
        prev ? { ...prev, activePersonaId: data.persona.id } : prev,
      );
      setMobileExpanded(false);
      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: `Switched to ${data.persona.displayName}`,
        description: data.persona.badge,
      });
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Persona switch failed',
        description: 'Could not switch demo persona. Please retry.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleResetData() {
    if (busyAction !== null) {
      return;
    }
    setBusyAction('reset');
    try {
      const response = await fetch('/api/demo/reset', {
        method: 'POST',
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });
      if (!response.ok) {
        throw new Error('Failed to reset demo data.');
      }
      pushToast({
        variant: 'success',
        title: 'Demo data reset',
        description: 'All sandbox repositories restored to clean baseline.',
      });
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Reset failed',
        description: 'Unable to reset sandbox data right now.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleExitDemo() {
    if (busyAction !== null) {
      return;
    }
    setBusyAction('exit');
    try {
      const response = await fetch('/api/demo/persona', {
        method: 'DELETE',
        headers: {
          [CSRF_HEADER_NAME]: CSRF_HEADER_VALUE,
        },
      });
      if (!response.ok) {
        throw new Error('Failed to exit demo.');
      }
      setStatus((prev) => (prev ? { ...prev, activePersonaId: null } : prev));
      setMobileExpanded(false);
      window.dispatchEvent(new Event(DEMO_UPDATED_EVENT));
      pushToast({
        variant: 'info',
        title: 'Exited demo session',
        description: 'Demo persona cookie cleared.',
      });
      router.push('/');
      router.refresh();
    } catch {
      pushToast({
        variant: 'danger',
        title: 'Exit failed',
        description: 'Could not clear demo session.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <aside
      ref={barRef}
      aria-label="Interactive Demo Sandbox Switcher"
      className="sticky top-0 border-b border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-sm)]"
      style={{ zIndex: 'calc(var(--z-sticky) + 2)' }}
    >
      <div className="mx-auto w-full max-w-7xl px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--color-brand-accent-subtle)',
                color: 'var(--color-brand-accent-ink)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Demo Sandbox</span>
            </span>

            {activePersona ? (
              <div className="flex min-w-0 items-center gap-1.5 text-xs">
                <span className="truncate font-semibold text-[var(--color-text)]">
                  {activePersona.displayName}
                </span>
                <span className="hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2 py-0.5 font-medium text-[var(--color-text-muted)] sm:inline-block">
                  {activePersona.badge}
                </span>
              </div>
            ) : (
              <span className="text-xs text-[var(--color-text-muted)]">
                Select any persona to explore workspaces
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileExpanded((prev) => !prev)}
              aria-expanded={mobileExpanded}
              aria-controls="demo-persona-mobile-list"
              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] md:hidden motion-reduce:transition-none"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Personas</span>
              {mobileExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleResetData}
              disabled={busyAction !== null}
              aria-label="Reset Demo Data"
              className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-bg)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{busyAction === 'reset' ? 'Resetting...' : 'Reset Data'}</span>
            </button>

            {activePersona ? (
              <button
                type="button"
                onClick={handleExitDemo}
                disabled={busyAction !== null}
                aria-label="Exit Demo"
                className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-danger-ink)] transition-colors hover:bg-[var(--color-danger-subtle)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] motion-reduce:transition-none"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{busyAction === 'exit' ? 'Exiting...' : 'Exit Demo'}</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Desktop 1-click persona switcher */}
        <div
          role="group"
          aria-label="Switch demo persona"
          className="mt-2 hidden flex-wrap gap-1.5 border-t border-[var(--color-divider)] pt-2 md:flex"
        >
          {status.personas.map((persona) => {
            const isActive = persona.id === status.activePersonaId;
            const isLoadingThis = busyAction === persona.id;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() => handleSelectPersona(persona.id)}
                disabled={busyAction !== null}
                aria-pressed={isActive}
                title={persona.description}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:opacity-60 motion-reduce:transition-none"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--color-brand-primary)',
                        color: 'var(--color-brand-primary-fg)',
                        borderColor: 'var(--color-brand-primary)',
                      }
                    : {
                        backgroundColor: 'var(--color-surface-raised)',
                        color: 'var(--color-text)',
                        borderColor: 'var(--color-border)',
                      }
                }
              >
                <span>{isLoadingThis ? 'Switching...' : persona.displayName}</span>
                <span
                  className="text-[11px] opacity-80"
                  style={
                    isActive
                      ? { color: 'var(--color-brand-primary-fg)' }
                      : { color: 'var(--color-text-muted)' }
                  }
                >
                  · {persona.badge.split('·')[0]?.trim()}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mobile collapsible 1-click persona switcher */}
        {mobileExpanded ? (
          <div
            id="demo-persona-mobile-list"
            role="group"
            aria-label="Mobile persona switcher"
            className="mt-2 grid grid-cols-1 gap-1.5 border-t border-[var(--color-divider)] pt-2 md:hidden"
          >
            {status.personas.map((persona) => {
              const isActive = persona.id === status.activePersonaId;
              return (
                <button
                  key={persona.id}
                  type="button"
                  onClick={() => handleSelectPersona(persona.id)}
                  disabled={busyAction !== null}
                  aria-pressed={isActive}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-focus)] disabled:opacity-60 motion-reduce:transition-none"
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--color-brand-primary)',
                          color: 'var(--color-brand-primary-fg)',
                          borderColor: 'var(--color-brand-primary)',
                        }
                      : {
                          backgroundColor: 'var(--color-surface-raised)',
                          color: 'var(--color-text)',
                          borderColor: 'var(--color-border)',
                        }
                  }
                >
                  <span className="font-semibold">{persona.displayName}</span>
                  <span className="truncate opacity-85">{persona.badge}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
