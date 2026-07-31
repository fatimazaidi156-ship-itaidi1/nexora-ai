# Nexora AI — Backend API
## Modules 1–3: Foundation, Lead Management System, and the Complete AI Brain

Production-quality NestJS backend implementing multi-tenant authentication and
firm/user management for the Nexora AI Law Firm Receptionist platform.

---

## 1. Tech Stack

- **Runtime:** Node.js 20+, TypeScript
- **Framework:** NestJS 10
- **Database:** PostgreSQL 16 (via TypeORM)
- **Cache/Queue (provisioned, used from Module 2 onward):** Redis 7
- **Auth:** JWT (access + refresh tokens), Passport (local + JWT strategies), bcrypt
- **Validation:** class-validator / class-transformer
- **Security:** Helmet, CORS, rate limiting (`@nestjs/throttler`)

---

## 2. Folder Structure

```
apps/api/
├── src/
│   ├── main.ts                     # App bootstrap (Helmet, CORS, validation pipe)
│   ├── app.module.ts                # Root module — wires DB, guards, filters, interceptors
│   ├── config/
│   │   ├── configuration.ts         # Typed env var loader
│   │   └── typeorm.config.ts        # DataSource used by app + CLI migrations
│   ├── common/
│   │   ├── base.entity.ts           # Shared id/createdAt/updatedAt/deletedAt columns
│   │   ├── enums/                   # Role, TenantStatus
│   │   ├── decorators/               # @Roles, @Public, @CurrentUser
│   │   ├── guards/                   # JwtAuthGuard, RolesGuard
│   │   ├── middleware/               # TenantMiddleware
│   │   ├── filters/                  # HttpExceptionFilter
│   │   └── interceptors/             # LoggingInterceptor, TransformInterceptor
│   ├── modules/
│   │   ├── auth/                     # Register, login, refresh, logout, change-password
│   │   ├── users/                    # User CRUD, tenant-scoped
│   │   └── tenants/                  # Firm CRUD + signup flow
│   │   └── health/                   # /health check endpoint
│   └── database/
│       ├── migrations/               # SQL schema migrations (TypeORM)
│       └── seeds/                    # Super Admin seed script
├── .env.example
├── Dockerfile
├── package.json
├── tsconfig.json
└── nest-cli.json
```

---

## 3. Setup Instructions

### Option A — Docker (recommended)

```bash
# from the repo root
cp apps/api/.env.example apps/api/.env
docker compose up --build
```

This starts Postgres, Redis, and the API together. The API will be available at
`http://localhost:3000/api/v1`.

### Option B — Local (without Docker)

```bash
cd apps/api
cp .env.example .env
npm install

# make sure Postgres is running locally and matches your .env settings
npm run migration:run
npm run seed          # creates the initial Super Admin account
npm run start:dev
```

---

## 4. Environment Variables

See `.env.example` for the full list. Key variables:

| Variable | Purpose |
|----------|---------|
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | PostgreSQL connection |
| `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN` | Access token signing |
| `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN` | Refresh token signing |
| `BCRYPT_SALT_ROUNDS` | Password hashing cost factor |
| `SEED_SUPER_ADMIN_EMAIL`, `SEED_SUPER_ADMIN_PASSWORD` | Initial platform admin, used by `npm run seed` |
| `CORS_ORIGIN` | Allowed frontend origin |

**Never commit `.env` — only `.env.example` is checked in.**

---

## 5. Database Migrations

```bash
npm run migration:generate -- src/database/migrations/SomeChange   # after entity changes
npm run migration:run                                              # apply pending migrations
npm run migration:revert                                           # roll back last migration
```

`DB_SYNCHRONIZE` must stay `false` outside local prototyping — schema changes always
go through migrations in staging/production.

---

## 6. Authentication Flow

1. **Firm signup:** `POST /api/v1/tenants/signup` (public) — creates a tenant (law firm)
   and its first Firm Admin user in one call.
2. **Login:** `POST /api/v1/auth/login` — returns `accessToken` (short-lived, 15m default)
   and `refreshToken` (long-lived, 7d default). Refresh tokens are stored server-side as
   bcrypt hashes, never in plaintext.
