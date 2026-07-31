import { Injectable } from '@nestjs/common';

const LANGUAGE_MARKERS: Record<string, RegExp> = {
  es: /\b(hola|gracias|por favor|necesito|abogado|ayuda|cu[aá]ndo|d[oó]nde)\b/i,
  fr: /\b(bonjour|merci|avocat|besoin|s'il vous pla[iî]t)\b/i,
  ur: /[\u0600-\u06FF]/, // Arabic-script range (covers Urdu)
  zh: /[\u4e00-\u9fff]/,
  ar: /[\u0600-\u06FF]/,
};

/**
 * Lightweight heuristic language detector (Multi-language Support
 * requirement) — script/keyword based, no external API call needed on the
 * hot path. Good enough to pick the right system-prompt language variant
 * and PromptTemplate; for nuanced translation quality, the LLM itself
 * still generates the final response in the detected language per the
 * system prompt instruction (see SystemPromptEngineService).
 */
@Injectable()
export class LanguageDetectionService {
  detect(text: string): string {
    for (const [lang, pattern] of Object.entries(LANGUAGE_MARKERS)) {
      if (pattern.test(text)) return lang;
    }
    return 'en';
  }
}
