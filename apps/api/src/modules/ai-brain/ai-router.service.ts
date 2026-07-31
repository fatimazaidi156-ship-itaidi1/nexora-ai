import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClaudeProvider } from './providers/claude.provider';
import { OpenAiProvider } from './providers/openai.provider';
import { LlmCompletionInput, LlmCompletionResult, LlmProvider } from './providers/llm-provider.interface';
import { AiUsageLog } from './entities/ai-usage-log.entity';
import { AiProvider } from '@common/enums/ai-provider.enum';

export type AiTaskType = 'conversation' | 'classification' | 'summary' | 'extraction';

export interface RouteRequest extends LlmCompletionInput {
  tenantId: string;
  sessionId?: string | null;
  taskType: AiTaskType;
  /** Explicit override — bypasses automatic selection when a caller knows best. */
  preferredProvider?: AiProvider;
}

export interface RouteResult extends LlmCompletionResult {
  provider: AiProvider;
}

/**
 * Automatically selects the best available LLM provider per request
 * (AI Router requirement) using three layers, in order:
 *
 *  1. Explicit override (`preferredProvider`), if given and configured.
 *  2. A per-task-type routing policy tuned for cost/latency/quality
 *     tradeoffs (e.g. cheap/fast model for classification, strongest
 *     model for full conversation turns).
 *  3. Automatic failover: if the selected provider errors or isn't
 *     configured, falls through to the other provider rather than
 *     failing the request outright.
 *
 * Every call — success or failure — is logged to `ai_usage_logs`, which
 * both feeds Conversation Analytics and gives a future data-driven router
 * (e.g. route by observed p95 latency per provider) something to learn from.
 */
@Injectable()
export class AiRouterService {
  private readonly logger = new Logger(AiRouterService.name);
  private readonly providers: Record<AiProvider, LlmProvider>;

  // Default routing policy: which provider to TRY FIRST per task type.
  // Both providers implement the same interface, so this is trivially
  // reconfigurable (env var, per-tenant setting, etc.) without touching
  // call sites.
  private readonly policy: Record<AiTaskType, AiProvider> = {
    conversation: AiProvider.CLAUDE, // strongest instruction-following for multi-turn intake
    classification: AiProvider.OPENAI, // fast/cheap for single-label intent classification
    summary: AiProvider.CLAUDE,
    extraction: AiProvider.OPENAI,
  };

  constructor(
    private readonly claudeProvider: ClaudeProvider,
    private readonly openAiProvider: OpenAiProvider,
    @InjectRepository(AiUsageLog)
    private readonly usageLogRepository: Repository<AiUsageLog>,
  ) {
    this.providers = { [AiProvider.CLAUDE]: claudeProvider, [AiProvider.OPENAI]: openAiProvider };
  }

  async route(request: RouteRequest): Promise<RouteResult> {
    const primary = this.resolvePrimaryProvider(request);
    const fallback = primary === AiProvider.CLAUDE ? AiProvider.OPENAI : AiProvider.CLAUDE;

    try {
      return await this.callProvider(primary, request);
    } catch (primaryErr) {
      this.logger.warn(
        `Primary provider ${primary} failed for tenant ${request.tenantId} (${request.taskType}): ${(primaryErr as Error).message}. Falling back to ${fallback}.`,
      );
      try {
        return await this.callProvider(fallback, request);
      } catch (fallbackErr) {
        this.logger.error(
          `Both providers failed for tenant ${request.tenantId} (${request.taskType}): ${(fallbackErr as Error).message}`,
        );
        throw fallbackErr;
      }
    }
  }

  private resolvePrimaryProvider(request: RouteRequest): AiProvider {
    if (request.preferredProvider && this.isConfigured(request.preferredProvider)) {
      return request.preferredProvider;
    }

    const policyChoice = this.policy[request.taskType];
    if (this.isConfigured(policyChoice)) return policyChoice;

    // Policy choice unavailable — use whichever provider IS configured
    const other = policyChoice === AiProvider.CLAUDE ? AiProvider.OPENAI : AiProvider.CLAUDE;
    return this.isConfigured(other) ? other : policyChoice; // let it fail loudly if neither is configured
  }

  private isConfigured(provider: AiProvider): boolean {
    return provider === AiProvider.CLAUDE ? this.claudeProvider.isConfigured : this.openAiProvider.isConfigured;
  }

  private async callProvider(provider: AiProvider, request: RouteRequest): Promise<RouteResult> {
    const start = Date.now();
    try {
      const result = await this.providers[provider].complete(request);
      await this.logUsage(request, provider, result.model, Date.now() - start, result, true);
      return { ...result, provider };
    } catch (err) {
      await this.logUsage(request, provider, 'unknown', Date.now() - start, null, false, (err as Error).message);
      throw err;
    }
  }

  private async logUsage(
    request: RouteRequest,
    provider: AiProvider,
    model: string,
    latencyMs: number,
    result: LlmCompletionResult | null,
    success: boolean,
    errorMessage?: string,
  ): Promise<void> {
    try {
      await this.usageLogRepository.save(
        this.usageLogRepository.create({
          tenantId: request.tenantId,
          sessionId: request.sessionId ?? null,
          provider,
          model,
          taskType: request.taskType,
          latencyMs,
          inputTokens: result?.inputTokens ?? null,
          outputTokens: result?.outputTokens ?? null,
          success,
          errorMessage: errorMessage ?? null,
        }),
      );
    } catch (logErr) {
      this.logger.warn(`Failed to write ai_usage_log: ${(logErr as Error).message}`);
    }
  }
}