3. **Authenticated requests:** send `Authorization: Bearer <accessToken>`.
4. **Refresh:** `POST /api/v1/auth/refresh` with `{ refreshToken }` — rotates both tokens.
5. **Logout:** `POST /api/v1/auth/logout` — invalidates the stored refresh token hash.

### Roles (RBAC)

| Role | Scope |
|------|-------|
| `super_admin` | Nexora internal team — manages all tenants |
| `firm_admin` | Owns one law firm — manages that firm's users/settings |
| `intake_staff` | Front-desk/receptionist at a firm |
| `attorney` | Case-handling lawyer at a firm |

Routes are protected by a **global `JwtAuthGuard`** (every route requires a valid JWT
unless decorated with `@Public()`), and further restricted per-route with
`@Roles(...)` + `RolesGuard`.

---

## 7. API Endpoints (Module 1)

| Method | Endpoint | Auth | Description |
|--------|----------|------|--------------|
| POST | `/api/v1/tenants/signup` | Public | Create a firm + first Firm Admin |
| POST | `/api/v1/tenants` | Super Admin | Create a firm (admin-initiated) |
| GET | `/api/v1/tenants` | Super Admin | List all firms |
| GET | `/api/v1/tenants/:id` | Super Admin, Firm Admin (own firm) | Get firm details |
| PATCH | `/api/v1/tenants/:id` | Super Admin, Firm Admin (own firm) | Update firm settings |
| PATCH | `/api/v1/tenants/:id/suspend` | Super Admin | Suspend a firm |
| PATCH | `/api/v1/tenants/:id/activate` | Super Admin | Reactivate a firm |
| POST | `/api/v1/auth/register` | Public | Self-register a user (defaults to `intake_staff`) |
| POST | `/api/v1/auth/login` | Public | Email/password login → tokens |
| POST | `/api/v1/auth/refresh` | Public | Rotate access/refresh tokens |
| POST | `/api/v1/auth/logout` | Authenticated | Invalidate refresh token |
| POST | `/api/v1/auth/change-password` | Authenticated | Change own password |
| POST | `/api/v1/users` | Firm Admin, Super Admin | Create staff/attorney account |
| GET | `/api/v1/users/me` | Authenticated | Get own profile |
| GET | `/api/v1/users/firm/:tenantId` | Firm Admin (own firm), Super Admin | List a firm's users |
| PATCH | `/api/v1/users/:id` | Firm Admin, Super Admin | Update a user |
| PATCH | `/api/v1/users/:id/deactivate` | Firm Admin, Super Admin | Deactivate a user |
| GET | `/api/v1/health` | Public | Service + database health check |

All successful responses are wrapped as:
```json
{ "success": true, "statusCode": 200, "data": { } }
```
All errors are wrapped as:
```json
{ "success": false, "statusCode": 401, "path": "...", "method": "...", "timestamp": "...", "message": "..." }
```

---

## 8. Example Requests

**Firm signup**
```bash
curl -X POST http://localhost:3000/api/v1/tenants/signup \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Smith & Associates Law",
    "subdomain": "smith-law",
    "adminName": "Jane Smith",
    "adminEmail": "jane@smithlaw.com",
    "adminPassword": "SecurePass123!"
  }'
```

**Login**
```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "email": "jane@smithlaw.com", "password": "SecurePass123!" }'
```

**Authenticated request**
```bash
curl http://localhost:3000/api/v1/users/me \
  -H "Authorization: Bearer <accessToken>"
```

---

## 9. Security Notes (Phase 1)

- Passwords hashed with bcrypt (configurable salt rounds, default 12)
- Refresh tokens stored only as bcrypt hashes; rotated on every refresh
- Global rate limiting (`@nestjs/throttler`) + stricter throttle on `/auth/login`
- `class-validator` with `whitelist: true, forbidNonWhitelisted: true` rejects unexpected fields
- Helmet sets secure HTTP headers by default
- Multi-tenancy enforced at the service layer (`tenantId` scoping) and RBAC guards
- Soft deletes (`deleted_at`) preserve audit history instead of hard-deleting records

---

## 11. Module 2 — Lead Management System

Adds the full intake-to-booking pipeline on top of Module 1's auth/tenant foundation.

### 11.1 New Folder Structure

