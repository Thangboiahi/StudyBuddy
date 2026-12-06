import 'server-only';
import { getFirebaseAdminConfig } from '@/server/config/env';

export const DEMO_PERSONA_COOKIE_NAME = '__sb_demo_persona';

/**
 * Dynamically evaluates whether Interactive Demo Mode is enabled.
 * Never cached at module load time so tests and runtime guards stay fail-closed.
 *
 * Production fail-closed guard:
 * When NODE_ENV === 'production', returns false UNLESS
 * ALLOW_DEMO_MODE_IN_PREVIEW === 'true' is explicitly set AND live Firebase Admin
 * production credentials are NOT active.
 */
export function isDemoModeEnabled(): boolean {
  if (process.env.STUDY_BUDDY_DEMO_MODE !== 'true') {
    return false;
  }

  if (process.env.NODE_ENV === 'production') {
    if (process.env.ALLOW_DEMO_MODE_IN_PREVIEW !== 'true') {
      return false;
    }

    if (getFirebaseAdminConfig() !== null) {
      return false;
    }
  }

  return true;
}
