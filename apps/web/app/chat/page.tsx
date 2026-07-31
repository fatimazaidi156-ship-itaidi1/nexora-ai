'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';

interface Message {
  sender: 'ai' | 'client' | 'staff' | 'system';
  content: string;
}

/**
 * Public-facing AI chat demo — talks directly to the Module 2 chat engine
 * (POST /chats/:tenantId/start, POST /chats/:tenantId/:chatId/messages),
 * the same endpoints an embeddable website widget would use. Requires a
 * tenantId (the firm to chat with) — entered manually here since this is
 * a demo page rather than an embedded, pre-configured widget.
 */
export default function ChatDemoPage() {
  const [tenantId, setTenantId] = useState('');
  const [connected, setConnected] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function startChat(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const visitorId = crypto.randomUUID();
      const res = await fetch(`${API_BASE}/chats/${tenantId}/start`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ visitorId, channel: 'web_widget' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Could not start chat — check the Tenant ID.');

      const { chat, sessionId: sid, greeting } = json.data;
      setChatId(chat.id);
      setSessionId(sid);
      setMessages([{ sender: 'ai', content: greeting.content }]);
      setConnected(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start chat');
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !chatId || !sessionId) return;

    const userMessage = input;
    setMessages((m) => [...m, { sender: 'client', content: userMessage }]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch(`${API_BASE}/chats/${tenantId}/${chatId}/messages`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: userMessage, sessionId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Message failed to send');

      const latest = json.data.messages[json.data.messages.length - 1];
      if (latest) setMessages((m) => [...m, { sender: latest.sender, content: latest.content }]);
    } catch (err) {
      setMessages((m) => [...m, { sender: 'system', content: '⚠️ Something went wrong sending that message.' }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center py-10 px-4">
      <div className="w-full max-w-lg">
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">← Back to home</Link>
        <h1 className="text-xl font-semibold mt-4 mb-1">Try the AI Chat</h1>
        <p className="text-sm text-gray-500 mb-6">
          This talks to the same AI engine that powers a firm's live website widget.
        </p>

        {!connected ? (
          <form onSubmit={startChat} className="bg-white border rounded-xl p-6 space-y-4">
            <div>
              <label className="text-xs text-gray-500">Firm (Tenant) ID</label>
              <input
                value={tenantId}
                onChange={(e) => setTenantId(e.target.value)}
                placeholder="Paste a tenant UUID from Settings"
                className="w-full border rounded-lg px-3 py-2 text-sm mt-1"
                required
              />
            </div>
            {error && <div className="text-sm text-red-600">{error}</div>}
            <button className="w-full bg-gray-900 text-white rounded-lg py-2 text-sm font-medium hover:bg-gray-800">
              Start chatting
            </button>
          </form>
        ) : (
          <div className="bg-white border rounded-xl flex flex-col h-[70vh]">
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.sender === 'client' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                      m.sender === 'client'
                        ? 'bg-gray-900 text-white rounded-br-sm'
                        : m.sender === 'system'
                          ? 'bg-yellow-50 text-yellow-800'
                          : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={sendMessage} className="border-t p-3 flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message…"
                className="flex-1 border rounded-lg px-3 py-2 text-sm"
                disabled={sending}
              />
              <button
                className="bg-gray-900 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
                disabled={sending || !input.trim()}
              >
                Send
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