```
src/modules/
├── leads/               # Lead + CaseType CRUD, keyword intent matching
├── calls/                # Call entity, voice provider webhook receiver, post-call pipeline
├── chats/                 # Chat + ChatMessage, WebSocket gateway (live chat), SMS webhook
├── ai-engine/              # LLM client, intent classifier, conversation flow state machine, script editor
├── appointments/            # Booking, reschedule, cancel — wraps Google Calendar
├── notifications/            # Email (SendGrid) + SMS (Twilio) providers, notification log
├── integrations/
│   ├── google-calendar/        # OAuth, Free/Busy availability, event CRUD
│   └── crm/                    # Adapter pattern: Clio, HubSpot, generic webhook + retry queue
├── analytics/                # Dashboard KPI endpoints
└── audit-logs/                # Global @AuditLog() interceptor + append-only log
```

### 11.2 The AI Conversation Engine

`ConversationFlowService` implements the exact flow from the Phase 1 SRS as a
persisted state machine (`conversation_sessions` table):

```
greeting -> identify_case_type -> qualifying_questions -> urgency_check
  -> collect_contact_info -> scheduling -> closing/completed
```

- **Intent classification:** fast keyword match against a firm's `case_types.keywords`,
  falling back to an LLM call (`LlmClientService`, Claude by default — set `LLM_API_KEY`)
  when no keyword hits.
- **Urgency detection:** rule-based (deterministic, no LLM dependency on this safety path).
- **Transport-agnostic:** both `CallsService` (voice) and `ChatsService` (web chat / SMS)
  drive the same engine turn-by-turn.
- **No-code script editor:** `conversation_scripts` table + `/scripts` endpoints let a
  Firm Admin edit greeting/questions/closing copy per practice area without a deploy.

### 11.3 Endpoints Added in Module 2

| Method | Endpoint | Auth | Description |
|--------|----------|------|--------------|
| POST/GET | `/leads`, `/leads/:id` | Staff | Lead CRUD |
| PATCH | `/leads/:id`, `/leads/:id/won`, `/leads/:id/lost` | Staff | Lead lifecycle |
| POST/GET | `/case-types` | Firm Admin | Practice area configuration |
| POST | `/calls/webhook` | Public (signed) | Voice provider webhook receiver |
| GET | `/calls`, `/calls/:id`, `/calls/:id/transcript` | Staff | Call history |
| POST | `/chats/:tenantId/start` | Public | Start a web chat session |
| POST | `/chats/:tenantId/:chatId/messages` | Public | Send a chat message (REST fallback) |
| POST | `/chats/sms/webhook` | Public (signed) | Inbound SMS → chat engine |
| GET | `/chats`, `/chats/:id/messages` | Staff | Live chat inbox |
| PATCH | `/chats/:id/takeover`, `/chats/:id/close` | Staff | Human hand-off (FR-9) |
| WS `/chats` namespace | events: `join`, `client_message`, `staff_message`, `staff_takeover` | — | Real-time chat transport |
| POST | `/conversations/:tenantId/start`, `/conversations/:sessionId/turn` | Public | Drive the AI engine directly |
| POST/GET/PATCH | `/scripts` | Firm Admin | No-code conversation script editor |
| GET | `/appointments/availability` | Staff | Free/Busy slots from Google Calendar |
| POST | `/appointments` | Staff | Book a consultation (creates calendar event) |
| PATCH | `/appointments/:id/reschedule`, `/:id/cancel`, `/:id/complete` | Staff | Appointment lifecycle |
| GET | `/integrations/google-calendar/connect` | Firm Admin | Get OAuth consent URL |
| GET | `/integrations/google-calendar/callback` | Public | OAuth redirect target |
| POST/GET | `/integrations/crm/connect`, `/integrations/crm` | Firm Admin | Connect/list CRM integrations |
| POST | `/integrations/crm/sync/:leadId` | Staff | Manual CRM sync trigger |
| GET | `/notifications` | Staff | My notification history |
| GET | `/analytics/dashboard`, `/analytics/leads-by-status`, `/analytics/leads-by-source` | Firm Admin | Dashboard KPIs |
| GET | `/audit-logs` | Firm Admin | Append-only action history |

### 11.4 Additional Environment Variables

