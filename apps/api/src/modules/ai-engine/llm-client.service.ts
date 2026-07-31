import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Thin wrapper around the LLM provider (Anthropic Claude by default) used
 * for the two AI-heavy jobs in this module:
 *   1. Classifying free-text caller/chat intent into a firm's case types
 *   2. Summarizing a full call/chat transcript into a structured lead summary
 *
 * Kept as a single injectable so the provider can be swapped (OpenAI, etc.)
 * without touching ConversationFlowService or IntentClassifierService.
 */
@Injectable()
export class LlmClientService {
  private readonly logger = new Logger(LlmClientService.name);
  private readonly apiKey: string | undefined;
  private readonly model: string;
  private readonly apiUrl = 'https://api.anthropic.com/v1/messages';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('llm.apiKey');
    this.model = this.configService.get<string>('llm.model') ?? 'claude-sonnet-4-6';
  }

  /**
   * Sends a single-turn completion request with an optional system prompt.
   * Returns the raw text response. Throws if the provider call fails —
   * callers are expected to fall back to keyword/rule-based logic on error.
   */
  async complete(systemPrompt: string, userMessage: string): Promise<string> {
    if (!this.apiKey) {
      this.logger.warn('LLM_API_KEY not configured — LLM calls will fail. Falling back is caller responsibility.');
      throw new Error('LLM provider not configured');
    }

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      this.logger.error(`LLM request failed: ${response.status} ${errText}`);
      throw new Error(`LLM request failed with status ${response.status}`);
    }

    const data = await response.json();
    const textBlock = data.content?.find((b: any) => b.type === 'text');
    return textBlock?.text ?? '';
  }
}
