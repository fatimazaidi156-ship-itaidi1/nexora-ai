# Nexora AI — Sales Demo Guide

For anyone demoing Nexora AI to a real law firm prospect. Pairs with
`DEMO_GUIDE.md` (the click-by-click walkthrough) — this document is the
*why* behind each step: what to say, what to listen for, and how to handle
the objections that come up in almost every law firm conversation.

---

## 1. Before the call — qualify and personalize

Ask (or research) beforehand:
- **Practice area(s)** — personal injury, family law, criminal defense,
  immigration, etc. Tailor the demo script's fake client story to match
  (a PI firm should see a car-accident story, not a divorce story).
- **Current intake process** — answering service? Front-desk staff? Missed
  calls going to voicemail? This tells you which pain point to lead with.
- **Call volume** — a firm doing 20 calls/day cares about consistency and
  after-hours coverage; a firm doing 200 calls/day cares about staff time
  and missed-call recovery rate.

---

## 2. Opening frame (60 seconds, before touching the product)

> "Every law firm I talk to has the same problem, just at different scales:
> some percentage of your calls and website visitors — the exact leads
> you're paying to generate through marketing — never turn into a booked
> consultation because nobody picked up, or the intake process was slow
> enough that they called the next firm on Google instead.
>
> What I'm going to show you isn't a chatbot that answers FAQs. It's a
> system that has an actual conversation with a caller, figures out if
> they're a fit for your firm, gets their information, and puts them on
> your calendar — the same job your best intake person does, just running
> 24 hours a day and never having a bad day."

Then move into the `DEMO_GUIDE.md` walkthrough, narrating with the framing
below at each step.

---

## 3. What to emphasize at each demo step

| Demo step | Sales framing |
|---|---|
| Firm Signup | "This is genuinely how fast you'd be live — we're not scheduling a 6-week implementation." |
| AI Conversation | **This is the moment.** Let it breathe — don't over-narrate while it's happening. Let them read the AI's questions and notice it sounds like a person, not a script. |
| Lead Pipeline | "This is your new front desk's view of the world — every lead, already qualified, before your staff spends a minute on it." |
| Conversations | "If a client calls back and talks to a different staff member, that person has full context in five seconds — no 'let me pull up your file.'" |
| Calendar | "The math here is simple: fewer steps between 'interested' and 'booked' means fewer people bail in between." |
| Analytics | **The ROI slide.** Containment rate = hours of staff time saved. Frame it as "X% of your inbound never needed a human at all." |
| Settings / Integration Status | "Nothing here is a black box — you can see exactly what's connected and what isn't, at any time." |
| Widget | "This lives on your own website — visitors never leave your domain, never know they're talking to a different system than your phone line." |

---

## 4. Objection handling

**"Will it give legal advice? That's a liability risk for us."**
> No — and this is enforced at the system level, not just prompted. There's
> an active guardrail layer that specifically detects legal-advice-shaped
> questions ("what are my rights," "will I win my case") and redirects to
> scheduling an attorney consultation, every time. You can literally see
> the guardrail trigger count in Analytics — it's not "trust me," it's
> observable.

**"What happens when it doesn't know the answer, or the caller is upset/urgent?"**
> Two separate mechanisms: first, urgency detection — certain language
> ("I was just arrested," "I'm in the hospital") immediately flags the
> conversation for a human callback, in real time, not after the call ends.
> Second, the caller can always ask for a human, and the AI hands off
> immediately rather than stalling them. Show the Human Handoff queue if
> you have it open.

**"Our callers are older / less tech-comfortable — will this work for them?"**
> The phone experience is a normal phone call — they're talking, not typing
> into an app. The AI speaks naturally and doesn't require them to know
> they're talking to AI at all, beyond the disclosure you choose to give.

**"What does this cost us versus a paid answering service?"**
> Position this as a cost-per-qualified-lead conversation, not a
> cost-per-minute one. An answering service charges per call regardless of
> whether that call becomes a client; this system's value is in the
> qualification and booking, which is the part an answering service
> explicitly does NOT do.

**"Can we customize what it says / which practice areas it handles?"**
> Yes — walk them to the System Prompts / Prompt Templates concept if
> you're doing a technical-buyer demo, or simply say "every question it
> asks and every practice area it recognizes is configured per firm, and
> your team can edit it without needing us involved."

**"What if we already use [Clio / HubSpot / another CRM]?"**
> Name the specific one if it's Clio or HubSpot — "that's a native
> integration, every qualified lead syncs automatically." If it's something
> else: "we support a generic webhook, so it connects to virtually anything
> including Zapier, and native support for additional CRMs is a fast add."

**"We're worried about being an early adopter of AI for something this important."**
> Reframe: the AI's job is qualification and scheduling, not legal work.
> Nothing it does is a decision an attorney would have made differently —
> it's replacing the "collect information and get you on the calendar" step,
> which is exactly the kind of structured, repeatable task AI is good at
> and *not* the kind of judgment call that requires a law degree.

---

## 5. Closing the demo

Don't end on Analytics or Settings — those are proof points, not the close.
Return to the emotional frame from the opening:

> "The question isn't really 'does this technology work' — you just watched
> it work. The question is how many leads like the one we just created are
> walking away from your firm this week because nobody was there to have
> that conversation. Let's talk about what it'd take to have this live for
> you by [specific date]."

Then move to whatever your actual next step is: trial signup, pricing
conversation, or a technical deep-dive call with their IT/ops person.

---

## 6. If something breaks mid-demo

- **AI doesn't respond / errors:** Check `/settings` Integration Status live
  — if Claude/OpenAI shows disconnected, say so plainly ("looks like our AI
  provider key needs refreshing on this instance — let me show you on our
  main demo environment instead") rather than pretending it's working.
- **Calendar/CRM not connected:** These are expected to be unconfigured on a
  generic demo tenant — frame it as "this firm hasn't connected their
  calendar yet, here's what that setup looks like" rather than apologizing.
- **Slow AI response:** Usually a cold provider API call — narrate through
  it naturally ("it's thinking through the practice areas") rather than
  going silent.

Confidence in what's real versus what's still being connected is more
persuasive to a skeptical law firm buyer than a demo that pretends
everything is flawless.