See the updated `.env.example`. New in Module 2: `LLM_API_KEY`, `LLM_MODEL`,
`SENDGRID_API_KEY`, `EMAIL_FROM_ADDRESS`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
`TWILIO_FROM_NUMBER`, `GOOGLE_CALENDAR_CLIENT_ID/SECRET/REDIRECT_URI`,
`WEBHOOK_SIGNING_SECRET`.

All third-party providers (SendGrid, Twilio, Google Calendar, Clio, HubSpot) fail
**soft** in local development when their credentials are unset — API calls no-op
with a logged warning instead of crashing the request, so the rest of the platform
is fully testable without live provider accounts.

### 11.5 Known Production Follow-ups

- **CRM sync retries** currently run in-process with `setTimeout` backoff. At
  scale, move this onto a durable job queue (BullMQ + the Redis instance already
  provisioned in `docker-compose.yml`) so retries survive a process restart.
- **Voice provider payload adapter:** `/calls/webhook` expects the already-normalized
  `CallWebhookDto` shape. A provider-specific transform (e.g. Twilio's
  `application/x-www-form-urlencoded` payload with `CallSid`/`CallStatus`/`RecordingUrl`)
  needs to sit in front of it — planned for Module 6.
- **Credential encryption:** `integrations.credentials_encrypted` is stored as
  plain `jsonb` in this delivery. Wire in field-level encryption (KMS/Vault) before
  storing real OAuth tokens in production, per SRS section 15.

---

## 12.5 Module 3 — The Complete AI Brain

Adds a full multi-provider AI subsystem — routing, prompts, memory, RAG, guardrails,
handoff, and analytics — on top of Modules 1 & 2. `ai-engine` (Module 2) owns the
scripted qualifying-question state machine; `ai-brain` (Module 3) is the general
intelligence layer it (or a widget) calls into for everything else.

### 12.5.1 New Folder Structure

```
src/modules/ai-brain/
├── entities/                    # SystemPrompt, PromptTemplate, LongTermMemory,
│                                 # ConversationTurn, KnowledgeDocument/Chunk, Faq,
│                                 # HandoffRequest, GuardrailViolation, AiUsageLog
├── providers/
│   ├── claude.provider.ts        # Anthropic Claude adapter
│   ├── openai.provider.ts        # OpenAI GPT adapter
│   └── embedding.provider.ts     # OpenAI text-embedding-3-small
├── ingestion/
│   ├── file-upload.service.ts     # File Upload
│   ├── pdf-processing.service.ts  # PDF text extraction
│   ├── website-crawler.service.ts # Website Crawling
│   └── faq-training.service.ts    # FAQ Training
├── ai-router.service.ts          # AI Router — automatic model selection + failover
├── prompt-manager.service.ts     # Prompt Manager (reusable {{variable}} templates)
├── system-prompt.service.ts      # Prompt Versioning (draft/publish/rollback)
├── system-prompt-engine.service.ts # Composition root — the actual "AI Brain" call
├── conversation-memory.service.ts  # Short-term (session) memory
├── long-term-memory.service.ts     # Long-term (cross-session, per-contact) memory
├── knowledge-base.service.ts       # RAG retrieval (chunking + embedding + search)
├── guardrails.service.ts           # AI Guardrails
├── language-detection.service.ts   # Multi-language support
├── handoff.service.ts              # Human Handoff queue
├── ai-brain-analytics.service.ts   # Conversation Analytics
└── tests/                          # Jest unit tests for the above
```

### 12.5.2 How a reply gets generated

`SystemPromptEngineService.generateReply()` is the single entry point:

```
guardrail(input) -> exact-FAQ fast path -> detect language -> recall long-term memory
  -> retrieve RAG context -> compose system prompt -> load short-term memory window
  -> AiRouterService.route() [Claude or GPT, with automatic failover]
  -> guardrail(output) -> persist turn -> return reply
```

- **AI Router:** picks Claude for conversational turns (best instruction-following)
  and GPT for cheap/fast classification/extraction tasks by default — fully
  overridable per-call, and automatically fails over to the other provider if the
  primary errors. Every call is logged to `ai_usage_logs`.
- **Guardrails:** rule-based (not another LLM call) so they can't themselves be
  jailbroken. Screens for jailbreak attempts, legal-advice requests, PII risk,
  off-topic drift, and overconfident AI outcome predictions — on both input AND output.
