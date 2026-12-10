/**
 * BUILDFLOW 360 — BuildFlow AI Floating Consultant Widget (Vanilla ES6+)
 * Communicates strictly with backend /api/ai/* endpoints (never touches API keys).
 */
(function () {
  let conversationId = '';
  let csrfToken = '';
  let lastFailedMessage = '';

  async function initWidget() {
    if (document.getElementById('bf-ai-launcher')) return;
    // Skip auth pages
    if (window.location.pathname.includes('/auth/')) return;

    let cfg = {
      enabled: true,
      welcomeMessage:
        "Welcome to BuildFlow AI! I'm your project consultant. I can help you understand your project, explore design ideas, compare options, check project information and connect with your project team. What would you like help with today?",
      userName: 'Guest',
      quickActions: [
        'Understand My Project',
        'Get New Design Ideas',
        'Check My Budget',
        'Compare Materials',
        'Ask About Construction',
        'Contact My Project Manager',
        'Company Information',
        'Raise a Support Request'
      ]
    };

    try {
      const [cfgRes, sessRes] = await Promise.all([fetch('/api/ai/config'), fetch('/api/auth/session')]);
      if (cfgRes.ok) cfg = await cfgRes.json();
      if (sessRes.ok) {
        const sess = await sessRes.json();
        csrfToken = sess.csrfToken || '';
      }
    } catch (_) {}

    if (!cfg.enabled) return;

    const launcher = document.createElement('button');
    launcher.id = 'bf-ai-launcher';
    launcher.type = 'button';
    launcher.className = 'bf-ai-launcher';
    launcher.setAttribute('aria-label', 'Open BuildFlow AI Consultant');
    launcher.innerHTML = `<span class="bf-ai-pulse"></span><span>BuildFlow AI</span>`;

    const win = document.createElement('section');
    win.id = 'bf-ai-window';
    win.className = 'bf-ai-window';
    win.setAttribute('aria-label', 'BuildFlow AI Project Consultant');
    win.innerHTML = `
      <div class="bf-ai-head">
        <div>
          <strong style="font-size:0.95rem;display:block;">BuildFlow AI Consultant</strong>
          <span style="font-size:0.72rem;color:#D6AC67;">Architecture &bull; Construction &bull; Budget &bull; Support</span>
        </div>
        <div class="bf-ai-head-actions">
          <button type="button" class="bf-ai-head-btn" id="bf-ai-clear">Clear</button>
          <button type="button" class="bf-ai-head-btn" id="bf-ai-close" aria-label="Close">&times;</button>
        </div>
      </div>
      <div class="bf-ai-quick" id="bf-ai-quick">
        ${(cfg.quickActions || []).map((q) => `<button type="button" class="bf-ai-chip">${window.bfUI.escapeHtml(q)}</button>`).join('')}
      </div>
      <div class="bf-ai-messages" id="bf-ai-messages"></div>
      <form class="bf-ai-foot" id="bf-ai-form">
        <input type="text" id="bf-ai-input" placeholder="Ask BuildFlow AI..." autocomplete="off" />
        <button type="submit" class="btn btn-sm btn-primary">Send</button>
      </form>
    `;

    document.body.appendChild(launcher);
    document.body.appendChild(win);

    const msgsBox = win.querySelector('#bf-ai-messages');
    const form = win.querySelector('#bf-ai-form');
    const input = win.querySelector('#bf-ai-input');

    function renderWelcome() {
      const greeting = cfg.userName && cfg.userName !== 'Guest' ? `Hello ${cfg.userName}! ` : '';
      msgsBox.innerHTML = '';
      appendMessage({
        who: 'ai',
        mode: 'Project Consultant',
        text: `${greeting}${cfg.welcomeMessage}`
      });
    }

    function formatMarkdownLite(text) {
      return window.bfUI
        .escapeHtml(text)
        .replace(/^###\s+(.+)$/gm, '<strong style="display:block;font-size:0.92rem;color:#07182F;margin:4px 0 6px;">$1</strong>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
    }

    function appendMessage({ who, mode, text, handoverCard, recommendTicket, ticketCategory, ticketPriority, options }) {
      const div = document.createElement('div');
      div.className = `bf-ai-msg ${who}`;
      if (who === 'user') {
        div.textContent = text;
        msgsBox.appendChild(div);
        msgsBox.scrollTop = msgsBox.scrollHeight;
        return div;
      }

      let html = '';
      if (mode) html += `<span class="bf-ai-mode-pill">${window.bfUI.escapeHtml(mode)}</span>`;
      html += `<div>${formatMarkdownLite(text)}</div>`;

      if (Array.isArray(options) && options.length) {
        html += `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
          ${options.map((opt) => `<button type="button" class="bf-ai-chip bf-ai-opt-btn">${window.bfUI.escapeHtml(opt)}</button>`).join('')}
        </div>`;
      }

      if (handoverCard) {
        html += `
          <div class="bf-ai-handover-card">
            <strong>${window.bfUI.escapeHtml(handoverCard.name)}</strong>
            <div style="color:#D6AC67;font-size:0.74rem;">${window.bfUI.escapeHtml(handoverCard.designation)} &bull; ${window.bfUI.escapeHtml(handoverCard.department)}</div>
            <div style="margin-top:4px;">${window.bfUI.escapeHtml(handoverCard.phone)} &bull; ${window.bfUI.escapeHtml(handoverCard.email)}</div>
            <div style="font-size:0.72rem;opacity:0.8;">${window.bfUI.escapeHtml(handoverCard.availability || '')}</div>
            <div class="bf-ai-handover-actions">
              <a href="tel:${window.bfUI.escapeHtml(handoverCard.phone)}">Call Now</a>
              <a href="mailto:${window.bfUI.escapeHtml(handoverCard.email)}">Send Email</a>
              <button type="button" class="primary bf-ai-ticket-btn" data-cat="${window.bfUI.escapeHtml(ticketCategory || 'Other')}" data-prio="${window.bfUI.escapeHtml(ticketPriority || 'Medium')}">Create Support Ticket</button>
              <button type="button" class="bf-ai-callback-btn">Request Callback</button>
            </div>
          </div>`;
      } else if (recommendTicket) {
        html += `<div style="margin-top:8px;"><button type="button" class="bf-ai-chip bf-ai-ticket-btn" data-cat="${window.bfUI.escapeHtml(ticketCategory || 'Other')}" data-prio="${window.bfUI.escapeHtml(ticketPriority || 'Medium')}">Create Support Ticket</button></div>`;
      }

      div.innerHTML = html;

      div.querySelectorAll('.bf-ai-opt-btn').forEach((btn) => {
        btn.addEventListener('click', () => sendChat(`Selected ${btn.textContent}. Please advise next approval steps.`));
      });

      div.querySelectorAll('.bf-ai-ticket-btn').forEach((btn) => {
        btn.addEventListener('click', () => createSupportTicket(btn.dataset.cat, btn.dataset.prio, 'Client requested ticket from BuildFlow AI chat.'));
      });

      div.querySelectorAll('.bf-ai-callback-btn').forEach((btn) => {
        btn.addEventListener('click', () => createSupportTicket('Other', 'High', 'Client requested a callback from assigned manager.'));
      });

      msgsBox.appendChild(div);
      msgsBox.scrollTop = msgsBox.scrollHeight;
      return div;
    }

    async function createSupportTicket(category, priority, summary) {
      const headers = { 'Content-Type': 'application/json' };
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
      try {
        const res = await fetch('/api/ai/ticket', {
          method: 'POST',
          headers,
          body: JSON.stringify({ category, priority, subject: `${category} Assistance`, summary })
        });
        const data = await res.json();
        if (!res.ok) {
          appendMessage({ who: 'ai', mode: 'Support', text: data.error || 'Please sign in to create a tracked ticket.' });
          return;
        }
        appendMessage({
          who: 'ai',
          mode: 'Ticket Created',
          text: `Support Ticket **${data.ticket.ticketCode}** created (Status: **${data.ticket.status}**). Assigned to **${data.ticket.assignedTo}**.`
        });
      } catch (_) {
        appendMessage({ who: 'ai', mode: 'Error', text: 'Could not create ticket right now. Please try again.' });
      }
    }

    async function sendChat(text) {
      const msg = String(text || '').trim();
      if (!msg) return;
      lastFailedMessage = msg;
      appendMessage({ who: 'user', text: msg });

      const loading = document.createElement('div');
      loading.className = 'bf-ai-msg ai';
      loading.textContent = 'BuildFlow AI is analyzing verified project & company records...';
      msgsBox.appendChild(loading);
      msgsBox.scrollTop = msgsBox.scrollHeight;

      try {
        const headers = { 'Content-Type': 'application/json' };
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({ message: msg, conversationId })
        });
        const data = await res.json();
        loading.remove();

        if (!res.ok) {
          const errDiv = appendMessage({ who: 'ai', mode: 'Notice', text: data.error || 'Unable to process request.' });
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.className = 'bf-ai-chip';
          retry.style.marginTop = '8px';
          retry.textContent = 'Retry';
          retry.addEventListener('click', () => sendChat(lastFailedMessage));
          errDiv.appendChild(retry);
          return;
        }

        conversationId = data.conversationId || conversationId;
        appendMessage({
          who: 'ai',
          mode: data.mode,
          text: data.reply,
          handoverCard: data.handoverCard,
          recommendTicket: data.recommendTicket,
          ticketCategory: data.ticketCategory,
          ticketPriority: data.ticketPriority,
          options: data.options
        });
      } catch (_) {
        loading.remove();
        appendMessage({ who: 'ai', mode: 'Connection Error', text: 'Network error communicating with BuildFlow AI server.' });
      }
    }

    renderWelcome();

    launcher.addEventListener('click', () => {
      win.classList.toggle('open');
      if (win.classList.contains('open')) input.focus();
    });
    win.querySelector('#bf-ai-close').addEventListener('click', () => win.classList.remove('open'));
    win.querySelector('#bf-ai-clear').addEventListener('click', () => {
      conversationId = '';
      renderWelcome();
    });

    win.querySelectorAll('#bf-ai-quick .bf-ai-chip').forEach((chip) => {
      chip.addEventListener('click', () => sendChat(chip.textContent));
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (!val) return;
      input.value = '';
      sendChat(val);
    });
  }

  document.addEventListener('DOMContentLoaded', initWidget);
})();
