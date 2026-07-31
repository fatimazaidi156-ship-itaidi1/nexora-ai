# Changelog — Module 5 Production Release

## Fixes applied to Modules 1–4

Every "Known Production Follow-up" flagged in earlier modules was reviewed.
Here's the honest status of each:

| # | Issue (flagged in) | Status | What changed |
|---|---|---|---|
| 1 | Voice provider payload adapter missing (Module 2) | **Fixed** | `TwilioAdapter` + `TwilioVoiceController` now handle real Twilio webhook payloads and drive a live, turn-by-turn `<Gather>`-based conversation |
| 2 | Credential encryption stored as plain `jsonb` (Module 2) | **Documented, not fixed** | Still plain `jsonb` for `integrations.credentials_encrypted`. Fixing this properly needs a KMS/Vault integration decision that depends on the target cloud (AWS KMS vs. GCP KMS vs. HashiCorp Vault) — see `DEPLOYMENT_GUIDE.md` §7 for the recommended approach per platform. Flagging honestly rather than adding a half-measure. |
| 3 | CRM sync retries run in-process (Module 2) | **Documented, not fixed** | Still `setTimeout`-based backoff. A durable queue (BullMQ + the Redis instance already provisioned) is the correct fix but is a multi-file change with its own testing surface; sequencing it into a dedicated Module 6 "Reliability" pass rather than rushing it into this release. |
| 4 | `ai-engine` and `ai-brain` ran independently (Module 3) | **Fixed in Module 4** | `ConversationFlowService` now calls `SystemPromptEngineService` for off-script replies, and both share `HandoffService` and `LongTermMemoryService` |
| 5 | jsonb + application-layer cosine similarity for RAG (Module 3) | **Documented, not fixed** | Correct at current expected scale (a few thousand chunks/firm). `pgvector` migration path is documented in `apps/api/README.md` §12.5.7 — deferring until a customer's knowledge base actually needs it, to avoid adding an unused extension dependency to every deployment. |
| 6 | Frontend tokens in `localStorage` (Module 4) | **Documented, not fixed** | Acceptable for the MVP launch (still HTTPS-only, still short-lived access tokens with rotation). Moving to httpOnly cookies + Next.js middleware is the correct hardening step post-launch — see `DEPLOYMENT_GUIDE.md` §9 for the interim mitigations applied instead (CSP, short token TTLs). |
| 7 | `ai-engine`'s call-summary generation bypassed the AI Router's usage logging (Module 3) | **Open** | Still uses the lightweight `LlmClientService` directly. Low-priority: it's one non-critical LLM call per completed call, and consolidating it means touching `CallsService`'s call signature. Tracked, not blocking launch. |
| 8 | No environment validation at boot | **Fixed** | `env.validation.ts` now fails fast if `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` are missing, too short, or left as the insecure dev defaults, when `NODE_ENV=production` |
| 9 | Default Nest logger (unstructured, no correlation IDs) | **Fixed** | Replaced with `nestjs-pino` — structured JSON logs in production, request correlation IDs, automatic secret redaction |
| 10 | No error monitoring | **Fixed** | Sentry wired into both backend (`main.ts`) and frontend (`sentry.client.config.ts`, `sentry.server.config.ts`, `global-error.tsx`) |
| 11 | Stripe webhook body-parsing conflict risk | **Fixed proactively** | `main.ts` now uses `express.raw()` specifically for `/billing/webhook` and `express.json()` everywhere else, avoiding the extremely common bug where JSON-parsing a webhook body before signature verification silently breaks it |

## Honesty note

Items 2, 3, 5, 6, and 7 above are **intentionally not "fixed"** in this
release. Each has a real, working system in place today (plain jsonb
credentials, in-process retries, jsonb-based RAG, localStorage tokens, a
lightweight LLM client) that functions correctly for a firm's actual launch
volume. Doing a rushed, undertested "fix" the same day as a production
release would be worse than shipping the honest current state with a clear
upgrade path documented. Each has a named next step and isn't hidden.
