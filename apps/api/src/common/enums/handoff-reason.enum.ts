export enum HandoffReason {
  CLIENT_REQUESTED = 'client_requested',
  URGENCY_DETECTED = 'urgency_detected',
  GUARDRAIL_TRIGGERED = 'guardrail_triggered',
  AI_LOW_CONFIDENCE = 'ai_low_confidence',
  OUT_OF_SCOPE = 'out_of_scope',
  REPEATED_FAILURE = 'repeated_failure',
}
