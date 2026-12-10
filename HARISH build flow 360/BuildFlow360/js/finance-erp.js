/**
 * BUILDFLOW 360 — Advanced Construction Financial Management & Cost Control ERP
 * Modules:
 * 1. Financial Overview Dashboard (11 KPIs + 5 Charts + Alerts)
 * 2. Client Payment Management (Confirmed vs Pending/Overdue, Receipts, Statements)
 * 3. Material Purchase & Inventory Management (11 Categories + Auto Stock & Future Cost)
 * 4. Project Expense Management (10 Categories + Duplicate Ref Prevention)
 * 5. Financial Tactical Planning & Forecasting Engine
 * 6. Project Milestone Finance
 * 7. Financial Reports (10 Report Types + Excel/CSV + Print/PDF)
 * 8. Role-Based Security & Immutable Audit Trail
 */
(function () {
  const EXPENSE_CATEGORIES = [
    'Material Expenses',
    'Labour Expenses',
    'Transportation Expenses',
    'Equipment Rental',
    'Machinery Expenses',
    'Electricity and Water',
    'Contractor Payments',
    'Administrative Expenses',
    'Maintenance Expenses',
    'Miscellaneous Expenses'
  ];

  const MATERIAL_CATEGORIES = [
    'Cement',
    'Steel',
    'Sand',
    'Bricks',
    'Gravel',
    'Tiles',
    'Paint',
    'Electrical Materials',
    'Plumbing Materials',
    'Wood',
    'Other Construction Materials'
  ];

  const ROLE_PERMS = {
    Admin: { canRecordPayment: true, canConfirmPayment: true, canRecordExpense: true, canApproveExpense: true, canManageMaterial: true, canManageMilestone: true, canExport: true, scopeNote: 'Full financial, approval, audit & export access across all projects.' },
    'Project Manager': { canRecordPayment: false, canConfirmPayment: false, canRecordExpense: true, canApproveExpense: false, canManageMaterial: true, canManageMilestone: true, canExport: true, scopeNote: 'View project finances, manage material usage, milestone progress, and submit expenses.' },
    Accountant: { canRecordPayment: true, canConfirmPayment: true, canRecordExpense: true, canApproveExpense: true, canManageMaterial: false, canManageMilestone: true, canExport: true, scopeNote: 'Manage client receipts, expense approvals, invoices, statements, and financial reports.' },
    Client: { canRecordPayment: false, canConfirmPayment: false, canRecordExpense: false, canApproveExpense: false, canManageMaterial: false, canManageMilestone: false, canExport: true, scopeNote: 'Authorized Client View: restricted to own project payment schedule, confirmed receipts, and approved summaries.' }
  };

  let activeProjectId = 'ALL';
  let activeRole = 'Admin';
  let activeTab = 'fin-tab-overview';

  document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('finance-erp-root')) return;
    initControls();
    renderAll();
    window.addEventListener('resize', () => {
      if (activeTab === 'fin-tab-overview') renderOverviewCharts();
    });
  });

  function getProjects() {
    return window.bfData.store.projects || [];
  }

  function filterByScope(items) {
    if (activeRole === 'Client') {
      return items.filter((i) => (i.project_id || 'p1') === 'p1');
    }
    if (activeProjectId === 'ALL') return items;
    return items.filter((i) => i.project_id === activeProjectId);
  }

  function logAudit(projectId, entityType, entityId, action, details) {
    window.bfData.store.financialAuditLogs.unshift({
      id: `aud_${Date.now()}`,
      project_id: projectId,
      actor_name: window.bfData.getSettings().signatoryName || 'Aarav Nair',
      actor_role: activeRole,
      entity_type: entityType,
      entity_id: entityId,
      action,
      details,
      created_at: new Date().toISOString().replace('T', ' ').slice(0, 16)
    });
  }

  function computeMetrics() {
    const allProjects = getProjects();
    const scopedProjects =
      activeRole === 'Client'
        ? allProjects.filter((p) => p.id === 'p1')
        : activeProjectId === 'ALL'
        ? allProjects
        : allProjects.filter((p) => p.id === activeProjectId);

    const contractValue = scopedProjects.reduce((s, p) => s + Number(p.budget || 0), 0);
    const estimatedBudget = Math.round(contractValue * 0.8);

    const payments = filterByScope(window.bfData.store.clientPayments);
    // Strict rule: Never treat pending or overdue/promised payments as received funds
    const confirmedReceived = payments
      .filter((p) => p.status === 'Confirmed')
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const pendingClientPayments = Math.max(0, contractValue - confirmedReceived);
    const overduePayments = payments.filter((p) => p.status === 'Overdue');

    const expenses = filterByScope(window.bfData.store.projectExpenses);
    const totalExpenses = expenses
      .filter((e) => e.approval_status !== 'Rejected')
      .reduce((s, e) => s + Number(e.amount || 0), 0);
    const pendingExpenseCount = expenses.filter((e) => e.approval_status === 'Pending').length;

    const materials = filterByScope(window.bfData.store.materialPurchases);
    let futureMaterialCost = 0;
    let insufficientMaterials = 0;
    materials.forEach((m) => {
      const avail = Math.max(0, Number(m.purchased_qty) - Number(m.used_qty));
      const reqAdd = Math.max(0, Number(m.required_project_qty) - avail);
      futureMaterialCost += reqAdd * Number(m.unit_price || 0);
      if (reqAdd > 0) insufficientMaterials++;
    });

    const milestones = filterByScope(window.bfData.store.milestoneFinances);
    const remainingMilestoneCost = milestones.reduce(
      (s, m) => s + Math.max(0, Number(m.planned_cost) - Number(m.actual_cost)),
      0
    );

    const remainingAvailableFunds = confirmedReceived - totalExpenses;
    const estimatedFutureExpenses = futureMaterialCost + remainingMilestoneCost;
    const additionalFundsRequired = Math.max(0, estimatedFutureExpenses - Math.max(0, remainingAvailableFunds));
    const budgetUtilizationPct = estimatedBudget > 0 ? Math.round((totalExpenses / estimatedBudget) * 1000) / 10 : 0;
    const estimatedFinalCost = totalExpenses + estimatedFutureExpenses;
    const expectedProfitOrLoss = contractValue - estimatedFinalCost;
    const budgetVariance = totalExpenses - estimatedBudget;

    return {
      scopedProjects,
      contractValue,
      estimatedBudget,
      confirmedReceived,
      pendingClientPayments,
      overduePayments,
      totalExpenses,
      pendingExpenseCount,
      remainingAvailableFunds,
      futureMaterialCost,
      remainingMilestoneCost,
      estimatedFutureExpenses,
      additionalFundsRequired,
      budgetUtilizationPct,
      estimatedFinalCost,
      expectedProfitOrLoss,
      budgetVariance,
      insufficientMaterials
    };
  }

  function initControls() {
    const projSel = document.getElementById('fin-project-filter');
    const roleSel = document.getElementById('fin-role-selector');

    const projects = getProjects();
    projSel.innerHTML =
      `<option value="ALL">All Projects (${projects.length})</option>` +
      projects.map((p) => `<option value="${p.id}">${window.bfUI.escapeHtml(p.name)} (${p.code})</option>`).join('');

    projSel.addEventListener('change', () => {
      activeProjectId = projSel.value;
      renderAll();
    });

    roleSel.addEventListener('change', () => {
      activeRole = roleSel.value;
      if (activeRole === 'Client') {
        projSel.value = 'p1';
        activeProjectId = 'p1';
        projSel.disabled = true;
      } else {
        projSel.disabled = false;
      }
      renderAll();
      window.bfUI.showToast(`Switched financial view to role: ${activeRole}`, 'info');
    });

    document.querySelectorAll('.fin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab;
        document.querySelectorAll('.fin-tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.fin-panel').forEach((p) => p.classList.toggle('active', p.id === activeTab));
        if (activeTab === 'fin-tab-overview') renderOverviewCharts();
      });
    });

    bindPaymentActions();
    bindMaterialActions();
    bindExpenseActions();
    bindForecastActions();
    bindReportActions();
  }

  function renderAll() {
    applyRoleVisibility();
    renderOverview();
    renderPayments();
    renderMaterials();
    renderExpenses();
    renderForecast();
    renderMilestones();
    renderReportPreview();
    renderSecurityAndAudit();
  }

  function applyRoleVisibility() {
    const perms = ROLE_PERMS[activeRole];
    const banner = document.getElementById('fin-role-note');
    if (banner) {
      banner.innerHTML = `<strong>Active Role: ${activeRole}</strong> &mdash; ${perms.scopeNote}`;
    }
    const toggleBtn = (id, allowed) => {
      const el = document.getElementById(id);
      if (el) el.style.display = allowed ? 'inline-flex' : 'none';
    };
    toggleBtn('btn-add-client-payment', perms.canRecordPayment);
    toggleBtn('btn-add-material-purchase', perms.canManageMaterial);
    toggleBtn('btn-add-project-expense', perms.canRecordExpense);

    // Hide internal-only tabs from Client role
    ['fin-tab-materials', 'fin-tab-expenses', 'fin-tab-forecast'].forEach((tid) => {
      const tabBtn = document.querySelector(`.fin-tab-btn[data-tab="${tid}"]`);
      if (tabBtn) tabBtn.style.display = activeRole === 'Client' ? 'none' : 'inline-flex';
    });
    if (activeRole === 'Client' && ['fin-tab-materials', 'fin-tab-expenses', 'fin-tab-forecast'].includes(activeTab)) {
      document.querySelector('.fin-tab-btn[data-tab="fin-tab-payments"]')?.click();
    }
  }

  // =========================================================================
  // MODULE 1: FINANCIAL OVERVIEW DASHBOARD
  // =========================================================================
  function renderOverview() {
    const m = computeMetrics();
    const f = window.bfUI.formatCurrency;

    const kpis = [
      { label: '1. Total Project Contract Value', val: f(m.contractValue), tone: '' },
      { label: '2. Original Estimated Budget', val: f(m.estimatedBudget), tone: '' },
      { label: '3. Client Payments Received', val: f(m.confirmedReceived), tone: 'color:var(--success);' },
      { label: '4. Pending Client Payments', val: f(m.pendingClientPayments), tone: 'color:var(--warning);' },
      { label: '5. Total Project Expenses', val: f(m.totalExpenses), tone: '' },
      { label: '6. Remaining Available Funds', val: f(m.remainingAvailableFunds), tone: m.remainingAvailableFunds >= 0 ? 'color:var(--electric-blue);' : 'color:var(--danger);' },
      { label: '7. Estimated Future Expenses', val: f(m.estimatedFutureExpenses), tone: '' },
      { label: '8. Additional Funds Required', val: f(m.additionalFundsRequired), tone: m.additionalFundsRequired > 0 ? 'color:var(--danger);' : 'color:var(--success);' },
      { label: '9. Budget Utilization %', val: `${m.budgetUtilizationPct}%`, tone: m.budgetUtilizationPct > 100 ? 'color:var(--danger);' : '' },
      { label: '10. Estimated Final Project Cost', val: f(m.estimatedFinalCost), tone: '' },
      { label: '11. Expected Profit / Loss', val: `${m.expectedProfitOrLoss >= 0 ? '+' : ''}${f(m.expectedProfitOrLoss)}`, tone: m.expectedProfitOrLoss >= 0 ? 'color:var(--success);' : 'color:var(--danger);' }
    ];

    document.getElementById('fin-overview-kpis').innerHTML = kpis
      .map(
        (k) => `
      <div class="fin-kpi-card">
        <span class="kpi-label">${k.label}</span>
        <div class="kpi-value" style="${k.tone}">${k.val}</div>
      </div>`
      )
      .join('');

    // Alerts Engine
    const alerts = [];
    if (m.totalExpenses > m.estimatedBudget) {
      alerts.push({ level: 'danger', text: `Budget Exceeded: Actual expenses (${f(m.totalExpenses)}) exceed approved budget (${f(m.estimatedBudget)}).` });
    }
    if (m.overduePayments.length > 0) {
      const ovTotal = m.overduePayments.reduce((s, p) => s + Number(p.amount), 0);
      alerts.push({ level: 'danger', text: `Overdue Client Receivables: ${m.overduePayments.length} payment(s) totaling ${f(ovTotal)} past due date.` });
    }
    if (m.additionalFundsRequired > 0) {
      alerts.push({ level: 'warning', text: `Additional Funding Required: ${f(m.additionalFundsRequired)} needed to cover upcoming material & milestone outlays.` });
    }
    if (m.insufficientMaterials > 0) {
      alerts.push({ level: 'info', text: `Material Stock Alert: ${m.insufficientMaterials} construction material item(s) require replenishment purchases.` });
    }

    document.getElementById('fin-overview-alerts').innerHTML = alerts
      .map((a) => `<div class="fin-alert-box ${a.level}"><strong>${a.text}</strong></div>`)
      .join('');

    renderOverviewCharts();
  }

  function renderOverviewCharts() {
    const m = computeMetrics();
    const toL = (v) => Math.round(v / 100000);

    // 1. Income vs Expenses Bar Chart
    window.bfCharts.drawBarChart('fin-chart-income-expense', {
      labels: ['Receipts', 'Expenses', 'Available', 'Future Req'],
      datasets: [
        { label: 'Confirmed / Budget', color: '#2563EB', data: [toL(m.confirmedReceived), toL(m.estimatedBudget), toL(Math.max(0, m.remainingAvailableFunds)), toL(m.additionalFundsRequired)] },
        { label: 'Actual / Forecast', color: '#D6AC67', data: [toL(m.contractValue), toL(m.totalExpenses), toL(m.estimatedFutureExpenses), toL(m.estimatedFinalCost)] }
      ]
    });

    // 2. Monthly Financial Trends Line Chart
    window.bfCharts.drawLineTrendChart('fin-chart-monthly-trend', {
      labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      datasets: [
        { label: 'Client Receipts', color: '#10B981', data: [145, 190, 210, 280, 385, Math.max(120, toL(m.confirmedReceived * 0.35))] },
        { label: 'Expenses', color: '#2563EB', data: [95, 130, 155, 205, 290, Math.max(90, toL(m.totalExpenses * 0.38))] }
      ]
    });

    // 3. Budget vs Actual Cost Bars
    window.bfCharts.drawProgressBarsChart('fin-chart-budget-actual', [
      { label: 'Original Estimated Budget', pct: 100, valueLabel: window.bfUI.formatCurrency(m.estimatedBudget), color: '#102A50' },
      { label: 'Actual Project Expenditure', pct: m.budgetUtilizationPct, valueLabel: `${window.bfUI.formatCurrency(m.totalExpenses)} (${m.budgetUtilizationPct}%)`, color: m.budgetUtilizationPct > 100 ? '#EF4444' : '#2563EB' },
      { label: 'Estimated Final Cost', pct: m.contractValue > 0 ? Math.round((m.estimatedFinalCost / m.contractValue) * 100) : 0, valueLabel: window.bfUI.formatCurrency(m.estimatedFinalCost), color: '#D6AC67' }
    ]);

    // 4. Material Cost Distribution Donut
    const mats = filterByScope(window.bfData.store.materialPurchases);
    const byCat = {};
    mats.forEach((item) => {
      const cost = Number(item.purchased_qty) * Number(item.unit_price);
      byCat[item.category] = (byCat[item.category] || 0) + Math.round(cost / 100000);
    });
    const palette = ['#2563EB', '#22D3EE', '#D6AC67', '#10B981', '#102A50', '#6366F1'];
    const donutData = Object.entries(byCat)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value], i) => ({ label: `${label} (₹${value}L)`, value: Math.max(1, value), color: palette[i % palette.length] }));
    window.bfCharts.drawDonutChart('fin-chart-material-dist', donutData);

    // 5. Project Payment Progress
    const projBars = m.scopedProjects.map((p) => {
      const rec = window.bfData.store.clientPayments
        .filter((cp) => cp.project_id === p.id && cp.status === 'Confirmed')
        .reduce((s, cp) => s + Number(cp.amount), 0);
      const pct = p.budget > 0 ? Math.round((rec / p.budget) * 100) : 0;
      return {
        label: p.name,
        pct,
        valueLabel: `${window.bfUI.formatCurrency(rec)} / ${window.bfUI.formatCurrency(p.budget)} (${pct}%)`,
        color: '#10B981'
      };
    });
    window.bfCharts.drawProgressBarsChart('fin-chart-payment-progress', projBars);
  }

  // =========================================================================
  // MODULE 2: CLIENT PAYMENT MANAGEMENT
  // =========================================================================
  function renderPayments() {
    const tbody = document.getElementById('fin-payments-tbody');
    const summaryEl = document.getElementById('fin-payments-summary');
    const statusFilter = document.getElementById('fin-pay-status-filter')?.value || 'ALL';
    const perms = ROLE_PERMS[activeRole];

    const list = filterByScope(window.bfData.store.clientPayments).filter(
      (p) => statusFilter === 'ALL' || p.status === statusFilter
    );

    const m = computeMetrics();
    summaryEl.innerHTML = `
      <div class="fin-kpi-card"><span class="kpi-label">Contract Total</span><div class="kpi-value">${window.bfUI.formatCurrency(m.contractValue)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Confirmed Received</span><div class="kpi-value" style="color:var(--success);">${window.bfUI.formatCurrency(m.confirmedReceived)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Remaining Client Payment</span><div class="kpi-value" style="color:var(--warning);">${window.bfUI.formatCurrency(m.pendingClientPayments)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Overdue Installments</span><div class="kpi-value" style="color:var(--danger);">${m.overduePayments.length}</div></div>
    `;

    tbody.innerHTML = list
      .map(
        (p) => `
      <tr>
        <td><strong>${window.bfUI.escapeHtml(p.client_name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(p.project_name)}</div></td>
        <td><span class="badge badge-neutral">${window.bfUI.escapeHtml(p.payment_stage)}</span><div style="font-size:0.76rem;color:var(--text-muted);margin-top:2px;">${window.bfUI.escapeHtml(p.milestone_name)}</div></td>
        <td><strong>${window.bfUI.formatCurrency(p.amount)}</strong></td>
        <td>Due: ${p.due_date}<div style="font-size:0.75rem;color:var(--text-muted);">${p.payment_date ? `Paid: ${p.payment_date}` : 'Unpaid'}</div></td>
        <td><code>${window.bfUI.escapeHtml(p.transaction_ref)}</code><div style="font-size:0.75rem;color:var(--text-muted);">${window.bfUI.escapeHtml(p.payment_method)}</div></td>
        <td><span class="badge ${p.status === 'Confirmed' ? 'badge-success' : p.status === 'Overdue' ? 'badge-danger' : 'badge-warning'}">${p.status}</span></td>
        <td style="white-space:nowrap;">
          ${p.status !== 'Confirmed' && perms.canConfirmPayment ? `<button type="button" class="btn btn-sm btn-primary confirm-pay-btn" data-id="${p.id}">Confirm</button>` : ''}
          ${p.status === 'Overdue' ? `<button type="button" class="btn btn-sm btn-outline remind-pay-btn" data-id="${p.id}">Remind</button>` : ''}
          ${p.status === 'Confirmed' ? `<button type="button" class="btn btn-sm btn-outline view-receipt-btn" data-id="${p.id}">Receipt</button>` : ''}
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('.confirm-pay-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pay = window.bfData.store.clientPayments.find((x) => x.id === btn.dataset.id);
        if (!pay) return;
        pay.status = 'Confirmed';
        pay.payment_date = new Date().toISOString().slice(0, 10);
        if (pay.payment_method === 'Pending' || pay.payment_method === 'Scheduled') pay.payment_method = 'RTGS';
        pay.receipt_name = `REC-${pay.transaction_ref}.pdf`;
        logAudit(pay.project_id, 'Client Payment', pay.transaction_ref, 'Payment Confirmed', `Confirmed ${window.bfUI.formatCurrency(pay.amount)} from ${pay.client_name}.`);
        renderAll();
        window.bfUI.showToast(`Confirmed receipt ${pay.transaction_ref}.`, 'success');
      });
    });

    tbody.querySelectorAll('.remind-pay-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pay = window.bfData.store.clientPayments.find((x) => x.id === btn.dataset.id);
        if (!pay) return;
        window.bfData.store.notifications.unshift({
          id: `n_${Date.now()}`,
          title: 'Overdue Payment Reminder Sent',
          body: `Reminder dispatched to ${pay.client_name} for ${window.bfUI.formatCurrency(pay.amount)} (${pay.milestone_name}).`,
          time: 'Just now',
          is_read: false
        });
        window.bfRefreshNotifications?.();
        window.bfUI.showToast(`Payment reminder sent to ${pay.client_name}.`, 'info');
      });
    });

    tbody.querySelectorAll('.view-receipt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pay = window.bfData.store.clientPayments.find((x) => x.id === btn.dataset.id);
        if (!pay) return;
        openReceiptModal(pay);
      });
    });
  }

  function openReceiptModal(pay) {
    const s = window.bfData.getSettings();
    window.bfUI.openModal(`Payment Receipt — ${pay.transaction_ref}`, `
      <div style="border:1px solid var(--border);border-radius:12px;padding:24px;background:#FAFBFD;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1px solid var(--border);padding-bottom:14px;margin-bottom:16px;">
          <div>
            <strong style="font-size:1.15rem;color:var(--navy);">${window.bfUI.escapeHtml(s.companyName)}</strong>
            <div style="font-size:0.8rem;color:var(--text-muted);">${window.bfUI.escapeHtml(s.city)} &bull; GSTIN ${window.bfUI.escapeHtml(s.gstin)}</div>
          </div>
          <span class="badge badge-success">CONFIRMED RECEIPT</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:0.86rem;margin-bottom:16px;">
          <div><strong>Client:</strong> ${window.bfUI.escapeHtml(pay.client_name)}</div>
          <div><strong>Project:</strong> ${window.bfUI.escapeHtml(pay.project_name)}</div>
          <div><strong>Stage:</strong> ${window.bfUI.escapeHtml(pay.payment_stage)}</div>
          <div><strong>Milestone:</strong> ${window.bfUI.escapeHtml(pay.milestone_name)}</div>
          <div><strong>Payment Date:</strong> ${pay.payment_date}</div>
          <div><strong>Method / Ref:</strong> ${pay.payment_method} / ${pay.transaction_ref}</div>
        </div>
        <div style="background:#07182F;color:#fff;padding:14px 18px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;">
          <span>Confirmed Amount Received</span>
          <strong style="font-size:1.3rem;color:#D6AC67;">${window.bfUI.formatCurrency(pay.amount)}</strong>
        </div>
      </div>
      <div style="display:flex;gap:10px;margin-top:16px;">
        <button type="button" class="btn btn-primary" onclick="window.print()">Print / Save PDF</button>
      </div>
    `);
  }

  function bindPaymentActions() {
    document.getElementById('fin-pay-status-filter')?.addEventListener('change', renderPayments);

    document.getElementById('btn-client-statement')?.addEventListener('click', () => {
      const m = computeMetrics();
      const rows = filterByScope(window.bfData.store.clientPayments);
      window.bfUI.openModal('Client Payment Statement', `
        <p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:12px;">
          Contract Value: <strong>${window.bfUI.formatCurrency(m.contractValue)}</strong> &bull;
          Confirmed Received: <strong style="color:var(--success);">${window.bfUI.formatCurrency(m.confirmedReceived)}</strong> &bull;
          Pending: <strong style="color:var(--warning);">${window.bfUI.formatCurrency(m.pendingClientPayments)}</strong>
        </p>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Stage</th><th>Ref</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr><td>${window.bfUI.escapeHtml(r.milestone_name)}</td><td>${r.transaction_ref}</td><td>${r.payment_date || r.due_date}</td><td><strong>${window.bfUI.formatCurrency(r.amount)}</strong></td><td>${r.status}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
        <button type="button" class="btn btn-primary btn-sm" style="margin-top:14px;" onclick="window.print()">Print / Save PDF Statement</button>
      `);
    });

    document.getElementById('btn-add-client-payment')?.addEventListener('click', () => {
      const projects = getProjects();
      window.bfUI.openModal('Record Client Payment', `
        <form id="modal-new-payment">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project *</label>
              <select id="cp-proj" class="form-control">${projects.map((p) => `<option value="${p.id}|${window.bfUI.escapeHtml(p.name)}|${window.bfUI.escapeHtml(p.client)}">${window.bfUI.escapeHtml(p.name)}</option>`).join('')}</select>
            </div>
            <div class="form-group"><label class="form-label">Payment Stage</label>
              <select id="cp-stage" class="form-control"><option>Initial Advance</option><option>Additional Advance</option><option>Milestone Payment</option></select>
            </div>
            <div class="form-group"><label class="form-label">Milestone Description *</label><input id="cp-mile" class="form-control" required placeholder="e.g. Flooring & Glazing Stage" /></div>
            <div class="form-group"><label class="form-label">Amount (INR) *</label><input type="number" id="cp-amt" class="form-control" min="1" required /></div>
            <div class="form-group"><label class="form-label">Status</label>
              <select id="cp-status" class="form-control"><option>Confirmed</option><option>Pending</option><option>Overdue</option></select>
            </div>
            <div class="form-group"><label class="form-label">Payment Method</label>
              <select id="cp-method" class="form-control"><option>RTGS</option><option>NEFT</option><option>Cheque</option><option>UPI</option></select>
            </div>
            <div class="form-group"><label class="form-label">Transaction Reference *</label><input id="cp-ref" class="form-control" required placeholder="RTGS-BF-9910" /></div>
            <div class="form-group"><label class="form-label">Due / Payment Date *</label><input type="date" id="cp-date" class="form-control" value="2026-12-09" required /></div>
            <div class="form-group full"><label class="form-label">Receipt Document Name</label><input id="cp-rec" class="form-control" placeholder="REC-SKY-005.pdf" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Save Payment Entry</button>
        </form>
      `);

      document.getElementById('modal-new-payment').addEventListener('submit', (e) => {
        e.preventDefault();
        const ref = document.getElementById('cp-ref').value.trim();
        const amt = Number(document.getElementById('cp-amt').value);
        if (!amt || amt <= 0) {
          window.bfUI.showToast('Monetary amount must be greater than zero.', 'error');
          return;
        }
        const dup = window.bfData.store.clientPayments.some((p) => p.transaction_ref.toLowerCase() === ref.toLowerCase());
        if (dup) {
          window.bfUI.showToast(`Duplicate transaction reference "${ref}" rejected.`, 'error');
          return;
        }
        const [pid, pname, client] = document.getElementById('cp-proj').value.split('|');
        const status = document.getElementById('cp-status').value;
        const dt = document.getElementById('cp-date').value;
        window.bfData.store.clientPayments.unshift({
          id: `cp_${Date.now()}`,
          project_id: pid,
          project_name: pname,
          client_name: client,
          payment_stage: document.getElementById('cp-stage').value,
          milestone_name: document.getElementById('cp-mile').value.trim(),
          amount: amt,
          due_date: dt,
          payment_date: status === 'Confirmed' ? dt : '',
          status,
          payment_method: document.getElementById('cp-method').value,
          transaction_ref: ref,
          receipt_name: document.getElementById('cp-rec').value.trim() || `REC-${ref}.pdf`
        });
        logAudit(pid, 'Client Payment', ref, `Recorded (${status})`, `${window.bfUI.formatCurrency(amt)} logged for ${pname}.`);
        window.bfUI.closeModal();
        renderAll();
        window.bfUI.showToast('Client payment recorded.', 'success');
      });
    });
  }

  // =========================================================================
  // MODULE 3: MATERIAL PURCHASE & INVENTORY MANAGEMENT
  // =========================================================================
  function renderMaterials() {
    const tbody = document.getElementById('fin-materials-tbody');
    const catFilter = document.getElementById('fin-mat-cat-filter')?.value || 'ALL';
    const perms = ROLE_PERMS[activeRole];

    const list = filterByScope(window.bfData.store.materialPurchases).filter(
      (m) => catFilter === 'ALL' || m.category === catFilter
    );

    tbody.innerHTML = list
      .map((m) => {
        const totalCost = Number(m.purchased_qty) * Number(m.unit_price);
        const avail = Math.max(0, Number(m.purchased_qty) - Number(m.used_qty));
        const reqAdd = Math.max(0, Number(m.required_project_qty) - avail);
        const futureCost = reqAdd * Number(m.unit_price);
        return `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(m.material_name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(m.category)} &bull; ${window.bfUI.escapeHtml(m.supplier_name)}</div></td>
          <td>${m.purchased_qty} ${m.unit}<div style="font-size:0.75rem;color:var(--text-muted);">Used: ${m.used_qty} ${m.unit}</div></td>
          <td><strong>${avail} ${m.unit}</strong>${reqAdd > 0 ? `<div style="font-size:0.74rem;color:var(--danger);font-weight:600;">Shortfall: ${reqAdd} ${m.unit}</div>` : '<div style="font-size:0.74rem;color:var(--success);">Sufficient</div>'}</td>
          <td>₹${Number(m.unit_price).toLocaleString('en-IN')}<div style="font-size:0.75rem;color:var(--text-muted);">Total: ${window.bfUI.formatCurrency(totalCost)}</div></td>
          <td><strong>${window.bfUI.formatCurrency(futureCost)}</strong></td>
          <td>${perms.canManageMaterial ? `<button type="button" class="btn btn-sm btn-outline log-mat-use-btn" data-id="${m.id}">Log Use</button>` : '<span class="badge badge-neutral">Read-Only</span>'}</td>
        </tr>`;
      })
      .join('');

    tbody.querySelectorAll('.log-mat-use-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = window.bfData.store.materialPurchases.find((x) => x.id === btn.dataset.id);
        if (!item) return;
        const avail = Math.max(0, Number(item.purchased_qty) - Number(item.used_qty));
        window.bfUI.openModal(`Log Site Usage — ${item.material_name}`, `
          <form id="modal-mat-use">
            <p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:14px;">Available Stock: <strong>${avail} ${item.unit}</strong></p>
            <div class="form-group"><label class="form-label">Quantity Used (${item.unit}) *</label><input type="number" id="mu-qty" class="form-control" min="1" max="${avail}" required /></div>
            <button type="submit" class="btn btn-primary" style="width:100%;">Update Site Stock</button>
          </form>
        `);
        document.getElementById('modal-mat-use').addEventListener('submit', (e) => {
          e.preventDefault();
          const q = Number(document.getElementById('mu-qty').value);
          if (q <= 0 || q > avail) {
            window.bfUI.showToast('Enter a valid quantity within available stock.', 'error');
            return;
          }
          item.used_qty = Number(item.used_qty) + q;
          logAudit(item.project_id, 'Material Inventory', item.invoice_ref, 'Usage Logged', `Used ${q} ${item.unit} of ${item.material_name}.`);
          window.bfUI.closeModal();
          renderAll();
          window.bfUI.showToast('Material usage updated.', 'success');
        });
      });
    });
  }

  function bindMaterialActions() {
    const catSel = document.getElementById('fin-mat-cat-filter');
    if (catSel) {
      catSel.innerHTML = '<option value="ALL">All 11 Categories</option>' + MATERIAL_CATEGORIES.map((c) => `<option>${c}</option>`).join('');
      catSel.addEventListener('change', renderMaterials);
    }

    document.getElementById('btn-add-material-purchase')?.addEventListener('click', () => {
      const projects = getProjects();
      window.bfUI.openModal('Record Material Purchase', `
        <form id="modal-new-mat">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project *</label>
              <select id="mp-proj" class="form-control">${projects.map((p) => `<option value="${p.id}|${window.bfUI.escapeHtml(p.name)}">${window.bfUI.escapeHtml(p.name)}</option>`).join('')}</select>
            </div>
            <div class="form-group"><label class="form-label">Category *</label>
              <select id="mp-cat" class="form-control">${MATERIAL_CATEGORIES.map((c) => `<option>${c}</option>`).join('')}</select>
            </div>
            <div class="form-group"><label class="form-label">Material Name *</label><input id="mp-name" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Supplier *</label><input id="mp-sup" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Purchased Qty *</label><input type="number" id="mp-pqty" class="form-control" min="1" required /></div>
            <div class="form-group"><label class="form-label">Required Total Qty *</label><input type="number" id="mp-rqty" class="form-control" min="1" required /></div>
            <div class="form-group"><label class="form-label">Unit</label><input id="mp-unit" class="form-control" value="Bags" /></div>
            <div class="form-group"><label class="form-label">Unit Price (INR) *</label><input type="number" id="mp-price" class="form-control" min="1" required /></div>
            <div class="form-group full"><label class="form-label">Invoice Reference</label><input id="mp-inv" class="form-control" placeholder="INV-MAT-901" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Save Material Purchase</button>
        </form>
      `);
      document.getElementById('modal-new-mat').addEventListener('submit', (e) => {
        e.preventDefault();
        const [pid, pname] = document.getElementById('mp-proj').value.split('|');
        const inv = document.getElementById('mp-inv').value.trim() || `INV-MAT-${Math.floor(810 + Math.random() * 180)}`;
        const pqty = Number(document.getElementById('mp-pqty').value);
        const price = Number(document.getElementById('mp-price').value);
        window.bfData.store.materialPurchases.unshift({
          id: `mp_${Date.now()}`,
          project_id: pid,
          project_name: pname,
          material_name: document.getElementById('mp-name').value.trim(),
          category: document.getElementById('mp-cat').value,
          supplier_name: document.getElementById('mp-sup').value.trim(),
          purchased_qty: pqty,
          used_qty: 0,
          required_project_qty: Number(document.getElementById('mp-rqty').value),
          unit: document.getElementById('mp-unit').value.trim() || 'Units',
          unit_price: price,
          purchase_date: new Date().toISOString().slice(0, 10),
          invoice_ref: inv
        });
        logAudit(pid, 'Material Purchase', inv, 'Recorded Purchase', `Purchased ${pqty} units totaling ${window.bfUI.formatCurrency(pqty * price)}.`);
        window.bfUI.closeModal();
        renderAll();
        window.bfUI.showToast('Material purchase & stock updated.', 'success');
      });
    });
  }

  // =========================================================================
  // MODULE 4: PROJECT EXPENSE MANAGEMENT
  // =========================================================================
  function renderExpenses() {
    const tbody = document.getElementById('fin-expenses-tbody');
    const cat = document.getElementById('fin-exp-cat-filter')?.value || 'ALL';
    const st = document.getElementById('fin-exp-status-filter')?.value || 'ALL';
    const fromDt = document.getElementById('fin-exp-from')?.value || '';
    const toDt = document.getElementById('fin-exp-to')?.value || '';
    const perms = ROLE_PERMS[activeRole];

    const list = filterByScope(window.bfData.store.projectExpenses).filter((e) => {
      if (cat !== 'ALL' && e.category !== cat) return false;
      if (st !== 'ALL' && e.approval_status !== st) return false;
      if (fromDt && e.transaction_date < fromDt) return false;
      if (toDt && e.transaction_date > toDt) return false;
      return true;
    });

    tbody.innerHTML = list
      .map(
        (e) => `
      <tr>
        <td><strong>${window.bfUI.escapeHtml(e.expense_code)}</strong><div style="font-size:0.75rem;color:var(--text-muted);">${e.transaction_date}</div></td>
        <td><span class="badge badge-info">${window.bfUI.escapeHtml(e.category)}</span><div style="font-size:0.76rem;color:var(--text-muted);margin-top:2px;">${window.bfUI.escapeHtml(e.description)}</div></td>
        <td>${window.bfUI.escapeHtml(e.paid_to)}<div style="font-size:0.75rem;color:var(--text-muted);">Ref: ${window.bfUI.escapeHtml(e.transaction_ref)}</div></td>
        <td><strong>${window.bfUI.formatCurrency(e.amount)}</strong></td>
        <td><span class="badge ${e.approval_status === 'Approved' ? 'badge-success' : e.approval_status === 'Rejected' ? 'badge-danger' : 'badge-warning'}">${e.approval_status}</span><div style="font-size:0.74rem;color:var(--text-muted);">By ${window.bfUI.escapeHtml(e.recorded_by)}</div></td>
        <td style="white-space:nowrap;">
          ${e.approval_status === 'Pending' && perms.canApproveExpense ? `<button type="button" class="btn btn-sm btn-primary exp-approve-btn" data-id="${e.id}">Approve</button> <button type="button" class="btn btn-sm btn-outline exp-reject-btn" data-id="${e.id}">Reject</button>` : `<span style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(e.receipt_name || 'Logged')}</span>`}
        </td>
      </tr>`
      )
      .join('');

    tbody.querySelectorAll('.exp-approve-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exp = window.bfData.store.projectExpenses.find((x) => x.id === btn.dataset.id);
        if (!exp) return;
        exp.approval_status = 'Approved';
        logAudit(exp.project_id, 'Project Expense', exp.expense_code, 'Approved', `Approved ${window.bfUI.formatCurrency(exp.amount)} (${exp.category}).`);
        renderAll();
        window.bfUI.showToast(`${exp.expense_code} approved.`, 'success');
      });
    });

    tbody.querySelectorAll('.exp-reject-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exp = window.bfData.store.projectExpenses.find((x) => x.id === btn.dataset.id);
        if (!exp) return;
        exp.approval_status = 'Rejected';
        logAudit(exp.project_id, 'Project Expense', exp.expense_code, 'Rejected', `Marked ${exp.expense_code} as Rejected (retained in audit trail).`);
        renderAll();
        window.bfUI.showToast(`${exp.expense_code} marked Rejected.`, 'info');
      });
    });
  }

  function bindExpenseActions() {
    const catSel = document.getElementById('fin-exp-cat-filter');
    if (catSel) {
      catSel.innerHTML = '<option value="ALL">All 10 Categories</option>' + EXPENSE_CATEGORIES.map((c) => `<option>${c}</option>`).join('');
      catSel.addEventListener('change', renderExpenses);
    }
    ['fin-exp-status-filter', 'fin-exp-from', 'fin-exp-to'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', renderExpenses);
    });

    document.getElementById('btn-add-project-expense')?.addEventListener('click', () => {
      const projects = getProjects();
      window.bfUI.openModal('Record Project Expense', `
        <form id="modal-new-exp">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project *</label>
              <select id="ex-proj" class="form-control">${projects.map((p) => `<option value="${p.id}|${window.bfUI.escapeHtml(p.name)}">${window.bfUI.escapeHtml(p.name)}</option>`).join('')}</select>
            </div>
            <div class="form-group"><label class="form-label">Category *</label>
              <select id="ex-cat" class="form-control">${EXPENSE_CATEGORIES.map((c) => `<option>${c}</option>`).join('')}</select>
            </div>
            <div class="form-group full"><label class="form-label">Description *</label><input id="ex-desc" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Amount (INR) *</label><input type="number" id="ex-amt" class="form-control" min="1" required /></div>
            <div class="form-group"><label class="form-label">Paid To *</label><input id="ex-paid" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Transaction Reference *</label><input id="ex-ref" class="form-control" required placeholder="TXN-EXP-990" /></div>
            <div class="form-group"><label class="form-label">Date *</label><input type="date" id="ex-date" class="form-control" value="2026-12-09" required /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Submit Expense</button>
        </form>
      `);
      document.getElementById('modal-new-exp').addEventListener('submit', (e) => {
        e.preventDefault();
        const ref = document.getElementById('ex-ref').value.trim();
        const amt = Number(document.getElementById('ex-amt').value);
        if (!amt || amt <= 0) {
          window.bfUI.showToast('Expense amount must be positive.', 'error');
          return;
        }
        const dup = window.bfData.store.projectExpenses.some((x) => x.transaction_ref.toLowerCase() === ref.toLowerCase());
        if (dup) {
          window.bfUI.showToast(`Duplicate transaction reference "${ref}" prevented.`, 'error');
          return;
        }
        const [pid, pname] = document.getElementById('ex-proj').value.split('|');
        const code = `EXP-${Math.floor(1100 + Math.random() * 8800)}`;
        window.bfData.store.projectExpenses.unshift({
          id: `ex_${Date.now()}`,
          expense_code: code,
          project_id: pid,
          project_name: pname,
          category: document.getElementById('ex-cat').value,
          description: document.getElementById('ex-desc').value.trim(),
          amount: amt,
          transaction_date: document.getElementById('ex-date').value,
          paid_to: document.getElementById('ex-paid').value.trim(),
          payment_method: 'Bank Transfer',
          transaction_ref: ref,
          receipt_name: `${code}.pdf`,
          approval_status: ROLE_PERMS[activeRole].canApproveExpense ? 'Approved' : 'Pending',
          recorded_by: window.bfData.getSettings().signatoryName || 'Aarav Nair'
        });
        logAudit(pid, 'Project Expense', code, 'Expense Recorded', `${window.bfUI.formatCurrency(amt)} paid to ${document.getElementById('ex-paid').value.trim()}.`);
        window.bfUI.closeModal();
        renderAll();
        window.bfUI.showToast('Expense recorded and dashboard totals updated.', 'success');
      });
    });
  }

  // =========================================================================
  // MODULE 5: FINANCIAL TACTICAL PLANNING & FORECASTING
  // =========================================================================
  function renderForecast() {
    const grid = document.getElementById('fin-forecast-grid');
    if (!grid) return;
    const m = computeMetrics();
    const escPct = Number(document.getElementById('fin-escalation-slider')?.value || 0);
    const stressFuture = Math.round(m.estimatedFutureExpenses * (1 + escPct / 100));
    const stressFinal = m.totalExpenses + stressFuture;
    const stressProfit = m.contractValue - stressFinal;
    const stressAddFunds = Math.max(0, stressFuture - Math.max(0, m.remainingAvailableFunds));
    const f = window.bfUI.formatCurrency;

    grid.innerHTML = `
      <div class="fin-kpi-card"><span class="kpi-label">Approved Project Budget</span><div class="kpi-value">${f(m.estimatedBudget)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Actual Project Expenditure</span><div class="kpi-value">${f(m.totalExpenses)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Cash Available Now</span><div class="kpi-value" style="color:var(--electric-blue);">${f(m.remainingAvailableFunds)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Pending Client Receivables</span><div class="kpi-value" style="color:var(--warning);">${f(m.pendingClientPayments)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Future Material Shortfall Cost</span><div class="kpi-value">${f(m.futureMaterialCost)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Remaining Milestone/Labour Cost</span><div class="kpi-value">${f(m.remainingMilestoneCost)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Budget Variance (Actual - Budget)</span><div class="kpi-value" style="color:${m.budgetVariance > 0 ? 'var(--danger)' : 'var(--success)'};">${m.budgetVariance >= 0 ? '+' : ''}${f(m.budgetVariance)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Forecast Completion Cost (+${escPct}%)</span><div class="kpi-value">${f(stressFinal)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Additional Funding Required (+${escPct}%)</span><div class="kpi-value" style="color:${stressAddFunds > 0 ? 'var(--danger)' : 'var(--success)'};">${f(stressAddFunds)}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Expected Net Profit / Loss (+${escPct}%)</span><div class="kpi-value" style="color:${stressProfit >= 0 ? 'var(--success)' : 'var(--danger)'};">${stressProfit >= 0 ? '+' : ''}${f(stressProfit)}</div></div>
    `;
  }

  function bindForecastActions() {
    const slider = document.getElementById('fin-escalation-slider');
    const lbl = document.getElementById('fin-escalation-val');
    slider?.addEventListener('input', () => {
      if (lbl) lbl.textContent = `${slider.value}%`;
      renderForecast();
    });
  }

  // =========================================================================
  // MODULE 6: PROJECT MILESTONE FINANCE
  // =========================================================================
  function renderMilestones() {
    const tbody = document.getElementById('fin-milestones-tbody');
    if (!tbody) return;
    const perms = ROLE_PERMS[activeRole];
    const list = filterByScope(window.bfData.store.milestoneFinances);

    tbody.innerHTML = list
      .map((ms) => {
        const remCost = Math.max(0, Number(ms.planned_cost) - Number(ms.actual_cost));
        const dueRem = Math.max(0, Number(ms.client_payment_due) - Number(ms.payment_received));
        return `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(ms.milestone_name)}</strong></td>
          <td>${window.bfUI.formatCurrency(ms.planned_cost)}</td>
          <td><strong>${window.bfUI.formatCurrency(ms.actual_cost)}</strong></td>
          <td style="min-width:120px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <div class="progress-track"><div class="progress-fill" style="width:${ms.completion_pct}%"></div></div>
              <span style="font-size:0.76rem;font-weight:700;">${ms.completion_pct}%</span>
            </div>
          </td>
          <td>${window.bfUI.formatCurrency(ms.client_payment_due)}<div style="font-size:0.75rem;color:var(--success);">Rec: ${window.bfUI.formatCurrency(ms.payment_received)}</div></td>
          <td>${window.bfUI.formatCurrency(remCost)}</td>
          <td>
            ${perms.canManageMilestone && dueRem > 0 ? `<button type="button" class="btn btn-sm btn-outline bill-ms-btn" data-id="${ms.id}">Bill Due (${window.bfUI.formatCurrency(dueRem)})</button>` : '<span class="badge badge-success">Settled</span>'}
          </td>
        </tr>`;
      })
      .join('');

    tbody.querySelectorAll('.bill-ms-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ms = window.bfData.store.milestoneFinances.find((x) => x.id === btn.dataset.id);
        if (!ms) return;
        const proj = getProjects().find((p) => p.id === ms.project_id) || getProjects()[0];
        const dueRem = Math.max(0, Number(ms.client_payment_due) - Number(ms.payment_received));
        const ref = `INV-MS-${Math.floor(100 + Math.random() * 899)}`;
        window.bfData.store.clientPayments.unshift({
          id: `cp_${Date.now()}`,
          project_id: ms.project_id,
          project_name: proj.name,
          client_name: proj.client,
          payment_stage: 'Milestone Payment',
          milestone_name: ms.milestone_name,
          amount: dueRem,
          due_date: new Date().toISOString().slice(0, 10),
          payment_date: '',
          status: 'Pending',
          payment_method: 'Scheduled',
          transaction_ref: ref,
          receipt_name: ''
        });
        logAudit(ms.project_id, 'Milestone Billing', ref, 'Billed Client', `Raised ${window.bfUI.formatCurrency(dueRem)} invoice for ${ms.milestone_name}.`);
        renderAll();
        window.bfUI.showToast(`Milestone invoice ${ref} created in Client Payments.`, 'success');
      });
    });
  }

  // =========================================================================
  // MODULE 7: FINANCIAL REPORTS (10 REPORTS + EXCEL/CSV + PRINT/PDF)
  // =========================================================================
  function getReportData(type) {
    const m = computeMetrics();
    const f = window.bfUI.formatCurrency;
    switch (type) {
      case 'Client Payment Report':
        return {
          cols: ['Client', 'Project', 'Stage', 'Milestone', 'Amount', 'Status', 'Ref'],
          rows: filterByScope(window.bfData.store.clientPayments).map((p) => [p.client_name, p.project_name, p.payment_stage, p.milestone_name, f(p.amount), p.status, p.transaction_ref])
        };
      case 'Material Purchase Report':
      case 'Material Inventory Report':
        return {
          cols: ['Material', 'Category', 'Purchased', 'Used', 'Available', 'Shortfall', 'Future Est. Cost'],
          rows: filterByScope(window.bfData.store.materialPurchases).map((x) => {
            const av = Math.max(0, x.purchased_qty - x.used_qty);
            const sf = Math.max(0, x.required_project_qty - av);
            return [x.material_name, x.category, `${x.purchased_qty} ${x.unit}`, `${x.used_qty} ${x.unit}`, `${av} ${x.unit}`, `${sf} ${x.unit}`, f(sf * x.unit_price)];
          })
        };
      case 'Expense Report':
        return {
          cols: ['Code', 'Date', 'Category', 'Paid To', 'Amount', 'Status'],
          rows: filterByScope(window.bfData.store.projectExpenses).map((e) => [e.expense_code, e.transaction_date, e.category, e.paid_to, f(e.amount), e.approval_status])
        };
      case 'Pending Payment Report':
        return {
          cols: ['Client', 'Milestone', 'Due Date', 'Pending Amount', 'Status'],
          rows: filterByScope(window.bfData.store.clientPayments).filter((p) => p.status !== 'Confirmed').map((p) => [p.client_name, p.milestone_name, p.due_date, f(p.amount), p.status])
        };
      default:
        return {
          cols: ['Metric', 'Value'],
          rows: [
            ['Total Project Contract Value', f(m.contractValue)],
            ['Original Estimated Budget', f(m.estimatedBudget)],
            ['Total Confirmed Client Receipts', f(m.confirmedReceived)],
            ['Pending Client Receivables', f(m.pendingClientPayments)],
            ['Total Project Expenses', f(m.totalExpenses)],
            ['Remaining Available Funds', f(m.remainingAvailableFunds)],
            ['Estimated Future Expenses', f(m.estimatedFutureExpenses)],
            ['Additional Funds Required', f(m.additionalFundsRequired)],
            ['Estimated Final Project Cost', f(m.estimatedFinalCost)],
            ['Expected Profit / Loss', f(m.expectedProfitOrLoss)]
          ]
        };
    }
  }

  function renderReportPreview() {
    const sel = document.getElementById('fin-report-type');
    const head = document.getElementById('fin-report-thead');
    const body = document.getElementById('fin-report-tbody');
    if (!sel || !head || !body) return;

    const { cols, rows } = getReportData(sel.value);
    head.innerHTML = `<tr>${cols.map((c) => `<th>${window.bfUI.escapeHtml(c)}</th>`).join('')}</tr>`;
    body.innerHTML = rows.length
      ? rows.map((r) => `<tr>${r.map((cell) => `<td>${window.bfUI.escapeHtml(cell)}</td>`).join('')}</tr>`).join('')
      : '<tr><td colspan="7" style="color:var(--text-muted);">No records match the selected scope.</td></tr>';
  }

  function bindReportActions() {
    document.getElementById('fin-report-type')?.addEventListener('change', renderReportPreview);
    document.getElementById('btn-export-fin-excel')?.addEventListener('click', () => {
      const type = document.getElementById('fin-report-type').value;
      const { cols, rows } = getReportData(type);
      const csv = [cols.join(',')].concat(rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type.toLowerCase().replace(/\s+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      window.bfUI.showToast(`${type} exported for Excel (.csv).`, 'success');
    });
    document.getElementById('btn-print-fin-pdf')?.addEventListener('click', () => window.print());
  }

  // =========================================================================
  // MODULE 8: ROLE SECURITY & IMMUTABLE AUDIT LOG
  // =========================================================================
  function renderSecurityAndAudit() {
    const tbody = document.getElementById('fin-audit-tbody');
    if (!tbody) return;
    const logs = filterByScope(window.bfData.store.financialAuditLogs);
    tbody.innerHTML = logs
      .map(
        (l) => `
      <tr>
        <td>${window.bfUI.escapeHtml(l.created_at)}</td>
        <td><strong>${window.bfUI.escapeHtml(l.actor_name)}</strong> <span class="badge badge-neutral">${window.bfUI.escapeHtml(l.actor_role)}</span></td>
        <td>${window.bfUI.escapeHtml(l.entity_type)} <code>${window.bfUI.escapeHtml(l.entity_id)}</code></td>
        <td><span class="badge badge-info">${window.bfUI.escapeHtml(l.action)}</span></td>
        <td>${window.bfUI.escapeHtml(l.details)}</td>
      </tr>`
      )
      .join('');
  }
})();
