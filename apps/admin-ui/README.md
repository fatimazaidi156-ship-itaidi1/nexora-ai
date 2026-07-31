# Nexora AI — AI Brain Admin UI

A dependency-free, single-file admin dashboard for the Module 3 "AI Brain"
features: Knowledge Base management (upload/crawl/FAQ), System Prompt
versioning, Prompt Templates, the Human Handoff queue, and AI analytics.

## Why single-file / no build step

This is intentionally shipped as one static `index.html` (vanilla JS +
Tailwind via CDN) rather than a full React/Vite app, so it can be:

- Opened directly in a browser during development (`open index.html`)
- Served from any static host (S3, Nginx, Vercel static, etc.) with zero
  build pipeline
- Read top-to-bottom in a single file to understand exactly what it does

For Module 4 (full Firm Staff Dashboard) this will be replaced by a proper
React/Next.js app — this UI covers the Module 3 admin surface only
(the AI configuration side, not day-to-day lead/appointment management,
which is already covered by the Module 2 APIs and will get its own UI then).

## Running it

1. Make sure the API from Module 1 + 2 + 3 is running (see `apps/api/README.md`).
2. Open `index.html` in a browser (double-click, or `npx serve apps/admin-ui`).
3. Sign in with a Firm Admin or Super Admin account (created via
   `POST /tenants/signup` per the Module 1 README) and the API's base URL
   (defaults to `http://localhost:3000/api/v1`).

## Pages

| Page | What it does |
|------|--------------|
| Dashboard | AI usage KPIs — total calls, success rate, latency, containment rate, guardrail triggers |
| Knowledge Base | Upload PDFs/text files, crawl a website, view/delete indexed documents |
| FAQ Training | Add structured Q&A pairs, trained into the knowledge base automatically |
| System Prompts | Create new prompt versions, view history, publish/rollback |
| Prompt Templates | Manage reusable `{{variable}}` prompt snippets |
| Human Handoff | Live queue of AI-to-human escalations — acknowledge / resolve |

## Auth

Uses the same JWT access/refresh flow as the rest of the platform
(`POST /auth/login`). Tokens are stored in `localStorage` for simplicity —
a production deployment should move to httpOnly cookies + a proper
frontend framework (planned for Module 4).
