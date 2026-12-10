/**
 * BUILDFLOW 360 — Business OS Settings Controller
 * Powers Company Profile, BOQ & Currency, Client Portal Workflow,
 * Team & RLS Permissions, Notifications, and Supabase Connection & Backup.
 */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('settings-root');
    if (!root) return;

    initTabs();
    initCompanyForm();
    initBoqForm();
    initPortalForm();
    initTeamPanel();
    initNotificationsForm();
    initSupabaseAndData();
  });

  function initTabs() {
    const btns = document.querySelectorAll('.settings-tab-btn');
    const panels = document.querySelectorAll('.settings-panel');

    function activate(tabId) {
      btns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
      panels.forEach((p) => p.classList.toggle('active', p.id === tabId));
    }

    btns.forEach((btn) => {
      btn.addEventListener('click', () => activate(btn.dataset.tab));
    });
  }

  function initCompanyForm() {
    const form = document.getElementById('settings-company-form');
    const s = window.bfData.getSettings();

    document.getElementById('set-company-name').value = s.companyName;
    document.getElementById('set-tagline').value = s.tagline;
    document.getElementById('set-city').value = s.city;
    document.getElementById('set-gstin').value = s.gstin;
    document.getElementById('set-signatory').value = s.signatoryName;
    document.getElementById('set-email').value = s.contactEmail;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const companyName = document.getElementById('set-company-name').value.trim();
      const signatoryName = document.getElementById('set-signatory').value.trim();
      const contactEmail = document.getElementById('set-email').value.trim();

      if (!companyName || !signatoryName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
        window.bfUI.showToast('Please enter valid organization name, signatory, and email.', 'error');
        return;
      }

      window.bfData.updateSettings({
        companyName,
        tagline: document.getElementById('set-tagline').value.trim(),
        city: document.getElementById('set-city').value.trim(),
        gstin: document.getElementById('set-gstin').value.trim(),
        signatoryName,
        contactEmail
      });

      const sb = window.bfSupabase?.getClient?.();
      if (sb) {
        const cfg = window.BUILDFLOW_SUPABASE_CONFIG || {};
        await sb.from('organizations').update({ name: companyName }).eq('id', cfg.defaultOrgId);
      }

      window.bfRefreshDashboardShell?.();
      window.bfUI.showToast('Company & Studio profile saved.', 'success');
    });
  }

  function initBoqForm() {
    const form = document.getElementById('settings-boq-form');
    const currencyEl = document.getElementById('set-currency');
    const gstEl = document.getElementById('set-gst-rate');
    const contEl = document.getElementById('set-contingency');
    const prefixEl = document.getElementById('set-dwg-prefix');
    const stockEl = document.getElementById('set-stock-buffer');
    const previewEl = document.getElementById('boq-currency-preview');

    const s = window.bfData.getSettings();
    currencyEl.value = s.currencyMode;
    gstEl.value = s.gstRate;
    contEl.value = s.contingencyPct;
    prefixEl.value = s.drawingPrefix;
    stockEl.value = s.lowStockBufferPct;

    function updatePreview() {
      const prevMode = window.bfData.getSettings().currencyMode;
      window.bfData.updateSettings({ currencyMode: currencyEl.value });
      const sample = window.bfUI.formatCurrency(54000000);
      const gst = Number(gstEl.value || 0);
      const cont = Number(contEl.value || 0);
      previewEl.innerHTML = `Sample Project Budget: <strong>${sample}</strong> &bull; Tax: <strong>${gst}%</strong> &bull; Contingency: <strong>${cont}%</strong>`;
      window.bfData.updateSettings({ currencyMode: prevMode });
    }

    currencyEl.addEventListener('change', updatePreview);
    gstEl.addEventListener('input', updatePreview);
    contEl.addEventListener('input', updatePreview);
    updatePreview();

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      window.bfData.updateSettings({
        currencyMode: currencyEl.value,
        gstRate: Number(gstEl.value || 18),
        contingencyPct: Number(contEl.value || 5),
        drawingPrefix: prefixEl.value.trim() || 'R1',
        lowStockBufferPct: Number(stockEl.value || 25)
      });
      updatePreview();
      window.bfUI.showToast('BOQ, tax & currency defaults applied across Business OS.', 'success');
    });
  }

  function initPortalForm() {
    const form = document.getElementById('settings-portal-form');
    const s = window.bfData.getSettings();

    const notifyDwg = document.getElementById('set-auto-notify-dwg');
    const reqPo = document.getElementById('set-req-po-approval');
    const showBoq = document.getElementById('set-show-boq');
    const allowNotes = document.getElementById('set-allow-notes');
    const slaEl = document.getElementById('set-sla-hours');

    notifyDwg.checked = Boolean(s.autoNotifyDrawings);
    reqPo.checked = Boolean(s.requireApprovalBeforePO);
    showBoq.checked = Boolean(s.showBoqToClients);
    allowNotes.checked = Boolean(s.allowClientMaterialNotes);
    slaEl.value = String(s.approvalSlaHours || 48);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      window.bfData.updateSettings({
        autoNotifyDrawings: notifyDwg.checked,
        requireApprovalBeforePO: reqPo.checked,
        showBoqToClients: showBoq.checked,
        allowClientMaterialNotes: allowNotes.checked,
        approvalSlaHours: Number(slaEl.value)
      });
      window.bfUI.showToast('Client Portal & approval workflow rules updated.', 'success');
    });
  }

  function initTeamPanel() {
    const tbody = document.getElementById('settings-team-table');
    const inviteForm = document.getElementById('settings-invite-form');

    async function renderTeam() {
      const staff = await window.bfData.list('employees');
      tbody.innerHTML = staff
        .map(
          (e) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(e.full_name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(e.email)}</div></td>
          <td>${window.bfUI.escapeHtml(e.role_title)}</td>
          <td>${window.bfUI.escapeHtml(e.department)}</td>
          <td><span class="badge badge-success">${window.bfUI.escapeHtml(e.status)}</span></td>
        </tr>`
        )
        .join('');
    }
    renderTeam();

    inviteForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('inv-name').value.trim();
      const email = document.getElementById('inv-email').value.trim();
      const role = document.getElementById('inv-role').value;
      const dept = document.getElementById('inv-dept').value;

      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        window.bfUI.showToast('Enter a valid name and work email to add member.', 'error');
        return;
      }

      await window.bfData.create('employees', {
        full_name: name,
        email,
        role_title: role,
        department: dept,
        utilization_pct: 80,
        status: 'Active'
      });
      inviteForm.reset();
      renderTeam();
      window.bfUI.showToast(`${name} added to studio directory.`, 'success');
    });
  }

  function initNotificationsForm() {
    const form = document.getElementById('settings-notif-form');
    const testBtn = document.getElementById('send-test-notif-btn');
    const s = window.bfData.getSettings();

    const aLead = document.getElementById('set-alert-lead');
    const aApp = document.getElementById('set-alert-approval');
    const aStock = document.getElementById('set-alert-stock');
    const aSite = document.getElementById('set-alert-site');

    aLead.checked = Boolean(s.alertNewLead);
    aApp.checked = Boolean(s.alertPendingApproval);
    aStock.checked = Boolean(s.alertLowStock);
    aSite.checked = Boolean(s.alertDailySiteLog);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      window.bfData.updateSettings({
        alertNewLead: aLead.checked,
        alertPendingApproval: aApp.checked,
        alertLowStock: aStock.checked,
        alertDailySiteLog: aSite.checked
      });
      window.bfUI.showToast('Notification alert preferences saved.', 'success');
    });

    testBtn.addEventListener('click', () => {
      window.bfData.store.notifications.unshift({
        id: `n_${Date.now()}`,
        title: 'Settings Alert Test',
        body: 'Live notification routing verified for BuildFlow 360 Business OS.',
        time: 'Just now',
        is_read: false
      });
      window.bfRefreshNotifications?.();
      window.bfUI.showToast('Test notification added to topbar bell!', 'info');
    });
  }

  function initSupabaseAndData() {
    const form = document.getElementById('settings-sb-form');
    const urlInput = document.getElementById('sb-url-input');
    const keyInput = document.getElementById('sb-key-input');
    const statusBox = document.getElementById('sb-connection-status');
    const testBtn = document.getElementById('test-sb-btn');
    const schemaBtn = document.getElementById('view-sql-schema-btn');
    const exportBtn = document.getElementById('export-workspace-json-btn');
    const resetBtn = document.getElementById('reset-settings-btn');

    const cfg = window.BUILDFLOW_SUPABASE_CONFIG || {};
    urlInput.value = cfg.url || '';
    keyInput.value = cfg.anonKey || '';

    function refreshStatus(customMsg) {
      const configured = window.bfSupabase?.isConfigured?.();
      statusBox.innerHTML = configured
        ? `<span class="badge badge-success">Supabase Configured</span> <span style="font-size:0.84rem;color:var(--text-secondary);margin-left:8px;">${window.bfUI.escapeHtml(customMsg || 'Client initialized for live PostgreSQL & RLS.')}</span>`
        : `<span class="badge badge-gold">Interactive Preview Mode</span> <span style="font-size:0.84rem;color:var(--text-secondary);margin-left:8px;">${window.bfUI.escapeHtml(customMsg || 'Enter your public Supabase Project URL & Anon Key below to connect live database.')}</span>`;
    }
    refreshStatus();

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = urlInput.value.trim();
      const key = keyInput.value.trim();

      if (!url.startsWith('https://') || !url.includes('.supabase.co')) {
        window.bfUI.showToast('Enter a valid https://...supabase.co Project URL.', 'error');
        return;
      }
      if (key.length < 20) {
        window.bfUI.showToast('Enter a valid public Supabase Anon Key.', 'error');
        return;
      }

      window.BUILDFLOW_SUPABASE_CONFIG.url = url;
      window.BUILDFLOW_SUPABASE_CONFIG.anonKey = key;
      const client = await window.bfSupabase.initClient();
      if (client) {
        refreshStatus('Session connected! Add permanent keys to js/supabase-config.js.');
        window.bfUI.showToast('Supabase client initialized for this session!', 'success');
      } else {
        refreshStatus('Could not load Supabase JS SDK. Check network access.');
        window.bfUI.showToast('Could not initialize Supabase client.', 'error');
      }
    });

    testBtn.addEventListener('click', async () => {
      if (!window.bfSupabase?.isConfigured?.()) {
        refreshStatus('Not configured yet — running cleanly in Interactive Preview Mode.');
        window.bfUI.showToast('Running in Interactive Preview Mode (no Supabase URL set).', 'info');
        return;
      }
      const client = await window.bfSupabase.initClient();
      if (!client) {
        refreshStatus('Failed to initialize Supabase client.');
        window.bfUI.showToast('Connection test failed.', 'error');
        return;
      }
      const { error } = await client.from('projects').select('id').limit(1);
      if (error) {
        refreshStatus(`Connected to Supabase, RLS/Query returned: ${error.message}`);
        window.bfUI.showToast(`Supabase responded: ${error.message}`, 'info');
      } else {
        refreshStatus('Live PostgreSQL query succeeded!');
        window.bfUI.showToast('Supabase PostgreSQL connection verified!', 'success');
      }
    });

    schemaBtn.addEventListener('click', () => {
      window.bfUI.openModal('Supabase PostgreSQL + RLS Setup', `
        <p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:12px;">
          1. Open your Supabase Dashboard &rarr; <strong>SQL Editor</strong>.<br>
          2. Paste and run <code>BuildFlow360/supabase/schema.sql</code> to provision all 20 tables and organization/client RLS policies.<br>
          3. Paste your Project URL and Public Anon Key into <code>js/supabase-config.js</code> (never use <code>service_role</code> keys in browser JS).
        </p>
        <div style="background:#07182F;color:#E2E8F0;padding:14px;border-radius:10px;font-family:monospace;font-size:0.8rem;">
window.BUILDFLOW_SUPABASE_CONFIG = {<br>
&nbsp;&nbsp;url: 'https://your-project-ref.supabase.co',<br>
&nbsp;&nbsp;anonKey: 'your-public-anon-key'<br>
};
        </div>
      `);
    });

    exportBtn.addEventListener('click', () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        settings: window.bfData.getSettings(),
        projects: window.bfData.store.projects,
        leads: window.bfData.store.leads,
        customers: window.bfData.store.customers,
        boq: window.bfData.store.boq,
        finance: window.bfData.store.finance,
        inventory: window.bfData.store.inventory
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `buildflow360-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      window.bfUI.showToast('Workspace JSON backup downloaded.', 'success');
    });

    resetBtn.addEventListener('click', () => {
      window.bfData.resetSettings();
      initCompanyForm();
      initBoqForm();
      initPortalForm();
      initNotificationsForm();
      window.bfRefreshDashboardShell?.();
      window.bfUI.showToast('All workspace preferences reset to defaults.', 'info');
    });
  }
})();
