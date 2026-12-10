/**
 * BUILDFLOW 360 — Client Portal Controller (Authorized Client Views)
 */
(function () {
  const navItems = [
    { href: 'index.html', label: 'Project Overview', icon: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>' },
    { href: 'projects.html', label: 'My Projects & Timeline', icon: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/>' },
    { href: 'payments.html', label: 'My Payments & EMI', icon: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>' },
    { href: 'budget.html', label: 'My Project Budget', icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>' },
    { href: 'approvals.html', label: 'Approvals & Selections', icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>' },
    { href: 'documents.html', label: 'Drawings & Documents', icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>' },
    { href: 'support.html', label: 'Project Support Centre', icon: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>' },
    { href: 'messages.html', label: 'Messages & Alerts', icon: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' },
    { href: 'profile.html', label: 'My Profile', icon: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>' }
  ];

  function renderPortalChrome() {
    const sidebar = document.getElementById('app-sidebar');
    const topbar = document.getElementById('app-topbar');
    if (sidebar) {
      sidebar.innerHTML = `
        <div class="sidebar-brand">
          <a href="../index.html#hero" class="brand-logo" style="font-size:1.25rem;">
            <img src="../assets/logo/buildflow-logo.svg" alt="BuildFlow 360" style="width:28px;height:28px;" />
            <div>BuildFlow 360</div>
          </a>
        </div>
        <div class="sidebar-scroll">
          <div class="sidebar-group-label">Client Portal</div>
          ${navItems
            .map(
              (item) => `
            <a href="${item.href}" class="sidebar-link">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>
              <span>${item.label}</span>
            </a>`
            )
            .join('')}
        </div>
        <div class="sidebar-footer">
          <button type="button" id="btn-portal-logout" class="btn btn-sm btn-outline-light" style="width:100%;">Sign Out</button>
          <button type="button" id="btn-portal-logout-all" style="font-size:0.76rem;color:rgba(255,255,255,0.68);text-align:center;">Logout All Devices</button>
          <a href="../index.html#hero" class="btn btn-sm btn-gold-outline" style="width:100%;margin-top:4px;">&larr; Back to Website</a>
        </div>
      `;
    }

    if (topbar) {
      topbar.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="sidebar-toggle-btn" id="sidebar-toggle-btn" aria-label="Open menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
          <button type="button" id="btn-portal-back" class="btn btn-sm btn-outline" aria-label="Go back">&larr; Back</button>
          <div>
            <span class="badge badge-gold">Authorized Client View &bull; RLS Protected</span>
          </div>
        </div>
        <div class="topbar-right">
          <a href="../index.html#hero" class="btn btn-sm btn-outline">&larr; Back to Website</a>
          <div class="notif-wrapper">
            <button type="button" class="icon-btn" id="notif-btn" aria-label="Notifications">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              <span class="notif-count" id="notif-badge">0</span>
            </button>
            <div class="notif-popover" id="notif-popover"></div>
          </div>
          <a href="profile.html" class="user-pill">
            <span class="avatar-circle" id="portal-user-avatar" style="width:30px;height:30px;font-size:0.74rem;">CL</span>
            <span class="user-name" id="portal-user-name">Verified Client</span>
          </a>
        </div>
      `;
    }
  }

  renderPortalChrome();

  document.addEventListener('DOMContentLoaded', async () => {
    window.bfUI?.renderSupabaseBanner('.app-content');

    // Fetch verified server session & authorized project data
    let sess = null;
    let serverProj = null;
    try {
      const sRes = await fetch('/api/auth/session');
      if (sRes.ok) sess = await sRes.json();
      if (sess?.authenticated && sess.env === 'client') {
        const pNameEl = document.getElementById('portal-user-name');
        const pAvEl = document.getElementById('portal-user-avatar');
        if (pNameEl) pNameEl.textContent = sess.fullName;
        if (pAvEl) {
          pAvEl.textContent = sess.fullName
            .split(' ')
            .filter(Boolean)
            .map((w) => w[0].toUpperCase())
            .slice(0, 2)
            .join('') || 'CL';
        }
      }
      const pRes = await fetch('/api/portal/project');
      if (pRes.ok) {
        const pd = await pRes.json();
        serverProj = pd.project;
      }
    } catch (_) {}

    document.getElementById('btn-portal-logout')?.addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': sess?.csrfToken || '' } });
      window.location.href = '../auth/client-login.html';
    });

    document.getElementById('btn-portal-logout-all')?.addEventListener('click', async () => {
      await fetch('/api/auth/logout-all', { method: 'POST', headers: { 'X-CSRF-Token': sess?.csrfToken || '' } });
      window.location.href = '../auth/client-login.html';
    });

    document.getElementById('btn-portal-back')?.addEventListener('click', () => {
      if (window.history.length > 1 && document.referrer && document.referrer.startsWith(window.location.origin)) {
        window.history.back();
      } else {
        window.location.href = '../index.html#hero';
      }
    });

    const allProjects = await window.bfData.list('projects');
    const primary = serverProj
      ? {
          id: serverProj.id,
          name: serverProj.name,
          progress_pct: serverProj.progressPct,
          budget: serverProj.contractValue,
          status: serverProj.status,
          accessMode: serverProj.accessMode
        }
      : allProjects[0];

    if (serverProj && serverProj.accessMode === 'COMPLETED_ARCHIVE') {
      const container = document.querySelector('.app-content');
      if (container) {
        const notice = document.createElement('div');
        notice.className = 'fin-alert-box info';
        notice.style.marginBottom = '16px';
        notice.innerHTML = `<strong>Completed Project Archive:</strong> ${window.bfUI.escapeHtml(serverProj.accessNotice)}`;
        container.prepend(notice);
      }
      document.querySelectorAll('a[href="approvals.html"], a[href="messages.html"]').forEach((a) => (a.style.display = 'none'));
    }

    // Overview Page
    if (document.getElementById('portal-overview-root')) {
      document.getElementById('portal-proj-name').textContent = primary.name;
      document.getElementById('portal-proj-pct').textContent = `${primary.progress_pct}% Complete`;
      document.getElementById('portal-proj-bar').style.width = `${primary.progress_pct}%`;

      const milestones = (await window.bfData.list('milestones')).filter((m) => m.project_id === primary.id);
      document.getElementById('portal-milestones-list').innerHTML = milestones
        .map(
          (m) => `
        <div class="milestone-check ${m.status === 'completed' ? 'done' : m.status === 'in_progress' ? 'active' : ''}">
          <span>${m.status === 'completed' ? '&#10003;' : m.status === 'in_progress' ? '&#9679;' : '&#9675;'}</span>
          <span style="flex:1;">${window.bfUI.escapeHtml(m.title)}</span>
          <span style="font-size:0.76rem;opacity:0.8;">${m.due_date}</span>
        </div>`
        )
        .join('');

      const mats = (await window.bfData.list('materials')).filter((m) => m.project_id === primary.id);
      document.getElementById('portal-swatch-preview').innerHTML = mats
        .map(
          (m) => `
        <div class="swatch-chip">
          <span class="swatch-color" style="background:${m.color_hex};"></span>
          <span>${window.bfUI.escapeHtml(m.item_name)}</span>
        </div>`
        )
        .join('');
    }

    // Authorized Client Payment Summary (Portal Projects Page)
    if (document.getElementById('portal-client-payments-tbody')) {
      const payments = (window.bfData.store.clientPayments || []).filter((p) => p.project_id === primary.id);
      const confirmed = payments.filter((p) => p.status === 'Confirmed').reduce((s, p) => s + Number(p.amount), 0);
      const pending = Math.max(0, Number(primary.budget || 0) - confirmed);
      const badge = document.getElementById('portal-paid-summary');
      if (badge) {
        badge.textContent = `Confirmed: ${window.bfUI.formatCurrency(confirmed)} | Pending: ${window.bfUI.formatCurrency(pending)}`;
      }
      document.getElementById('portal-client-payments-tbody').innerHTML = payments
        .map(
          (p) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(p.payment_stage)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(p.milestone_name)}</div></td>
          <td>${p.due_date}</td>
          <td><strong>${window.bfUI.formatCurrency(p.amount)}</strong></td>
          <td><span class="badge ${p.status === 'Confirmed' ? 'badge-success' : p.status === 'Overdue' ? 'badge-danger' : 'badge-warning'}">${p.status}</span></td>
          <td><code>${window.bfUI.escapeHtml(p.transaction_ref)}</code></td>
        </tr>`
        )
        .join('');
    }

    // Client Approvals & Material Selections Page
    if (document.getElementById('portal-approvals-list')) {
      const appListEl = document.getElementById('portal-approvals-list');
      const matListEl = document.getElementById('portal-materials-list');

      async function renderPortalApprovals() {
        const approvals = (await window.bfData.list('approvals')).filter((a) => a.project_id === primary.id);
        appListEl.innerHTML = approvals
          .map(
            (a) => `
          <div class="approval-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
              <div>
                <span class="badge badge-gold" style="margin-bottom:6px;">${window.bfUI.escapeHtml(a.category)}</span>
                <h3 style="font-size:1.06rem;font-weight:700;">${window.bfUI.escapeHtml(a.title)}</h3>
              </div>
              <span class="badge ${a.status === 'Approved' ? 'badge-success' : a.status === 'Pending' ? 'badge-warning' : 'badge-danger'}">${a.status}</span>
            </div>
            <p style="font-size:0.88rem;color:var(--text-secondary);">${window.bfUI.escapeHtml(a.description)}</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-sm btn-primary portal-approve-btn" data-id="${a.id}">Approve Design &rarr;</button>
              <button type="button" class="btn btn-sm btn-outline portal-revise-btn" data-id="${a.id}">Request Changes</button>
              <span style="font-size:0.78rem;color:var(--text-muted);margin-left:auto;">Requested ${a.requested_at}</span>
            </div>
          </div>`
          )
          .join('');

        appListEl.querySelectorAll('.portal-approve-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await window.bfData.update('approvals', btn.dataset.id, { status: 'Approved', client_notes: 'Approved via Client Portal' });
            window.bfUI.showToast('Design approved and architect notified!', 'success');
            renderPortalApprovals();
          });
        });

        appListEl.querySelectorAll('.portal-revise-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.bfUI.openModal('Request Revision', `
              <form id="portal-rev-form">
                <div class="form-group"><label class="form-label">Revision Feedback *</label><textarea id="pr-note" class="form-control" rows="3" required placeholder="Describe the requested change..."></textarea></div>
                <button type="submit" class="btn btn-primary" style="width:100%;">Send Feedback</button>
              </form>
            `);
            document.getElementById('portal-rev-form').addEventListener('submit', async (e) => {
              e.preventDefault();
              await window.bfData.update('approvals', btn.dataset.id, {
                status: 'Changes Requested',
                client_notes: document.getElementById('pr-note').value.trim()
              });
              window.bfUI.closeModal();
              window.bfUI.showToast('Revision request sent to studio.', 'info');
              renderPortalApprovals();
            });
          });
        });
      }

      async function renderPortalMaterials() {
        const mats = (await window.bfData.list('materials')).filter((m) => m.project_id === primary.id);
        matListEl.innerHTML = mats
          .map(
            (m) => `
          <div class="panel" style="padding:18px;">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;">
              <div style="width:44px;height:44px;border-radius:10px;background:${m.color_hex};border:1px solid rgba(0,0,0,0.12);"></div>
              <div>
                <span style="font-size:0.75rem;color:var(--text-muted);font-weight:700;">${window.bfUI.escapeHtml(m.room)}</span>
                <h4 style="font-size:0.98rem;">${window.bfUI.escapeHtml(m.item_name)}</h4>
              </div>
            </div>
            <p style="font-size:0.83rem;color:var(--text-secondary);margin-bottom:12px;">Finish: ${window.bfUI.escapeHtml(m.finish)} &bull; ₹${m.unit_cost}/sq.ft</p>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="badge ${m.status === 'Approved' ? 'badge-success' : m.status === 'Ordered' ? 'badge-info' : 'badge-warning'}">${m.status}</span>
              ${m.status === 'Pending' ? `<button type="button" class="btn btn-sm btn-primary approve-mat-btn" data-id="${m.id}">Approve Sample</button>` : ''}
            </div>
          </div>`
          )
          .join('');

        matListEl.querySelectorAll('.approve-mat-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await window.bfData.update('materials', btn.dataset.id, { status: 'Approved' });
            window.bfUI.showToast('Material selection approved!', 'success');
            renderPortalMaterials();
          });
        });
      }

      renderPortalApprovals();
      renderPortalMaterials();
    }

    // Documents & Drawings Page
    if (document.getElementById('portal-drawings-table')) {
      const drawings = (await window.bfData.list('drawings')).filter((d) => d.project_id === primary.id);
      document.getElementById('portal-drawings-table').innerHTML = drawings
        .map(
          (d) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(d.sheet_no)}</strong></td>
          <td>${window.bfUI.escapeHtml(d.title)}</td>
          <td>${window.bfUI.escapeHtml(d.discipline)}</td>
          <td><span class="badge badge-info">${window.bfUI.escapeHtml(d.current_revision)}</span></td>
          <td><span class="badge ${d.status.includes('Approved') ? 'badge-success' : 'badge-warning'}">${window.bfUI.escapeHtml(d.status)}</span></td>
          <td><button type="button" class="btn btn-sm btn-outline preview-dwg-btn" data-sheet="${window.bfUI.escapeHtml(d.sheet_no)}" data-title="${window.bfUI.escapeHtml(d.title)}">Preview Sheet</button></td>
        </tr>`
        )
        .join('');

      document.querySelectorAll('.preview-dwg-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          window.bfUI.openModal(`Drawing Sheet ${btn.dataset.sheet}`, `
            <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:14px;">${btn.dataset.title} &mdash; BIM Structural &amp; Architectural Vector Preview</p>
            <img src="../assets/images/before-blueprint.svg" alt="Drawing blueprint preview" style="width:100%;border-radius:12px;border:1px solid var(--border);" />
          `);
        });
      });
    }

    // Messages Page
    if (document.getElementById('portal-messages-thread')) {
      const thread = document.getElementById('portal-messages-thread');
      const form = document.getElementById('portal-msg-form');
      const input = document.getElementById('portal-msg-input');

      async function renderMsgs() {
        const msgs = (await window.bfData.list('messages')).filter((m) => m.project_id === primary.id);
        thread.innerHTML = msgs
          .map(
            (m) => `
          <div class="msg-bubble ${m.sender_role === 'client' ? 'client' : 'team'}">
            <div style="font-size:0.74rem;opacity:0.8;margin-bottom:4px;font-weight:600;">${window.bfUI.escapeHtml(m.sender_name)} &bull; ${m.created_at}</div>
            <div>${window.bfUI.escapeHtml(m.body)}</div>
          </div>`
          )
          .join('');
        thread.scrollTop = thread.scrollHeight;
      }
      renderMsgs();

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const body = input.value.trim();
        if (!body) return;
        await window.bfData.create('messages', {
          project_id: primary.id,
          sender_name: 'Vikram Rao (Client)',
          sender_role: 'client',
          body,
          created_at: 'Just now'
        });
        input.value = '';
        renderMsgs();
        window.bfUI.showToast('Message sent to your project architect.', 'success');
      });
    }
  });
})();
