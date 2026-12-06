import 'server-only';
import { getDemoStoreState, replaceDemoRepositories } from './store';
import { seedIdentityAndInstitutions } from './seeds/identity';
import { seedContentAndLearning } from './seeds/content';
import { seedAssessments } from './seeds/assessment';
import { seedCommerceAndEcosystem } from './seeds/ecosystem';

async function runAllSeeders(): Promise<void> {
  const state = getDemoStoreState();
  const now = new Date();
  const nowIso = now.toISOString();
  const todayDate = nowIso.slice(0, 10);

  const ctx = {
    repos: state.repositories,
    nowIso,
    todayDate,
  };

  await seedIdentityAndInstitutions(ctx);
  await seedContentAndLearning(ctx);
  await seedAssessments(ctx);
  await seedCommerceAndEcosystem(ctx);

  state.seeded = true;
}

/**
 * Idempotently populates all shared in-memory demo repositories.
 * Concurrent calls share the same initialization promise; subsequent calls return immediately.
 */
export async function ensureDemoDataSeeded(): Promise<void> {
  const state = getDemoStoreState();
  if (state.seeded) {
    return;
  }

  if (!state.seedPromise) {
    state.seedPromise = runAllSeeders().catch((error) => {
      state.seedPromise = null;
      throw error;
    });
  }

  await state.seedPromise;
}

/**
 * Replaces the shared in-memory demo store with fresh repositories and re-seeds cleanly.
 */
export async function resetDemoData(): Promise<void> {
  replaceDemoRepositories();
  await ensureDemoDataSeeded();
}
