import 'server-only';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import {
  DEFAULT_EMULATOR_PROJECT_ID,
  getFirebaseAdminConfig,
  getFirebaseEmulatorConfig,
} from '@/server/config/env';

export type FirebaseAdminTargetKind = 'auth' | 'firestore';

function isEmulatorConfiguredForKind(kind: FirebaseAdminTargetKind): boolean {
  const emulator = getFirebaseEmulatorConfig();
  if (!emulator.enabled) {
    return false;
  }
  return kind === 'auth'
    ? emulator.authEmulatorHost !== null
    : emulator.firestoreEmulatorHost !== null;
}

export function isFirebaseAdminConfiguredForAuth(): boolean {
  return (
    getFirebaseAdminConfig() !== null || isEmulatorConfiguredForKind('auth')
  );
}

export function isFirebaseAdminConfiguredForFirestore(): boolean {
  return (
    getFirebaseAdminConfig() !== null ||
    isEmulatorConfiguredForKind('firestore')
  );
}

/**
 * Returns an initialized Firebase Admin `App` for either live Firebase Admin
 * credentials or local Firebase Emulator Suite (non-production only), or `null`
 * when neither is configured so callers can throw their own domain-specific
 * `AUTH_NOT_CONFIGURED` / `PERSISTENCE_NOT_CONFIGURED` errors.
 */
export function getOrInitFirebaseAdminApp(
  baseAppName: string,
  kind: FirebaseAdminTargetKind,
): App | null {
  if (isEmulatorConfiguredForKind(kind)) {
    const projectId =
      process.env.FIREBASE_PROJECT_ID?.trim() || DEFAULT_EMULATOR_PROJECT_ID;
    const appName = `${baseAppName}-emulator-${projectId}`;
    const existing = getApps().find((candidate) => candidate.name === appName);
    if (existing) {
      return existing;
    }
    return initializeApp({ projectId }, appName);
  }

  const config = getFirebaseAdminConfig();
  if (!config) {
    return null;
  }

  const appName = `${baseAppName}-live-${config.projectId}`;
  const existing = getApps().find((candidate) => candidate.name === appName);
  if (existing) {
    return existing;
  }

  return initializeApp(
    {
      credential: cert({
        projectId: config.projectId,
        clientEmail: config.clientEmail,
        privateKey: config.privateKey,
      }),
      projectId: config.projectId,
    },
    appName,
  );
}
