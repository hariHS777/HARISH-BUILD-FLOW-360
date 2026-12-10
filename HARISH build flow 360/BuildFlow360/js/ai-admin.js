/**
 * BUILDFLOW 360 — BuildFlow AI Command Centre & Admin Control Panel Controller
 * Scoped strictly to dashboard/ai-assistant.html.
 */
(function () {
  let adminData = null;
  let convId = '';
  let lastFailedPrompt = '';
  let attachedFileName = '';
  let isProcessing = false;

  document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('ai-studio-root')) return;

    initTabs();
    initDrawers();
    initChat();
    await Promise.all([loadContextSidebar(), loadAdminData()]);
    bindAdminForms();
  });

  function initTabs() {
    document.querySelectorAll('.aic-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.aic-tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.aic-panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.tab));
      });
    });
  }

  function initDrawers() {
    const left = document.getElementById('aic-left-rail');
    const right = document.getElementById('aic-right-rail');
    document.getElementById('btn-aic-toggle-left')?.addEventListener('click', () => {
      right?.classList.remove('open');
      left?.classList.toggle('open');
    });
    document.getElementById('btn-aic-toggle-right')?.addEventListener('click', () => {
      left?.classList.remove('open');
      right?.classList.toggle('open');
    });
  }

  async function loadContextSidebar() {
    const esc = window.bfUI.escapeHtml;
    const f = window.bfUI.formatCurrency;
    try {
      const [sessRes, ovRes, respRes] = await Promise.all([
        fetch('/api/auth/session'),
        fetch('/api/business/overview'),
        fetch('/api/business/responsibility')
      ]);

      if (sessRes.ok) {
        const sess = await sessRes.json();
        const hr = new Date().getHours();
        const greet = hr < 12 ? 'Good Morning' : hr < 17 ? 'Good Afternoon' : 'Good Evening';
        const headEl = document.getElementById('aic-welcome-heading');
        if (headEl && sess.fullName) {
          headEl.textContent = `${greet}, ${sess.fullName}`;
        }
      }

      if (ovRes.ok) {
        const ov = await ovRes.json();
        const proj = (ov.projects || [])[0];
        if (proj) {
          document.getElementById('aic-active-project-tag').textContent = `Active Context: ${proj.name} (${proj.status} • ${proj.progressPct}%)`;
          document.getElementById('aic-ctx-project').innerHTML = `
            <h4>Project Summary</h4>
            <strong style="display:block;font-size:0.95rem;color:#fff;margin-bottom:4px;">${esc(proj.name)}</strong>
            <div style="color:rgba(248,250,252,0.72);font-size:0.78rem;">${esc(proj.location)} &bull; ${esc(proj.registrationId)}</div>
          `;
          document.getElementById('aic-ctx-health').innerHTML = `
            <h4>Project Health</h4>
            <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:6px;">
              <span>${esc(proj.status)}</span>
              <strong style="color:#22D3EE;">${proj.progressPct}%</strong>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${proj.progressPct}%;"></div></div>
          `;
        }
        if (ov.canCompanyFinance && ov.founderIntelligence) {
          const fi = ov.founderIntelligence;
          const bBox = document.getElementById('aic-ctx-budget');
          bBox.style.display = 'block';
          document.getElementById('aic-ctx-budget-body').innerHTML = `
            <div style="display:grid;gap:6px;font-size:0.8rem;">
              <div style="display:flex;justify-content:space-between;"><span>Collected:</span><strong style="color:#10B981;">${f(fi.totalProjectRevenueCollected)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Expenses:</span><strong>${f(fi.companyExpenses)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>Net P&amp;L:</span><strong style="color:#22D3EE;">${f(fi.netProfitLoss)}</strong></div>
            </div>
          `;
        }
      }

      if (respRes.ok) {
        const resp = await respRes.json();
        const pm = (resp.managerAssignments || [])[0];
        if (pm) {
          document.getElementById('aic-ctx-manager-body').innerHTML = `
            <strong style="display:block;color:#fff;">${esc(pm.managerName)}</strong>
            <div style="font-size:0.76rem;color:rgba(248,250,252,0.72);margin:3px 0 8px;">${esc(pm.managerPhone)}<br>${esc(pm.managerEmail)}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a href="tel:${esc(pm.managerPhone)}" class="aic-mini-btn">Call</a>
              <a href="mailto:${esc(pm.managerEmail)}" class="aic-mini-btn">Email</a>
            </div>
          `;
        }
      }
    } catch (_) {}
  }

  function formatStructuredBody(text, data) {
    const esc = window.bfUI.escapeHtml;
    const html = esc(text)
      .replace(/^###\s+(.+)$/gm, '<strong style="display:block;font-size:0.95rem;color:#22D3EE;margin:4px 0 6px;">$1</strong>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#FFFFFF;">$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em style="color:rgba(248,250,252,0.85);">$1</em>')
      .replace(/\n/g, '<br>');

    let extras = '';
    if (Array.isArray(data.options) && data.options.length) {
      extras += `
        <div class="aic-followup-row">
          ${data.options.map((opt) => `<button type="button" class="aic-followup-chip aic-opt-chip">${esc(opt)}</button>`).join('')}
        </div>`;
    }

    if (data.handoverCard) {
      const hc = data.handoverCard;
      extras += `
        <div class="aic-compare-box" style="margin-top:10px;">
          <strong style="color:#D6AC67;display:block;font-size:0.74rem;text-transform:uppercase;">Verified Contact Handover</strong>
          <strong style="display:block;margin-top:3px;">${esc(hc.name)} &mdash; ${esc(hc.designation)}</strong>
          <div style="font-size:0.77rem;color:rgba(248,250,252,0.78);margin:4px 0 8px;">${esc(hc.phone)} &bull; ${esc(hc.email)}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <a href="tel:${esc(hc.phone)}" class="aic-mini-btn">Call Now</a>
            <a href="mailto:${esc(hc.email)}" class="aic-mini-btn">Send Email</a>
            <button type="button" class="aic-mini-btn aic-ticket-trigger" data-cat="${esc(data.ticketCategory || 'Other')}" data-prio="${esc(data.ticketPriority || 'Medium')}">Create Support Ticket</button>
          </div>
        </div>`;
    }
    return html + extras;
  }

  function initChat() {
    const form = document.getElementById('ai-chat-form');
    const input = document.getElementById('ai-prompt-input');
    const sendBtn = document.getElementById('ai-send-btn');
    const msgs = document.getElementById('ai-messages-box');
    const scrollArea = document.getElementById('aic-scroll-area');
    const orb = document.getElementById('aic-orb');
    const statusPill = document.getElementById('aic-status-pill');
    const statusText = document.getElementById('aic-status-text');
    const fileInput = document.getElementById('aic-file-attach');
    const attachPill = document.getElementById('aic-attachment-pill');

    function setThinking(active) {
      isProcessing = active;
      orb?.classList.toggle('is-thinking', active);
      statusPill?.classList.toggle('thinking', active);
      if (statusText) {
        statusText.textContent = active ? 'Analysing your project...' : 'Online • Verified Mode';
      }
      sendBtn.disabled = active || !input.value.trim();
    }

    function appendWelcome() {
      msgs.innerHTML = '';
      appendAiMessage({
        mode: 'Project Consultant',
        reply:
          "Welcome to BuildFlow AI! I'm your project consultant. I can help you understand your project, explore design ideas, compare options, check project information and connect with your project team. What would you like help with today?"
      });
    }

    function appendUserMessage(text) {
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const div = document.createElement('div');
      div.className = 'aic-msg-user';
      div.innerHTML = `${window.bfUI.escapeHtml(text)}<span class="aic-msg-time">${now}</span>`;
      msgs.appendChild(div);
      scrollArea.scrollTop = scrollArea.scrollHeight;
    }

    function appendAiMessage(data) {
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const wrap = document.createElement('div');
      wrap.className = 'aic-msg-ai';
      wrap.innerHTML = `
        <div class="aic-ai-avatar">AI</div>
        <div class="aic-ai-card">
          <div class="aic-ai-meta-bar">
            <span class="aic-mode-tag">${window.bfUI.escapeHtml(data.mode || 'BuildFlow AI')}</span>
            <span style="font-size:0.7rem;color:rgba(248,250,252,0.55);">${now}</span>
          </div>
          <div class="aic-ai-body">${formatStructuredBody(data.reply || '', data)}</div>
          <div class="aic-ai-card-actions">
            <button type="button" class="aic-mini-btn aic-copy-btn">Copy</button>
            <button type="button" class="aic-mini-btn aic-fb-btn" data-rating="5">Helpful</button>
            <span style="margin-left:auto;">${data.geminiLive ? 'Google Gemini Live' : 'Verified Knowledge Engine'}</span>
          </div>
        </div>
      `;

      wrap.querySelector('.aic-copy-btn')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(data.reply || '');
          window.bfUI.showToast('Response copied to clipboard.', 'success');
        } catch (_) {}
      });

      wrap.querySelector('.aic-fb-btn')?.addEventListener('click', async (e) => {
        await fetch('/api/ai/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.bfAuthSession?.csrfToken || '' },
          body: JSON.stringify({ messageId: data.messageId || 'msg', rating: 5 })
        });
        e.target.textContent = 'Saved ✓';
        e.target.disabled = true;
      });

      wrap.querySelectorAll('.aic-opt-chip').forEach((chip) => {
        chip.addEventListener('click', () => send(`${chip.textContent} selected. Please guide on the approval step.`));
      });

      wrap.querySelectorAll('.aic-ticket-trigger').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const res = await fetch('/api/ai/ticket', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.bfAuthSession?.csrfToken || '' },
            body: JSON.stringify({ category: btn.dataset.cat, priority: btn.dataset.prio, subject: `${btn.dataset.cat} Escalation`, summary: 'Escalated from BuildFlow AI Command Centre.' })
          });
          const td = await res.json();
          if (res.ok) {
            appendAiMessage({ mode: 'Support Ticket Created', reply: `Created tracked ticket **${td.ticket.ticketCode}** assigned to **${td.ticket.assignedTo}**.` });
            await loadAdminData();
          }
        });
      });

      msgs.appendChild(wrap);
      scrollArea.scrollTop = scrollArea.scrollHeight;
    }

    async function send(text) {
      const q = String(text || '').trim();
      if (!q || isProcessing) return;
      const fullPrompt = attachedFileName ? `${q} [Attachment: ${attachedFileName}]` : q;
      lastFailedPrompt = fullPrompt;
      attachedFileName = '';
      if (attachPill) attachPill.style.display = 'none';
      if (fileInput) fileInput.value = '';

      appendUserMessage(fullPrompt);
      setThinking(true);

      const thinkingEl = document.createElement('div');
      thinkingEl.className = 'aic-msg-ai';
      thinkingEl.innerHTML = `
        <div class="aic-ai-avatar">AI</div>
        <div class="aic-ai-card" style="display:flex;align-items:center;gap:10px;">
          <div class="aic-thinking-dots"><span></span><span></span><span></span></div>
          <span style="font-size:0.82rem;color:#67E8F9;">Analysing your project...</span>
        </div>
      `;
      msgs.appendChild(thinkingEl);
      scrollArea.scrollTop = scrollArea.scrollHeight;

      try {
        const csrf = window.bfAuthSession?.csrfToken || '';
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({ message: fullPrompt, conversationId: convId })
        });
        const data = await res.json();
        thinkingEl.remove();
        setThinking(false);

        if (!res.ok) {
          const errWrap = document.createElement('div');
          errWrap.className = 'aic-msg-ai';
          errWrap.innerHTML = `
            <div class="aic-ai-avatar">!</div>
            <div class="aic-ai-card" style="border-color:rgba(239,68,68,0.45);">
              <div>${window.bfUI.escapeHtml(data.error || 'Unable to reach BuildFlow AI.')}</div>
              <button type="button" class="aic-mini-btn aic-retry-btn" style="margin-top:8px;">Retry Request</button>
            </div>`;
          errWrap.querySelector('.aic-retry-btn').addEventListener('click', () => send(lastFailedPrompt));
          msgs.appendChild(errWrap);
          return;
        }

        convId = data.conversationId || convId;
        appendAiMessage(data);
        await loadAdminData();
      } catch (_) {
        thinkingEl.remove();
        setThinking(false);
        window.bfUI.showToast('Network error sending message.', 'error');
      }
    }

    appendWelcome();

    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = `${Math.min(110, input.scrollHeight)}px`;
      sendBtn.disabled = isProcessing || !input.value.trim();
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!sendBtn.disabled) form.dispatchEvent(new Event('submit'));
      }
    });

    fileInput?.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (f) {
        attachedFileName = f.name;
        attachPill.style.display = 'block';
        attachPill.textContent = `Attached: ${f.name}`;
      }
    });

    document.querySelectorAll('.ai-quick-prompt').forEach((btn) => {
      btn.addEventListener('click', () => send(btn.dataset.query || btn.textContent));
    });

    document.querySelectorAll('.aic-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.aic-mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('aic-left-rail')?.classList.remove('open');
        send(btn.dataset.prompt);
      });
    });

    document.getElementById('aic-new-conv-btn')?.addEventListener('click', () => {
      convId = '';
      appendWelcome();
      window.bfUI.showToast('Started a fresh consultation.', 'info');
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      input.value = '';
      input.style.height = 'auto';
      sendBtn.disabled = true;
      send(q);
    });
  }

  async function loadAdminData() {
    try {
      const res = await fetch('/api/business/ai-admin');
      if (!res.ok) return;
      adminData = await res.json();
      renderAdmin();
    } catch (_) {}
  }

  function renderAdmin() {
    if (!adminData) return;
    const esc = window.bfUI.escapeHtml;
    const cfg = adminData.config;
    const u = adminData.usageSummary;

    const envBadge = document.getElementById('ai-gemini-env-badge');
    envBadge.className = `badge ${adminData.geminiApiKeyConfigured ? 'badge-success' : 'badge-gold'}`;
    envBadge.textContent = adminData.geminiApiKeyConfigured ? 'GEMINI_API_KEY Active on Server' : 'GEMINI_API_KEY Not Set (Verified Local Consultant Active)';

    document.getElementById('ai-usage-kpis').innerHTML = `
      <div class="fin-kpi-card"><span class="kpi-label">Active Provider / Model</span><div class="kpi-value" style="font-size:1.05rem;">${esc(cfg.model)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Total AI Requests</span><div class="kpi-value">${u.totalRequests}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Tokens Processed</span><div class="kpi-value">${u.totalTokens.toLocaleString('en-IN')}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Estimated API Cost</span><div class="kpi-value">$${u.estimatedCostUsd}</div></div>
    `;

    document.getElementById('ai-cfg-enabled').value = String(cfg.enabled);
    const modelSel = document.getElementById('ai-cfg-model');
    modelSel.innerHTML = adminData.supportedModels.map((m) => `<option value="${m}" ${m === cfg.model ? 'selected' : ''}>${m}</option>`).join('');
    document.getElementById('ai-cfg-tokens').value = cfg.maxOutputTokens;
    document.getElementById('ai-cfg-daily').value = cfg.dailyRequestLimit;

    // Recent Conversations in Left Rail
    const recentEl = document.getElementById('aic-recent-list');
    if (recentEl && (adminData.conversations || []).length) {
      recentEl.innerHTML = adminData.conversations
        .slice(0, 5)
        .map((c) => `<button type="button" class="aic-recent-item" data-title="${esc(c.title)}">${esc(c.title)}</button>`)
        .join('');
      recentEl.querySelectorAll('.aic-recent-item').forEach((item) => {
        item.addEventListener('click', () => {
          const inp = document.getElementById('ai-prompt-input');
          if (inp) {
            inp.value = item.dataset.title;
            inp.dispatchEvent(new Event('input'));
            inp.focus();
          }
        });
      });
    }

    // Knowledge Base
    document.getElementById('ai-kb-tbody').innerHTML = (adminData.knowledgeBase || [])
      .map(
        (k) => `
      <tr>
        <td><span class="badge badge-info">${esc(k.category)}</span></td>
        <td><strong>${esc(k.title)}</strong><div style="font-size:0.78rem;color:rgba(248,250,252,0.72);max-width:420px;">${esc(k.content)}</div></td>
        <td><span class="badge ${k.status === 'published' ? 'badge-success' : 'badge-neutral'}">${esc(k.status)}</span></td>
        <td style="font-size:0.78rem;">${esc(k.updatedAt)}<div style="color:rgba(248,250,252,0.55);">${esc(k.updatedBy)}</div></td>
        <td><button type="button" class="btn btn-sm btn-outline-light kb-toggle-btn" data-id="${k.id}" data-status="${k.status}">${k.status === 'published' ? 'Unpublish' : 'Publish'}</button></td>
      </tr>`
      )
      .join('');

    document.querySelectorAll('.kb-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const nextStatus = btn.dataset.status === 'published' ? 'draft' : 'published';
        const res = await fetch(`/api/business/ai-admin/kb/${btn.dataset.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.bfAuthSession?.csrfToken || '' },
          body: JSON.stringify({ status: nextStatus })
        });
        if (res.ok) {
          window.bfUI.showToast(`Knowledge entry set to ${nextStatus}.`, 'success');
          await loadAdminData();
        }
      });
    });

    document.getElementById('ai-rules-tbody').innerHTML = (adminData.escalationRules || [])
      .map(
        (r) => `
      <tr>
        <td><strong>${esc(r.classification)}</strong></td>
        <td>${esc(r.escalateToRole)}</td>
        <td><span class="badge ${r.autoCreateTicket ? 'badge-warning' : 'badge-neutral'}">${r.autoCreateTicket ? 'Yes' : 'Manual'}</span></td>
        <td>${r.minConfidence}</td>
      </tr>`
      )
      .join('');

    document.getElementById('ai-tickets-tbody').innerHTML = (adminData.tickets || []).length
      ? adminData.tickets
          .map(
            (t) => `
        <tr>
          <td><code>${esc(t.ticketCode)}</code><div style="font-size:0.74rem;color:rgba(248,250,252,0.65);">${esc(t.userName)}</div></td>
          <td>${esc(t.category)}</td>
          <td>${esc(t.assignedTo)}</td>
          <td><span class="badge badge-warning">${esc(t.status)}</span></td>
        </tr>`
          )
          .join('')
      : '<tr><td colspan="4" style="color:rgba(248,250,252,0.6);">No AI-escalated tickets yet.</td></tr>';

    document.getElementById('ai-convs-box').innerHTML = (adminData.conversations || []).length
      ? adminData.conversations
          .slice(0, 6)
          .map(
            (c) => `
        <div style="padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.08);font-size:0.84rem;">
          <strong>${esc(c.userName)}</strong> <span class="badge badge-info">${esc(c.environment)}</span> ${c.escalated ? '<span class="badge badge-warning">Escalated</span>' : ''}
          <div style="color:rgba(248,250,252,0.75);margin-top:2px;">${esc(c.title)} (${c.messages.length} msgs)</div>
        </div>`
          )
          .join('')
      : '<p style="color:rgba(248,250,252,0.6);">No AI conversations recorded yet.</p>';
  }

  function bindAdminForms() {
    document.getElementById('ai-admin-config-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/business/ai-admin/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.bfAuthSession?.csrfToken || '' },
        body: JSON.stringify({
          enabled: document.getElementById('ai-cfg-enabled').value === 'true',
          model: document.getElementById('ai-cfg-model').value,
          maxOutputTokens: Number(document.getElementById('ai-cfg-tokens').value),
          dailyRequestLimit: Number(document.getElementById('ai-cfg-daily').value)
        })
      });
      const data = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(data.error || 'Only Founder or Super Admin can save AI settings.', 'error');
        return;
      }
      window.bfUI.showToast('AI provider settings updated.', 'success');
      await loadAdminData();
    });

    document.getElementById('ai-add-kb-btn')?.addEventListener('click', () => {
      window.bfUI.openModal('Add Verified Knowledge Base Entry', `
        <form id="ai-kb-add-form">
          <div class="form-group"><label class="form-label">Category</label>
            <select id="akb-cat" class="form-control">
              <option>FAQ</option><option>Company Profile</option><option>Services</option><option>Policies</option>
              <option>Project Workflow</option><option>Architecture</option><option>Interior Design</option>
              <option>Construction</option><option>Materials</option><option>Support Procedures</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Title *</label><input id="akb-title" class="form-control" required /></div>
          <div class="form-group"><label class="form-label">Verified Content *</label><textarea id="akb-content" class="form-control" rows="4" required></textarea></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Publish to BuildFlow AI</button>
        </form>
      `);
      document.getElementById('ai-kb-add-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await fetch('/api/business/ai-admin/kb', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': window.bfAuthSession?.csrfToken || '' },
          body: JSON.stringify({
            category: document.getElementById('akb-cat').value,
            title: document.getElementById('akb-title').value.trim(),
            content: document.getElementById('akb-content').value.trim(),
            status: 'published'
          })
        });
        if (res.ok) {
          window.bfUI.closeModal();
          window.bfUI.showToast('Knowledge Base entry published!', 'success');
          await loadAdminData();
        }
      });
    });
  }
})();
