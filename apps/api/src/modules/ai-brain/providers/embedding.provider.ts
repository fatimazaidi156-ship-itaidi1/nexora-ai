import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Text embeddings, used for RAG (Knowledge Base) similarity search.
 * Defaults to OpenAI's text-embedding-3-small (1536 dims) — the most
 * widely available, cheapest-per-token embedding endpoint. Kept as its
 * own provider (separate from OpenAiProvider) because embeddings and
 * chat completions are different concerns even when they share a vendor.
 */
@Injectable()
export class EmbeddingProvider {
  private readonly logger = new Logger(EmbeddingProvider.name);
  private readonly apiKey?: string;
  private readonly model: string;
  private readonly apiUrl = 'https://api.openai.com/v1/embeddings';

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('ai.openai.apiKey');
    this.model = this.configService.get<string>('ai.embeddingModel') ?? 'text-embedding-3-small';
  }

  get isConfigured(): boolean {
    return !!this.apiKey;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (!this.apiKey) {
      throw new Error('Embedding provider not configured (OPENAI_API_KEY missing)');
    }
    if (texts.length === 0) return [];

    const response = await fetch(this.apiUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model: this.model, input: texts }),
    });

    if (!response.ok) {
      const errText = await response.text();
      this.logger.error(`Embedding request failed: ${response.status} ${errText}`);
      throw new Error(`Embedding request failed with status ${response.status}`);
    }

    const data = await response.json();
    return data.data
      .sort((a: any, b: any) => a.index - b.index)
      .map((d: any) => d.embedding as number[]);
  }

  async embedOne(text: string): Promise<number[]> {
    const [vector] = await this.embed([text]);
    return vector;
  }
}
