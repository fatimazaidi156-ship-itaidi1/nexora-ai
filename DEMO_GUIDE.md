# Nexora AI — Demo Guide

A step-by-step script for demoing the complete product, either to yourself
(as a smoke test before a real demo) or live to a prospect. Takes about
15-20 minutes end to end. Assumes the app is deployed and reachable (see
`DEPLOYMENT_GUIDE.md`), or running locally per the root `README.md`.

---

## Setup (before any demo)

1. Have at least one AI provider key set (`CLAUDE_API_KEY` or `OPENAI_API_KEY`)
   — without this, the AI chat/call responses will fail. Everything else
   (Calendar, CRM, Stripe, Twilio) can remain unconfigured for a demo; the
   product degrades gracefully and the Settings page will honestly show
   what's connected.
2. Have a test firm ready, or be ready to create one live (part of the demo).
3. Open two browser windows side by side: one for the **dashboard** (staff
   view), one for the **public chat** (client view) — this makes the "AI
   answers, staff sees it instantly" moment land.

---

## Part 1 — The Pitch Setup (2 min)

> "I'm going to show you what happens from the moment a potential client
> reaches out to your firm, to the moment they're on your calendar — with
> zero staff involvement in between, unless it's something urgent."

Show the **Landing Page** (`/`) briefly. Point out:
- The clear value prop: "Never miss another lead."
- The "Try the AI chat demo" link — that's what we're about to do live.

---

## Part 2 — Firm Signup (2 min)

Go to `/signup`. Fill in:
- Firm name: e.g. "Demo Law Group"
- Subdomain: `demo-law`
- Your name, email, password

> "This is the entire onboarding flow — one form, and the firm has a fully
> configured AI receptionist, ready to take calls and chats. No sales call
> required to get started."

You land directly in the **Dashboard**. Point out the empty-state KPIs — "brand
new firm, zero leads yet — let's fix that."

---

## Part 3 — The AI Conversation (5 min) — the core moment

Go to `/settings`, copy the Tenant ID shown there. Open `/chat` in the second
window, paste the Tenant ID, click "Start chatting."

Play the role of a prospective client. Suggested script:

```
You:  Hi, I was in a car accident last week and I'm not sure what to do
AI:   [greets, asks about the issue, matches "Personal Injury" if configured — 
       otherwise gracefully asks a clarifying question]
You:  It happened in Dallas, Texas
AI:   [asks about urgency]
You:  It's not an emergency, I just need advice on next steps
AI:   [asks for name, phone, email]
You:  Alex Rivera, 555-123-4567, alex@example.com
AI:   [confirms, offers to check calendar availability]
```

> "Notice what just happened: no forms, no phone tree, no hold music. The AI
> asked exactly the questions your intake staff would ask, in a natural
> conversation, and it just created a fully-qualified lead."

**Switch to the Dashboard window** — refresh `/leads`. The new lead is
already there in the pipeline, tagged with case type and urgency, with the
full conversation available in `/conversations`.

> "Your team never had to touch anything. If this had been an emergency —
> say, someone just got served papers — the AI would have flagged it
> immediately and your on-call staff would get a text right now, not after
> the call ends."

---

## Part 4 — The Lead Pipeline & Conversations (3 min)

Go to `/leads`. Show:
- The kanban board — drag-and-drop style status changes (dropdown per card)
- Filtering by search
- Urgency color-coding

Go to `/conversations`. Click into the conversation from Part 3:
- Full transcript
- AI-generated summary (if an AI provider is configured)

> "Every single interaction — call or chat — lives here, permanently. If a
> client calls back in three months, your staff has the full history in
> seconds, not buried in someone's voicemail."

---

## Part 5 — Calendar Booking (2 min)

Go to `/calendar`. Book a consultation for the lead created in Part 3
(manually, for the demo — in production this often happens automatically
mid-conversation once Google Calendar is connected).

> "Once a firm connects their Google Calendar in Settings, this happens
> automatically — the AI checks real availability and books the slot itself,
> mid-conversation, with a confirmation text sent immediately."

---

## Part 6 — Analytics (2 min)

Go to `/analytics`. Show:
- Leads by status / by source
- AI performance: containment rate ("what % of conversations the AI handled
  completely, with zero staff time"), guardrail triggers, provider usage

> "This is the ROI conversation in one screen: how many leads came in, how
> many the AI handled end-to-end without costing you a staff-hour, and how
> many needed a human — and exactly why."

---

## Part 7 — Settings & Integration Status (2 min)

Go to `/settings`. Show the live Integration Status panel.

> "This isn't a marketing page — it's a real-time check of every system:
> database, AI providers, calendar, CRM, email, SMS. If something's
> misconfigured, you see it here immediately, not from a client complaint."

If time allows, show the **AI Chat Widget** demo (`apps/widget/demo.html`) —
"and this exact chat experience is a single script tag away from living on
your firm's own website today."

---

## Part 8 — Wrap-up talking points

- Everything shown is running on the same platform a real firm would use —
  nothing in this demo is mocked or hardcoded.
- The AI never gives legal advice — guardrails actively catch and redirect
  those questions to "let's get you scheduled with an attorney," visible in
  the Analytics guardrail-trigger count.
- Multi-language support means the same experience works for Spanish-speaking
  callers without any extra configuration.
- The Human Handoff queue means nothing urgent ever silently waits — see
  `SALES_DEMO_GUIDE.md` for how to frame this against a prospect's specific
  pain points.

For the sales-oriented version of this walkthrough — objection handling, ROI
framing, and how to tailor the demo to a specific firm's practice areas —
see `SALES_DEMO_GUIDE.md`.
