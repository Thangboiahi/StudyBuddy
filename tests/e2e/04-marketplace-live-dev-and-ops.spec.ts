import { expect, test } from '@playwright/test';
import {
  attachConsoleAndNetworkGuard,
  resetDemoState,
  switchDemoPersona,
} from './helpers/demo-session';

test.describe('04 — Marketplace, Commerce, Institutions, Live Learning, Developers & Platform Ops', () => {
  test.beforeEach(async ({ page }) => {
    await resetDemoState(page);
  });

  test('verifies Creator, Buyer, Institution Admin, Live Learning, Developer, and Platform Operator journeys', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const guard = attachConsoleAndNetworkGuard(page);

    // 1. Creator (Devika Nair) -> /creator, /app/creator, /app/creator/payouts
    await switchDemoPersona(page, 'creator', { navigateTo: '/creator' });
    await expect(
      page.getByRole('heading', { name: 'Creator Publishing Hub' }),
    ).toBeVisible();

    await page.goto('/app/creator', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: /Devika Nair/i }),
    ).toBeVisible();
    await page.getByRole('tab', { name: /Owner Analytics/i }).click();
    await expect(
      page.getByText(/Private Learner Details Protected|Owner-Only Creator Analytics/i).first(),
    ).toBeVisible();

    await page.goto('/app/creator/payouts', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: /Creator Monetisation & Payouts/i }),
    ).toBeVisible();
    await expect(page.getByText(/INR|₹/i).first()).toBeVisible();

    // 2. Buyer / Learner (Maya Sen) -> /app/discover & /app/checkout
    await switchDemoPersona(page, 'independent_learner', {
      navigateTo: '/app/discover',
    });
    await expect(
      page.getByRole('heading', {
        name: /Discover Community Study Content/i,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Public Discoverable/i).first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Filters/i }).first(),
    ).toBeVisible();
    await expect(
      page.locator('article').getByText(/Paid|Free/i).first(),
    ).toBeVisible();

    await page.goto('/app/checkout', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: /Commerce & Subscriptions/i }),
    ).toBeVisible();
    await expect(
      page.getByLabel('Payment Gateway Readiness Review'),
    ).toBeVisible();

    // 3. Institution Admin (Rohan Mehta) -> /institution & /app/institutions
    await switchDemoPersona(page, 'institution_admin', {
      navigateTo: '/institution',
    });
    await expect(
      page.getByRole('heading', { name: /Apex Academy/i }),
    ).toBeVisible();
    await expect(
      page.getByText('Your Personal Study Space Stays Private'),
    ).toBeVisible();

    await page.goto('/app/institutions', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: 'Institutions, Roles & Cohorts' }),
    ).toBeVisible();

    // 4. Live Learning (/app/live as Dr. Kavita Rao & Maya Sen)
    await switchDemoPersona(page, 'teacher', { navigateTo: '/app/live' });
    await expect(
      page.getByRole('heading', {
        name: /Live Classes, Doubt Clearing & Recordings/i,
      }),
    ).toBeVisible();
    await page.getByRole('tab', { name: /Recordings & Replay/i }).click();
    await expect(page.getByText(/Recording/i).first()).toBeVisible();

    await switchDemoPersona(page, 'independent_learner', {
      navigateTo: '/app/live',
    });
    await expect(
      page.getByRole('heading', {
        name: /Live Classes, Doubt Clearing & Recordings/i,
      }),
    ).toBeVisible();

    // 5. Developer (Nikhil Joshi) -> /app/developers & /app/integrations
    await switchDemoPersona(page, 'developer', {
      navigateTo: '/app/developers',
    });
    await expect(
      page.getByRole('heading', {
        name: 'Developer Platform & Public REST API v1',
      }),
    ).toBeVisible();
    await page.getByRole('tab', { name: /Webhooks/i }).click();

    await page.goto('/app/integrations', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', {
        name: 'Partner Integrations & Universal Account SSO',
      }),
    ).toBeVisible();
    await expect(page.getByText(/DD-oodle/i).first()).toBeVisible();

    // 6. Platform Operator (Aarav Kapoor) -> /app/platform-ops
    await switchDemoPersona(page, 'platform_operator', {
      navigateTo: '/app/platform-ops',
    });
    await expect(
      page.getByRole('heading', {
        name: 'Platform Operations, Privacy & Release Readiness',
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'More actions' }).first(),
    ).toBeVisible();
    await page
      .getByRole('tab', { name: 'Health Probe & Release Readiness' })
      .click();
    await expect(
      page.getByText(/CONDITIONAL GO|NO-GO|NO_GO|Staged Rollout/i).first(),
    ).toBeVisible();

    await page
      .getByRole('tab', { name: 'Operator Governance', exact: true })
      .click();
    await expect(
      page.getByText('ai_assisted_bulk_import_auto_publish', { exact: true }),
    ).toBeVisible();

    guard.assertClean('marketplace, live learning, developer, and platform ops');
  });
});
