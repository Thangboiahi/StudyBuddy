import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudyBuddyLogo, type LogoStatus } from '@/components/brand/StudyBuddyLogo';
import {
  NetworkStatusBanner,
  getOnlineSnapshot,
  getServerOnlineSnapshot,
  subscribeNetworkStatus,
} from '@/components/feedback/NetworkStatusBanner';
import { RouteErrorBoundary } from '@/components/feedback/RouteErrorBoundary';
import {
  StateSurface,
  type StateSurfaceVariant,
} from '@/components/feedback/StateSurface';
import { AppBootstrapLoader } from '@/components/loading/AppBootstrapLoader';
import {
  RouteLoadingShell,
  type RouteLoadingVariant,
} from '@/components/loading/RouteLoadingShell';
import {
  Skeleton,
  SkeletonCalendar,
  SkeletonCard,
  SkeletonChart,
  SkeletonForm,
  SkeletonList,
  SkeletonQuestionBlock,
  SkeletonTable,
  SkeletonText,
} from '@/components/loading/Skeletons';

afterEach(() => {
  vi.unstubAllGlobals();
});

const ALL_LOGO_STATUSES: readonly LogoStatus[] = [
  'idle',
  'loading',
  'syncing',
  'success',
  'warning',
  'error',
  'offline',
];

describe('StudyBuddyLogo', () => {
  it('renders static default and backward-compatible animated variants using brand CSS tokens with zero raw hex literals', () => {
    const staticHtml = renderToStaticMarkup(createElement(StudyBuddyLogo));
    expect(staticHtml).toContain('data-status="idle"');
    expect(staticHtml).toContain('data-animated="false"');
    expect(staticHtml).not.toContain('sb-logo-animated');
    expect(staticHtml).toContain('sb-logo-ring');
    expect(staticHtml).toContain('var(--color-brand-primary)');
    expect(staticHtml).toContain('var(--color-brand-secondary)');
    expect(staticHtml).toContain('var(--color-brand-accent)');
    expect(staticHtml).not.toMatch(/#[0-9a-fA-F]{3,8}/);

    const animatedHtml = renderToStaticMarkup(
      createElement(StudyBuddyLogo, { animated: true, size: 48 }),
    );
    expect(animatedHtml).toContain('data-status="loading"');
    expect(animatedHtml).toContain('data-animated="true"');
    expect(animatedHtml).toContain('sb-logo-animated');
    expect(animatedHtml).toContain('width="48"');
    expect(animatedHtml).toContain('height="48"');
  });

  it.each<LogoStatus>(ALL_LOGO_STATUSES)(
    'renders status "%s" with exact data-status, sb-logo-ring, and zero hex literals',
    (status) => {
      const html = renderToStaticMarkup(createElement(StudyBuddyLogo, { status }));
      expect(html).toContain(`data-status="${status}"`);
      expect(html).toContain('sb-logo-ring');
      expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);

      if (status === 'idle' || status === 'offline') {
        expect(html).toContain('data-animated="false"');
        expect(html).not.toContain('sb-logo-animated');
      } else {
        expect(html).toContain('data-animated="true"');
        expect(html).toContain('sb-logo-animated');
      }
    },
  );

  it('enforces decorative vs labelled ARIA semantics and Study Buddy by DD oodle wordmark mode', () => {
    const labelledHtml = renderToStaticMarkup(
      createElement(StudyBuddyLogo, { label: 'Study Buddy Mark' }),
    );
    expect(labelledHtml).toContain('role="img"');
    expect(labelledHtml).toContain('aria-label="Study Buddy Mark"');

    const decorativeHtml = renderToStaticMarkup(
      createElement(StudyBuddyLogo, { decorative: true }),
    );
    expect(decorativeHtml).toContain('aria-hidden="true"');
    expect(decorativeHtml).not.toContain('role="img"');

    const wordmarkHtml = renderToStaticMarkup(
      createElement(StudyBuddyLogo, { showWordmark: true }),
    );
    expect(wordmarkHtml).toContain('Study Buddy');
    expect(wordmarkHtml).not.toContain('AI Study Buddy');
    expect(wordmarkHtml).toContain('aria-hidden="true"');

    const parentBrandHtml = renderToStaticMarkup(
      createElement(StudyBuddyLogo, { showWordmark: true, showParentBrand: true }),
    );
    expect(parentBrandHtml).toContain('Study Buddy');
    expect(parentBrandHtml).toContain('by DD oodle');
  });
});

