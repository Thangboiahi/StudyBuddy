import { expect, type ConsoleMessage, type Page, type Response } from '@playwright/test';
import { THEME_STORAGE_KEY } from '@/lib/theme';

export type DemoPersonaId =
  | 'independent_learner'
  | 'student'
  | 'teacher'
  | 'institution_admin'
  | 'guardian_observer'
  | 'creator'
  | 'developer'
  | 'platform_operator';

export interface DemoPersonaSummary {
  readonly id: DemoPersonaId;
  readonly displayName: string;
  readonly badge: string;
  readonly defaultRoute: string;
}

export const DEMO_PERSONA_META: Readonly<Record<DemoPersonaId, DemoPersonaSummary>> = {
  independent_learner: {
    id: 'independent_learner',
    displayName: 'Maya Sen',
    badge: 'Independent Learner',
    defaultRoute: '/app',
  },
  student: {
    id: 'student',
    displayName: 'Arjun Verma',
    badge: 'Student · Apex Academy',
    defaultRoute: '/app',
  },
  teacher: {
    id: 'teacher',
    displayName: 'Dr. Kavita Rao',
    badge: 'Physics Faculty · Apex Academy',
    defaultRoute: '/app/assignments',
  },
  institution_admin: {
    id: 'institution_admin',
    displayName: 'Rohan Mehta',
    badge: 'Institution Admin · Apex Academy',
    defaultRoute: '/institution',
  },
  guardian_observer: {
    id: 'guardian_observer',
    displayName: 'Sunita Verma',
    badge: 'Guardian Observer',
    defaultRoute: '/app',
  },
  creator: {
    id: 'creator',
    displayName: 'Devika Nair',
    badge: 'Verified Creator',
    defaultRoute: '/creator',
  },
  developer: {
    id: 'developer',
    displayName: 'Nikhil Joshi',
    badge: 'Integration Engineer',
    defaultRoute: '/app/developers',
  },
  platform_operator: {
    id: 'platform_operator',
    displayName: 'Aarav Kapoor',
    badge: 'Platform SRE / Operator',
    defaultRoute: '/app/platform-ops',
  },
} as const;

export interface ConsoleAndNetworkGuard {
  assertClean: (contextLabel?: string) => void;
  clear: () => void;
  getIssues: () => readonly string[];
}

export async function resetDemoState(page: Page): Promise<void> {
  const response = await page.request.post('/api/demo/reset', {
    headers: {
      'x-studybuddy-csrf': '1',
      origin: 'http://127.0.0.1:3000',
    },
  });
  expect(
    response.ok(),
    `Expected POST /api/demo/reset to succeed, got ${response.status()}`,
  ).toBeTruthy();
}

export async function switchDemoPersona(
  page: Page,
  personaId: DemoPersonaId,
  options?: {
    readonly navigateTo?: string;
    readonly viaSignIn?: boolean;
  },
): Promise<void> {
  const meta = DEMO_PERSONA_META[personaId];

  if (options?.viaSignIn) {
    await page.goto('/auth/sign-in', { waitUntil: 'load' });
    await page
      .getByRole('button', { name: new RegExp(`Sign in as ${meta.displayName}`, 'i') })
      .click();
    await page.waitForURL((url) => url.pathname === meta.defaultRoute, {
      timeout: 15_000,
    });
    if (options.navigateTo && options.navigateTo !== meta.defaultRoute) {
      await page.goto(options.navigateTo, { waitUntil: 'load' });
    }
  } else {
    const response = await page.request.post('/api/demo/persona', {
      headers: {
        'Content-Type': 'application/json',
        'x-studybuddy-csrf': '1',
        origin: 'http://127.0.0.1:3000',
      },
      data: { personaId },
    });
    expect(
      response.ok(),
      `Expected POST /api/demo/persona(${personaId}) to succeed, got ${response.status()}`,
    ).toBeTruthy();
    const payload = (await response.json()) as { readonly redirectTo?: string };
    const destination = options?.navigateTo ?? payload.redirectTo ?? meta.defaultRoute;
    await page.goto(destination, { waitUntil: 'load' });
  }

  const statusRes = await page.request.get('/api/demo/status');
  expect(statusRes.ok()).toBeTruthy();
  const statusPayload = (await statusRes.json()) as {
    readonly enabled?: boolean;
    readonly activePersonaId?: string | null;
  };
  expect(statusPayload.enabled).toBe(true);
  expect(statusPayload.activePersonaId).toBe(personaId);
}

