import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { TwilioAdapter } from '../adapters/twilio.adapter';

describe('TwilioAdapter', () => {
  let adapter: TwilioAdapter;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TwilioAdapter, { provide: ConfigService, useValue: { get: () => undefined } }],
    }).compile();
    adapter = module.get<TwilioAdapter>(TwilioAdapter);
  });

  it('maps Twilio call statuses to internal webhook events', () => {
    const dto = adapter.toInternalWebhookDto('tenant-1', {
      CallSid: 'CA123',
      CallStatus: 'completed',
      From: '+15551234567',
      To: '+15559876543',
      CallDuration: '42',
      RecordingUrl: 'https://api.twilio.com/recording.mp3',
    });

    expect(dto.event).toBe('completed');
    expect(dto.tenantId).toBe('tenant-1');
    expect(dto.providerCallId).toBe('CA123');
    expect(dto.duration).toBe(42);
  });

  it('defaults unknown call statuses to in-progress', () => {
    const dto = adapter.toInternalWebhookDto('tenant-1', { CallSid: 'CA1', CallStatus: 'queued' });
    expect(dto.event).toBe('in-progress');
  });

  it('builds valid Gather TwiML with the AI message and action URL', () => {
    const twiml = adapter.buildGatherTwiml('Hi there, how can I help?', 'https://api.example.com/gather/t1/s1');
    expect(twiml).toContain('<Gather');
    expect(twiml).toContain('action="https://api.example.com/gather/t1/s1"');
    expect(twiml).toContain('Hi there, how can I help?');
  });

  it('escapes XML special characters in spoken text', () => {
    const twiml = adapter.buildHangupTwiml('Thanks & goodbye <caller>');
    expect(twiml).toContain('Thanks &amp; goodbye &lt;caller&gt;');
  });

  it('builds transfer TwiML with a <Dial> to the given number', () => {
    const twiml = adapter.buildTransferTwiml('Connecting you now.', '+15551112222');
    expect(twiml).toContain('<Dial>+15551112222</Dial>');
  });

  it('skips signature verification (returns true) when no auth token is configured', () => {
    const isValid = adapter.verifyTwilioSignature('https://api.example.com/voice', {}, undefined);
    expect(isValid).toBe(true);
  });
});
