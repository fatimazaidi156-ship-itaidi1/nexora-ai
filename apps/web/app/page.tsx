import Link from 'next/link';

const FEATURES = [
  { icon: '📞', title: '24/7 AI Voice & Chat Receptionist', desc: 'Never miss a lead — the AI answers calls and chats around the clock, qualifies callers, and books consultations automatically.' },
  { icon: '🧠', title: 'A Real AI Brain', desc: 'Multi-provider routing (Claude + GPT), a knowledge base trained on your firm\'s FAQs and website, and guardrails that keep it firmly on-script.' },
  { icon: '📅', title: 'Google Calendar Booking', desc: 'Consultations get booked directly onto your attorneys\' calendars — no back-and-forth.' },
  { icon: '🔗', title: 'CRM Sync', desc: 'Every qualified lead flows straight into Clio, HubSpot, or your own webhook — automatically, with retries.' },
  { icon: '📊', title: 'Lead Pipeline & Analytics', desc: 'See every lead, call, and conversation in one dashboard, with conversion and containment metrics.' },
  { icon: '🙋', title: 'Human Handoff', desc: 'Urgent matters get escalated to your team instantly — the AI knows when to step aside.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <header className="border-b">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 py-4">
          <div className="text-lg font-semibold">Nexora AI</div>
          <nav className="flex items-center gap-6 text-sm">
            <Link href="/chat" className="text-gray-600 hover:text-gray-900">Try the AI Chat</Link>
            <Link href="/login" className="text-gray-600 hover:text-gray-900">Log in</Link>
            <Link href="/signup" className="bg-gray-900 text-white rounded-lg px-4 py-2 hover:bg-gray-800">
              Start free trial
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-4xl mx-auto text-center px-6 py-24">
        <div className="inline-block bg-indigo-50 text-indigo-700 text-xs font-medium px-3 py-1 rounded-full mb-6">
          AI Receptionist for Law Firms
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-6">
          Never miss another lead.<br />Let AI handle intake, 24/7.
        </h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-10">
          Nexora AI answers your firm's calls and website chats, qualifies every caller,
          books consultations on your calendar, and syncs everything to your CRM —
          so your team only talks to leads that are ready.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/signup" className="bg-gray-900 text-white rounded-lg px-6 py-3 text-sm font-medium hover:bg-gray-800">
            Start your free trial
          </Link>
          <Link href="/chat" className="border rounded-lg px-6 py-3 text-sm font-medium hover:bg-gray-50">
            Try the AI chat demo
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-16 border-t">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {FEATURES.map((f) => (
            <div key={f.title}>
              <div className="text-2xl mb-3">{f.icon}</div>
              <h3 className="font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-gray-600">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gray-900 text-white">
        <div className="max-w-4xl mx-auto text-center px-6 py-16">
          <h2 className="text-2xl font-semibold mb-4">Ready to stop missing calls?</h2>
          <p className="text-gray-300 mb-8">Set up your firm in minutes — no credit card required for the trial.</p>
          <Link href="/signup" className="bg-white text-gray-900 rounded-lg px-6 py-3 text-sm font-medium hover:bg-gray-100 inline-block">
            Create your firm's account
          </Link>
        </div>
      </section>

      <footer className="border-t py-8 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Nexora AI. All rights reserved.
      </footer>
    </div>
  );
}
