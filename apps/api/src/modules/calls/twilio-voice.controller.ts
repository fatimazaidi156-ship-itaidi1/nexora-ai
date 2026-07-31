import { Body, Controller, Header, Param, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { TwilioAdapter, TwilioVoiceWebhookBody } from './adapters/twilio.adapter';
import { ConversationFlowService } from '@modules/ai-engine/conversation-flow.service';
import { CallsService } from './calls.service';
import { Public } from '@common/decorators/public.decorator';

/**
 * Live, turn-by-turn Twilio voice endpoint (Voice AI requirement). This is
 * distinct from `/calls/webhook` (Module 2's post-call batch ingestion,
 * still used for recording/transcript/duration bookkeeping) — these two
 * routes handle the REAL-TIME conversation itself, speaking to the caller
 * and listening for their response on every turn via TwiML `<Gather>`.
 *
 * Twilio configuration: point your phone number's "A call comes in"
 * webhook at `POST /api/v1/calls/twilio/voice/:tenantId`.
 */
@Controller('calls/twilio')
export class TwilioVoiceController {
  constructor(
    private readonly twilioAdapter: TwilioAdapter,
    private readonly conversationFlow: ConversationFlowService,
    private readonly callsService: CallsService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('voice/:tenantId')
  @Header('Content-Type', 'text/xml')
  async incomingCall(@Param('tenantId') tenantId: string, @Body() body: TwilioVoiceWebhookBody, @Req() req: Request) {
    this.verifyOrLog(req, body);

    const call = await this.callsService.registerInboundTwilioCall(tenantId, body.CallSid, body.From, body.To);
    const session = await this.conversationFlow.startSession(tenantId, 'voice', call.id);
    const greeting = await this.conversationFlow.processTurn(session.id, '');

    const actionUrl = this.gatherActionUrl(tenantId, session.id);
    return this.twilioAdapter.buildGatherTwiml(greeting.aiMessage, actionUrl);
  }

  @Public()
  @Post('gather/:tenantId/:sessionId')
  @Header('Content-Type', 'text/xml')
  async handleGather(
    @Param('tenantId') tenantId: string,
    @Param('sessionId') sessionId: string,
    @Body() body: TwilioVoiceWebhookBody,
    @Req() req: Request,
  ) {
    this.verifyOrLog(req, body);

    const speechText = body.SpeechResult || "Sorry, I didn't catch that.";
    const turn = await this.conversationFlow.processTurn(sessionId, speechText);

    if (turn.escalate) {
      const transferNumber = this.configService.get<string>('sms.twilioFromNumber'); // firm's main line, staff picks up
      if (transferNumber) {
        return this.twilioAdapter.buildTransferTwiml(turn.aiMessage, transferNumber);
      }
    }

    if (turn.stage === 'completed' || turn.stage === 'closing') {
      const closing = await this.conversationFlow.completeSession(sessionId, turn.readyForScheduling);
      return this.twilioAdapter.buildHangupTwiml(closing);
    }

    const actionUrl = this.gatherActionUrl(tenantId, sessionId);
    return this.twilioAdapter.buildGatherTwiml(turn.aiMessage, actionUrl);
  }

  private gatherActionUrl(tenantId: string, sessionId: string): string {
    const publicUrl = this.configService.get<string>('publicApiUrl') || 'http://localhost:3000/api/v1';
    return `${publicUrl}/calls/twilio/gather/${tenantId}/${sessionId}`;
  }

  private verifyOrLog(req: Request, body: TwilioVoiceWebhookBody): void {
    const signature = req.headers['x-twilio-signature'] as string | undefined;
    const fullUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    const isValid = this.twilioAdapter.verifyTwilioSignature(fullUrl, body as any, signature);
    if (!isValid) {
      // Logged, not thrown — an invalid signature on a voice webhook should
      // still get SOME TwiML response back (Twilio expects one), but we
      // don't want to silently trust it either. Surfaced in Sentry/logs.
      console.warn(`⚠️ Invalid Twilio signature on request to ${fullUrl}`);
    }
  }
}
