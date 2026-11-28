'use client';

import { useState } from 'react';
import { Clock, RotateCcw } from 'lucide-react';
import { AppBootstrapLoader } from './AppBootstrapLoader';

export function BootstrapPreviewFrame() {
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--color-text-muted)]">
          Mode:{' '}
          <span className="font-semibold text-[var(--color-text)]">
            {simulateTimeout ? 'Timeout Fallback (50ms)' : 'Normal Bootstrap'}
          </span>
          {retryCount > 0 ? ` · Retries triggered: ${retryCount}` : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSimulateTimeout((prev) => !prev)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {simulateTimeout ? 'Show Normal State' : 'Preview Timeout State'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSimulateTimeout(false);
              setRetryCount(0);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-raised)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Preview</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
        <AppBootstrapLoader
          key={`${simulateTimeout ? 'timeout' : 'normal'}-${retryCount}`}
          label="Bootstrapping AI Study Buddy"
          detail="Restoring theme preferences and verifying workspace boundary..."
          timeoutMs={simulateTimeout ? 50 : 60000}
          onRetry={() => setRetryCount((prev) => prev + 1)}
          className="min-h-80"
        />
      </div>
    </div>
  );
}
