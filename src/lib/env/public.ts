import { z } from 'zod';

const optionalNonEmptyString = z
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

const PLACEHOLDER_PREFIXES = ['placeholder', 'your-', 'changeme', 'example'] as const;

export function isPlaceholderValue(value?: string | null): boolean {
  if (!value) {
    return true;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized.length === 0) {
    return true;
  }
  return PLACEHOLDER_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z
    .enum(['development', 'staging', 'production', 'test'])
    .default('development'),
  NEXT_PUBLIC_APP_URL: optionalHttpUrl,
  NEXT_PUBLIC_FIREBASE_API_KEY: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_APP_ID: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: optionalHttpUrl,
  NEXT_PUBLIC_FCM_VAPID_KEY: optionalNonEmptyString,
  NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE: optionalNonEmptyString,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export interface FirebaseClientConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly storageBucket?: string;
  readonly messagingSenderId?: string;
  readonly appId?: string;
}

export function parsePublicEnv(
  raw: Record<string, string | undefined>,
): PublicEnv {
  const normalized = {
    NEXT_PUBLIC_APP_ENV:
      raw.NEXT_PUBLIC_APP_ENV && raw.NEXT_PUBLIC_APP_ENV.trim().length > 0
        ? raw.NEXT_PUBLIC_APP_ENV.trim()
        : undefined,
    NEXT_PUBLIC_APP_URL: raw.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_FIREBASE_API_KEY: raw.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: raw.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: raw.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
      raw.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      raw.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: raw.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL:
      raw.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL,
    NEXT_PUBLIC_FCM_VAPID_KEY: raw.NEXT_PUBLIC_FCM_VAPID_KEY,
    NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE: raw.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE,
  };

  return publicEnvSchema.parse(normalized);
}

const VALID_APP_ENVS = new Set(['development', 'staging', 'production', 'test']);

export function normalizeRuntimeAppEnv(
  rawValue: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): 'development' | 'staging' | 'production' | 'test' {
  const trimmed = rawValue?.trim();
  if (trimmed && VALID_APP_ENVS.has(trimmed)) {
    return trimmed as 'development' | 'staging' | 'production' | 'test';
  }
  return nodeEnv === 'production' ? 'production' : 'development';
}

export function getPublicEnv(): PublicEnv {
  return parsePublicEnv({
    NEXT_PUBLIC_APP_ENV: normalizeRuntimeAppEnv(
      process.env.NEXT_PUBLIC_APP_ENV,
      process.env.NODE_ENV,
    ),
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL,
    NEXT_PUBLIC_FCM_VAPID_KEY: process.env.NEXT_PUBLIC_FCM_VAPID_KEY,
    NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE:
      process.env.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE,
  });
}

export function getFirebaseAuthEmulatorUrl(rawEnv?: PublicEnv): string | null {
  if (process.env.NODE_ENV === 'production') {
    return null;
  }
  const env = rawEnv ?? getPublicEnv();
  const url = env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL;
  if (!url || isPlaceholderValue(url)) {
    return null;
  }
  return url.replace(/\/+$/, '');
}

export function getFirebaseClientConfig(
  rawEnv?: PublicEnv,
): FirebaseClientConfig | null {
  const env = rawEnv ?? getPublicEnv();
  const apiKey = env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const authDomain = env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const projectId = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (
    isPlaceholderValue(apiKey) ||
    isPlaceholderValue(authDomain) ||
    isPlaceholderValue(projectId) ||
    !apiKey ||
    !authDomain ||
    !projectId
  ) {
    const emulatorUrl = getFirebaseAuthEmulatorUrl(env);
    if (emulatorUrl) {
      return {
        apiKey: 'demo-api-key',
        authDomain: 'localhost',
        projectId:
          projectId && !isPlaceholderValue(projectId)
            ? projectId
            : 'demo-study-buddy-local',
      };
    }
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    ...(env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET &&
    !isPlaceholderValue(env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET)
      ? { storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET }
      : {}),
    ...(env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID &&
    !isPlaceholderValue(env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID)
      ? { messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID }
      : {}),
    ...(env.NEXT_PUBLIC_FIREBASE_APP_ID &&
    !isPlaceholderValue(env.NEXT_PUBLIC_FIREBASE_APP_ID)
      ? { appId: env.NEXT_PUBLIC_FIREBASE_APP_ID }
      : {}),
  };
}

export function isPublicDemoModeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_STUDY_BUDDY_DEMO_MODE === 'true';
}
