import 'server-only';

export const CSRF_HEADER_NAME = 'x-studybuddy-csrf';
export const CSRF_HEADER_VALUE = '1';

export type CsrfRejectionReason = 'MISSING_CSRF_HEADER' | 'ORIGIN_MISMATCH';

export type CsrfValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: CsrfRejectionReason };

function parseOrigin(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed === 'null') {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function firstHeaderValue(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const first = value.split(',')[0]?.trim();
  return first && first.length > 0 ? first : null;
}

export function validateCsrfAndOrigin(
  request: Request,
  allowedOrigins?: readonly string[],
): CsrfValidationResult {
  const csrfHeader = request.headers.get(CSRF_HEADER_NAME);
  if (csrfHeader !== CSRF_HEADER_VALUE) {
    return { ok: false, reason: 'MISSING_CSRF_HEADER' };
  }

  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');
  const requestOrigin = originHeader
    ? parseOrigin(originHeader)
    : parseOrigin(refererHeader);

  if (!requestOrigin) {
    return { ok: false, reason: 'ORIGIN_MISMATCH' };
  }

  const allowedOriginSet = new Set<string>();

  const requestUrlOrigin = parseOrigin(request.url);
  if (requestUrlOrigin) {
    allowedOriginSet.add(requestUrlOrigin);
  }

  const forwardedHost = firstHeaderValue(
    request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
  );
  if (forwardedHost) {
    const forwardedProto = firstHeaderValue(
      request.headers.get('x-forwarded-proto'),
    );
    const fallbackProto = requestUrlOrigin
      ? new URL(requestUrlOrigin).protocol.replace(':', '')
      : 'https';
    const proto =
      forwardedProto === 'http' || forwardedProto === 'https'
        ? forwardedProto
        : fallbackProto;
    const hostOrigin = parseOrigin(`${proto}://${forwardedHost}`);
    if (hostOrigin) {
      allowedOriginSet.add(hostOrigin);
    }
  }

  const publicAppOrigin = parseOrigin(process.env.NEXT_PUBLIC_APP_URL);
  if (publicAppOrigin) {
    allowedOriginSet.add(publicAppOrigin);
  }

  const serverAppOrigin = parseOrigin(process.env.APP_URL);
  if (serverAppOrigin) {
    allowedOriginSet.add(serverAppOrigin);
  }

  if (allowedOrigins) {
    for (const candidate of allowedOrigins) {
      const parsed = parseOrigin(candidate);
      if (parsed) {
        allowedOriginSet.add(parsed);
      }
    }
  }

  if (!allowedOriginSet.has(requestOrigin)) {
    return { ok: false, reason: 'ORIGIN_MISMATCH' };
  }

  return { ok: true };
}
