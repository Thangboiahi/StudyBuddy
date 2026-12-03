import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildAndEnqueueSignedWebhookEvent,
  executeIdempotentApiOperation,
  getActiveDeveloperRepository,
  recordDeveloperUsage,
  registerWebhookEndpoint,
} from '@/server/developer-platform/developer-platform-service';
import {
  VALID_WEBHOOK_EVENT_NAMES,
  type WebhookEventName,
} from '@/server/developer-platform/types';
import {
  authenticateV1Request,
  mapV1ErrorToResponse,
  resolvePrincipalUserId,
  safeV1IdSchema,
  sanitizeWebhookEndpointRecord,
  v1InvalidJsonResponse,
  v1Json,
  v1ValidationErrorResponse,
} from '../_helpers';

const webhookEventSchema = z
  .string()
  .trim()
  .refine(
    (val): val is WebhookEventName =>
      VALID_WEBHOOK_EVENT_NAMES.has(val as WebhookEventName),
    'Unsupported webhook event name.',
  );

const registerWebhookBodySchema = z
  .object({
    action: z.literal('register').optional(),
    url: z.string().trim().min(1).max(2048),
    subscribedEvents: z.array(webhookEventSchema).min(1),
  })
  .strict();

const testWebhookBodySchema = z
  .object({
    action: z.literal('test'),
    endpointId: safeV1IdSchema,
    eventName: webhookEventSchema,
    signingSecret: z.string().trim().min(8).max(256).optional(),
    data: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const webhookPostSchema = z.union([
  testWebhookBodySchema,
  registerWebhookBodySchema,
]);

export async function GET(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['webhooks:manage']);
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const repo = getActiveDeveloperRepository();
    const [endpoints, deliveries] = await Promise.all([
      repo.listWebhookEndpointsByApp(auth.principal.appId),
      repo.listWebhookDeliveriesByApp(auth.principal.appId),
    ]);

    return v1Json(
      {
        endpoints: endpoints.map(sanitizeWebhookEndpointRecord),
        deliveries,
      },
      200,
      auth.rateLimitHeaders,
    );
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await authenticateV1Request(request, ['webhooks:manage']);
  if (!auth.ok) {
    return auth.response;
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return v1InvalidJsonResponse(auth.rateLimitHeaders);
  }

  const parsed = webhookPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return v1ValidationErrorResponse(parsed.error, auth.rateLimitHeaders);
  }

  try {
    const callerUserId = await resolvePrincipalUserId(auth.principal);
    const idempotencyKey = request.headers.get('idempotency-key')?.trim();

    const executeWebhookMutation = async (): Promise<{
      statusCode: number;
      body: Record<string, unknown>;
    }> => {
      if (parsed.data.action === 'test') {
        const delivery = await buildAndEnqueueSignedWebhookEvent({
          appId: auth.principal.appId,
          endpointId: parsed.data.endpointId,
          eventName: parsed.data.eventName,
          signingSecret: parsed.data.signingSecret,
          data: parsed.data.data ?? {
            sandboxTest: true,
            triggeredByUserId: callerUserId,
          },
        });

        await recordDeveloperUsage({
          appId: auth.principal.appId,
          unit: 'webhook_deliveries',
          quantity: 1,
        });

        return {
          statusCode: 201,
          body: { delivery },
        };
      }

      const registered = await registerWebhookEndpoint({
        appId: auth.principal.appId,
        actorUserId: callerUserId,
        url: parsed.data.url,
        subscribedEvents: parsed.data.subscribedEvents,
      });

      return {
        statusCode: 201,
        body: {
          endpoint: sanitizeWebhookEndpointRecord(registered.endpoint),
          signingSecretOnce: registered.signingSecretOnce,
        },
      };
    };

    if (idempotencyKey) {
      const outcome = await executeIdempotentApiOperation({
        appId: auth.principal.appId,
        routeKey: 'POST /api/v1/webhooks',
        idempotencyKey,
        requestPayload: parsed.data,
        execute: executeWebhookMutation,
      });

      return v1Json(
        {
          ...outcome.body,
          idempotentReplay: outcome.replayed,
        },
        outcome.statusCode,
        auth.rateLimitHeaders,
      );
    }

    const result = await executeWebhookMutation();
    return v1Json(result.body, result.statusCode, auth.rateLimitHeaders);
  } catch (error) {
    return mapV1ErrorToResponse(error, auth.rateLimitHeaders);
  }
}
