import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  exchangeOAuthAuthorizationCode,
  issueClientCredentialsToken,
} from '@/server/developer-platform/developer-platform-service';
import type { DeveloperScope } from '@/server/developer-platform/types';
import {
  developerScopeSchema,
  mapV1ErrorToResponse,
  safeV1IdSchema,
  v1InvalidJsonResponse,
  v1Json,
  v1ValidationErrorResponse,
} from '../../_helpers';

const scopeFieldSchema = z
  .union([
    z.string().trim().min(1),
    z.array(developerScopeSchema).min(1),
  ])
  .optional();

const clientCredentialsGrantSchema = z
  .object({
    grant_type: z.literal('client_credentials'),
    app_id: safeV1IdSchema.optional(),
    client_id: safeV1IdSchema,
    client_secret: z.string().trim().min(8).max(256),
    scope: scopeFieldSchema,
    ttl_seconds: z.number().int().min(60).max(3600).optional(),
  })
  .strict();

const authorizationCodeGrantSchema = z
  .object({
    grant_type: z.literal('authorization_code'),
    app_id: safeV1IdSchema.optional(),
    client_id: safeV1IdSchema,
    client_secret: z.string().trim().min(8).max(256).optional(),
    code: z.string().trim().min(8).max(256),
    redirect_uri: z.string().trim().min(1).max(2048),
    code_verifier: z.string().trim().min(16).max(256),
    ttl_seconds: z.number().int().min(60).max(3600).optional(),
  })
  .strict();

const oauthTokenRequestSchema = z.discriminatedUnion('grant_type', [
  clientCredentialsGrantSchema,
  authorizationCodeGrantSchema,
]);

function parseScopesList(
  rawScope: string | DeveloperScope[] | undefined,
): DeveloperScope[] | undefined {
  if (!rawScope) {
    return undefined;
  }
  if (Array.isArray(rawScope)) {
    return rawScope;
  }
  const tokens = rawScope
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  return tokens as DeveloperScope[];
}

export async function POST(request: Request): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return v1InvalidJsonResponse();
  }

  const parsed = oauthTokenRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return v1ValidationErrorResponse(parsed.error);
  }

  try {
    if (parsed.data.grant_type === 'client_credentials') {
      const requestedScopes = parseScopesList(parsed.data.scope);
      const issued = await issueClientCredentialsToken({
        appId: parsed.data.app_id,
        credentialId: parsed.data.client_id,
        clientSecret: parsed.data.client_secret,
        scopes: requestedScopes,
        tokenTtlSeconds: parsed.data.ttl_seconds,
      });

      return v1Json(
        {
          access_token: issued.accessTokenOnce,
          token_type: issued.tokenType,
          expires_in: issued.expiresInSeconds,
          scope: issued.tokenRecord.scopes.join(' '),
          environment: issued.tokenRecord.environment,
        },
        200,
      );
    }

    const exchanged = await exchangeOAuthAuthorizationCode({
      appId: parsed.data.app_id,
      credentialId: parsed.data.client_id,
      clientSecret: parsed.data.client_secret,
      authorizationCode: parsed.data.code,
      redirectUri: parsed.data.redirect_uri,
      codeVerifier: parsed.data.code_verifier,
      tokenTtlSeconds: parsed.data.ttl_seconds,
    });

    return v1Json(
      {
        access_token: exchanged.accessTokenOnce,
        token_type: exchanged.tokenType,
        expires_in: exchanged.expiresInSeconds,
        scope: exchanged.tokenRecord.scopes.join(' '),
        environment: exchanged.tokenRecord.environment,
      },
      200,
    );
  } catch (error) {
    return mapV1ErrorToResponse(error);
  }
}
