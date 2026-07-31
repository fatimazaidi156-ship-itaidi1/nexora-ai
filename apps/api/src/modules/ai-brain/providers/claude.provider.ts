import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LlmProvider, LlmCompletionInput, LlmCompletionResult } from './llm-provider.interface';

@Injectable()
export class ClaudeProvider implements LlmProvider {
  readonly name = 'claude';
  private readonly logger = new Logger(ClaudeProvider.name);
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly apiUrl = 'https://api.anthropic.com/v1/messages';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('ai.claude.apiKey');
    this.model = this.configService.get<string>('ai.claude.model') ?? 'claude-sonnet-4-6';
  }

  get isConfigured(): boolean {
    return !!this.apiKey;
  }

  async complete(input: LlmCompletionInput): Promise<LlmCompletionResult> {
    if (!this.apiKey) {
      throw new Error('Claude provider not configured (CLAUDE_API_KEY missing)');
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
        max_tokens: input.maxTokens ?? 1024,
        temperature: input.temperature ?? 0.4,
        system: input.systemPrompt,
        messages: input.messages,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      this.logger.error(`Claude request failed: ${response.status} ${errText}`);
      throw new Error(`Claude request failed with status ${response.status}`);
    }

    const data = await response.json();
    const textBlock = data.content?.find((b: any) => b.type === 'text');

    return {
      text: textBlock?.text ?? '',
      model: this.model,
      inputTokens: data.usage?.input_tokens,
      outputTokens: data.usage?.output_tokens,
    };
  }
}
