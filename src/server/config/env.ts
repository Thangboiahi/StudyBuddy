import 'server-only';
import { z } from 'zod';
import {
  isPlaceholderValue,
  normalizeRuntimeAppEnv,
  publicEnvSchema,
} from '@/lib/env/public';

export { isPlaceholderValue };

const optionalSecretString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined))
  .refine(
    (value) => {
      if (!value) {
        return true;
      }
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Must be a valid http(s) URL when provided' },
  );

const serverOnlyEnvSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  APP_URL: optionalHttpUrl.transform(
    (value) => value ?? 'http://localhost:3000',
  ),
  GEMINI_API_KEY: optionalSecretString,
  FIREBASE_PROJECT_ID: optionalSecretString,
  FIREBASE_CLIENT_EMAIL: optionalSecretString,
  FIREBASE_PRIVATE_KEY: optionalSecretString,
  GCP_PROJECT_ID: optionalSecretString,
  GCP_REGION: optionalSecretString,
  GCS_MEDIA_BUCKET: optionalSecretString,
  CLOUD_RUN_API_BASE_URL: optionalHttpUrl,
  GOOGLE_CALENDAR_CLIENT_ID: optionalSecretString,
  GOOGLE_CALENDAR_CLIENT_SECRET: optionalSecretString,
  GOOGLE_CALENDAR_REDIRECT_URI: optionalHttpUrl,
  ENABLE_GUARDIAN_SUPERVISION: optionalSecretString,
  STUDY_BUDDY_DEMO_MODE: optionalSecretString,
  ALLOW_DEMO_MODE_IN_PREVIEW: optionalSecretString,
  FIREBASE_AUTH_EMULATOR_HOST: optionalSecretString,
  FIRESTORE_EMULATOR_HOST: optionalSecretString,
});

export const serverEnvSchema = publicEnvSchema.merge(serverOnlyEnvSchema);

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export interface FirebaseAdminConfig {
  readonly projectId: string;
  readonly clientEmail: string;
  readonly privateKey: string;
}

/**
 * Validates server + public environment variables against the `.env.example` contract.
 * Optional Phase 2-7 cloud credentials safely resolve to `undefined` when left blank
 * so local development, CI, and production builds do not crash before provisioning.
 */
export function parseServerEnv(
  raw: Record<string, string | undefined>,
): ServerEnv {
  return serverEnvSchema.parse({
    NODE_ENV:
      raw.NODE_ENV && raw.NODE_ENV.trim().length > 0
        ? raw.NODE_ENV.trim()
        : undefined,
    APP_URL: raw.APP_URL,
    NEXT_PUBLIC_APP_URL: raw.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_APP_ENV:
      raw.NEXT_PUBLIC_APP_ENV && raw.NEXT_PUBLIC_APP_ENV.trim().length > 0
        ? raw.NEXT_PUBLIC_APP_ENV.trim()
        : undefined,
    GEMINI_API_KEY: raw.GEMINI_API_KEY,
    NEXT_PUBLIC_FIREBASE_API_KEY: raw.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: raw.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: raw.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
      raw.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      raw.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: raw.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FCM_VAPID_KEY: raw.NEXT_PUBLIC_FCM_VAPID_KEY,
    FIREBASE_PROJECT_ID: raw.FIREBASE_PROJECT_ID,
    FIREBASE_CLIENT_EMAIL: raw.FIREBASE_CLIENT_EMAIL,
    FIREBASE_PRIVATE_KEY: raw.FIREBASE_PRIVATE_KEY,
    GCP_PROJECT_ID: raw.GCP_PROJECT_ID,
    GCP_REGION: raw.GCP_REGION,
    GCS_MEDIA_BUCKET: raw.GCS_MEDIA_BUCKET,
    CLOUD_RUN_API_BASE_URL: raw.CLOUD_RUN_API_BASE_URL,
    GOOGLE_CALENDAR_CLIENT_ID: raw.GOOGLE_CALENDAR_CLIENT_ID,
    GOOGLE_CALENDAR_CLIENT_SECRET: raw.GOOGLE_CALENDAR_CLIENT_SECRET,
    GOOGLE_CALENDAR_REDIRECT_URI: raw.GOOGLE_CALENDAR_REDIRECT_URI,
    ENABLE_GUARDIAN_SUPERVISION: raw.ENABLE_GUARDIAN_SUPERVISION,
    STUDY_BUDDY_DEMO_MODE: raw.STUDY_BUDDY_DEMO_MODE,
    ALLOW_DEMO_MODE_IN_PREVIEW: raw.ALLOW_DEMO_MODE_IN_PREVIEW,
    FIREBASE_AUTH_EMULATOR_HOST: raw.FIREBASE_AUTH_EMULATOR_HOST,
    FIRESTORE_EMULATOR_HOST: raw.FIRESTORE_EMULATOR_HOST,
    NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE: raw.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE,
  });
}

