import { expect, test } from '@playwright/test';
import {
  assertZeroHorizontalOverflow,
  attachConsoleAndNetworkGuard,
  resetDemoState,
} from './helpers/demo-session';

const COMMERCIAL_ROUTES = [
  '/',
  '/features',
  '/for-institutions',
  '/for-creators',
  '/pricing',
  '/tour',
] as const;

const INTERNAL_QA_ROUTES = ['/theme', '/ui-preview', '/loading-preview'] as const;

test.describe('01 — Public Commercial Funnel & Live Demo Launch', () => {
  test.beforeEach(async ({ page }) => {
    await resetDemoState(page);
  });

  test('renders clean commercial navigation, interactive previews, FAQ, theme toggle, and 1-click Demo Launch', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const guard = attachConsoleAndNetworkGuard(page);

    for (const route of COMMERCIAL_ROUTES) {
      await page.goto(route, { waitUntil: 'load' });
      const header = page.locator('header').first();
      await expect(header).toBeVisible();

      for (const linkLabel of [
        'Features',
        'Institutions',
        'Creators',
        'Pricing',
        'Tour',
      ]) {
        await expect(
          header.getByRole('link', { name: linkLabel }),
        ).toBeVisible();
      }

      const headerHrefs = await header
        .locator('a[href]')
        .evaluateAll((anchors) =>
          anchors.map((a) => a.getAttribute('href') ?? ''),
        );
      for (const forbidden of INTERNAL_QA_ROUTES) {
        expect(headerHrefs).not.toContain(forbidden);
      }

      await assertZeroHorizontalOverflow(page, route);
    }

    // 1. Homepage: Hero 3-tab preview + 6-Role Explorer + Light/Dark theme toggle
    await page.goto('/', { waitUntil: 'load' });

    const heroTablist = page.getByRole('tablist', {
      name: 'Interactive workspace preview',
    });
    await expect(heroTablist).toBeVisible();
    const notebookTab = heroTablist.getByRole('tab', {
      name: /Error Notebook/i,
    });
    await expect(async () => {
      await notebookTab.click();
      await expect(notebookTab).toHaveAttribute('aria-selected', 'true');
    }).toPass({ timeout: 10_000 });
    await expect(
      page.getByText('Indian Polity', { exact: false }),
    ).toBeVisible();

    const promptTab = heroTablist.getByRole('tab', { name: /Prompt Studio/i });
    await promptTab.click();
    await expect(promptTab).toHaveAttribute('aria-selected', 'true');
    await expect(
      page.getByText('Syllabus Schema v1.0.0', { exact: false }),
    ).toBeVisible();

    const roleTablist = page.getByRole('tablist', {
      name: /role/i,
    });
    if ((await roleTablist.count()) > 0) {
      const teacherTab = roleTablist
        .first()
        .getByRole('tab', { name: /Teachers/i });
      await teacherTab.click();
      await expect(teacherTab).toHaveAttribute('aria-selected', 'true');
      await expect(
        page.getByText('Dr. Kavita Rao', { exact: true }),
      ).toBeVisible();
    }

    // Theme toggle Light <-> Dark
    const themeToggle = page.getByRole('button', {
      name: /Switch to (dark|light) theme/i,
    });
    const initialTheme = await page
      .locator('html')
      .getAttribute('data-theme');
    await themeToggle.click();
    await expect(page.locator('html')).not.toHaveAttribute(
      'data-theme',
      initialTheme ?? '',
    );
    await themeToggle.click();
    await expect(page.locator('html')).toHaveAttribute(
      'data-theme',
      initialTheme ?? 'light',
    );

    // 2. /features pillar filters
    await page.goto('/features', { waitUntil: 'load' });
    const filterGroup = page.getByRole('group', {
      name: 'Filter platform capabilities by pillar',
    });
    await filterGroup.getByRole('button', { name: 'Zero-Credit AI' }).click();
    await expect(
      filterGroup.getByRole('button', { name: 'Zero-Credit AI' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await filterGroup.getByRole('button', { name: 'All Pillars' }).click();

    // 3. /pricing FAQ accordion + zero fabricated launch currency prices
    await page.goto('/pricing', { waitUntil: 'load' });
    const pricingText = await page.locator('main').innerText();
    expect(pricingText).not.toMatch(/[$₹€£]\s?\d+\s*\/\s*(mo|month|yr|year)/i);

    const faqTrigger = page.getByRole('button', {
      name: /leaving an institute|leave a school/i,
    });
    await faqTrigger.click();
    await expect(faqTrigger).toHaveAttribute('aria-expanded', 'true');

    // 4. /tour 5-step interactive stepper
    await page.goto('/tour', { waitUntil: 'load' });
    const stepTwoBtn = page
      .locator('button, [role="tab"]')
      .filter({ hasText: /Zero-Credit AI/i })
      .first();
    await stepTwoBtn.click();
    await expect(
      page.getByText('study-plan-draft.v1.schema.json'),
    ).toBeVisible();

    // 5. Launch Interactive Demo directly from public homepage -> /app as Maya Sen
    await page.goto('/', { waitUntil: 'load' });
    await page
      .getByRole('button', { name: 'Launch Interactive Demo' })
      .first()
      .click();
    await page.waitForURL((url) => url.pathname === '/app', {
      timeout: 15_000,
    });

    await expect(
      page.getByLabel('Interactive Demo Sandbox Switcher'),
    ).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: /Welcome, Maya Sen/i }),
    ).toBeVisible();
    await expect(
      page
        .locator('[data-tour="sidebar-nav"]')
        .getByRole('button', { name: 'More tools' }),
    ).toHaveAttribute('aria-expanded', 'false');

    guard.assertClean('public commercial funnel & demo launch');
  });
});
