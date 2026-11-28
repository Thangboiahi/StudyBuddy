const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

/**
 * Sanitizes a post-authentication `returnTo` / `next` return URL per ADR-0003.
 * Only permits same-origin relative paths starting with a single `/`.
 * Rejects protocol-relative URLs (`//`), full schemes (`http:`, `https:`, `javascript:`),
 * backslashes, and control characters.
 */
export function sanitizeReturnUrl(
  candidate: string | null | undefined,
  fallback = '/app',
): string {
  const safeFallback = isSafeRelativePath(fallback) ? fallback : '/app';

  if (typeof candidate !== 'string') {
    return safeFallback;
  }

  const trimmed = candidate.trim();
  if (!isSafeRelativePath(trimmed)) {
    return safeFallback;
  }

  return trimmed;
}

export const sanitizeReturnTo = sanitizeReturnUrl;

export function buildSignInUrl(
  returnTo?: string | null,
  fallback = '/app',
): string {
  const safeReturnTo = sanitizeReturnTo(returnTo, fallback);
  return `/auth/sign-in?returnTo=${encodeURIComponent(safeReturnTo)}`;
}

function isSafeRelativePath(value: string): boolean {
  if (!value.startsWith('/')) {
    return false;
  }
  if (value.startsWith('//') || value.startsWith('/\\')) {
    return false;
  }
  if (value.includes('\\') || CONTROL_CHAR_PATTERN.test(value)) {
    return false;
  }

  try {
    const parsed = new URL(value, 'https://studybuddy.invalid');
    if (parsed.origin !== 'https://studybuddy.invalid') {
      return false;
    }
    return parsed.pathname.startsWith('/');
  } catch {
    return false;
  }
}