export function getServerEnv(): ServerEnv {
  return parseServerEnv({
    ...process.env,
    NEXT_PUBLIC_APP_ENV: normalizeRuntimeAppEnv(
      process.env.NEXT_PUBLIC_APP_ENV,
      process.env.NODE_ENV,
    ),
  });
}

export function getFirebaseAdminConfig(
  rawEnv?: ServerEnv,
): FirebaseAdminConfig | null {
  const env = rawEnv ?? getServerEnv();
  const projectId = env.FIREBASE_PROJECT_ID;
  const clientEmail = env.FIREBASE_CLIENT_EMAIL;
  const rawPrivateKey = env.FIREBASE_PRIVATE_KEY;

  if (
    isPlaceholderValue(projectId) ||
    isPlaceholderValue(clientEmail) ||
    isPlaceholderValue(rawPrivateKey) ||
    !projectId ||
    !clientEmail ||
    !rawPrivateKey
  ) {
    return null;
  }

  return {
    projectId,
    clientEmail,
    privateKey: rawPrivateKey.replaceAll('\\n', '\n'),
  };
}

export const DEFAULT_EMULATOR_PROJECT_ID = 'demo-study-buddy-local';

export interface FirebaseEmulatorConfig {
  readonly authEmulatorHost: string | null;
  readonly firestoreEmulatorHost: string | null;
  readonly enabled: boolean;
}

export type RuntimePersistenceMode =
  | 'demo'
  | 'firebase_emulator'
  | 'firebase_live'
  | 'unconfigured';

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

/**
 * Dynamically reads local Firebase Emulator host settings.
 * Production fail-closed guard: when NODE_ENV === 'production', emulator hosts
 * are ALWAYS disabled regardless of environment variables.
 */
export function getFirebaseEmulatorConfig(): FirebaseEmulatorConfig {
  if (process.env.NODE_ENV === 'production') {
    return {
      authEmulatorHost: null,
      firestoreEmulatorHost: null,
      enabled: false,
    };
  }

  const rawAuth = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim() || '';
  const rawFirestore = process.env.FIRESTORE_EMULATOR_HOST?.trim() || '';

  const authEmulatorHost =
    rawAuth && !isPlaceholderValue(rawAuth) ? rawAuth : null;
  const firestoreEmulatorHost =
    rawFirestore && !isPlaceholderValue(rawFirestore) ? rawFirestore : null;

  return {
    authEmulatorHost,
    firestoreEmulatorHost,
    enabled: authEmulatorHost !== null || firestoreEmulatorHost !== null,
  };
}

/**
 * Determines the active runtime persistence & identity mode in strict precedence order:
 * 1. demo (when demo mode is enabled and permitted)
 * 2. firebase_emulator (non-production only, when emulator host env vars are set)
 * 3. firebase_live (when complete Firebase Admin credentials are configured)
 * 4. unconfigured (fail-closed)
 */
export function getRuntimePersistenceMode(): RuntimePersistenceMode {
  if (isDemoModeEnabled()) {
    return 'demo';
  }

  if (getFirebaseEmulatorConfig().enabled) {
    return 'firebase_emulator';
  }

  if (getFirebaseAdminConfig() !== null) {
    return 'firebase_live';
  }

  return 'unconfigured';
}

/**
 * Mandatory ADR-0008 pre-release legal gate feature flag.
 * Defaults to `false` in every environment unless explicitly set to `"true"` or `"1"`.
 */
export function isGuardianSupervisionEnabled(
  rawValue: string | undefined = process.env.ENABLE_GUARDIAN_SUPERVISION,
): boolean {
  if (!rawValue) {
    return false;
  }
  const normalized = rawValue.trim().toLowerCase();
  return normalized === 'true' || normalized === '1';
}
