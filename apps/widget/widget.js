/**
 * Nexora AI — Embeddable Chat Widget
 * ----------------------------------
 * Drop-in script for a law firm's own website. Renders a floating chat
 * bubble in the bottom-right corner that opens into the same AI chat
 * engine used by the platform's dashboard demo page — talks directly to
 * the Module 2 chat endpoints (POST /chats/:tenantId/start,
 * POST /chats/:tenantId/:chatId/messages).
 *
 * Usage (on the firm's website):
 *
 *   <script
 *     src="https://cdn.nexora.ai/widget.js"
 *     data-tenant-id="YOUR_TENANT_ID"
 *     data-api-base="https://api.nexora.ai/api/v1"
 *     data-primary-color="#4f46e5"
 *     data-greeting-label="Chat with us"
 *     async
 *   ></script>
 *
 * Design goals:
 *   - Zero dependencies, one file, works via a plain <script> tag
 *   - Renders inside a closed Shadow DOM so the firm's site CSS can never
 *     leak in (or the widget's CSS leak out onto their page)
 *   - Degrades gracefully: if the API is unreachable, shows a fallback
 *     "call us" message instead of a broken chat window
 */
(function () {
  'use strict';

  var currentScript = document.currentScript;
  if (!currentScript) return;

  var TENANT_ID = currentScript.getAttribute('data-tenant-id');
  var API_BASE = currentScript.getAttribute('data-api-base') || 'http://localhost:3000/api/v1';
  var PRIMARY_COLOR = currentScript.getAttribute('data-primary-color') || '#111827';
  var GREETING_LABEL = currentScript.getAttribute('data-greeting-label') || 'Chat with us';

  if (!TENANT_ID) {
    console.error('[Nexora AI Widget] Missing required data-tenant-id attribute on the script tag.');
    return;
  }

  // ---------- Host element + Shadow DOM ----------

  var host = document.createElement('div');
  host.id = 'nexora-ai-widget-root';
  document.body.appendChild(host);
  var shadow = host.attachShadow({ mode: 'closed' });

  var style = document.createElement('style');
  style.textContent = [
    ':host, * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }',
    '.bubble {',
    '  position: fixed; bottom: 24px; right: 24px; width: 60px; height: 60px; border-radius: 50%;',
    '  background: ' + PRIMARY_COLOR + '; color: white; border: none; cursor: pointer;',
    '  box-shadow: 0 8px 24px rgba(0,0,0,0.2); font-size: 26px; z-index: 2147483000;',
    '  display: flex; align-items: center; justify-content: center; transition: transform 0.15s ease;',
    '}',
    '.bubble:hover { transform: scale(1.06); }',
    '.panel {',
    '  position: fixed; bottom: 96px; right: 24px; width: 360px; max-width: calc(100vw - 32px);',
    '  height: 520px; max-height: calc(100vh - 140px); background: white; border-radius: 16px;',
    '  box-shadow: 0 12px 40px rgba(0,0,0,0.25); display: none; flex-direction: column; overflow: hidden;',
    '  z-index: 2147483000;',
    '}',
    '.panel.open { display: flex; }',
    '.header { background: ' + PRIMARY_COLOR + '; color: white; padding: 14px 16px; font-size: 14px; font-weight: 600; display: flex; justify-content: space-between; align-items: center; }',
    '.close-btn { background: none; border: none; color: white; font-size: 18px; cursor: pointer; opacity: 0.8; }',
    '.close-btn:hover { opacity: 1; }',
    '.messages { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 8px; background: #f9fafb; }',
    '.msg { max-width: 80%; padding: 8px 12px; border-radius: 14px; font-size: 13px; line-height: 1.4; }',
    '.msg.ai { background: #eef2ff; color: #1f2937; align-self: flex-start; border-bottom-left-radius: 4px; }',
    '.msg.client { background: ' + PRIMARY_COLOR + '; color: white; align-self: flex-end; border-bottom-right-radius: 4px; }',
    '.msg.system { background: #fef3c7; color: #92400e; align-self: center; font-size: 12px; }',
    '.input-row { border-top: 1px solid #e5e7eb; padding: 10px; display: flex; gap: 8px; background: white; }',
    '.input-row input { flex: 1; border: 1px solid #d1d5db; border-radius: 8px; padding: 8px 10px; font-size: 13px; outline: none; }',
    '.input-row input:focus { border-color: ' + PRIMARY_COLOR + '; }',
    '.input-row button { background: ' + PRIMARY_COLOR + '; color: white; border: none; border-radius: 8px; padding: 8px 14px; font-size: 13px; cursor: pointer; }',
    '.input-row button:disabled { opacity: 0.5; cursor: default; }',
    '.typing { font-size: 12px; color: #9ca3af; padding: 0 14px 6px; }',
  ].join('\n');
  shadow.appendChild(style);

  var bubble = document.createElement('button');
  bubble.className = 'bubble';
  bubble.setAttribute('aria-label', GREETING_LABEL);
  bubble.textContent = '💬';
  shadow.appendChild(bubble);

  var panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML =
    '<div class="header"><span>' + escapeHtml(GREETING_LABEL) + '</span><button class="close-btn" aria-label="Close chat">✕</button></div>' +
    '<div class="messages"></div>' +
    '<div class="typing" style="display:none;">Typing…</div>' +
    '<div class="input-row"><input type="text" placeholder="Type a message…" /><button>Send</button></div>';
  shadow.appendChild(panel);

  var messagesEl = panel.querySelector('.messages');
  var typingEl = panel.querySelector('.typing');
  var inputEl = panel.querySelector('input');
  var sendBtn = panel.querySelector('.input-row button');
  var closeBtn = panel.querySelector('.close-btn');

  var state = { chatId: null, sessionId: null, started: false };

  bubble.addEventListener('click', function () {
    var isOpen = panel.classList.toggle('open');
    if (isOpen && !state.started) startChat();
  });
  closeBtn.addEventListener('click', function () {
    panel.classList.remove('open');
  });
  sendBtn.addEventListener('click', sendMessage);
  inputEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') sendMessage();
  });

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function appendMessage(sender, content) {
    var el = document.createElement('div');
    el.className = 'msg ' + sender;
    el.textContent = content;
    messagesEl.appendChild(el);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function setTyping(isTyping) {
    typingEl.style.display = isTyping ? 'block' : 'none';
  }

  function getVisitorId() {
    var key = 'nexora_widget_visitor_id';
    var id = localStorage.getItem(key);
    if (!id) {
      id = 'visitor-' + Math.random().toString(36).slice(2) + Date.now();
      localStorage.setItem(key, id);
    }
    return id;
  }

  function startChat() {
    state.started = true;
    setTyping(true);
    fetch(API_BASE + '/chats/' + TENANT_ID + '/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ visitorId: getVisitorId(), channel: 'web_widget' }),
    })
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to start chat');
        return res.json();
      })
      .then(function (json) {
        var data = json.data;
        state.chatId = data.chat.id;
        state.sessionId = data.sessionId;
        setTyping(false);
        appendMessage('ai', data.greeting.content);
      })
      .catch(function () {
        setTyping(false);
        appendMessage('system', "We're unable to connect right now — please call us directly, we'd love to help.");
      });
  }

  function sendMessage() {
    var text = inputEl.value.trim();
    if (!text || !state.chatId) return;

    appendMessage('client', text);
    inputEl.value = '';
    setTyping(true);

    fetch(API_BASE + '/chats/' + TENANT_ID + '/' + state.chatId + '/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: text, sessionId: state.sessionId }),
    })
      .then(function (res) {
        if (!res.ok) throw new Error('Message failed');
        return res.json();
      })
      .then(function (json) {
        setTyping(false);
        var messages = json.data.messages;
        var latest = messages[messages.length - 1];
        if (latest) appendMessage(latest.sender, latest.content);
      })
      .catch(function () {
        setTyping(false);
        appendMessage('system', '⚠️ That message failed to send. Please try again.');
      });
  }
})();