export function attachConsoleAndNetworkGuard(
  page: Page,
  options?: {
    readonly allowedStatuses?: readonly number[];
  },
): ConsoleAndNetworkGuard {
  const issues: string[] = [];
  const allowed = new Set<number>(options?.allowedStatuses ?? []);

  const handlePageError = (err: Error) => {
    issues.push(`pageerror: ${err.message}`);
  };

  const handleConsole = (msg: ConsoleMessage) => {
    const type = msg.type();
    const text = msg.text();
    if (type === 'error') {
      // Allow intentional 403/423 browser-logged HTTP resource error only when caller explicitly allowed that status
      const matchedAllowed = Array.from(allowed).some((code) =>
        text.includes(`status of ${code}`),
      );
      if (!matchedAllowed) {
        issues.push(`console.error: ${text}`);
      }
      return;
    }
    if (
      type === 'warning' &&
      /hydration|did not match|text content did not match/i.test(text)
    ) {
      issues.push(`hydration.warning: ${text}`);
    }
  };

  const handleResponse = (res: Response) => {
    const status = res.status();
    if (status < 400) {
      return;
    }
    if (allowed.has(status)) {
      return;
    }
    if (status >= 500) {
      issues.push(`http.${status}: ${res.request().method()} ${res.url()}`);
    } else if (status >= 400) {
      issues.push(`http.${status}: ${res.request().method()} ${res.url()}`);
    }
  };

  page.on('pageerror', handlePageError);
  page.on('console', handleConsole);
  page.on('response', handleResponse);

  return {
    assertClean(contextLabel = 'navigation') {
      expect(
        issues,
        `Unexpected console, hydration, or HTTP errors during ${contextLabel}:\n${issues.join('\n')}`,
      ).toEqual([]);
    },
    clear() {
      issues.length = 0;
    },
    getIssues() {
      return [...issues];
    },
  };
}

export async function assertZeroHorizontalOverflow(
  page: Page,
  label = page.url(),
): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected on ${label}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

export async function setThemeMode(
  page: Page,
  mode: 'light' | 'dark',
): Promise<void> {
  const html = page.locator('html');
  const currentMode = await html.getAttribute('data-theme');
  if (currentMode === mode) {
    return;
  }

  const toggleBtn = page
    .getByRole('button', {
      name: mode === 'dark' ? 'Switch to dark theme' : 'Switch to light theme',
    })
    .first();

  if (await toggleBtn.isVisible().catch(() => false)) {
    try {
      await expect(async () => {
        const nowMode = await html.getAttribute('data-theme');
        if (nowMode === mode) {
          return;
        }
        const btn = page
          .getByRole('button', {
            name:
              mode === 'dark'
                ? 'Switch to dark theme'
                : 'Switch to light theme',
          })
          .first();
        if (await btn.isVisible().catch(() => false)) {
          await btn.click();
        }
        await expect(html).toHaveAttribute('data-theme', mode, {
          timeout: 1500,
        });
      }).toPass({ timeout: 8000 });
      return;
    } catch {
      // Fall back to storage sync below
    }
  }

  await page.evaluate(
    ({ key, targetMode }) => {
      let existing: Record<string, unknown> = {
        schemaVersion: 1,
        presetId: 'study-classic',
        channels: {
          primary: '#3461C2',
          secondary: '#0F7B71',
          accent: '#AF5409',
        },
        updatedAt: '2026-12-07T00:00:00.000Z',
      };
      try {
        const raw = window.localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (parsed && typeof parsed === 'object') {
            existing = parsed;
          }
        }
      } catch {
        // Fallback to default structure above
      }
      const next = {
        ...existing,
        mode: targetMode,
        updatedAt: new Date().toISOString(),
      };
      const serialized = JSON.stringify(next);
      window.localStorage.setItem(key, serialized);
      window.dispatchEvent(
        new StorageEvent('storage', { key, newValue: serialized }),
      );
    },
    { key: THEME_STORAGE_KEY, targetMode: mode },
  );

  await expect(html).toHaveAttribute('data-theme', mode, {
    timeout: 10_000,
  });
}

export async function expandSidebarMoreTools(page: Page): Promise<void> {
  const sidebar = page.locator('[data-tour="sidebar-nav"]');
  const toggle = sidebar.getByRole('button', { name: 'More tools' });
  if (await toggle.isVisible().catch(() => false)) {
    const expanded = await toggle.getAttribute('aria-expanded');
    if (expanded !== 'true') {
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    }
  }
}

