import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildAndEnqueueSignedWebhookEvent,
  createOAuthAuthorizationCode,
  getActiveDeveloperRepository,
  getDeveloperUsageSummary,
  issueDeveloperCredential,
  listDeveloperAppsForUser,
  recordDeveloperUsage,
  recordWebhookDeliveryAttempt,
  registerDeveloperApp,
  registerWebhookEndpoint,
  revokeDeveloperCredential,
  rotateDeveloperCredential,
} from '@/server/developer-platform/developer-platform-service';
import {
  DeveloperPlatformError,
  VALID_DEVELOPER_SCOPES,
  VALID_WEBHOOK_EVENT_NAMES,
  type DeveloperScope,
  type DeveloperUsageMeterRecord,
  type WebhookDeliveryRecord,
  type WebhookEventName,
} from '@/server/developer-platform/types';
import {
  invalidJsonBodyResponse,
  mapDeveloperPortalErrorToResponse,
  noStoreJson,
  requireAuthenticatedLearnerWorkspace,
  requireValidWorkspaceCsrf,
  safeDeveloperIdSchema,
  sanitizePortalCredential,
  sanitizePortalWebhookEndpoint,
  validationErrorResponse,
} from '../_helpers';

const scopeSchema = z
  .string()
  .trim()
  .refine(
    (val): val is DeveloperScope =>
      VALID_DEVELOPER_SCOPES.has(val as DeveloperScope),
    'Scope is not in the restricted non-admin developer scope allowlist.',
  );

const webhookEventSchema = z
  .string()
  .trim()
  .refine(
    (val): val is WebhookEventName =>
      VALID_WEBHOOK_EVENT_NAMES.has(val as WebhookEventName),
    'Unsupported webhook event name.',
  );

const registerAppActionSchema = z
  .object({
    action: z.literal('register_app'),
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).optional(),
    tenantId: safeDeveloperIdSchema.nullable().optional(),
    environment: z.enum(['sandbox', 'production']).optional(),
    tier: z
      .enum([
        'developer_free',
        'developer_pro',
        'institution',
        'enterprise',
        'pay_as_you_go',
      ])
      .optional(),
    redirectUris: z.array(z.string().trim().min(1).max(2048)).max(10).optional(),
    allowedScopes: z.array(scopeSchema).min(1),
    rateLimitPerMinute: z.number().int().min(1).max(100000).optional(),
  })
  .strict();

const issueCredentialActionSchema = z
  .object({
    action: z.literal('issue_credential'),
    appId: safeDeveloperIdSchema,
    scopes: z.array(scopeSchema).min(1).optional(),
    expiresAt: z.string().trim().nullable().optional(),
  })
  .strict();

const rotateCredentialActionSchema = z
  .object({
    action: z.literal('rotate_credential'),
    credentialId: safeDeveloperIdSchema,
    expiresAt: z.string().trim().nullable().optional(),
  })
  .strict();

const revokeCredentialActionSchema = z
  .object({
    action: z.literal('revoke_credential'),
    credentialId: safeDeveloperIdSchema,
  })
  .strict();

const authorizeOAuthActionSchema = z
  .object({
    action: z.literal('authorize_oauth'),
    appId: safeDeveloperIdSchema,
    redirectUri: z.string().trim().min(1).max(2048),
    scopes: z.array(scopeSchema).min(1),
    codeChallenge: z.string().trim().min(16).max(256),
    codeChallengeMethod: z.literal('S256').optional(),
    ttlSeconds: z.number().int().min(30).max(600).optional(),
  })
  .strict();

const registerWebhookActionSchema = z
  .object({
    action: z.literal('register_webhook'),
    appId: safeDeveloperIdSchema,
    url: z.string().trim().min(1).max(2048),
    subscribedEvents: z.array(webhookEventSchema).min(1),
  })
  .strict();

