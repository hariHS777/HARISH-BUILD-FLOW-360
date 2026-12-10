/**
 * BUILDFLOW 360 — Client Portal Budget & Expense Tracker Controller
 */
(function () {
  let budgetData = null;

  document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('portal-budget-root')) return;

    document.querySelectorAll('.fin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fin-tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.fin-panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.tab));
      });
    });

    const dateSel = document.getElementById('pb-date-filter');
    const fromEl = document.getElementById('pb-from-date');
    const toEl = document.getElementById('pb-to-date');

    dateSel.addEventListener('change', () => {
      const custom = dateSel.value === 'custom';
      fromEl.style.display = custom ? 'inline-block' : 'none';
      toEl.style.display = custom ? 'inline-block' : 'none';
      renderBudget();
    });
    fromEl.addEventListener('change', renderBudget);
    toEl.addEventListener('change', renderBudget);

    document.getElementById('pb-download-stmt')?.addEventListener('click', downloadStatement);

    try {
      const res = await fetch('/api/portal/budget');
      if (res.ok) {
        const data = await res.json();
        budgetData = data.budget;
      }
    } catch (_) {}

    renderBudget();
    window.addEventListener('resize', renderBudget);
  });

  function inDateRange(dateStr) {
    if (!dateStr) return true;
    const mode = document.getElementById('pb-date-filter')?.value || 'all';
    if (mode === 'all') return true;
    const now = new Date('2026-12-09');
    const dt = new Date(dateStr);
    if (mode === 'today') return dateStr === '2026-12-09';
    if (mode === 'week') return (now - dt) / 86400000 <= 7;
    if (mode === 'month') return dt.getMonth() === now.getMonth() && dt.getFullYear() === now.getFullYear();
    if (mode === 'custom') {
      const f = document.getElementById('pb-from-date').value;
      const t = document.getElementById('pb-to-date').value;
      if (f && dateStr < f) return false;
      if (t && dateStr > t) return false;
    }
    return true;
  }

  function renderBudget() {
    if (!budgetData) return;
    const f = window.bfUI.formatCurrency;
    const esc = window.bfUI.escapeHtml;

    if (budgetData.isSampleData) {
      document.getElementById('pb-sample-notice').style.display = 'flex';
    }
    document.getElementById('pb-subtitle').textContent = `${budgetData.projectName} — Approved Budget & Expense Breakdown`;

    const mats = budgetData.materials.filter((m) => inDateRange(m.date));
    const tools = budgetData.toolsEquipment.filter((t) => inDateRange(t.date));
    const labour = budgetData.labourSummaries.filter((l) => inDateRange(l.date));
    const other = budgetData.otherExpenses.filter((o) => inDateRange(o.date));

    const matCost = mats.reduce((s, m) => s + Number(m.totalAmount), 0);
    const toolCost = tools.reduce((s, t) => s + Number(t.purchaseCost) + Number(t.rentalCost), 0);
    const labCost = labour.reduce((s, l) => s + Number(l.totalCost), 0);
    const othCost = other.reduce((s, o) => s + Number(o.amount), 0);
    const spent = matCost + toolCost + labCost + othCost;
    const remBudget = Math.max(0, budgetData.totalProjectBudget - spent);

    const kpis = [
      { label: '1. Total Project Budget', val: f(budgetData.totalProjectBudget) },
      { label: '2. Total Approved Amount', val: f(budgetData.totalApprovedAmount) },
      { label: '3. Total Amount Spent', val: f(spent), tone: 'color:var(--electric-blue);' },
      { label: '4. Remaining Budget', val: f(remBudget), tone: 'color:var(--success);' },
      { label: '5. Pending Expenses', val: f(budgetData.pendingExpenses), tone: 'color:var(--warning);' },
      { label: '6. Upcoming Estimated', val: f(budgetData.upcomingEstimatedExpenses) },
      { label: '7. Total Labour Cost', val: f(labCost) },
      { label: '8. Total Material Cost', val: f(matCost) },
      { label: '9. Tools & Equipment', val: f(toolCost) },
      { label: '10. Other Expenses', val: f(othCost) }
    ];

    document.getElementById('pb-overview-kpis').innerHTML = kpis
      .map((k) => `<div class="fin-kpi-card"><span class="kpi-label">${k.label}</span><div class="kpi-value" style="${k.tone || ''}">${k.val}</div></div>`)
      .join('');

    // Charts
    window.bfCharts.drawDonutChart('pb-pie-chart', [
      { label: `Materials (${f(matCost)})`, value: Math.max(1, Math.round(matCost / 1000)), color: '#2563EB' },
      { label: `Labour (${f(labCost)})`, value: Math.max(1, Math.round(labCost / 1000)), color: '#D6AC67' },
      { label: `Tools & Equipment (${f(toolCost)})`, value: Math.max(1, Math.round(toolCost / 1000)), color: '#22D3EE' },
      { label: `Other Expenses (${f(othCost)})`, value: Math.max(1, Math.round(othCost / 1000)), color: '#10B981' }
    ]);

    window.bfCharts.drawBarChart('pb-bar-chart', {
      labels: ['Materials', 'Labour', 'Tools/Eqp', 'Other'],
      datasets: [
        { label: 'Spent (₹ L)', color: '#2563EB', data: [Math.round(matCost / 100000), Math.round(labCost / 100000), Math.round(toolCost / 100000), Math.round(othCost / 100000)] }
      ]
    });

    const pct = budgetData.totalProjectBudget > 0 ? Math.round((spent / budgetData.totalProjectBudget) * 100) : 0;
    window.bfCharts.drawProgressBarsChart('pb-progress-bars', [
      { label: 'Approved Spend vs Total Budget', pct, valueLabel: `${f(spent)} / ${f(budgetData.totalProjectBudget)} (${pct}%)`, color: '#2563EB' },
      { label: 'Remaining Budget Available', pct: 100 - pct, valueLabel: `${f(remBudget)} (${100 - pct}%)`, color: '#10B981' }
    ]);

    const timeline = [
      ...mats.map((m) => ({ date: m.date, title: `${m.materialName} (${m.category})`, amt: m.totalAmount })),
      ...tools.map((t) => ({ date: t.date, title: `${t.name} (${t.type})`, amt: t.purchaseCost + t.rentalCost })),
      ...labour.map((l) => ({ date: l.date, title: `${l.category} Labour Summary`, amt: l.totalCost })),
      ...other.map((o) => ({ date: o.date, title: o.category, amt: o.amount }))
    ]
      .sort((a, b) => (b.date > a.date ? 1 : -1))
      .slice(0, 5);

    document.getElementById('pb-expense-timeline').innerHTML = timeline
      .map(
        (t) => `
      <div class="timeline-item">
        <span class="timeline-dot"></span>
        <div style="flex:1;"><strong style="font-size:0.86rem;">${esc(t.title)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${t.date}</div></div>
        <strong>${f(t.amt)}</strong>
      </div>`
      )
      .join('');

    // Tables
    document.getElementById('pb-materials-tbody').innerHTML = mats
      .map(
        (m) => `
      <tr>
        <td><strong>${esc(m.materialName)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(m.id)}</div></td>
        <td>${esc(m.category)}</td>
        <td>${m.qty} ${esc(m.unit)}</td>
        <td>₹${Number(m.unitPrice).toLocaleString('en-IN')}</td>
        <td><strong>${f(m.totalAmount)}</strong></td>
        <td>${esc(m.supplier)}<div style="font-size:0.75rem;color:var(--text-muted);">${esc(m.stage)}</div></td>
        <td>${m.date}<div><span class="badge badge-success">${esc(m.status)}</span></div></td>
        <td><button type="button" class="btn btn-sm btn-outline pb-doc-btn" data-ref="${esc(m.billDoc)}" data-title="${esc(m.materialName)}" data-amt="${f(m.totalAmount)}">View Bill</button></td>
      </tr>`
      )
      .join('');

    document.getElementById('pb-tools-tbody').innerHTML = tools
      .map(
        (t) => `
      <tr>
        <td><strong>${esc(t.name)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(t.id)}</div></td>
        <td>${t.qty}</td>
        <td><span class="badge ${t.type === 'Purchase' ? 'badge-info' : 'badge-gold'}">${esc(t.type)}</span></td>
        <td>${t.purchaseCost > 0 ? f(t.purchaseCost) : '—'}</td>
        <td>${t.rentalCost > 0 ? f(t.rentalCost) : '—'}</td>
        <td>${esc(t.usagePeriod)}</td>
        <td>${esc(t.supplier)}<div style="font-size:0.75rem;color:var(--text-muted);">${esc(t.stage)}</div></td>
        <td><span class="badge badge-success">${esc(t.paymentStatus)}</span></td>
      </tr>`
      )
      .join('');

    document.getElementById('pb-labour-tbody').innerHTML = labour
      .map(
        (l) => `
      <tr>
        <td><strong>${esc(l.category)}</strong></td>
        <td>${l.workerCount} Workers</td>
        <td>${esc(l.workDesc)}</td>
        <td>${esc(l.period)}</td>
        <td>${esc(l.rateLabel)}</td>
        <td><strong>${f(l.totalCost)}</strong></td>
        <td><span class="badge badge-success">${esc(l.paymentStatus)}</span><div style="font-size:0.74rem;color:var(--text-muted);">${esc(l.stage)}</div></td>
      </tr>`
      )
      .join('');

    document.getElementById('pb-other-tbody').innerHTML = other
      .map(
        (o) => `
      <tr>
        <td><code>${esc(o.id)}</code></td>
        <td><strong>${esc(o.category)}</strong></td>
        <td>${esc(o.description)}</td>
        <td>${o.date}</td>
        <td><strong>${f(o.amount)}</strong></td>
        <td><span class="badge badge-success">${esc(o.status)}</span></td>
        <td><button type="button" class="btn btn-sm btn-outline pb-doc-btn" data-ref="${esc(o.doc)}" data-title="${esc(o.category)}" data-amt="${f(o.amount)}">View</button></td>
      </tr>`
      )
      .join('');

    document.getElementById('pb-docs-tbody').innerHTML = budgetData.documents
      .map(
        (d) => `
      <tr>
        <td><strong>${esc(d.title)}</strong></td>
        <td><span class="badge badge-info">${esc(d.docType)}</span></td>
        <td><code>${esc(d.ref)}</code></td>
        <td>${d.date}</td>
        <td><strong>${f(d.amount)}</strong></td>
        <td><button type="button" class="btn btn-sm btn-primary pb-doc-btn" data-ref="${esc(d.ref)}" data-title="${esc(d.title)}" data-amt="${f(d.amount)}">Download / Print</button></td>
      </tr>`
      )
      .join('');

    document.querySelectorAll('.pb-doc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.bfUI.openModal(`Authorised Document — ${btn.dataset.ref}`, `
          <div style="border:1px solid var(--border);border-radius:12px;padding:22px;background:#FAFBFD;">
            <span class="badge badge-success" style="margin-bottom:10px;">APPROVED &amp; CLIENT-SHARED</span>
            <h3 style="margin-bottom:6px;">${esc(btn.dataset.title)}</h3>
            <p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:14px;">Reference: <strong>${esc(btn.dataset.ref)}</strong> &bull; Project: ${esc(budgetData.projectName)}</p>
            <div style="background:#07182F;color:#fff;padding:14px;border-radius:10px;display:flex;justify-content:space-between;">
              <span>Approved Value</span><strong style="color:#D6AC67;">${esc(btn.dataset.amt)}</strong>
            </div>
          </div>
          <button type="button" class="btn btn-primary" style="margin-top:14px;" onclick="window.print()">Print / Save PDF</button>
        `);
      });
    });
  }

  function downloadStatement() {
    if (!budgetData) return;
    const rows = [
      ['Category', 'Description', 'Date', 'Approved Amount (INR)', 'Status'],
      ...budgetData.materials.map((m) => ['Material: ' + m.category, m.materialName, m.date, m.totalAmount, m.status]),
      ...budgetData.toolsEquipment.map((t) => ['Tools & Equipment (' + t.type + ')', t.name, t.date, t.purchaseCost + t.rentalCost, t.status]),
      ...budgetData.labourSummaries.map((l) => ['Labour: ' + l.category, l.workDesc, l.date, l.totalCost, l.status]),
      ...budgetData.otherExpenses.map((o) => ['Other: ' + o.category, o.description, o.date, o.amount, o.status])
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${budgetData.projectId}-approved-budget-statement.csv`;
    a.click();
    URL.revokeObjectURL(url);
    window.bfUI.showToast('Approved financial statement downloaded.', 'success');
  }
})();
