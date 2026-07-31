import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LlmProvider, LlmCompletionInput, LlmCompletionResult } from './llm-provider.interface';

@Injectable()
export class OpenAiProvider implements LlmProvider {
  readonly name = 'openai';
  private readonly logger = new Logger(OpenAiProvider.name);
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly apiUrl = 'https://api.openai.com/v1/chat/completions';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('ai.openai.apiKey');
    this.model = this.configService.get<string>('ai.openai.model') ?? 'gpt-4o';
  }

  get isConfigured(): boolean {
    return !!this.apiKey;
  }

  async complete(input: LlmCompletionInput): Promise<LlmCompletionResult> {
    if (!this.apiKey) {
      throw new Error('OpenAI provider not configured (OPENAI_API_KEY missing)');
    }

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature: input.temperature ?? 0.4,
        max_tokens: input.maxTokens ?? 1024,
        messages: [{ role: 'system', content: input.systemPrompt }, ...input.messages],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      this.logger.error(`OpenAI request failed: ${response.status} ${errText}`);
      throw new Error(`OpenAI request failed with status ${response.status}`);
    }

    const data = await response.json();

    return {
      text: data.choices?.[0]?.message?.content ?? '',
      model: this.model,
      inputTokens: data.usage?.prompt_tokens,
      outputTokens: data.usage?.completion_tokens,
    };
  }
}
