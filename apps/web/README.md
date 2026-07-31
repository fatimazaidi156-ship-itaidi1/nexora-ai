# Nexora AI — Web (Next.js + Tailwind CSS)

The firm-facing frontend: marketing landing page, auth (login/signup), a public
AI chat demo, and the full staff dashboard (leads, conversations, calendar,
analytics, settings). Built with Next.js 14 (App Router) and Tailwind CSS,
talking directly to the Module 1-4 backend API.

## Pages

| Route | Page | Auth |
|-------|------|------|
| `/` | Landing page | Public |
| `/login` | Sign in | Public |
| `/signup` | Firm self-signup (creates tenant + Firm Admin) | Public |
| `/chat` | AI Chat demo (talks to the real chat engine) | Public |
| `/dashboard` | KPI overview (business + AI performance) | Authenticated |
| `/leads` | Lead Pipeline — kanban board by status | Authenticated |
| `/conversations` | Calls & chats inbox with transcript viewer | Authenticated |
| `/calendar` | Appointments — book, view, cancel | Authenticated |
| `/analytics` | Leads by status/source, AI performance breakdown | Authenticated |
| `/settings` | Integration status, Google Calendar connect, account info | Authenticated |

## Setup

```bash
cd apps/web
cp .env.local.example .env.local   # point at your running API
npm install
npm run dev
```

Visit `http://localhost:3000` (the Next.js dev server — note this is a
different port than the backend API's default `3000`; adjust
`NEXT_PUBLIC_API_BASE` in `.env.local` or run the frontend on another port
with `npm run dev -- -p 3001` if both need to run locally at once).

## Auth model

Uses the same JWT access/refresh flow as the rest of the platform. Tokens are
stored in `localStorage` via `lib/api.ts` for simplicity in this reference
implementation — a production deployment should move token storage to
httpOnly cookies with server-side session validation (e.g. via Next.js
middleware) to reduce XSS exposure.

## Architecture notes

- Every dashboard page is a client component (`'use client'`) that fetches
  its own data on mount via `lib/api.ts` — no server-side data fetching or
  React Server Component data layer yet. This keeps the reference
  implementation simple; a production build should move list/detail fetches
  to Server Components with the Next.js `fetch` cache where it makes sense.
- `components/DashboardShell.tsx` is the shared sidebar+topbar layout for
  every authenticated page.
- `components/ui.tsx` holds small, dependency-free UI primitives (Card,
  Badge, Button, etc.) — intentionally not a full design-system package,
  since the goal here is a working reference frontend, not a component library.
- The AI Chat demo page (`/chat`) requires manually pasting a Tenant ID
  (visible on the Settings page after logging in) — in production this would
  be replaced by an embeddable `<script>` widget pre-configured per firm,
  which is a natural Module 5 deliverable.
