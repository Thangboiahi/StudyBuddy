import { expect, test } from '@playwright/test';
import {
  attachConsoleAndNetworkGuard,
  resetDemoState,
  switchDemoPersona,
} from './helpers/demo-session';

test.describe('03 — Cross-Role Teacher/Student Assessment, Live Exam Lockout & Guardian Isolation', () => {
  test.beforeEach(async ({ page }) => {
    await resetDemoState(page);
  });

  test('enforces teacher evaluation separation, RBAC boundaries, live exam lockout, and guardian privacy isolation', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const guard = attachConsoleAndNetworkGuard(page, {
      allowedStatuses: [403, 423],
    });

    // 1. Teacher (Dr. Kavita Rao) -> assignments, question-bank, tests, results
    await switchDemoPersona(page, 'teacher', {
      navigateTo: '/app/assignments',
    });
    await expect(
      page.getByRole('heading', {
        name: /Academic Assignments & Notices/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByText(/Author, Distribute & Evaluate/i).first(),
    ).toBeVisible();

    await page.goto('/app/question-bank', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: /Question Bank & Authoring/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/Apex Academy Class 12 Physics Bank/i).first(),
    ).toBeVisible();

    await page.goto('/app/tests', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', {
        name: /Test Builder & Immutable Snapshots/i,
      }),
    ).toBeVisible();

    await page.goto('/app/results', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', {
        name: /Results, Evaluation & Official Rankings/i,
      }),
    ).toBeVisible();
    await page.getByRole('tab', { name: /Examiner/i }).first().click();
    await expect(
      page.getByText(/Examiner|Human|Rubric/i).first(),
    ).toBeVisible();

    // 2. Student (Arjun Verma) -> RBAC boundary + Live Graded Exam Lockout
    await switchDemoPersona(page, 'student', {
      navigateTo: '/app/platform-ops',
    });
    // Operator Governance must stay locked for non-operator students
    await expect(
      page.getByRole('tab', { name: /Operator Governance \(Locked\)/i }),
    ).toBeVisible();

    await page.goto('/admin', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', {
        name: /You don't have access to this space|Access denied for Platform Admin Workspace/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', {
        name: /^(Platform Operations Hub|Platform Admin Workspace)$/,
      }),
    ).toHaveCount(0);

    // Navigate to /app/exams and start a graded Examination attempt
    await page.goto('/app/exams', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', {
        name: /Examinations, Timed Lobby & Practice Runner/i,
      }),
    ).toBeVisible();

    const examCard = page
      .locator('article')
      .filter({ hasText: /Class 12 Electrostatics & Gauss Law Midterm/i })
      .first();
    await expect(examCard).toBeVisible();
    await examCard
      .getByLabel('Delivery mode')
      .selectOption('examination');
    await examCard
      .getByRole('button', { name: 'Enter Waiting Lobby' })
      .click();

    await expect(page.getByText('Pre-Test Waiting Lobby')).toBeVisible();

    // Snapshot specifies preTestCountdownSeconds: 10 (enforced server-side).
    // Wait out the lobby countdown cleanly before starting attempt.
    await page.waitForTimeout(10_800);
    await page
      .getByRole('button', { name: 'Refresh Server Countdown' })
      .click();
    await page.getByRole('button', { name: 'Start Attempt Now' }).click();

    await expect(
      page.getByText('Status: In Progress', { exact: false }),
    ).toBeVisible({ timeout: 15_000 });

    // Open Study Buddy AI Companion during active graded Examination -> Lockout Shield active
    await page
      .locator('[data-tour="ai-companion-trigger"]')
      .click();
    const companionDrawer = page.getByRole('dialog', {
      name: /Study Buddy Companion/i,
    });
    await expect(companionDrawer).toBeVisible();
    await expect(
      companionDrawer.getByRole('status', {
        name: 'Study Buddy is paused during your exam',
      }),
    ).toBeVisible();
    await expect(
      companionDrawer.getByLabel('Ask Study Buddy'),
    ).toHaveCount(0);

    await companionDrawer.getByRole('button', { name: 'Close' }).first().click();

    // Submit the graded exam attempt cleanly
    await page
      .getByRole('button', { name: 'Prepare to Submit Attempt' })
      .click();
    await page
      .getByRole('button', { name: /Confirm & Submit Attempt/i })
      .click();
    await expect(
      page.getByText('Attempt Finalized & Submitted'),
    ).toBeVisible({ timeout: 15_000 });

    // Re-open Companion -> CompanionProvider fetches fresh context on open and clears lockout
    const unlockContextResponse = page.waitForResponse(
      (res) =>
        res.url().includes('/api/workspace/companion/context') &&
        res.request().method() === 'GET' &&
        res.ok(),
      { timeout: 15_000 },
    );
    await page.locator('[data-tour="ai-companion-trigger"]').click();
    await expect(companionDrawer).toBeVisible();
    await unlockContextResponse;
    await expect(
      companionDrawer.getByRole('tablist', {
        name: 'Study Buddy AI Companion modes',
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      companionDrawer.getByRole('status', {
        name: 'Study Buddy is paused during your exam',
      }),
    ).toHaveCount(0);

    // 3. Guardian (Sunita Verma) -> strict privacy isolation
    await switchDemoPersona(page, 'guardian_observer', {
      navigateTo: '/app',
    });
    await expect(
      page.getByRole('heading', { name: /Welcome, Sunita Verma/i }),
    ).toBeVisible();

    await page.locator('[data-tour="ai-companion-trigger"]').click();
    await expect(companionDrawer).toBeVisible();
    await expect(companionDrawer).toContainText(
      "Using your syllabus, today's plan & weak topics — private to you",
    );

    // Arjun Verma's private study items/notes must NEVER leak into Sunita's Companion context
    const drawerText = await companionDrawer.innerText();
    expect(drawerText).not.toMatch(/Arjun Personal|Weak-Topic Formula Sheet/i);

    guard.assertClean('cross-role assessment, live exam lockout, and guardian isolation');
  });
});
