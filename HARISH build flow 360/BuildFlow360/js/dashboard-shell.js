/**
 * BUILDFLOW 360 — Shared Dashboard Sidebar & Topbar Shell
 */
(function () {
  const navGroups = [
    {
      label: 'Core',
      items: [
        { href: 'index.html', label: 'Overview', icon: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>' },
        { href: 'crm.html', label: 'CRM & Leads', badge: '5', icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' },
        { href: 'customers.html', label: 'Customers', icon: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>' },
        { href: 'projects.html', label: 'Projects', icon: '<path d="M3 21h18M5 21V7l7-4 7 4v14"/>' }
      ]
    },
    {
      label: 'Design & Approvals',
      items: [
        { href: 'architecture.html', label: 'Architecture Studio', icon: '<path d="M2 22 16 8M14 6l4 4M17 3l4 4-3 3-4-4z"/>' },
        { href: 'interior-design.html', label: 'Interior Design Studio', icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>' },
        { href: 'approvals.html', label: 'Client Approvals', badge: '3', icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>' }
      ]
    },
    {
      label: 'Operations & Supply',
      items: [
        { href: 'tasks.html', label: 'Tasks', icon: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>' },
        { href: 'site-management.html', label: 'Site Management', icon: '<path d="M2 20h20M6 20V10l6-4 6 4v10"/>' },
        { href: 'procurement.html', label: 'Procurement', icon: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/>' },
        { href: 'suppliers.html', label: 'Suppliers', icon: '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>' },
        { href: 'inventory.html', label: 'Inventory', icon: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>' }
      ]
    },
    {
      label: 'Commercial & Intelligence',
      items: [
        { href: 'boq.html', label: 'BOQ & Estimates', icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>' },
        { href: 'finance.html', label: 'Finance', icon: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>' },
        { href: 'employees.html', label: 'Employees', icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>' },
        { href: 'marketing.html', label: 'Marketing', icon: '<path d="m3 11 18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>' },
        { href: 'ai-assistant.html', label: 'AI Assistant', icon: '<path d="M12 2a4 4 0 0 1 4 4v2h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2v2a4 4 0 0 1-8 0v-2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2h2V6a4 4 0 0 1 4-4z"/>' },
        { href: 'reports.html', label: 'Reports', icon: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>' },
        { href: 'settings.html', label: 'Settings', icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>' }
      ]
    }
  ];

  function renderDashboardChrome() {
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
          ${navGroups
            .map(
              (g) => `
            <div class="sidebar-group-label">${g.label}</div>
            ${g.items
              .map(
                (item) => `
              <a href="${item.href}" class="sidebar-link">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${item.icon}</svg>
                <span>${item.label}</span>
                ${item.badge ? `<span class="sidebar-badge">${item.badge}</span>` : ''}
              </a>`
              )
              .join('')}
          `
            )
            .join('')}
        </div>
        <div class="sidebar-footer">
          <button type="button" id="btn-biz-logout" class="btn btn-sm btn-outline-light" style="width:100%;">Sign Out</button>
          <button type="button" id="btn-biz-logout-all" style="font-size:0.76rem;color:rgba(255,255,255,0.68);text-align:center;">Logout All Devices</button>
          <a href="../index.html#hero" class="btn btn-sm btn-gold-outline" style="width:100%;margin-top:4px;">&larr; Back to Website</a>
        </div>
      `;
    }

    const settings = window.bfData?.getSettings?.() || {};
    const signatory = settings.signatoryName || 'Aarav Nair';
    const initials = signatory
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0].toUpperCase())
      .slice(0, 2)
      .join('') || 'BF';

    if (topbar) {
      topbar.innerHTML = `
        <div class="topbar-left">
          <button type="button" class="sidebar-toggle-btn" id="sidebar-toggle-btn" aria-label="Open menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
          <button type="button" id="btn-shell-back" class="btn btn-sm btn-outline" aria-label="Go back">&larr; Back</button>
          <div class="search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="search" id="global-search-input" placeholder="Search leads, projects, drawings, BOQ..." />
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
          <a href="settings.html" class="user-pill">
            <span class="avatar-circle avatar-gold" id="topbar-user-avatar" style="width:30px;height:30px;font-size:0.74rem;">${initials}</span>
            <span class="user-name" id="topbar-user-name">${window.bfUI ? window.bfUI.escapeHtml(signatory) : signatory}</span>
          </a>
        </div>
      `;
    }
  }

  window.bfRefreshDashboardShell = function () {
    const s = window.bfData?.getSettings?.() || {};
    const nameEl = document.getElementById('topbar-user-name');
    const avatarEl = document.getElementById('topbar-user-avatar');
    const name = s.signatoryName || 'Aarav Nair';
    if (nameEl) nameEl.textContent = name;
    if (avatarEl) {
      avatarEl.textContent = name
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0].toUpperCase())
        .slice(0, 2)
        .join('') || 'BF';
    }
  };

  renderDashboardChrome();
  document.addEventListener('DOMContentLoaded', async () => {
    if (window.bfUI?.renderSupabaseBanner) {
      window.bfUI.renderSupabaseBanner('.app-content');
    }

    // Load authenticated server session & enforce RBAC UI visibility
    try {
      const res = await fetch('/api/auth/session');
      if (res.ok) {
        const sess = await res.json();
        window.bfAuthSession = sess;
        if (sess.authenticated && sess.env === 'business') {
          const nameEl = document.getElementById('topbar-user-name');
          const avatarEl = document.getElementById('topbar-user-avatar');
          if (nameEl) nameEl.textContent = `${sess.fullName} (${sess.role})`;
          if (avatarEl) {
            avatarEl.textContent = sess.fullName
              .split(' ')
              .filter(Boolean)
              .map((w) => w[0].toUpperCase())
              .slice(0, 2)
              .join('') || 'BF';
          }
          // Hide company-wide finance links if user lacks finance permissions
          const perms = sess.permissions || [];
          if (!perms.includes('finance.company_wide') && !perms.includes('finance.project')) {
            document.querySelectorAll('a[href="finance.html"], a[href="reports.html"]').forEach((a) => (a.style.display = 'none'));
          }
          if (!perms.includes('employees.manage') && !perms.includes('employees.view')) {
            document.querySelectorAll('a[href="employees.html"]').forEach((a) => (a.style.display = 'none'));
          }
        }
      }
    } catch (_) {}

    document.getElementById('btn-biz-logout')?.addEventListener('click', async () => {
      const csrf = window.bfAuthSession?.csrfToken || '';
      await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-CSRF-Token': csrf } });
      window.location.href = '../auth/business-login.html';
    });

    document.getElementById('btn-biz-logout-all')?.addEventListener('click', async () => {
      const csrf = window.bfAuthSession?.csrfToken || '';
      await fetch('/api/auth/logout-all', { method: 'POST', headers: { 'X-CSRF-Token': csrf } });
      window.location.href = '../auth/business-login.html';
    });

    document.getElementById('btn-shell-back')?.addEventListener('click', () => {
      if (window.history.length > 1 && document.referrer && document.referrer.startsWith(window.location.origin)) {
        window.history.back();
      } else {
        window.location.href = '../index.html#hero';
      }
    });
  });
})();
