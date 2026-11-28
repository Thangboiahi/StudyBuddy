import { z } from 'zod';

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z
    .enum(['development', 'staging', 'production', 'test'])
    .default('development'),
  NEXT_PUBLIC_FIREBASE_API_KEY: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: optionalNonEmptyString,
  NEXT_PUBLIC_FIREBASE_APP_ID: optionalNonEmptyString,
  NEXT_PUBLIC_FCM_VAPID_KEY: optionalNonEmptyString,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(
  raw: Record<string, string | undefined>,
): PublicEnv {
  const normalized = {
    NEXT_PUBLIC_APP_ENV:
      raw.NEXT_PUBLIC_APP_ENV && raw.NEXT_PUBLIC_APP_ENV.trim().length > 0
        ? raw.NEXT_PUBLIC_APP_ENV.trim()
        : undefined,
    NEXT_PUBLIC_FIREBASE_API_KEY: raw.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: raw.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: raw.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET:
      raw.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      raw.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: raw.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FCM_VAPID_KEY: raw.NEXT_PUBLIC_FCM_VAPID_KEY,
  };

  return publicEnvSchema.parse(normalized);
}

export function getPublicEnv(): PublicEnv {
  return parsePublicEnv({
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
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
    NEXT_PUBLIC_FCM_VAPID_KEY: process.env.NEXT_PUBLIC_FCM_VAPID_KEY,
  });
}