- **RAG:** chunking + cosine-similarity search over stored embeddings (see the
  `KnowledgeChunk` entity doc comment for the pgvector upgrade path at scale).
- **Memory:** `ConversationMemoryService` is a rolling 20-turn window per session;
  `LongTermMemoryService` persists named facts per contact (phone/email) across
  entirely separate sessions.

### 12.5.3 Endpoints Added in Module 3

| Method | Endpoint | Auth | Description |
|--------|----------|------|--------------|
| POST | `/ai-brain/:tenantId/reply` | Public | Generate the AI's next reply for a session |
| POST | `/system-prompts` | Firm Admin | Save a new draft prompt version |
| GET | `/system-prompts/:key/history` | Firm Admin | Full version history |
| PATCH | `/system-prompts/publish`, `/rollback` | Firm Admin | Publish or roll back a version |
| POST/GET | `/prompt-templates` | Firm Admin | Manage reusable prompt snippets |
| POST | `/knowledge-base/upload` | Firm Admin | Upload a PDF/text file (multipart) |
| POST | `/knowledge-base/crawl` | Firm Admin | Crawl and index a website |
| POST/GET | `/knowledge-base/faqs` | Firm Admin | FAQ training |
| GET | `/knowledge-base/documents` | Firm Admin | List all indexed sources |
| DELETE | `/knowledge-base/documents/:id` | Firm Admin | Remove a source + its chunks |
| GET | `/knowledge-base/search?q=` | Firm Admin | Test RAG retrieval directly |
| POST | `/handoffs/:tenantId` | Public | Create a handoff request |
| GET | `/handoffs/queue` | Staff | Pending handoff queue |
| PATCH | `/handoffs/:id/acknowledge`, `/resolve` | Staff | Work the queue |
| GET | `/ai-brain-analytics/summary` | Firm Admin | AI usage, containment rate, guardrail stats |

### 12.5.4 Additional Environment Variables