describe('Level 1 & Level 2 loaders and Level 3 skeletons', () => {
  it('renders AppBootstrapLoader with status role, accessible label, and animated decorative logo', () => {
    const html = renderToStaticMarkup(
      createElement(AppBootstrapLoader, {
        label: 'Initializing workspace',
        detail: 'Checking theme tokens',
      }),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('Initializing workspace');
    expect(html).toContain('Checking theme tokens');
    expect(html).toContain('data-animated="true"');
    expect(html).toContain('sb-progress-bar-fill');
  });

  it.each<RouteLoadingVariant>(['public', 'workspace', 'list', 'detail'])(
    'renders RouteLoadingShell variant "%s" cleanly with status role and animated logo',
    (variant) => {
      const html = renderToStaticMarkup(
        createElement(RouteLoadingShell, {
          variant,
          label: `Loading ${variant}`,
        }),
      );
      expect(html).toContain('role="status"');
      expect(html).toContain(`Loading ${variant}`);
      expect(html).toContain('data-animated="true"');
      expect(html).toContain('sb-skeleton');
    },
  );

  it('renders all 8 Level 3 content-shaped skeletons with aria-hidden="true"', () => {
    const cases: ReadonlyArray<{ name: string; html: string; expected: string }> =
      [
        {
          name: 'Skeleton',
          html: renderToStaticMarkup(createElement(Skeleton, { className: 'h-4' })),
          expected: 'sb-skeleton',
        },
        {
          name: 'SkeletonText',
          html: renderToStaticMarkup(createElement(SkeletonText, { lines: 4 })),
          expected: 'w-3/5',
        },
        {
          name: 'SkeletonCard',
          html: renderToStaticMarkup(createElement(SkeletonCard)),
          expected: 'rounded-xl',
        },
        {
          name: 'SkeletonList',
          html: renderToStaticMarkup(createElement(SkeletonList, { rows: 3 })),
          expected: 'rounded-full',
        },
        {
          name: 'SkeletonTable',
          html: renderToStaticMarkup(
            createElement(SkeletonTable, { rows: 3, columns: 4 }),
          ),
          expected: 'sm:hidden',
        },
        {
          name: 'SkeletonChart',
          html: renderToStaticMarkup(createElement(SkeletonChart)),
          expected: 'h-32',
        },
        {
          name: 'SkeletonQuestionBlock',
          html: renderToStaticMarkup(createElement(SkeletonQuestionBlock)),
          expected: 'min-h-11',
        },
        {
          name: 'SkeletonCalendar',
          html: renderToStaticMarkup(createElement(SkeletonCalendar)),
          expected: 'grid-cols-7',
        },
        {
          name: 'SkeletonForm',
          html: renderToStaticMarkup(createElement(SkeletonForm, { fields: 3 })),
          expected: 'w-36',
        },
      ];

    for (const item of cases) {
      expect(item.html, `${item.name} should be aria-hidden`).toContain(
        'aria-hidden="true"',
      );
      expect(item.html, `${item.name} expected structural marker`).toContain(
        item.expected,
      );
    }
  });
});

describe('StateSurface, RouteErrorBoundary & NetworkStatusBanner', () => {
  it.each<{
    variant: StateSurfaceVariant;
    role: 'status' | 'alert';
    badge: string;
  }>([
    { variant: 'empty', role: 'status', badge: 'No content yet' },
    { variant: 'error', role: 'alert', badge: 'Error' },
    { variant: 'denied', role: 'alert', badge: 'Access restricted' },
    { variant: 'offline', role: 'alert', badge: 'Offline' },
    { variant: 'timeout', role: 'status', badge: 'Timed out' },
  ])(
    'renders StateSurface "$variant" with ARIA role "$role", non-colour badge, actions, and optional digest',
    ({ variant, role, badge }) => {
      const html = renderToStaticMarkup(
        createElement(StateSurface, {
          variant,
          actionLabel: 'Continue',
          actionHref: '/',
          digest: 'REF-1234',
        }),
      );
      expect(html).toContain(`role="${role}"`);
      expect(html).toContain(badge);
      expect(html).toContain('Continue');
      expect(html).toContain('Reference ID');
      expect(html).toContain('REF-1234');
      expect(html).toContain('aria-hidden="true"');
    },
  );

  it('renders RouteErrorBoundary safely with digest while omitting error.message and error.stack', () => {
    const err = new Error('SENSITIVE_INTERNAL_DB_URI_EXPOSED') as Error & {
      digest?: string;
    };
    err.digest = 'DIGEST-9981';
    err.stack = 'Error: SENSITIVE_INTERNAL_DB_URI_EXPOSED\n    at /srv/secret.ts:42:9';

    const html = renderToStaticMarkup(
      createElement(RouteErrorBoundary, {
        error: err,
        reset: () => {},
      }),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain('DIGEST-9981');
    expect(html).toContain('Try again');
    expect(html).toContain('Back to home');
    expect(html).not.toContain('SENSITIVE_INTERNAL_DB_URI_EXPOSED');
    expect(html).not.toContain('/srv/secret.ts');
  });

  it('provides deterministic SSR and online/offline listener helpers for NetworkStatusBanner', () => {
    expect(getServerOnlineSnapshot()).toBe(true);

    // SSR renders null without offline flash
    expect(renderToStaticMarkup(createElement(NetworkStatusBanner))).toBe('');

    const listeners = new Map<string, Set<() => void>>();
    const mockWindow = {
      addEventListener: (type: string, fn: () => void) => {
        const set = listeners.get(type) ?? new Set();
        set.add(fn);
        listeners.set(type, set);
      },
      removeEventListener: (type: string, fn: () => void) => {
        listeners.get(type)?.delete(fn);
      },
    };

    const mockNavigator = { onLine: false };
    vi.stubGlobal('window', mockWindow);
    vi.stubGlobal('navigator', mockNavigator);

    expect(getOnlineSnapshot()).toBe(false);
    mockNavigator.onLine = true;
    expect(getOnlineSnapshot()).toBe(true);

    const onChange = vi.fn();
    const unsubscribe = subscribeNetworkStatus(onChange);
    expect(listeners.get('online')?.size).toBe(1);
    expect(listeners.get('offline')?.size).toBe(1);

    for (const fn of listeners.get('offline') ?? []) {
      fn();
    }
    for (const fn of listeners.get('online') ?? []) {
      fn();
    }
    expect(onChange).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(listeners.get('online')?.size).toBe(0);
    expect(listeners.get('offline')?.size).toBe(0);
  });
});
