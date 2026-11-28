'use client';

import { useSyncExternalStore } from 'react';
import { WifiOff, X } from 'lucide-react';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';

let bannerDismissed = false;
const dismissalListeners = new Set<() => void>();

export function getOnlineSnapshot(): boolean {
  if (typeof navigator === 'undefined') {
    return true;
  }
  return navigator.onLine;
}

export function getServerOnlineSnapshot(): boolean {
  return true;
}

export function subscribeNetworkStatus(listener: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleOnline = () => {
    if (bannerDismissed) {
      bannerDismissed = false;
      for (const sub of dismissalListeners) {
        sub();
      }
    }
    listener();
  };

  const handleOffline = () => {
    listener();
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
}

function getDismissedSnapshot(): boolean {
  return bannerDismissed;
}

function getServerDismissedSnapshot(): boolean {
  return false;
}

function subscribeDismissed(listener: () => void): () => void {
  dismissalListeners.add(listener);
  return () => {
    dismissalListeners.delete(listener);
  };
}

function dismissBanner(): void {
  bannerDismissed = true;
  for (const listener of dismissalListeners) {
    listener();
  }
}

export function NetworkStatusBanner() {
  const isOnline = useSyncExternalStore(
    subscribeNetworkStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );
  const isDismissed = useSyncExternalStore(
    subscribeDismissed,
    getDismissedSnapshot,
    getServerDismissedSnapshot,
  );

  if (isOnline || isDismissed) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-[var(--z-toast)] border-b border-[var(--color-border)] px-4 py-2 text-sm"
      style={{
        backgroundColor: 'var(--color-warning-subtle)',
        color: 'var(--color-warning-ink)',
      }}
    >
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <StudyBuddyLogo size={20} status="offline" decorative />
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="text-xs font-medium sm:text-sm">
            Study Buddy is offline. Changes may not save until your connection returns.
          </p>
        </div>
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss offline notice"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