`CLAUDE_API_KEY`, `CLAUDE_MODEL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `EMBEDDING_MODEL`.
As with every other third-party integration in this project, missing keys cause a
graceful, logged failure (or an automatic fallback to the other provider) rather
than crashing the request.

### 12.5.5 Testing

```bash
npm test                    # runs every *.spec.ts, including ai-brain/tests/
```

Covers: guardrail pattern matching (jailbreak/legal-advice/off-topic/PII/overconfidence),
AI Router selection + failover + override behavior, prompt template variable
extraction/rendering, language detection, knowledge base chunking + keyword fallback
search, and the full `SystemPromptEngineService` composition (blocked-input
short-circuit, exact-FAQ fast path, normal routed reply, output-guardrail substitution).

### 12.5.6 Admin UI

A dependency-free static admin dashboard lives at `apps/admin-ui/index.html` —
see `apps/admin-ui/README.md`. Covers Knowledge Base management, FAQ training,
System Prompt versioning, Prompt Templates, the Human Handoff queue, and AI
analytics. Full staff dashboard (leads/calls/appointments UI) is Module 4.

### 12.5.7 Known Production Follow-ups

- **Vector search at scale:** embeddings are `jsonb` + application-layer cosine
  similarity (fine for a few thousand chunks/tenant). Move to Postgres `pgvector`
  with an HNSW index for larger knowledge bases.
- **Ingestion is synchronous:** file/website ingestion runs inline on the request.
  For large PDFs or big crawl jobs, dispatch onto the BullMQ/Redis queue already
  provisioned in `docker-compose.yml`.
- **`ai-engine` ↔ `ai-brain` integration:** Module 2's `ConversationFlowService`
  still runs its own scripted stage machine independently. Wiring it to call
  `SystemPromptEngineService.generateReply()` for open-ended/off-script turns
  (rather than only the structured qualifying questions) is the natural next
  step, planned alongside Module 4.
- **Guardrails are rule-based only:** effective and fast, but a determined
  adversarial prompt could still slip through pattern matching. A defense-in-depth
  production setup should add a lightweight classifier-based guardrail pass for
  the highest-risk categories.

---

## 14. Module 4 — Integration Module

Module 4 doesn't introduce new domain entities — it wires Modules 1-3 into a
single genuinely-connected application and ships the full frontend.

### 14.1 What actually changed under the hood

| Connection | What was done |
|---|---|
| AI Brain ↔ Lead Management | `ConversationFlowService` (ai-engine) now calls `SystemPromptEngineService.generateReply()` for any off-script reply (RAG + guardrails applied), writes `LongTermMemory` facts when a lead's contact info is captured, and creates a formal `HandoffRequest` on emergency urgency |
| Website Chat ↔ AI | Unchanged wiring from Module 2, now benefiting from the above — `ChatsService.escalate()` also creates a formal `HandoffRequest` alongside its existing staff notification |
| Voice AI ↔ AI Engine | Unchanged wiring from Module 2 (`CallsService` → `ConversationFlowService`); urgent-lead detection now also raises a formal `HandoffRequest` |
| Google Calendar | Unchanged from Module 2 — verified reachable via the new `/system/integration-status` endpoint |
| CRM Sync | Unchanged from Module 2 — verified reachable via `/system/integration-status` |
| Email & SMS | Unchanged from Module 2 — verified configured via `/system/integration-status` |
| Admin Dashboard | New Next.js frontend (`apps/web`) consumes every Module 1-3 endpoint directly |
| Analytics | Both `analytics` (business) and `ai-brain-analytics` (AI performance) endpoints surfaced in the frontend's Dashboard and Analytics pages |
| Authentication | Frontend uses the same JWT login/signup flow; no backend changes needed — proof that Module 1's auth was already correctly decoupled |
| Database | Single PostgreSQL instance, all modules share it via TypeORM `autoLoadEntities` — verified reachable via `/system/integration-status` |

### 14.2 New: System Integration Status

`GET /system/integration-status` (Firm Admin/Super Admin) — a live, per-tenant
health check across every connected subsystem: database, JWT auth, Claude,
OpenAI, embeddings, Google Calendar, CRM, email, and SMS. This is the concrete
proof that "everything is connected," not just independently deployable —
it's surfaced directly on the frontend's Settings page.

### 14.3 The Frontend (`apps/web`)

A complete Next.js 14 (App Router) + Tailwind CSS application:

```
apps/web/
├── app/
│   ├── page.tsx                 # Landing Page
│   ├── login/page.tsx           # Login
│   ├── signup/page.tsx          # Signup (firm self-service)
│   ├── chat/page.tsx            # AI Chat (public demo, real chat engine)
│   ├── dashboard/page.tsx       # Dashboard (business + AI KPIs)
│   ├── leads/page.tsx           # Lead Pipeline (kanban board)
│   ├── conversations/page.tsx  # Conversations (calls/chats inbox + transcripts)
│   ├── calendar/page.tsx        # Calendar (book/view/cancel appointments)
│   ├── analytics/page.tsx      # Analytics (business + AI breakdowns)
│   └── settings/page.tsx        # Settings (integration status, account info)
├── components/
│   ├── DashboardShell.tsx        # Shared sidebar + topbar layout
│   └── ui.tsx                    # Card, StatCard, Badge, Button, Input, etc.
└── lib/
    ├── api.ts                    # Fetch wrapper + auth/session helpers
    └── useAuth.ts                 # Client-side auth guard hook
