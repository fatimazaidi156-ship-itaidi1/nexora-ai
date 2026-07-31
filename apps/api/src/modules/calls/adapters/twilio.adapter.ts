import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { CallWebhookDto } from '../dto/call-webhook.dto';

export interface TwilioVoiceWebhookBody {
  CallSid: string;
  CallStatus: string; // ringing | in-progress | completed | busy | failed | no-answer
  From?: string;
  To?: string;
  CallDuration?: string;
  RecordingUrl?: string;
  SpeechResult?: string; // caller's spoken input, when using <Gather input="speech">
}

/**
 * Voice AI requirement (Module 5): the concrete Twilio-specific adapter
 * that Module 2's `/calls/webhook` deliberately left as a follow-up.
 * Twilio posts `application/x-www-form-urlencoded` with its own field
 * names and call-status vocabulary — this adapter normalizes that into
 * the platform's internal `CallWebhookDto` shape, and separately builds
 * the TwiML response that tells Twilio what to say/do next.
 */
@Injectable()
export class TwilioAdapter {
  private readonly logger = new Logger(TwilioAdapter.name);
  private readonly authToken?: string;

  constructor(private readonly configService: ConfigService) {
    this.authToken = this.configService.get<string>('sms.twilioAuthToken');
  }

  /** Twilio's request-signing scheme (different from our generic HMAC webhook signer). */
  verifyTwilioSignature(fullUrl: string, params: Record<string, string>, signatureHeader: string | undefined): boolean {
    if (!this.authToken) {
      this.logger.warn('TWILIO_AUTH_TOKEN not set — skipping Twilio signature verification (dev only).');
      return true;
    }
    if (!signatureHeader) return false;

    const sortedParamString = Object.keys(params)
      .sort()
      .reduce((acc, key) => acc + key + params[key], fullUrl);

    const expected = crypto.createHmac('sha1', this.authToken).update(Buffer.from(sortedParamString, 'utf-8')).digest('base64');

    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  }

  toInternalWebhookDto(tenantId: string, body: TwilioVoiceWebhookBody): CallWebhookDto {
    return {
      tenantId,
      providerCallId: body.CallSid,
      event: this.mapCallStatus(body.CallStatus),
      fromNumber: body.From,
      toNumber: body.To,
      duration: body.CallDuration ? parseInt(body.CallDuration, 10) : undefined,
      recordingUrl: body.RecordingUrl,
      transcript: body.SpeechResult, // per-turn speech; full transcript accumulates across turns
    } as CallWebhookDto;
  }

  private mapCallStatus(status: string): CallWebhookDto['event'] {
    const map: Record<string, CallWebhookDto['event']> = {
      ringing: 'ringing',
      'in-progress': 'in-progress',
      completed: 'completed',
      busy: 'busy',
      failed: 'failed',
      'no-answer': 'no-answer',
    };
    return map[status] ?? 'in-progress';
  }

  /**
   * Builds the TwiML response for one turn of the call. `<Gather>` collects
   * the caller's spoken answer via Twilio's speech-to-text and POSTs it back
   * to `actionUrl` as `SpeechResult` on the next webhook call — this is what
   * turns a request/response webhook into a live, turn-by-turn phone
   * conversation driven by ConversationFlowService.
   */
  buildGatherTwiml(aiMessageText: string, actionUrl: string, language = 'en-US'): string {
    const escaped = this.escapeXml(aiMessageText);
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${actionUrl}" method="POST" speechTimeout="auto" language="${language}">
    <Say voice="Polly.Joanna">${escaped}</Say>
  </Gather>
  <Say voice="Polly.Joanna">Sorry, I didn't catch that. Let's try again.</Say>
  <Redirect method="POST">${actionUrl}</Redirect>
</Response>`;
  }

  /** Ends the call with a closing message (no further <Gather> — hangs up after speaking). */
  buildHangupTwiml(aiMessageText: string): string {
    const escaped = this.escapeXml(aiMessageText);
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">${escaped}</Say>
  <Hangup/>
</Response>`;
  }

  /** Transfers the live call to a human (used on emergency-urgency escalation). */
  buildTransferTwiml(aiMessageText: string, transferToNumber: string): string {
    const escaped = this.escapeXml(aiMessageText);
    return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">${escaped}</Say>
  <Dial>${this.escapeXml(transferToNumber)}</Dial>
</Response>`;
  }

  private escapeXml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
