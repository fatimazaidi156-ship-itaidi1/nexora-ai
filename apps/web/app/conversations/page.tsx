'use client';

import { useEffect, useState } from 'react';
import DashboardShell from '@/components/DashboardShell';
import { Card, Badge, ErrorBox, Button } from '@/components/ui';
import { useAuth } from '@/lib/useAuth';
import { apiFetch, ApiError } from '@/lib/api';

interface CallItem {
  id: string;
  fromNumber: string | null;
  outcome: string;
  duration: number;
  aiSummary: string | null;
  transcript: string | null;
  createdAt: string;
}

interface ChatItem {
  id: string;
  channel: string;
  status: string;
  visitorId: string | null;
  createdAt: string;
}

interface ChatMessage {
  sender: string;
  content: string;
  createdAt: string;
}

type Tab = 'calls' | 'chats';

export default function ConversationsPage() {
  const { ready } = useAuth();
  const [tab, setTab] = useState<Tab>('calls');
  const [calls, setCalls] = useState<CallItem[]>([]);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [selectedCall, setSelectedCall] = useState<CallItem | null>(null);
  const [selectedChatMessages, setSelectedChatMessages] = useState<ChatMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    (async () => {
      try {
        const [callData, chatData] = await Promise.all([
          apiFetch<CallItem[]>('/calls'),
          apiFetch<ChatItem[]>('/chats'),
        ]);
        setCalls(callData);
        setChats(chatData);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load conversations');
      }
    })();
  }, [ready]);

  async function openChat(chatId: string) {
    const messages = await apiFetch<ChatMessage[]>(`/chats/${chatId}/messages`);
    setSelectedChatMessages(messages);
  }

  async function takeover(chatId: string) {
    await apiFetch(`/chats/${chatId}/takeover`, { method: 'PATCH' });
  }

  return (
    <DashboardShell title="Conversations">
      {error && <ErrorBox message={error} />}

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('calls')}
          className={`px-4 py-2 text-sm rounded-lg ${tab === 'calls' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700'}`}
        >
          Calls ({calls.length})
        </button>
        <button
          onClick={() => setTab('chats')}
          className={`px-4 py-2 text-sm rounded-lg ${tab === 'chats' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700'}`}
        >
          Chats ({chats.length})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          {tab === 'calls' ? (
            <div className="divide-y">
              {calls.map((c) => (
                <button key={c.id} onClick={() => setSelectedCall(c)} className="w-full text-left py-3 hover:bg-gray-50 px-2 -mx-2 rounded">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{c.fromNumber || 'Unknown number'}</span>
                    <Badge value={c.outcome} />
                  </div>
                  <div className="text-xs text-gray-500 mt-1">{new Date(c.createdAt).toLocaleString()} · {c.duration}s</div>
                </button>
              ))}
              {calls.length === 0 && <div className="text-sm text-gray-400 py-6 text-center">No calls yet.</div>}
            </div>
          ) : (
            <div className="divide-y">
              {chats.map((c) => (
                <button key={c.id} onClick={() => openChat(c.id)} className="w-full text-left py-3 hover:bg-gray-50 px-2 -mx-2 rounded">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{c.visitorId || 'Anonymous visitor'}</span>
                    <Badge value={c.status} />
                  </div>
                  <div className="text-xs text-gray-500 mt-1">{c.channel} · {new Date(c.createdAt).toLocaleString()}</div>
                </button>
              ))}
              {chats.length === 0 && <div className="text-sm text-gray-400 py-6 text-center">No chats yet.</div>}
            </div>
          )}
        </Card>

        <Card>
          {tab === 'calls' && selectedCall && (
            <div>
              <h3 className="font-medium text-sm mb-2">Call Detail</h3>
              {selectedCall.aiSummary && (
                <div className="bg-indigo-50 text-indigo-900 text-sm rounded-lg p-3 mb-3">{selectedCall.aiSummary}</div>
              )}
              <div className="text-xs text-gray-500 mb-1">Transcript</div>
              <pre className="text-xs bg-gray-50 rounded-lg p-3 whitespace-pre-wrap max-h-96 overflow-y-auto">
                {selectedCall.transcript || 'No transcript available.'}
              </pre>
            </div>
          )}

          {tab === 'chats' && selectedChatMessages && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-medium text-sm">Chat Transcript</h3>
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {selectedChatMessages.map((m, i) => (
                  <div key={i} className={`text-sm ${m.sender === 'client' ? 'text-right' : ''}`}>
                    <span
                      className={`inline-block rounded-lg px-3 py-1.5 ${
                        m.sender === 'client' ? 'bg-gray-900 text-white' : m.sender === 'staff' ? 'bg-green-100' : 'bg-gray-100'
                      }`}
                    >
                      {m.content}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!selectedCall && !selectedChatMessages && (
            <div className="text-sm text-gray-400 text-center py-10">Select a conversation to view details.</div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
