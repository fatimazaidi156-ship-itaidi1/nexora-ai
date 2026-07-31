export interface LlmCompletionInput {
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  maxTokens?: number;
  temperature?: number;
}

export interface LlmCompletionResult {
  text: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
}

/**
 * Common contract both ClaudeProvider and OpenAiProvider implement, so
 * AiRouterService (and everything downstream) never needs to know which
 * vendor actually served a given request.
 */
export interface LlmProvider {
  readonly name: string;
  complete(input: LlmCompletionInput): Promise<LlmCompletionResult>;
}