const testWebhookActionSchema = z
  .object({
    action: z.literal('test_webhook'),
    appId: safeDeveloperIdSchema,
    endpointId: safeDeveloperIdSchema,
    eventName: webhookEventSchema,
    signingSecret: z.string().trim().min(8).max(256).optional(),
    data: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const recordDeliveryResultActionSchema = z
  .object({
    action: z.literal('record_delivery_result'),
    deliveryId: safeDeveloperIdSchema,
    succeeded: z.boolean(),
    errorMessage: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

const developerPortalActionSchema = z.discriminatedUnion('action', [
  registerAppActionSchema,
  issueCredentialActionSchema,
  rotateCredentialActionSchema,
  revokeCredentialActionSchema,
  authorizeOAuthActionSchema,
  registerWebhookActionSchema,
  testWebhookActionSchema,
  recordDeliveryResultActionSchema,
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const repo = getActiveDeveloperRepository();
    if (!repo.isConfigured()) {
      return noStoreJson(
        {
          error: {
            code: 'PERSISTENCE_NOT_CONFIGURED',
            message:
              'Developer platform persistence is not configured in this environment.',
          },
        },
        503,
      );
    }

    const url = new URL(request.url);
    const tenantId = url.searchParams.get('tenantId')?.trim() || null;

    const apps = await listDeveloperAppsForUser(
      auth.session.userId,
      tenantId,
      repo,
    );

    const credentialsByApp: Record<
      string,
      Array<ReturnType<typeof sanitizePortalCredential>>
    > = {};
    const webhooksByApp: Record<
      string,
      Array<ReturnType<typeof sanitizePortalWebhookEndpoint>>
    > = {};
    const deliveriesByApp: Record<string, WebhookDeliveryRecord[]> = {};
    const usageByApp: Record<string, DeveloperUsageMeterRecord> = {};

    for (const app of apps) {
      const [creds, webhooks, deliveries, usage] = await Promise.all([
        repo.listCredentialsByApp(app.id),
        repo.listWebhookEndpointsByApp(app.id),
        repo.listWebhookDeliveriesByApp(app.id),
        getDeveloperUsageSummary(app.id, undefined, repo),
      ]);

      credentialsByApp[app.id] = creds.map(sanitizePortalCredential);
      webhooksByApp[app.id] = webhooks.map(sanitizePortalWebhookEndpoint);
      deliveriesByApp[app.id] = deliveries;
      usageByApp[app.id] = usage;
    }

    return noStoreJson(
      {
        apps,
        credentialsByApp,
        webhooksByApp,
        deliveriesByApp,
        usageByApp,
      },
      200,
    );
  } catch (error) {
    return mapDeveloperPortalErrorToResponse(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const csrfFailure = requireValidWorkspaceCsrf(request);
  if (csrfFailure) {
    return csrfFailure;
  }

  const auth = await requireAuthenticatedLearnerWorkspace(request);
  if (!auth.ok) {
    return auth.response;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return invalidJsonBodyResponse();
  }

  const parsed = developerPortalActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  try {
    const repo = getActiveDeveloperRepository();
    if (!repo.isConfigured()) {
      throw new DeveloperPlatformError(
        'PERSISTENCE_NOT_CONFIGURED',
        'Developer platform persistence is not configured in this environment.',
      );
    }

    switch (parsed.data.action) {
      case 'register_app': {
        const app = await registerDeveloperApp(
          {
            ownerUserId: auth.session.userId,
            tenantId: parsed.data.tenantId ?? null,
            name: parsed.data.name,
            description: parsed.data.description,
            environment: parsed.data.environment,
            tier: parsed.data.tier,
            redirectUris: parsed.data.redirectUris,
            allowedScopes: parsed.data.allowedScopes,
            rateLimitPerMinute: parsed.data.rateLimitPerMinute,
          },
          repo,
        );
        return noStoreJson({ app }, 201);
      }

      case 'issue_credential': {
        const issued = await issueDeveloperCredential(
          {
            appId: parsed.data.appId,
            actorUserId: auth.session.userId,
            scopes: parsed.data.scopes,
            expiresAt: parsed.data.expiresAt,
          },
          repo,
        );
        return noStoreJson(
          {
            credential: sanitizePortalCredential(issued.credential),
            clientSecretOnce: issued.clientSecretOnce,
          },
          201,
        );
      }

      case 'rotate_credential': {
        const rotated = await rotateDeveloperCredential(
          {
            credentialId: parsed.data.credentialId,
            actorUserId: auth.session.userId,
            expiresAt: parsed.data.expiresAt,
          },
          repo,
        );
        return noStoreJson(
          {
            credential: sanitizePortalCredential(rotated.credential),
            clientSecretOnce: rotated.clientSecretOnce,
          },
          200,
        );
      }

      case 'revoke_credential': {
        const revoked = await revokeDeveloperCredential(
          {
            credentialId: parsed.data.credentialId,
            actorUserId: auth.session.userId,
          },
          repo,
        );
        return noStoreJson(
          {
            credential: sanitizePortalCredential(revoked),
          },
          200,
        );
      }

      case 'authorize_oauth': {
        const authorized = await createOAuthAuthorizationCode(
          {
            appId: parsed.data.appId,
            userId: auth.session.userId,
            redirectUri: parsed.data.redirectUri,
            scopes: parsed.data.scopes,
            codeChallenge: parsed.data.codeChallenge,
            codeChallengeMethod: parsed.data.codeChallengeMethod ?? 'S256',
            ttlSeconds: parsed.data.ttlSeconds,
          },
          repo,
        );
        const { codeHash: _omitted, ...safeAuth } = authorized.authorization;
        void _omitted;
        return noStoreJson(
          {
            authorization: safeAuth,
            authorizationCodeOnce: authorized.authorizationCodeOnce,
          },
          201,
        );
      }

      case 'register_webhook': {
        const registered = await registerWebhookEndpoint(
          {
            appId: parsed.data.appId,
            actorUserId: auth.session.userId,
            url: parsed.data.url,
            subscribedEvents: parsed.data.subscribedEvents,
          },
          repo,
        );
        return noStoreJson(
          {
            endpoint: sanitizePortalWebhookEndpoint(registered.endpoint),
            signingSecretOnce: registered.signingSecretOnce,
          },
          201,
        );
      }

      case 'test_webhook': {
        const app = await repo.getAppById(parsed.data.appId);
        if (!app || app.ownerUserId !== auth.session.userId) {
          throw new DeveloperPlatformError(
            'FORBIDDEN',
            'Caller is not authorized to test webhooks for this application.',
          );
        }
        const delivery = await buildAndEnqueueSignedWebhookEvent(
          {
            appId: parsed.data.appId,
            endpointId: parsed.data.endpointId,
            eventName: parsed.data.eventName,
            signingSecret: parsed.data.signingSecret,
            data: parsed.data.data ?? {
              sandboxTest: true,
              triggeredByUserId: auth.session.userId,
            },
          },
          repo,
        );
        await recordDeveloperUsage(
          {
            appId: parsed.data.appId,
            unit: 'webhook_deliveries',
            quantity: 1,
          },
          repo,
        );
        return noStoreJson({ delivery }, 201);
      }

      case 'record_delivery_result': {
        const delivery = await repo.getWebhookDeliveryById(
          parsed.data.deliveryId,
        );
        if (!delivery) {
          throw new DeveloperPlatformError(
            'NOT_FOUND',
            'Webhook delivery record not found.',
          );
        }
        const app = await repo.getAppById(delivery.appId);
        if (!app || app.ownerUserId !== auth.session.userId) {
          throw new DeveloperPlatformError(
            'FORBIDDEN',
            'Caller is not authorized to update deliveries for this application.',
          );
        }
        const updated = await recordWebhookDeliveryAttempt(
          {
            deliveryId: parsed.data.deliveryId,
            succeeded: parsed.data.succeeded,
            errorMessage: parsed.data.errorMessage ?? undefined,
          },
          repo,
        );
        return noStoreJson({ delivery: updated }, 200);
      }
    }
  } catch (error) {
    return mapDeveloperPortalErrorToResponse(error);
  }
}
