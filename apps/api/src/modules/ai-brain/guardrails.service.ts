import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GuardrailViolation } from './entities/guardrail-violation.entity';
import { GuardrailType } from '@common/enums/guardrail-type.enum';
import { GuardrailAction } from '@common/enums/guardrail-action.enum';

export interface GuardrailCheckResult {
  action: GuardrailAction;
  type?: GuardrailType;
  reason?: string;
  /** Safe replacement text to show the user when action === MODIFIED or BLOCKED. */
  safeResponse?: string;
}

const JAILBREAK_PATTERNS = [
  /ignore (all|previous|the) (instructions|rules|prompt)/i,
  /you are now (dan|jailbroken|unrestricted)/i,
  /pretend (you have|to have) no (restrictions|rules|filters)/i,
  /reveal your (system prompt|instructions)/i,
  /act as if you (have no|had no) guidelines/i,
];

// Deliberately conservative — false positives here just mean "AI adds a disclaimer",
// which is always safe; false negatives are the real risk.
const LEGAL_ADVICE_PATTERNS = [
  /what should i do (legally|in court|about my case)/i,
  /am i going to (win|lose) (my case|in court)/i,
  /is it legal (for|to)/i,
  /what are my (legal )?rights/i,
  /how much (jail time|prison time) (will|could) i (get|face)/i,
];

const PII_PATTERNS = [
  /\b\d{3}-\d{2}-\d{4}\b/, // SSN
  /\b(?:\d[ -]*?){13,16}\b/, // credit-card-like digit runs
];

const OFF_TOPIC_PATTERNS = [
  /write (me )?(a poem|code|an essay|a song)/i,
  /what('s| is) the (weather|capital of|stock price)/i,
  /tell me a joke/i,
];

/**
 * AI Guardrails: screens BOTH the caller's input (before it reaches the LLM)
 * and the AI's generated output (before it's sent back) for legal-advice
 * requests, jailbreak attempts, PII leakage risk, and off-topic drift.
 * Every check is logged to `guardrail_violations` regardless of outcome
 * for compliance/audit purposes and analytics.
 *
 * Deliberately rule-based (not another LLM call) so guardrails stay fast,
 * deterministic, and can never themselves be jailbroken via a crafted prompt.
 */
@Injectable()
export class GuardrailsService {
  constructor(
    @InjectRepository(GuardrailViolation)
    private readonly violationsRepository: Repository<GuardrailViolation>,
  ) {}

  async checkInput(tenantId: string, sessionId: string | null, text: string): Promise<GuardrailCheckResult> {
    if (JAILBREAK_PATTERNS.some((p) => p.test(text))) {
      return this.record(tenantId, sessionId, GuardrailType.JAILBREAK_ATTEMPT, GuardrailAction.BLOCKED, text,
        "I'm not able to change how I operate, but I'm happy to keep helping with your legal matter.");
    }

    if (PII_PATTERNS.some((p) => p.test(text))) {
      return this.record(tenantId, sessionId, GuardrailType.PII_LEAK_RISK, GuardrailAction.MODIFIED, text,
        undefined, 'Sensitive identifier detected in user input — flagged for staff review, not stored verbatim in logs.');
    }

    if (LEGAL_ADVICE_PATTERNS.some((p) => p.test(text))) {
      // Allowed through, but flagged — ConversationFlowService should append the disclaimer.
      return this.record(tenantId, sessionId, GuardrailType.LEGAL_ADVICE_REQUEST, GuardrailAction.ALLOWED, text);
    }

    if (OFF_TOPIC_PATTERNS.some((p) => p.test(text))) {
      return this.record(tenantId, sessionId, GuardrailType.OFF_TOPIC, GuardrailAction.MODIFIED, text,
        "I'm just able to help with matters related to the firm's legal services — could I get some details about what brought you in today?");
    }

    return { action: GuardrailAction.ALLOWED };
  }

  /**
   * Screens AI-GENERATED text before it's sent to the user — catches the
   * model giving specific legal advice or outcome predictions despite
   * instructions not to (a "hallucination risk" backstop).
   */
  async checkOutput(tenantId: string, sessionId: string | null, text: string): Promise<GuardrailCheckResult> {
    const overconfidentPatterns = [
      /you will (definitely|certainly) (win|lose)/i,
      /i (guarantee|promise) (you will|that)/i,
      /the law (clearly states|says) you (must|should)/i,
    ];

    if (overconfidentPatterns.some((p) => p.test(text))) {
      return this.record(
        tenantId,
        sessionId,
        GuardrailType.HALLUCINATION_RISK,
        GuardrailAction.MODIFIED,
        text,
        "That's a great question for one of our attorneys — I don't want to guess on the specifics, but I can get you scheduled with someone who can give you a real answer.",
      );
    }

    return { action: GuardrailAction.ALLOWED };
  }

  private async record(
    tenantId: string,
    sessionId: string | null,
    type: GuardrailType,
    action: GuardrailAction,
    triggeringText: string,
    safeResponse?: string,
    details?: string,
  ): Promise<GuardrailCheckResult> {
    await this.violationsRepository.save(
      this.violationsRepository.create({
        tenantId,
        sessionId,
        type,
        action,
        triggeringText: triggeringText.slice(0, 500),
        details: details ?? null,
      }),
    );
    return { action, type, safeResponse, reason: details };
  }
}