```

See `apps/web/README.md` for setup and architecture notes, including the
explicitly-scoped tradeoffs (client-side data fetching throughout, localStorage
token storage) that a hardened production build should revisit.

### 14.4 Known Production Follow-ups

- **Embeddable widget:** the AI Chat page requires manually pasting a Tenant ID.
  A real embeddable `<script>` widget (auto-configured per firm, drop-in on the
  firm's own website) is the natural Module 5 deliverable.
- **Server-side auth:** frontend tokens live in `localStorage`; move to httpOnly
  cookies + Next.js middleware for production hardening.
- **`ai-engine` still runs its own LLM client for summaries:** `generateSummary()`
  uses ai-engine's lightweight `LlmClientService` rather than the AI Router, to
  avoid a signature change cascading into `CallsService`. Worth consolidating
  in a future pass so ALL LLM calls flow through `AiRouterService`'s usage logging.

---

## 15. Module 5 — Production Release

The final module: production hardening, billing, real voice AI, monitoring,
logging, CI/CD, and every deployment path. See the root `CHANGELOG.md` for
which Module 1-4 follow-ups were actually fixed versus honestly deferred.

### 15.1 Production Security

- **Environment validation at boot** (`src/config/env.validation.ts`) — refuses
  to start in production with a missing, too-short, or default/placeholder
  JWT secret
- **Helmet CSP** locked down in production (`main.ts`), relaxed in dev
- **`trust proxy`** enabled for correct client IPs behind Nginx/Railway/Vercel/ALB
- **Stripe webhook raw-body handling** — `express.raw()` scoped specifically
  to `/billing/webhook`, `express.json()` everywhere else, avoiding the classic
  bug where global JSON parsing breaks webhook signature verification
- **Graceful shutdown hooks** for clean deploys/restarts

### 15.2 Logging & Error Monitoring

- **Structured JSON logging** via `nestjs-pino` (`src/common/logging/logger.module.ts`)
  — every request gets a correlation ID, secrets are auto-redacted from logs,
  pretty-printed in dev / JSON in production (ready for CloudWatch, Datadog, etc.)
- **Sentry** wired into `main.ts` (backend) and the Next.js frontend
  (`sentry.client.config.ts`, `sentry.server.config.ts`, `app/global-error.tsx`)

### 15.3 Stripe Billing

New `billing` module: `Subscription` entity, `StripeService` (checkout
sessions, billing portal sessions, webhook-driven subscription sync via
direct Stripe REST calls — consistent with how every other third-party
provider in this codebase is integrated), `BillingController`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/billing/subscription` | Firm Admin | Current plan/status |
| POST | `/billing/checkout-session` | Firm Admin | Start a Stripe Checkout session |
| POST | `/billing/portal-session` | Firm Admin | Stripe Billing Portal (self-serve plan management) |
| POST | `/billing/webhook` | Public (Stripe-signed) | Subscription lifecycle sync |

### 15.4 Voice AI — Twilio Adapter

New `TwilioAdapter` + `TwilioVoiceController` (`modules/calls/adapters/`,
`modules/calls/twilio-voice.controller.ts`) — the concrete, previously-deferred
Twilio integration:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/calls/twilio/voice/:tenantId` | Twilio's "A call comes in" webhook — starts the conversation |
| POST | `/calls/twilio/gather/:tenantId/:sessionId` | Receives `<Gather>` speech results, drives the next turn |

Returns TwiML (`<Gather>`, `<Say>`, `<Dial>` for human transfer) — a real,
live, turn-by-turn phone conversation, not just post-call batch processing.

### 15.5 Client Portal

New `portal` module — a tokenized, no-login-required page a lead can use to
check case status and upcoming consultations (`GET /portal/:leadId?token=`),
paired with a frontend page at `/portal/[leadId]`.

### 15.6 AI Chat Widget

`apps/widget/widget.js` — a real, dependency-free, Shadow-DOM-isolated
embeddable `<script>` widget. See `apps/widget/README.md`.

### 15.7 Admin Panel

Super Admin tenant management page added to the frontend (`/admin/tenants`)
— platform-wide firm oversight, distinct from the per-firm Settings page.

### 15.8 Testing

New test suites: `TwilioAdapter` (TwiML generation, status mapping, signature
handling) and `StripeService` (subscription record creation, checkout
session error handling). Combined with Modules 1-4's suites, run via:

```bash
npm test              # all unit tests
npm test -- --coverage
```

### 15.9 CI/CD

`.github/workflows/ci.yml` — lints, tests (against a real Postgres service
container), and builds both `apps/api` and `apps/web` on every push/PR.
`deploy-railway.yml` and `deploy-vercel.yml` auto-deploy `main` after CI passes.

### 15.10 Deployment

See the root `DEPLOYMENT_GUIDE.md` for the full walkthrough of all four
supported paths: Docker Compose (self-hosted + Nginx/TLS), Railway (backend),
Vercel (frontend), and AWS (ECS Fargate architecture + resource checklist).

### 15.11 Production Environment Variables

See `apps/api/.env.production.example` and `apps/web/.env.production.example`
for the complete annotated lists.

---

## 16. This is the final module

Nexora AI is now a complete, launch-ready MVP: 18 practice modules of backend
functionality, a full staff dashboard, an embeddable public widget, live
voice AI, billing, monitoring, and deployment tooling for every major hosting
path. See `DEMO_GUIDE.md` and `SALES_DEMO_GUIDE.md` to start showing it to
real law firms.
