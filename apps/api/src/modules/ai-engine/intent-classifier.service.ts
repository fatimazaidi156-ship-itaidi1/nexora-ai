import { Injectable, Logger } from '@nestjs/common';
import { LlmClientService } from './llm-client.service';
import { LeadsService } from '@modules/leads/leads.service';
import { CaseType } from '@modules/leads/entities/case-type.entity';

@Injectable()
export class IntentClassifierService {
  private readonly logger = new Logger(IntentClassifierService.name);

  constructor(
    private readonly llmClient: LlmClientService,
    private readonly leadsService: LeadsService,
  ) {}

  /**
   * Classifies a caller/chat utterance against the firm's configured case
   * types. Tries the fast keyword matcher first; if nothing matches, falls
   * back to an LLM classification call. Returns null if no practice area
   * matches (triggers the "not a practice area" branch in the flow).
   */
  async classify(tenantId: string, utterance: string): Promise<CaseType | null> {
    const keywordMatch = await this.leadsService.matchCaseTypeByKeywords(tenantId, utterance);
    if (keywordMatch) return keywordMatch;

    const caseTypes = await this.leadsService.findAllCaseTypes(tenantId);
    if (caseTypes.length === 0) return null;

    try {
      const systemPrompt = [
        'You are an intent classifier for a law firm AI receptionist.',
        'Given the caller\'s description of why they are calling, respond with ONLY the',
        'exact name of the single best-matching case type from the provided list,',
        'or the word NONE if nothing reasonably matches. No other text.',
        `Case types: ${caseTypes.map((c) => c.name).join(', ')}`,
      ].join(' ');

      const result = await this.llmClient.complete(systemPrompt, utterance);
      const matchName = result.trim();

      const matched = caseTypes.find((c) => c.name.toLowerCase() === matchName.toLowerCase());
      return matched ?? null;
    } catch (err) {
      this.logger.warn(`LLM classification failed, defaulting to no match: ${(err as Error).message}`);
      return null;
    }
  }

  /**
   * Determines urgency from free text (e.g. "I was just arrested", "in the hospital now").
   * Rule-based first pass; cheap, deterministic, and doesn't require an LLM call
   * on the hot path for safety-critical escalation decisions.
   */
  detectUrgency(utterance: string): 'emergency' | 'high' | 'standard' {
    const lower = utterance.toLowerCase();
    const emergencyKeywords = ['arrested', 'in custody', 'emergency', 'hospital', 'dying', 'right now', 'urgent'];
    const highKeywords = ['injured', 'accident', 'deadline', 'court date', 'served papers', 'eviction'];

    if (emergencyKeywords.some((kw) => lower.includes(kw))) return 'emergency';
    if (highKeywords.some((kw) => lower.includes(kw))) return 'high';
    return 'standard';
  }
}
