import { expect, test } from '@playwright/test';
import {
  attachConsoleAndNetworkGuard,
  expandSidebarMoreTools,
  resetDemoState,
  switchDemoPersona,
} from './helpers/demo-session';

test.describe('02 — Learner Loop, Onboarding, Help Center & AI Companion', () => {
  test.beforeEach(async ({ page }) => {
    await resetDemoState(page);
  });

  test('completes onboarding wizard & tour, traverses learner loop, uses help center, and exercises dual-mode AI companion', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const guard = attachConsoleAndNetworkGuard(page);

    await switchDemoPersona(page, 'independent_learner', {
      navigateTo: '/app',
    });

    // Clear persisted onboarding flags for deterministic first-run state
    await page.evaluate(() => {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('sb_onboarding_v1:')) {
          window.localStorage.removeItem(key);
        }
      }
    });
    await page.reload({ waitUntil: 'load' });

    // 1. 60-Second Setup Wizard (Steps 1 -> 2 -> 3) + Spotlight Tour
    await expect(
      page.getByRole('button', { name: 'Start 60-Second Setup' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Start 60-Second Setup' }).click();

    const wizardDialog = page.getByRole('dialog', {
      name: /Welcome to Study Buddy/i,
    });
    await expect(wizardDialog).toBeVisible();
    await expect(wizardDialog).toContainText('Step 1 of 3');
    await wizardDialog.getByRole('button', { name: /Next step/i }).click();
    await expect(wizardDialog).toContainText('Step 2 of 3');
    await wizardDialog.getByRole('button', { name: /Next step/i }).click();
    await expect(wizardDialog).toContainText('Step 3 of 3');

    await wizardDialog
      .getByRole('button', { name: /Start Interactive Guided Tour/i })
      .click();

    const spotlight = page.getByTestId('spotlight-tour-overlay');
    await expect(spotlight).toBeVisible();
    await spotlight.getByRole('button', { name: /^Next$/i }).click();
    await spotlight.getByRole('button', { name: /^Back$/i }).click();
    await page.keyboard.press('Escape');
    await expect(spotlight).toBeHidden();

    // 2. Study Planner: verify Phase 26 compact header, More overflow menu & ActionDrawerForm
    await page.goto('/app/planner', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: /Study Planner/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'More actions' }).first(),
    ).toBeVisible();
    await page
      .getByRole('button', { name: /New Study Plan|Add Task/i })
      .first()
      .click();
    const plannerDrawer = page.getByRole('dialog').last();
    await expect(plannerDrawer).toBeVisible();
    await plannerDrawer
      .getByRole('button', { name: /Close|Cancel/i })
      .first()
      .click();

    // Verify slim sidebar More tools disclosure exposes secondary learner tools
    await expandSidebarMoreTools(page);
    await expect(
      page
        .locator('[data-tour="sidebar-nav"]')
        .getByRole('link', { name: /Prompt Studio/i }),
    ).toBeVisible();

    // 3. Progress: Dual-Ring Schedule Coverage vs Measured Mastery
    await page.goto('/app/progress', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', {
        name: /Unified Progress & Learning Loop/i,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Schedule Coverage/i).first()).toBeVisible();
    await expect(page.getByText(/Measured Mastery/i).first()).toBeVisible();

    // 4. Syllabus, Resources, Prompt Studio (0 Credits), Imports
    await page.goto('/app/syllabus', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', {
        name: /Syllabus & Curriculum Taxonomy/i,
      }),
    ).toBeVisible();

    await page.goto('/app/resources', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: /Reusable Resource Library/i }),
    ).toBeVisible();

    await page.goto('/app/prompt-studio', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: 'Prompt Studio' }),
    ).toBeVisible();
    await page
      .getByRole('button', { name: /Generate Prompt \(0 Credits\)/i })
      .click();
    await expect(
      page.getByText(/0 AI credits|Prompt generated/i).first(),
    ).toBeVisible();

    await page.goto('/app/imports', { waitUntil: 'load' });
    await expect(
      page.getByRole('heading', { name: /JSON Import Centre/i }),
    ).toBeVisible();

    // 5. Contextual Page Guide Drawer -> /app/help -> Search "JSON" + Sample Templates
    await page
      .getByRole('button', {
        name: 'Open contextual guide, tours and setup wizard',
      })
      .click();
    await page
      .getByRole('menuitem', { name: /Page Guide \(This Screen\)/i })
      .click();
    const guideDrawer = page.getByRole('dialog').last();
    await expect(guideDrawer).toBeVisible();
    await guideDrawer
      .getByRole('link', { name: /Browse Full Help Center/i })
      .click();
    await page.waitForURL((url) => url.pathname === '/app/help', {
      timeout: 15_000,
    });

    await page.goto(
      '/app/help?article=json-import-validation-and-staging',
      { waitUntil: 'load' },
    );
    const articleDrawer = page.getByRole('dialog').last();
    await expect(articleDrawer).toBeVisible();
    await articleDrawer.getByRole('button', { name: 'Close' }).first().click();

    await page.getByLabel('Search tutorials and guides').fill('JSON');
    await expect(
      page.getByText(/JSON Import Centre: Validation/i).first(),
    ).toBeVisible();

    await page.getByRole('tab', { name: /Sample Templates/i }).click();
    await expect(
      page.getByLabel('Search starter templates'),
    ).toBeVisible();

    // 6. Open Study Buddy Companion via Ctrl+K -> Free Prompt Helper (0 Credits) -> AI Tutor
    await page.keyboard.press('Control+k');
    const cmdInput = page.getByRole('combobox', {
      name: 'Search workspaces and commands',
    });
    await expect(cmdInput).toBeVisible();
    await cmdInput.fill('companion');
    await page.keyboard.press('Enter');

    const companionDrawer = page.getByRole('dialog', {
      name: /Study Buddy Companion/i,
    });
    await expect(companionDrawer).toBeVisible();

    await companionDrawer
      .getByRole('tab', { name: /Free Prompt Helper/i })
      .click();
    await companionDrawer
      .getByRole('button', { name: /Generate Grounded Prompt/i })
      .click();
    await expect(companionDrawer).toContainText('0 Credits Used');

    await companionDrawer
      .getByRole('tab', { name: /AI Tutor/i })
      .click();

    // Ensure Integrated AI consent is enabled if Consent Gate is displayed
    const consentBtn = companionDrawer.getByRole('button', {
      name: /Accept & Enable Integrated Tutor/i,
    });
    if (await consentBtn.isVisible().catch(() => false)) {
      await consentBtn.click();
    }

    const askInput = companionDrawer.getByLabel('Ask Study Buddy');
    await expect(askInput).toBeVisible();
    await expect(companionDrawer).toContainText('credits left');
    const beforeQuotaText = await companionDrawer
      .getByText(/\d+\s*\/\s*\d+\s*credits left/i)
      .innerText();
    const beforeMatch = beforeQuotaText.match(/(\d+)\s*\/\s*\d+\s*credits left/i);
    expect(beforeMatch).not.toBeNull();
    const beforeCredits = Number.parseInt(beforeMatch![1]!, 10);

    const promptMsg =
      'Give me a non-destructive 30-minute revision block for my weak syllabus topics.';
    await askInput.fill(promptMsg);
    await companionDrawer.getByRole('button', { name: /^Send$/i }).click();

    await expect(companionDrawer.getByText(promptMsg)).toBeVisible({
      timeout: 15_000,
    });
    await expect(companionDrawer).toContainText(`${beforeCredits - 1} /`, {
      timeout: 15_000,
    });
    await expect(
      companionDrawer
        .getByText(/Preview — won't change your plan until you approve/i)
        .first(),
    ).toBeVisible();
    await expect(
      companionDrawer.getByText(/Suggested Plan Action/i).first(),
    ).toBeVisible();

    // Switch back and confirm Free Prompt Helper remains 0 Credits
    await companionDrawer
      .getByRole('tab', { name: /Free Prompt Helper/i })
      .click();
    await expect(companionDrawer).toContainText('0 Credits Used');

    guard.assertClean('learner loop, onboarding, help, and AI companion');
  });
});
