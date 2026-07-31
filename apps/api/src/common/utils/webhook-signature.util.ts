import { UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';

/**
 * Verifies an inbound webhook's HMAC-SHA256 signature against
 * WEBHOOK_SIGNING_SECRET. Providers differ in how they sign requests
 * (Twilio uses its own X-Twilio-Signature scheme, for example) — this
 * generic HMAC check is the default for our own internal webhook
 * contracts (e.g. the normalized adapter layer in front of CallsController
 * and ChatsController). Swap in provider-specific verification where a
 * given provider requires it.
 */
export function verifyWebhookSignature(rawBody: string, signature: string | undefined): void {
  const secret = process.env.WEBHOOK_SIGNING_SECRET;

  // If no secret is configured (local dev), skip verification rather than
  // hard-failing — production deployments MUST set WEBHOOK_SIGNING_SECRET.
  if (!secret) return;

  if (!signature) {
    throw new UnauthorizedException('Missing webhook signature');
  }

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
    throw new UnauthorizedException('Invalid webhook signature');
  }
}
