import { expect, test } from '@playwright/test';
import {
  assertZeroHorizontalOverflow,
  attachConsoleAndNetworkGuard,
  resetDemoState,
  setThemeMode,
  switchDemoPersona,
} from './helpers/demo-session';

const VIEWPORTS = [
  { name: 'Desktop 1440x900', width: 1440, height: 900, mobileBar: false },
  { name: 'Tablet 768x1024', width: 768, height: 1024, mobileBar: true },
  { name: 'Phone Portrait 390x844', width: 390, height: 844, mobileBar: true },
  { name: 'Phone Landscape 844x390', width: 844, height: 390, mobileBar: true },
] as const;

const SWEEP_ROUTES: ReadonlyArray<{
  readonly path: string;
  readonly auth: boolean;
  readonly persona?: 'independent_learner' | 'platform_operator';
}> = [
  { path: '/', auth: false },
  { path: '/pricing', auth: false },
  { path: '/app', auth: true, persona: 'independent_learner' },
  { path: '/app/planner', auth: true, persona: 'independent_learner' },
  { path: '/app/exams', auth: true, persona: 'independent_learner' },
  { path: '/app/discover', auth: true, persona: 'independent_learner' },
  { path: '/app/help', auth: true, persona: 'independent_learner' },
  { path: '/app/platform-ops', auth: true, persona: 'platform_operator' },
];

test.describe('05 — Multi-Breakpoint Responsive, Theme & Accessibility Sweep', () => {
  test.beforeEach(async ({ page }) => {
    await resetDemoState(page);
  });

  for (const vp of VIEWPORTS) {
    test(`${vp.name}: zero horizontal overflow, Light & Dark theme switching, skip link, Cmd/Ctrl+K, and bar stacking`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      const guard = attachConsoleAndNetworkGuard(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });

      let currentPersona: 'independent_learner' | 'platform_operator' | null =
        null;

      for (const target of SWEEP_ROUTES) {
        if (
          target.auth &&
          target.persona &&
          target.persona !== currentPersona
        ) {
          await switchDemoPersona(page, target.persona, {
            navigateTo: target.path,
          });
          currentPersona = target.persona;
        } else {
          await page.goto(target.path, { waitUntil: 'load' });
        }

        for (const theme of ['light', 'dark'] as const) {
          await setThemeMode(page, theme);
          await assertZeroHorizontalOverflow(
            page,
            `${vp.name} [${theme}] ${target.path}`,
          );

          // Verify global top DemoModeBar is absent and sticky header is not clipped
          await expect(
            page.getByLabel('Interactive Demo Sandbox Switcher'),
          ).toHaveCount(0);

          const header = page.locator('header').first();
          await expect(header).toBeVisible();
          const headerRect = await header.boundingBox();
          expect(headerRect).not.toBeNull();
          if (headerRect) {
            expect(headerRect.y).toBeGreaterThanOrEqual(0);
            expect(headerRect.x + headerRect.width).toBeLessThanOrEqual(
              vp.width + 1,
            );
          }

          if (target.auth) {
            // Skip to main content targeting #main-content
            const skipLink = page.locator('a[href="#main-content"]');
            await expect(skipLink).toHaveText(/Skip to main content/i);
            await expect(page.locator('#main-content')).toBeVisible();

            // Mobile Bottom Quick-Bar stacking check on viewports < 1024px
            if (vp.mobileBar && headerRect) {
              const mobileNav = page.getByRole('navigation', {
                name: 'Mobile quick navigation',
              });
              await expect(mobileNav).toBeVisible();
              const mobileRect = await mobileNav.boundingBox();
              expect(mobileRect).not.toBeNull();
              if (mobileRect) {
                expect(mobileRect.y).toBeGreaterThan(
                  headerRect.y + headerRect.height,
                );
                expect(mobileRect.y + mobileRect.height).toBeLessThanOrEqual(
                  vp.height + 1,
                );
              }
            }
          }
        }
      }

      // Keyboard Command Palette (Ctrl+K & Escape) spot-check for this viewport on /app
      await switchDemoPersona(page, 'independent_learner', {
        navigateTo: '/app',
      });
      await expect(page.locator('#main-content')).toBeVisible();

      if (vp.width >= 1024) {
        const sidebar = page.locator('[data-tour="sidebar-nav"]');
        const moreToolsBtn = sidebar.getByRole('button', { name: 'More tools' });
        await expect(moreToolsBtn).toHaveAttribute('aria-expanded', 'false');
        await moreToolsBtn.click();
        await expect(moreToolsBtn).toHaveAttribute('aria-expanded', 'true');
        await moreToolsBtn.click();
        await expect(moreToolsBtn).toHaveAttribute('aria-expanded', 'false');
      }

      if (vp.width < 640) {
        const logoRect = await page
          .getByRole('link', { name: 'Study Buddy home' })
          .boundingBox();
        const triggerRect = await page
          .locator('[data-tour="command-palette-trigger"]')
          .boundingBox();
        expect(logoRect).not.toBeNull();
        expect(triggerRect).not.toBeNull();
        if (logoRect && triggerRect) {
          expect(logoRect.x + logoRect.width).toBeLessThanOrEqual(
            triggerRect.x + 1,
          );
        }
      }

      const palette = page.getByRole('dialog', {
        name: /Command Palette|Quick navigation/i,
      });
      await expect(async () => {
        if (!(await palette.isVisible().catch(() => false))) {
          await page.keyboard.press('Control+k');
        }
        await expect(palette).toBeVisible({ timeout: 1_500 });
      }).toPass({ timeout: 15_000 });
      await page.keyboard.press('Escape');
      await expect(palette).toBeHidden();

      guard.assertClean(`${vp.name} Light/Dark responsive & a11y sweep`);
    });
  }
});
