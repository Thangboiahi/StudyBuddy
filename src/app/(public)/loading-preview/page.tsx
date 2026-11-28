import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { LogoStatusPreview } from '@/components/brand/LogoStatusPreview';
import { StudyBuddyLogo } from '@/components/brand/StudyBuddyLogo';
import { StateSurface } from '@/components/feedback/StateSurface';
import { BootstrapPreviewFrame } from '@/components/loading/BootstrapPreviewFrame';
import { RouteLoadingShell } from '@/components/loading/RouteLoadingShell';
import {
  SkeletonCalendar,
  SkeletonCard,
  SkeletonChart,
  SkeletonForm,
  SkeletonList,
  SkeletonQuestionBlock,
  SkeletonTable,
} from '@/components/loading/Skeletons';

export const metadata: Metadata = {
  title: 'Loading & State Preview',
  description:
    'QA showcase for StudyBuddyLogo static/animated variants, the 3-level loading and skeleton hierarchy, and unified StateSurface feedback patterns.',
};

const LOGO_SIZES = [24, 32, 48, 64] as const;

export default function LoadingPreviewPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <div className="border-b border-[var(--color-divider)] pb-6">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-[var(--color-brand-primary-ink)] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to overview</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
          Logo, Loading &amp; Feedback Primitives
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
          Inspect the token-driven Study Buddy SVG mark, all 3 levels of loading
          and skeleton geometry, and non-colour-only feedback state surfaces.
        </p>
      </div>

      {/* (a) StudyBuddyLogo Static vs Animated */}
      <section
        aria-labelledby="logo-preview-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <h2
          id="logo-preview-heading"
          className="text-base font-semibold tracking-tight text-[var(--color-text)]"
        >
          1. Branded SVG Logo (Static vs Animated)
        </h2>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          Rendered exclusively via Primary, Secondary, and Accent CSS tokens.
          Respects prefers-reduced-motion automatically.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
            <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase">
              Static (Default in Content &amp; Nav)
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-5">
              {LOGO_SIZES.map((size) => (
                <div key={`static-${size}`} className="flex flex-col items-center gap-1.5">
                  <StudyBuddyLogo size={size} />
                  <span className="font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums">
                    {size}px
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
            <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase">
              Animated (Loading States Only)
            </p>
            <div className="mt-4 flex flex-wrap items-end gap-5">
              {LOGO_SIZES.map((size) => (
                <div key={`anim-${size}`} className="flex flex-col items-center gap-1.5">
                  <StudyBuddyLogo size={size} animated />
                  <span className="font-mono text-[11px] text-[var(--color-text-muted)] tabular-nums">
                    {size}px
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <LogoStatusPreview />
      </section>

      {/* (b) Level 1 AppBootstrapLoader */}
      <section
        aria-labelledby="level-1-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <h2
          id="level-1-heading"
          className="text-base font-semibold tracking-tight text-[var(--color-text)]"
        >
          2. Level 1 — AppBootstrapLoader (with Timeout Recovery)
        </h2>
        <div className="mt-4">
          <BootstrapPreviewFrame />
        </div>
      </section>

      {/* (c) Level 2 RouteLoadingShell */}
      <section
        aria-labelledby="level-2-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <h2
          id="level-2-heading"
          className="text-base font-semibold tracking-tight text-[var(--color-text)]"
        >
          3. Level 2 — RouteLoadingShell (Workspace Variant)
        </h2>
        <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]">
          <RouteLoadingShell
            variant="workspace"
            label="Loading learner workspace..."
            className="py-6 sm:py-8"
          />
        </div>
      </section>

      {/* (d) Level 3 Content-Shaped Skeletons */}
      <section aria-labelledby="level-3-heading" className="space-y-4">
        <div>
          <h2
            id="level-3-heading"
            className="text-base font-semibold tracking-tight text-[var(--color-text)]"
          >
            4. Level 3 — Content-Shaped Component Skeletons
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            Geometry-matched placeholders prevent layout shift across cards,
            lists, responsive tables, charts, question runners, calendars, and
            forms.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SkeletonCard />
          <SkeletonList rows={3} />
          <SkeletonChart />
          <SkeletonForm fields={3} />
          <SkeletonQuestionBlock />
          <SkeletonCalendar />
        </div>

        <SkeletonTable rows={3} columns={4} />
      </section>

      {/* (e) Unified StateSurface Variants */}
      <section aria-labelledby="state-surfaces-heading" className="space-y-4">
        <div>
          <h2
            id="state-surfaces-heading"
            className="text-base font-semibold tracking-tight text-[var(--color-text)]"
          >
            5. Unified StateSurface Feedback Variants
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">
            Distinct non-colour icons, badges, ARIA roles, safe digest labels,
            and touch-sized recovery actions.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <StateSurface
            variant="empty"
            compact
            actionLabel="Create study goal"
            actionHref="/theme"
          />
          <StateSurface
            variant="error"
            compact
            digest="ASB-ERR-4092"
            actionLabel="Retry request"
            actionHref="/loading-preview"
          />
          <StateSurface
            variant="denied"
            compact
            actionLabel="Return to overview"
            actionHref="/"
          />
          <StateSurface
            variant="offline"
            compact
            actionLabel="Reload when online"
            actionHref="/loading-preview"
          />
          <StateSurface
            variant="timeout"
            compact
            actionLabel="Try again"
            actionHref="/loading-preview"
            className="lg:col-span-2"
          />
        </div>
      </section>
    </main>
  );
}
