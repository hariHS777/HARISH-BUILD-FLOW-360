/**
 * BUILDFLOW 360 — Business Dashboard: Client Payments & EMI Management + CEO Financial Overview
 * Reads and updates strictly verified backend records via CSRF-protected APIs.
 */
(function () {
  let csrfToken = '';
  let dirData = null;
  let selectedProfile = null;
  let ceoData = null;

  function fINR(num) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(num || 0));
  }

  function badgeClass(status) {
    switch (status) {
      case 'Paid':
      case 'Verified':
      case 'Completed':
      case 'Processed':
        return 'badge-success';
      case 'Overdue':
      case 'Overdue Attention':
      case 'Rejected':
        return 'badge-danger';
      case 'Partially Paid':
      case 'Pending':
      case 'Payment Under Verification':
      case 'Verification Pending':
        return 'badge-warning';
      default:
        return 'badge-info';
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('fin-tab-client-emi')) return;

    try {
      const sRes = await fetch('/api/auth/session');
      if (sRes.ok) {
        const s = await sRes.json();
        csrfToken = s.csrfToken || '';
      }
    } catch (_) {}

    bindFiltersAndButtons();
    await loadDirectory();
    await loadCeoOverview();

    // Activate hash tab if navigated directly (#fin-tab-client-emi or #fin-tab-ceo)
    const hash = window.location.hash.replace('#', '');
    if (hash === 'fin-tab-client-emi' || hash === 'fin-tab-ceo') {
      document.querySelector(`.fin-tab-btn[data-tab="${hash}"]`)?.click();
    }

    document.querySelectorAll('.fin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.tab === 'fin-tab-ceo' && ceoData) {
          setTimeout(renderCeoCharts, 30);
        }
      });
    });
    window.addEventListener('resize', () => {
      if (ceoData && document.getElementById('fin-tab-ceo')?.classList.contains('active')) {
        renderCeoCharts();
      }
    });
  });

  function bindFiltersAndButtons() {
    ['bemi-search', 'bemi-filter-project', 'bemi-filter-client', 'bemi-filter-status', 'bemi-filter-emi', 'bemi-date-from', 'bemi-date-to'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderDirectoryTable);
      document.getElementById(id)?.addEventListener('change', renderDirectoryTable);
    });

    document.getElementById('btn-bemi-record-pay')?.addEventListener('click', () => openRecordPaymentModal(selectedProfile?.projectId));

    ['ceo-filter-fy', 'ceo-filter-month', 'ceo-filter-project', 'ceo-filter-client', 'ceo-filter-paystatus', 'ceo-filter-emistatus'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', loadCeoOverview);
    });
    document.getElementById('btn-ceo-print')?.addEventListener('click', () => window.print());
  }

  async function loadDirectory() {
    try {
      const res = await fetch('/api/business/payments/directory');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const kpis = document.getElementById('bemi-summary-kpis');
        if (kpis) {
          kpis.innerHTML = `<div class="fin-alert-box warn">${window.bfUI.escapeHtml(err.error || 'Financial directory access denied for your role.')}</div>`;
        }
        return;
      }
      dirData = await res.json();
      populateDirectoryFilterOptions();
      renderDirectoryOverview();
      renderDirectoryTable();
    } catch (_) {}
  }

  function populateDirectoryFilterOptions() {
    if (!dirData) return;
    const esc = window.bfUI.escapeHtml;
    const pSel = document.getElementById('bemi-filter-project');
    const cSel = document.getElementById('bemi-filter-client');
    if (pSel) {
      pSel.innerHTML = '<option value="ALL">All Projects</option>' + dirData.directory.map((r) => `<option value="${esc(r.projectId)}">${esc(r.projectName)}</option>`).join('');
    }
    if (cSel) {
      cSel.innerHTML = '<option value="ALL">All Clients</option>' + dirData.directory.map((r) => `<option value="${esc(r.clientId)}">${esc(r.clientName)}</option>`).join('');
    }
    const recBtn = document.getElementById('btn-bemi-record-pay');
    if (recBtn) recBtn.style.display = dirData.canManageFinance ? 'inline-flex' : 'none';
  }

  function renderDirectoryOverview() {
    if (!dirData) return;
    const s = dirData.summary;
    const esc = window.bfUI.escapeHtml;

    const kpis = [
      { label: 'Total Approved Contracts', val: fINR(s.totalContractValue) },
      { label: 'Total Verified Received', val: fINR(s.totalVerifiedReceived), color: '#10B981' },
      { label: 'Total Outstanding Balance', val: fINR(s.totalOutstandingAmount), color: '#2563EB' },
      { label: 'Total Overdue Amount', val: fINR(s.totalOverdueAmount), color: s.totalOverdueAmount > 0 ? '#EF4444' : '#10B981' },
      { label: 'Active EMI Plans', val: s.totalActiveEmiPlans },
      { label: 'Completed EMI Plans', val: s.completedEmiPlans, color: '#10B981' },
      { label: 'Pending Installments', val: s.pendingInstallmentsCount, color: '#F59E0B' },
      { label: 'Upcoming Collections', val: (dirData.upcomingCollections || []).length }
    ];

    document.getElementById('bemi-summary-kpis').innerHTML = kpis
      .map((k) => `<div class="fin-kpi-card"><span class="kpi-label">${esc(k.label)}</span><div class="kpi-value" style="${k.color ? `color:${k.color};` : ''}">${esc(String(k.val))}</div></div>`)
      .join('');

    document.getElementById('bemi-upcoming-list').innerHTML = (dirData.upcomingCollections || []).length
      ? dirData.upcomingCollections
          .map(
            (u) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--border);gap:10px;font-size:0.84rem;">
            <div>
              <strong>${esc(u.projectName)} &bull; EMI ${u.emiNumber}</strong>
              <div style="font-size:0.76rem;color:var(--text-muted);">${esc(u.clientName)} &bull; Due ${esc(u.dueDate)}</div>
            </div>
            <div style="text-align:right;">
              <strong>${fINR(u.remainingAmount)}</strong><br/>
              <span class="badge ${badgeClass(u.status)}">${esc(u.status)}</span>
            </div>
          </div>`
          )
          .join('')
      : '<p style="font-size:0.84rem;color:var(--text-muted);">No upcoming EMI collections.</p>';

    document.getElementById('bemi-recent-txns-tbody').innerHTML = (dirData.recentTransactions || []).length
      ? dirData.recentTransactions
          .map(
            (t) => `
          <tr>
            <td><strong>${esc(t.id)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(t.paymentDate)}</div></td>
            <td><strong>${esc(t.projectName)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(t.clientName)} &bull; ${esc(t.transactionReference)}</div></td>
            <td><strong>${fINR(t.amount)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(t.paymentMethod)}</div></td>
            <td><span class="badge ${badgeClass(t.verificationStatus)}">${esc(t.verificationStatus)}</span></td>
            <td>
              ${t.verificationStatus === 'Payment Under Verification' && dirData.canManageFinance
                ? `<button type="button" class="btn btn-sm btn-primary bemi-verify-txn" data-id="${esc(t.id)}" data-act="Verify">Verify</button>
                   <button type="button" class="btn btn-sm btn-outline bemi-verify-txn" data-id="${esc(t.id)}" data-act="Reject">Reject</button>`
                : t.verificationStatus === 'Verified'
                  ? `<a href="/api/business/payments/receipt?transactionId=${encodeURIComponent(t.id)}" class="btn btn-sm btn-outline" download>Receipt</a>`
                  : '-'}
            </td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:18px;">No recent transactions.</td></tr>';

    document.querySelectorAll('.bemi-verify-txn').forEach((btn) => {
      btn.addEventListener('click', () => verifyTransaction(btn.dataset.id, btn.dataset.act));
    });
  }

  function renderDirectoryTable() {
    if (!dirData) return;
    const esc = window.bfUI.escapeHtml;
    const q = (document.getElementById('bemi-search')?.value || '').trim().toLowerCase();
    const pFilter = document.getElementById('bemi-filter-project')?.value || 'ALL';
    const cFilter = document.getElementById('bemi-filter-client')?.value || 'ALL';
    const sFilter = document.getElementById('bemi-filter-status')?.value || 'ALL';
    const eFilter = document.getElementById('bemi-filter-emi')?.value || 'ALL';
    const dFrom = document.getElementById('bemi-date-from')?.value || '';
    const dTo = document.getElementById('bemi-date-to')?.value || '';

    const rows = dirData.directory.filter((r) => {
      if (pFilter !== 'ALL' && r.projectId !== pFilter) return false;
      if (cFilter !== 'ALL' && r.clientId !== cFilter) return false;
      if (sFilter !== 'ALL' && r.paymentStatus !== sFilter) return false;
      if (eFilter !== 'ALL' && r.emiStatus !== eFilter) return false;
      if (dFrom && r.nextDueDate !== '-' && r.nextDueDate < dFrom) return false;
      if (dTo && r.nextDueDate !== '-' && r.nextDueDate > dTo) return false;
      if (q && !`${r.clientName} ${r.clientId} ${r.projectName} ${r.registrationId}`.toLowerCase().includes(q)) return false;
      return true;
    });

    document.getElementById('bemi-directory-tbody').innerHTML = rows.length
      ? rows
          .map(
            (r) => `
          <tr>
            <td><strong>${esc(r.clientName)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(r.clientId)}</div></td>
            <td><strong>${esc(r.projectName)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(r.registrationId)}</div></td>
            <td>${fINR(r.contractAmount)}</td>
            <td style="color:#10B981;font-weight:700;">${fINR(r.totalPaid)}</td>
            <td style="color:#2563EB;font-weight:700;">${fINR(r.outstandingAmount)}</td>
            <td>${esc(r.emiPlanName)}<div style="font-size:0.74rem;"><span class="badge ${badgeClass(r.emiStatus)}">${esc(r.emiStatus)}</span></div></td>
            <td><strong>${r.installmentsPaid}</strong> paid / <strong>${r.installmentsRemaining}</strong> rem</td>
            <td>${esc(r.nextDueDate)}</td>
            <td><span class="badge ${badgeClass(r.paymentStatus)}">${esc(r.paymentStatus)}</span></td>
            <td><button type="button" class="btn btn-sm btn-outline bemi-view-btn" data-project="${esc(r.projectId)}">View Details</button></td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="10" style="text-align:center;color:var(--text-muted);padding:20px;">No client payment profiles match the current filters.</td></tr>';

    document.querySelectorAll('.bemi-view-btn').forEach((btn) => {
      btn.addEventListener('click', () => loadClientProfile(btn.dataset.project));
    });
  }

  async function loadClientProfile(projectId) {
    try {
      const res = await fetch(`/api/business/payments/project/${encodeURIComponent(projectId)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        window.bfUI.showToast(err.error || 'Access denied to client profile.', 'error');
        return;
      }
      const data = await res.json();
      selectedProfile = data.profile;
      selectedProfile._canManageFinance = data.canManageFinance;
      selectedProfile._auditLogs = data.auditLogs || [];
      renderClientProfilePanel();
    } catch (_) {}
  }

  function renderClientProfilePanel() {
    const panel = document.getElementById('bemi-client-detail-panel');
    if (!panel || !selectedProfile) return;
    const esc = window.bfUI.escapeHtml;
    const st = selectedProfile;
    const c = st.contract;
    const p = st.payments;
    const e = st.emi;
    const canManage = Boolean(st._canManageFinance);

    panel.style.display = 'block';
    panel.innerHTML = `
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Individual Client Payment Profile &mdash; ${esc(st.clientName)} (${esc(st.projectName)})</h2>
          <span style="font-size:0.79rem;color:var(--text-muted);">${esc(st.registrationId)} &bull; Manager: ${esc(st.projectManager)}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a href="/api/business/payments/export?format=xlsx&projectId=${encodeURIComponent(st.projectId)}" class="btn btn-sm btn-outline" download>Download Excel (.xlsx)</a>
          <a href="/api/business/payments/export?format=pdf&projectId=${encodeURIComponent(st.projectId)}" class="btn btn-sm btn-outline" download>Download PDF (.pdf)</a>
          <button type="button" id="btn-prof-print" class="btn btn-sm btn-outline">Print Statement</button>
          ${canManage ? `<button type="button" id="btn-prof-rec-pay" class="btn btn-sm btn-primary">+ Record Payment</button>` : ''}
          ${canManage ? `<button type="button" id="btn-prof-adj" class="btn btn-sm btn-outline">+ Revision / Waive</button>` : ''}
          ${canManage ? `<button type="button" id="btn-prof-refund" class="btn btn-sm btn-outline">+ Record Refund</button>` : ''}
        </div>
      </div>
      <div class="panel-body">
        ${st.reconciliationWarning ? `<div class="fin-alert-box warn" style="margin-bottom:14px;">${esc(st.reconciliationWarning)}</div>` : ''}
        <div class="fin-kpi-grid" style="margin-bottom:18px;">
          <div class="fin-kpi-card">
            <span class="kpi-label">A. Client Information</span>
            <div style="font-size:0.84rem;margin-top:6px;">
              <strong>${esc(st.clientName)}</strong> (${esc(st.clientId)})<br/>
              Contact: ${esc(st.clientMobile || 'Restricted')} &bull; ${esc(st.clientEmail || 'Restricted')}<br/>
              PM: ${esc(st.projectManager)}
            </div>
          </div>
          <div class="fin-kpi-card">
            <span class="kpi-label">B. Contract Details</span>
            <div style="font-size:0.82rem;margin-top:6px;">
              Original: ${fINR(c.originalContractAmount)}<br/>
              Add. Work: +${fINR(c.approvedAdditionalWork)} | Discounts: -${fINR(c.approvedDiscounts)}<br/>
              <strong>Current Approved: ${fINR(c.currentApprovedContractAmount)}</strong>
            </div>
          </div>
          <div class="fin-kpi-card">
            <span class="kpi-label">C. Payment Details</span>
            <div style="font-size:0.82rem;margin-top:6px;">
              Verified Paid: <strong style="color:#10B981;">${fINR(p.totalNetPayments)}</strong><br/>
              Outstanding: <strong style="color:#2563EB;">${fINR(p.outstandingAmount)}</strong><br/>
              Refunds: ${fINR(p.verifiedRefunds)} | Latest: ${esc(p.latestTransaction ? p.latestTransaction.id : '-')}
            </div>
          </div>
          <div class="fin-kpi-card">
            <span class="kpi-label">D. EMI Details (${e.emiCompletionPct}%)</span>
            <div style="font-size:0.82rem;margin-top:6px;">
              Start: ${esc(e.startDate)} | Monthly: ${fINR(e.monthlyEmiAmount)}<br/>
              Paid: ${e.emiPaidCount} | Remaining: ${e.emiRemainingCount} | Overdue: ${e.overdueCount}<br/>
              Next Due: ${esc(e.nextDueDate || 'Settled')}
            </div>
          </div>
        </div>

        <h3 style="font-size:0.95rem;margin-bottom:8px;">Installment Ledger &amp; Transaction Verification</h3>
        <div class="table-wrap" style="margin-bottom:16px;">
          <table class="data-table">
            <thead><tr><th>EMI #</th><th>Due Date</th><th>Amount</th><th>Paid</th><th>Remaining</th><th>Status</th><th>Reference / Receipt</th></tr></thead>
            <tbody>
              ${e.installments
                .map(
                  (i) => `
                <tr>
                  <td><strong>EMI ${i.emiNumber}</strong></td>
                  <td>${esc(i.dueDate)}</td>
                  <td>${fINR(i.installmentAmount)}</td>
                  <td style="color:#10B981;">${fINR(i.paidAmount)}</td>
                  <td>${fINR(i.remainingAmount)}</td>
                  <td><span class="badge ${badgeClass(i.paymentStatus)}">${esc(i.paymentStatus)}</span></td>
                  <td>${esc(i.paymentReference || '-')} ${i.receiptId ? `(${esc(i.receiptId)})` : ''}</td>
                </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="dash-grid-equal">
          <div>
            <h3 style="font-size:0.92rem;margin-bottom:8px;">E. Financial Documents &amp; Credit Notes</h3>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${st.receipts.map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border:1px solid var(--border);border-radius:8px;font-size:0.82rem;"><span>Receipt <strong>${esc(r.receiptId)}</strong> (${fINR(r.amount)})</span><a href="/api/business/payments/receipt?transactionId=${encodeURIComponent(r.transactionId)}" class="btn btn-sm btn-outline" download>PDF</a></div>`).join('')}
              ${(c.contractDocuments || []).map((d) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border:1px solid var(--border);border-radius:8px;font-size:0.82rem;"><span>${esc(d.title)} (${esc(d.docType)})</span><span class="badge badge-neutral">${esc(d.date)}</span></div>`).join('')}
              ${(st.refunds || []).map((r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border:1px solid var(--border);border-radius:8px;font-size:0.82rem;"><span>Credit Note <strong>${esc(r.creditNoteDoc)}</strong> (${fINR(r.amount)})</span><span class="badge badge-info">${esc(r.status)}</span></div>`).join('')}
            </div>
          </div>
          <div>
            <h3 style="font-size:0.92rem;margin-bottom:8px;">Project Financial Audit Log (Append-Only)</h3>
            <div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
              ${(st._auditLogs || [])
                .map(
                  (a) => `<div style="padding:8px 10px;background:var(--light-bg);border-radius:8px;font-size:0.78rem;"><strong>${esc(a.action)}</strong> &bull; ${esc(a.actorName)} (${esc(a.actorRole)})<div style="color:var(--text-muted);">${esc(a.reason)} &bull; ${esc(a.timestamp)}</div></div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>`;

    document.getElementById('btn-prof-print')?.addEventListener('click', () => window.print());
    document.getElementById('btn-prof-rec-pay')?.addEventListener('click', () => openRecordPaymentModal(st.projectId));
    document.getElementById('btn-prof-adj')?.addEventListener('click', () => openAdjustmentModal(st.projectId));
    document.getElementById('btn-prof-refund')?.addEventListener('click', () => openRefundModal(st.projectId));
    panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function verifyTransaction(txnId, action) {
    const res = await fetch(`/api/business/payments/transaction/${encodeURIComponent(txnId)}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ action, reason: `Finance officer action: ${action}` })
    });
    const json = await res.json();
    if (!res.ok) {
      window.bfUI.showToast(json.error || 'Verification failed.', 'error');
      return;
    }
    window.bfUI.showToast(`Transaction ${txnId} marked ${json.transaction.verificationStatus}.`, 'success');
    await loadDirectory();
    await loadCeoOverview();
    if (selectedProfile && json.profile && selectedProfile.projectId === json.profile.projectId) {
      await loadClientProfile(selectedProfile.projectId);
    }
  }

  function openRecordPaymentModal(defaultProjectId) {
    if (!dirData) return;
    const esc = window.bfUI.escapeHtml;
    const projOpts = dirData.directory.map((r) => `<option value="${esc(r.projectId)}" ${r.projectId === defaultProjectId ? 'selected' : ''}>${esc(r.projectName)} (${esc(r.clientName)})</option>`).join('');
    const methodOpts = (dirData.allowedMethods || ['Bank Transfer', 'UPI', 'NEFT', 'RTGS', 'Cheque', 'Online Payment Gateway'])
      .map((m) => `<option value="${esc(m)}">${esc(m)}</option>`)
      .join('');

    window.bfUI.openModal(
      'Record & Allocate Client Payment',
      `
      <form id="bemi-rec-pay-form">
        <div class="form-group"><label class="form-label">Project &amp; Client *</label><select id="bp-proj" class="form-control">${projOpts}</select></div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Amount (₹) *</label><input id="bp-amt" type="number" min="1" class="form-control" required /></div>
          <div class="form-group"><label class="form-label">Payment Date *</label><input id="bp-date" type="date" class="form-control" value="2026-12-10" required /></div>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Method</label><select id="bp-method" class="form-control">${methodOpts}</select></div>
          <div class="form-group"><label class="form-label">Payment Type</label><select id="bp-type" class="form-control"><option value="EMI">EMI</option><option value="Partial">Partial</option><option value="Advance">Advance</option><option value="Full">Full</option><option value="Late Payment">Late Payment</option></select></div>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Unique Reference *</label><input id="bp-ref" type="text" class="form-control" placeholder="RTGS-BF-XXXX" required /></div>
          <div class="form-group"><label class="form-label">Target EMI # (Optional FIFO)</label><input id="bp-emi" type="number" min="1" class="form-control" placeholder="e.g. 6" /></div>
        </div>
        <div class="form-group">
          <label style="display:flex;align-items:center;gap:8px;font-size:0.84rem;font-weight:600;cursor:pointer;">
            <input type="checkbox" id="bp-verify" checked /> Mark Verified Immediately &amp; Issue Receipt
          </label>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Save Payment Entry</button>
      </form>`
    );

    document.getElementById('bemi-rec-pay-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const res = await fetch('/api/business/payments/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({
          projectId: document.getElementById('bp-proj').value,
          amount: Number(document.getElementById('bp-amt').value),
          paymentDate: document.getElementById('bp-date').value,
          paymentMethod: document.getElementById('bp-method').value,
          paymentType: document.getElementById('bp-type').value,
          transactionReference: document.getElementById('bp-ref').value.trim(),
          emiNumber: document.getElementById('bp-emi').value ? Number(document.getElementById('bp-emi').value) : null,
          verifyImmediately: document.getElementById('bp-verify').checked
        })
      });
      const json = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(json.error || 'Could not record payment.', 'error');
        return;
      }
      window.bfUI.closeModal();
      window.bfUI.showToast(`Payment ${json.transaction.id} recorded (${json.transaction.verificationStatus}).`, 'success');
      await loadDirectory();
      await loadCeoOverview();
      if (selectedProfile) await loadClientProfile(json.profile.projectId);
    });
  }

  function openAdjustmentModal(projectId) {
    window.bfUI.openModal(
      'Audited Contract Adjustment / EMI Waiver',
      `
      <form id="bemi-adj-form">
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Adjustment Type</label><select id="ba-type" class="form-control"><option value="Additional Work">Additional Work</option><option value="Discount">Discount</option><option value="Correction">Correction</option><option value="Credit Note">Credit Note</option><option value="EMI Waive">EMI Waive (Requires Reason)</option></select></div>
          <div class="form-group"><label class="form-label">Amount (₹) *</label><input id="ba-amt" type="number" class="form-control" required /></div>
        </div>
        <div class="form-group"><label class="form-label">Target EMI # (Only for EMI Waive)</label><input id="ba-emi" type="number" min="1" class="form-control" placeholder="Optional" /></div>
        <div class="form-group"><label class="form-label">Audit Reason *</label><input id="ba-reason" type="text" class="form-control" required placeholder="e.g. Executive approved scope variation" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Commit Audited Adjustment</button>
      </form>`
    );

    document.getElementById('bemi-adj-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const res = await fetch('/api/business/payments/adjustment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({
          projectId,
          adjustmentType: document.getElementById('ba-type').value,
          amount: Number(document.getElementById('ba-amt').value),
          emiNumber: document.getElementById('ba-emi').value ? Number(document.getElementById('ba-emi').value) : null,
          reason: document.getElementById('ba-reason').value.trim()
        })
      });
      const json = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(json.error || 'Adjustment failed.', 'error');
        return;
      }
      window.bfUI.closeModal();
      window.bfUI.showToast('Audited adjustment applied.', 'success');
      await loadDirectory();
      await loadCeoOverview();
      await loadClientProfile(projectId);
    });
  }

  function openRefundModal(projectId) {
    window.bfUI.openModal(
      'Record Authorized Client Refund & Credit Note',
      `
      <form id="bemi-rfd-form">
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Refund Amount (₹) *</label><input id="br-amt" type="number" min="1" class="form-control" required /></div>
          <div class="form-group"><label class="form-label">Reference *</label><input id="br-ref" type="text" class="form-control" value="RFD-${Date.now().toString().slice(-5)}" required /></div>
        </div>
        <div class="form-group"><label class="form-label">Authorized Reason *</label><input id="br-reason" type="text" class="form-control" required placeholder="e.g. Excess booking adjustment refunded" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Issue Refund &amp; Recalculate Balance</button>
      </form>`
    );

    document.getElementById('bemi-rfd-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const res = await fetch('/api/business/payments/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({
          projectId,
          amount: Number(document.getElementById('br-amt').value),
          refundReference: document.getElementById('br-ref').value.trim(),
          reason: document.getElementById('br-reason').value.trim()
        })
      });
      const json = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(json.error || 'Refund failed.', 'error');
        return;
      }
      window.bfUI.closeModal();
      window.bfUI.showToast(`Refund ${json.refund.id} processed.`, 'success');
      await loadDirectory();
      await loadCeoOverview();
      await loadClientProfile(projectId);
    });
  }

  async function loadCeoOverview() {
    const deniedEl = document.getElementById('ceo-access-denied');
    const authEl = document.getElementById('ceo-authorized-content');
    if (!deniedEl || !authEl) return;

    const params = new URLSearchParams({
      fy: document.getElementById('ceo-filter-fy')?.value || 'ALL',
      month: document.getElementById('ceo-filter-month')?.value || 'ALL',
      projectId: document.getElementById('ceo-filter-project')?.value || 'ALL',
      clientId: document.getElementById('ceo-filter-client')?.value || 'ALL',
      paymentStatus: document.getElementById('ceo-filter-paystatus')?.value || 'ALL',
      emiStatus: document.getElementById('ceo-filter-emistatus')?.value || 'ALL'
    });

    const xlsxLink = document.getElementById('btn-ceo-xlsx');
    const pdfLink = document.getElementById('btn-ceo-pdf');
    if (xlsxLink) xlsxLink.href = `/api/business/ceo-financial-overview/export?format=xlsx&${params.toString()}`;
    if (pdfLink) pdfLink.href = `/api/business/ceo-financial-overview/export?format=pdf&${params.toString()}`;

    try {
      const res = await fetch(`/api/business/ceo-financial-overview?${params.toString()}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        authEl.style.display = 'none';
        deniedEl.style.display = 'flex';
        deniedEl.innerHTML = `<strong>Access Restricted:</strong> ${window.bfUI.escapeHtml(err.error || 'CEO Financial Overview requires Founder, Super Admin, or Finance Manager authorization.')}`;
        return;
      }
      const json = await res.json();
      ceoData = json.overview;
      deniedEl.style.display = 'none';
      authEl.style.display = 'block';
      populateCeoFilterDropdowns();
      renderCeoDashboard();
    } catch (_) {}
  }

  function populateCeoFilterDropdowns() {
    if (!ceoData) return;
    const esc = window.bfUI.escapeHtml;
    const pSel = document.getElementById('ceo-filter-project');
    const cSel = document.getElementById('ceo-filter-client');
    if (pSel && pSel.options.length <= 1) {
      pSel.innerHTML = '<option value="ALL">All Projects</option>' + ceoData.projectReports.map((r) => `<option value="${esc(r.projectId)}">${esc(r.projectName)}</option>`).join('');
    }
    if (cSel && cSel.options.length <= 1) {
      cSel.innerHTML = '<option value="ALL">All Clients</option>' + ceoData.clientReports.map((r) => `<option value="${esc(r.clientId)}">${esc(r.clientName)}</option>`).join('');
    }
  }

  function renderCeoDashboard() {
    if (!ceoData) return;
    const esc = window.bfUI.escapeHtml;
    const s = ceoData.summary;

    document.getElementById('ceo-company-caption').textContent = `${ceoData.companyName} • Consolidated Verified Ledger • Updated ${ceoData.generatedAt}`;

    document.getElementById('ceo-reconcile-alerts').innerHTML = (ceoData.reconciliationAlerts || [])
      .map((a) => `<div class="fin-alert-box warn"><strong>${esc(a.projectName)}:</strong> ${esc(a.warning)}</div>`)
      .join('');

    const kpis = [
      { label: 'Total Project Contract Value', val: fINR(s.totalContractValue) },
      { label: 'Total Verified Collections', val: fINR(s.totalVerifiedCollections), color: '#10B981' },
      { label: 'Outstanding Receivables', val: fINR(s.totalOutstandingReceivables), color: '#2563EB' },
      { label: 'Overdue Receivables', val: fINR(s.totalOverdueReceivables), color: s.totalOverdueReceivables > 0 ? '#EF4444' : '#10B981' },
      { label: 'Active EMI Agreements', val: s.totalActiveEmiPlans },
      { label: 'EMI Installments Received', val: s.totalEmiInstallmentsReceived, color: '#10B981' },
      { label: 'EMI Installments Pending', val: s.totalEmiInstallmentsPending, color: '#F59E0B' }
    ];

    document.getElementById('ceo-kpis').innerHTML = kpis
      .map((k) => `<div class="fin-kpi-card"><span class="kpi-label">${esc(k.label)}</span><div class="kpi-value" style="${k.color ? `color:${k.color};` : ''}">${esc(String(k.val))}</div></div>`)
      .join('');

    document.getElementById('ceo-upcoming-box').innerHTML = (ceoData.upcomingCollections || []).length
      ? ceoData.upcomingCollections
          .slice(0, 6)
          .map(
            (u) => `
          <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);font-size:0.83rem;">
            <div><strong>${esc(u.projectName)}</strong> (EMI ${u.emiNumber}) &bull; ${esc(u.clientName)}<div style="font-size:0.75rem;color:var(--text-muted);">Due ${esc(u.dueDate)}</div></div>
            <div style="text-align:right;"><strong>${fINR(u.remainingAmount)}</strong><br/><span class="badge ${badgeClass(u.status)}">${esc(u.status)}</span></div>
          </div>`
          )
          .join('')
      : '<p style="font-size:0.84rem;color:var(--text-muted);">No upcoming receivables for selected filters.</p>';

    document.getElementById('ceo-project-tbody').innerHTML = ceoData.projectReports
      .map(
        (r) => `
      <tr>
        <td><strong>${esc(r.projectName)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(r.registrationId)}</div></td>
        <td>${esc(r.clientName)}</td>
        <td>${fINR(r.contractAmount)}</td>
        <td style="color:#10B981;font-weight:700;">${fINR(r.totalPaid)}</td>
        <td style="color:#2563EB;font-weight:700;">${fINR(r.outstandingAmount)}</td>
        <td>${r.installmentsPaid}/${r.totalInstallments}</td>
      </tr>`
      )
      .join('');

    document.getElementById('ceo-client-tbody').innerHTML = ceoData.clientReports
      .map(
        (c) => `
      <tr>
        <td><strong>${esc(c.clientName)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(c.clientId)}</div></td>
        <td>${esc(c.projectName)}</td>
        <td style="color:#10B981;font-weight:700;">${fINR(c.totalPaid)}</td>
        <td style="color:#2563EB;font-weight:700;">${fINR(c.outstandingAmount)}</td>
        <td>${esc(c.nextDueDate)}</td>
        <td><strong>${c.emiCompletionPct}%</strong></td>
      </tr>`
      )
      .join('');

    renderCeoCharts();
  }

  function renderCeoCharts() {
    if (!ceoData || !document.getElementById('ceo-monthly-chart')) return;
    const trends = ceoData.monthlyTrends || [];
    window.bfCharts.drawBarChart('ceo-monthly-chart', {
      labels: trends.length ? trends.map((m) => m.month) : ['No Data'],
      datasets: [
        {
          label: 'Collections (₹ Lakhs)',
          color: '#10B981',
          data: trends.length ? trends.map((m) => Math.round(m.amount / 100000)) : [0]
        }
      ]
    });
  }
})();
