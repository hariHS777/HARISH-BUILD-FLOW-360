/**
 * BUILDFLOW 360 — Client Portal: MY PAYMENTS & EMI DETAILS Controller
 */
(function () {
  let state = null;
  let accessMode = 'FULL_ONGOING';
  let csrfToken = '';

  function formatINR(num) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: state?.currency || 'INR', maximumFractionDigits: 0 }).format(Number(num || 0));
  }

  function statusBadgeClass(st) {
    switch (st) {
      case 'Paid':
      case 'Verified':
        return 'badge-success';
      case 'Overdue':
      case 'Rejected':
        return 'badge-danger';
      case 'Partially Paid':
      case 'Pending':
      case 'Payment Under Verification':
        return 'badge-warning';
      case 'Waived':
      case 'Upcoming':
      default:
        return 'badge-info';
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('portal-payments-root')) return;

    try {
      const sRes = await fetch('/api/auth/session');
      if (sRes.ok) {
        const s = await sRes.json();
        csrfToken = s.csrfToken || '';
      }
    } catch (_) {}

    await loadPayments();

    document.getElementById('cpay-emi-filter')?.addEventListener('change', renderEmiTable);
    document.getElementById('cpay-hist-search')?.addEventListener('input', renderHistoryTable);
    document.getElementById('cpay-hist-status')?.addEventListener('change', renderHistoryTable);
    document.getElementById('btn-cpay-print')?.addEventListener('click', () => window.print());
    document.getElementById('btn-cpay-view-stmt')?.addEventListener('click', openStatementModal);
    document.getElementById('btn-cpay-submit-proof')?.addEventListener('click', openSubmitProofModal);
    window.addEventListener('resize', () => state && renderVisualization());
  });

  async function loadPayments() {
    try {
      const res = await fetch('/api/portal/payments');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        window.bfUI.showToast(err.error || 'Unable to load authorized payments.', 'error');
        return;
      }
      const json = await res.json();
      state = json.data;
      accessMode = json.accessMode || 'FULL_ONGOING';
      if (accessMode === 'COMPLETED_ARCHIVE') {
        const btn = document.getElementById('btn-cpay-submit-proof');
        if (btn) btn.style.display = 'none';
      }
      renderAll();
    } catch (_) {
      window.bfUI.showToast('Failed to fetch payment ledger.', 'error');
    }
  }

  function renderAll() {
    if (!state) return;
    const esc = window.bfUI.escapeHtml;
    const c = state.contract;
    const p = state.payments;
    const e = state.emi;

    document.getElementById('cpay-subtitle').textContent =
      `${state.projectName} (${state.registrationId}) • Verified by BuildFlow 360 Finance Ledger • Project Manager: ${state.projectManager}`;

    const warnEl = document.getElementById('cpay-reconcile-warn');
    if (state.reconciliationWarning) {
      warnEl.style.display = 'flex';
      warnEl.innerHTML = `<strong>Financial Reconciliation Notice:</strong> ${esc(state.reconciliationWarning)}`;
    } else {
      warnEl.style.display = 'none';
    }

    // Card 1..6
    const cards = [
      {
        title: '1. Total Project Amount',
        value: formatINR(c.currentApprovedContractAmount),
        sub: `Original ${formatINR(c.originalContractAmount)}${c.approvedAdditionalWork ? ` + Additions ${formatINR(c.approvedAdditionalWork)}` : ''}${c.approvedDiscounts ? ` - Discount ${formatINR(c.approvedDiscounts)}` : ''}`,
        color: 'var(--navy)'
      },
      {
        title: '2. Total Amount Paid',
        value: formatINR(p.totalNetPayments),
        sub: p.underVerificationAmount > 0 ? `${formatINR(p.underVerificationAmount)} awaiting verification` : 'Verified net receipts',
        color: '#10B981'
      },
      {
        title: '3. Remaining Amount',
        value: formatINR(p.outstandingAmount),
        sub: 'Outstanding contract balance',
        color: '#2563EB'
      },
      {
        title: '4. EMI Progress',
        value: `${e.emiPaidCount} of ${e.totalInstallments}`,
        sub: `${e.emiRemainingCount} installments remaining (${e.emiCompletionPct}%)`,
        color: '#07182F'
      },
      {
        title: '5. Next EMI Payment',
        value: e.nextEmiAmount > 0 ? formatINR(e.nextEmiAmount) : '₹0 (Settled)',
        sub: e.nextDueDate ? `EMI ${e.nextEmiNumber} • Due ${e.nextDueDate}` : 'All scheduled EMIs settled',
        color: '#F59E0B'
      },
      {
        title: '6. Overdue Payment',
        value: formatINR(p.overdueAmount),
        sub: p.overdueAmount > 0 ? `${e.overdueCount} unpaid installment(s) past due date` : 'No overdue installments',
        color: p.overdueAmount > 0 ? '#EF4444' : '#10B981'
      }
    ];

    document.getElementById('cpay-main-cards').innerHTML = cards
      .map(
        (card) => `
      <div class="fin-kpi-card">
        <span class="kpi-label">${esc(card.title)}</span>
        <div class="kpi-value" style="color:${card.color};">${esc(card.value)}</div>
        <span style="font-size:0.75rem;color:var(--text-muted);display:block;margin-top:4px;">${esc(card.sub)}</span>
      </div>`
      )
      .join('');

    renderVisualization();
    renderEmiOverviewAndAlerts();
    renderEmiTable();
    renderHistoryTable();
  }

  function renderVisualization() {
    const c = state.contract;
    const p = state.payments;
    const total = Math.max(1, c.currentApprovedContractAmount);

    const paidPct = Math.min(100, (p.totalNetPayments / total) * 100);
    const overduePct = Math.min(100 - paidPct, (p.overdueAmount / total) * 100);
    const nextDueAmt = Math.min(state.emi.nextEmiAmount || 0, Math.max(0, p.outstandingAmount - p.overdueAmount));
    const upcomingPct = Math.min(100 - paidPct - overduePct, (nextDueAmt / total) * 100);
    const remainingOtherPct = Math.max(0, 100 - paidPct - overduePct - upcomingPct);

    document.getElementById('cpay-progress-badge').textContent = `${p.paymentProgressPct}% Paid`;
    document.getElementById('cpay-progress-bar-wrap').innerHTML = `
      <div style="display:flex;justify-content:space-between;font-size:0.86rem;font-weight:700;">
        <span>Paid ${formatINR(p.totalNetPayments)} of ${formatINR(c.currentApprovedContractAmount)}</span>
        <span style="color:#10B981;">${p.paymentProgressPct}%</span>
      </div>
      <div class="pay-seg-bar" role="img" aria-label="Payment progress breakdown">
        <div class="pay-seg" style="width:${paidPct}%;background:#10B981;" title="Paid: ${formatINR(p.totalNetPayments)}"></div>
        <div class="pay-seg" style="width:${overduePct}%;background:#EF4444;" title="Overdue: ${formatINR(p.overdueAmount)}"></div>
        <div class="pay-seg" style="width:${upcomingPct}%;background:#F59E0B;" title="Next Upcoming EMI: ${formatINR(nextDueAmt)}"></div>
        <div class="pay-seg" style="width:${remainingOtherPct}%;background:#2563EB;" title="Remaining Balance: ${formatINR(p.outstandingAmount)}"></div>
      </div>
      <div class="pay-legend">
        <span class="pay-legend-item"><span class="pay-dot" style="background:#10B981;"></span>Paid (${formatINR(p.totalNetPayments)})</span>
        <span class="pay-legend-item"><span class="pay-dot" style="background:#EF4444;"></span>Overdue (${formatINR(p.overdueAmount)})</span>
        <span class="pay-legend-item"><span class="pay-dot" style="background:#F59E0B;"></span>Upcoming Next EMI (${formatINR(nextDueAmt)})</span>
        <span class="pay-legend-item"><span class="pay-dot" style="background:#2563EB;"></span>Total Remaining (${formatINR(p.outstandingAmount)})</span>
      </div>
    `;

    const paidL = Math.max(0, Math.round(p.totalNetPayments / 100000));
    const overdueL = Math.max(0, Math.round(p.overdueAmount / 100000));
    const remFutureL = Math.max(0, Math.round((p.outstandingAmount - p.overdueAmount - nextDueAmt) / 100000));
    const nextL = Math.max(0, Math.round(nextDueAmt / 100000));

    window.bfCharts.drawDonutChart('cpay-donut-wrap', [
      { label: `Paid (${formatINR(p.totalNetPayments)})`, value: Math.max(1, paidL), color: '#10B981' },
      { label: `Overdue (${formatINR(p.overdueAmount)})`, value: overdueL, color: '#EF4444' },
      { label: `Upcoming EMI (${formatINR(nextDueAmt)})`, value: nextL, color: '#F59E0B' },
      { label: `Future Remaining (${formatINR(Math.max(0, p.outstandingAmount - p.overdueAmount - nextDueAmt))})`, value: remFutureL, color: '#2563EB' }
    ]);
  }

  function renderEmiOverviewAndAlerts() {
    const e = state.emi;
    const esc = window.bfUI.escapeHtml;
    const badge = document.getElementById('cpay-emi-status-badge');
    badge.textContent = e.emiStatus;
    badge.className = `badge ${e.emiStatus === 'Completed' ? 'badge-success' : e.overdueCount > 0 ? 'badge-danger' : 'badge-gold'}`;

    const items = [
      ['Total EMI Installments', `${e.totalInstallments} months`],
      ['Paid / Remaining EMIs', `${e.emiPaidCount} paid • ${e.emiRemainingCount} remaining`],
      ['Total EMI Paid', formatINR(e.totalEmiAmountPaid)],
      ['Total EMI Balance', formatINR(e.emiRemainingAmount)],
      ['Monthly EMI Amount', formatINR(e.monthlyEmiAmount)],
      ['Next Due & Completion', `${e.nextDueDate || 'Completed'} (${e.emiCompletionPct}%)`]
    ];
    document.getElementById('cpay-emi-summary-grid').innerHTML = items
      .map(
        ([k, v]) => `
      <div style="padding:10px 12px;border-radius:8px;background:var(--light-bg);border:1px solid var(--border);">
        <div style="font-size:0.72rem;text-transform:uppercase;color:var(--text-muted);font-weight:700;">${esc(k)}</div>
        <strong style="font-size:0.9rem;color:var(--navy);">${esc(v)}</strong>
      </div>`
      )
      .join('');

    const notes = state.notifications || [];
    document.getElementById('cpay-notifications-list').innerHTML = notes.length
      ? notes
          .slice(0, 4)
          .map(
            (n) => `
          <div style="padding:8px 12px;border-radius:8px;border-left:3px solid ${n.type === 'danger' ? '#EF4444' : n.type === 'warning' ? '#F59E0B' : n.type === 'success' ? '#10B981' : '#2563EB'};background:var(--white);border:1px solid var(--border);font-size:0.8rem;">
            <strong>${esc(n.title)}:</strong> ${esc(n.message)}
          </div>`
          )
          .join('')
      : '<p style="font-size:0.82rem;color:var(--text-muted);">No pending payment alerts.</p>';
  }

  function renderEmiTable() {
    if (!state) return;
    const esc = window.bfUI.escapeHtml;
    const filter = document.getElementById('cpay-emi-filter')?.value || 'ALL';
    document.getElementById('cpay-plan-caption').textContent = `${state.emi.planName} • Start Date: ${state.emi.startDate} • Allocation: FIFO Verified Receipts`;

    const rows = state.emi.installments.filter((i) => filter === 'ALL' || i.paymentStatus === filter);
    document.getElementById('cpay-emi-tbody').innerHTML = rows.length
      ? rows
          .map((i) => {
            const receiptBtn = i.receiptId
              ? `<a href="/api/portal/payments/receipt?transactionId=${encodeURIComponent(findTxnIdByReceipt(i.receiptId))}" class="btn btn-sm btn-outline" download>PDF Receipt</a>`
              : `<span style="font-size:0.78rem;color:var(--text-muted);">Unverified / Pending</span>`;
            const splitNote =
              i.paymentStatus === 'Partially Paid'
                ? `<div style="font-size:0.75rem;"><span style="color:#10B981;">Paid: ${formatINR(i.paidAmount)}</span><br/><span style="color:#EF4444;">Bal: ${formatINR(i.remainingAmount)}</span></div>`
                : i.paymentStatus === 'Payment Under Verification'
                  ? `<div style="font-size:0.75rem;color:#B45309;">Pending Verification: ${formatINR(i.pendingVerificationAmount)}</div>`
                  : `<span style="font-size:0.82rem;">${formatINR(i.paidAmount)} / ${formatINR(i.remainingAmount)}</span>`;
            return `
              <tr>
                <td><strong>EMI ${String(i.emiNumber).padStart(2, '0')}</strong></td>
                <td><strong>${formatINR(i.installmentAmount)}</strong></td>
                <td>${splitNote}</td>
                <td>${esc(i.dueDate)}</td>
                <td>${esc(i.paymentDate || '-')}</td>
                <td><span class="badge ${statusBadgeClass(i.paymentStatus)}">${esc(i.paymentStatus)}</span></td>
                <td>${esc(i.paymentReference || '-')}</td>
                <td>${receiptBtn}</td>
              </tr>`;
          })
          .join('')
      : '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:20px;">No EMI installments match the selected filter.</td></tr>';
  }

  function findTxnIdByReceipt(receiptId) {
    const t = state?.transactions?.find((x) => x.receiptId === receiptId);
    return t ? t.id : '';
  }

  function renderHistoryTable() {
    if (!state) return;
    const esc = window.bfUI.escapeHtml;
    const q = (document.getElementById('cpay-hist-search')?.value || '').trim().toLowerCase();
    const stFilter = document.getElementById('cpay-hist-status')?.value || 'ALL';

    const rows = state.transactions.filter((t) => {
      if (stFilter !== 'ALL' && t.verificationStatus !== stFilter) return false;
      if (q && !`${t.id} ${t.transactionReference} ${t.paymentMethod}`.toLowerCase().includes(q)) return false;
      return true;
    });

    document.getElementById('cpay-history-tbody').innerHTML = rows.length
      ? rows
          .map((t) => {
            const receiptCell =
              t.verificationStatus === 'Verified'
                ? `<a href="/api/portal/payments/receipt?transactionId=${encodeURIComponent(t.id)}" class="btn btn-sm btn-outline" download>${esc(t.receiptId || 'Receipt PDF')}</a>`
                : `<span style="font-size:0.76rem;color:var(--text-muted);">Awaiting Verification</span>`;
            return `
              <tr>
                <td><strong>${esc(t.id)}</strong></td>
                <td>${esc(t.projectName)}</td>
                <td>${esc(t.paymentDate)}</td>
                <td><strong>${formatINR(t.amount)}</strong></td>
                <td>${esc(t.paymentMethod)} <span class="badge badge-neutral">${esc(t.paymentType)}</span></td>
                <td>${esc(t.transactionReference)}</td>
                <td>${t.emiNumber ? `EMI ${t.emiNumber}` : 'Non-EMI / General'}</td>
                <td><span class="badge ${statusBadgeClass(t.verificationStatus)}">${esc(t.verificationStatus)}</span></td>
                <td>${receiptCell}</td>
              </tr>`;
          })
          .join('')
      : '<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:20px;">No matching payment transactions found.</td></tr>';
  }

  function openStatementModal() {
    if (!state) return;
    const esc = window.bfUI.escapeHtml;
    const c = state.contract;
    const p = state.payments;
    const e = state.emi;
    window.bfUI.openModal(
      'BUILDFLOW 360 – CLIENT PAYMENT STATEMENT',
      `
      <div style="font-size:0.86rem;line-height:1.55;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px;border-radius:10px;background:var(--light-bg);margin-bottom:14px;">
          <div><strong>Client Name:</strong> ${esc(state.clientName)} (${esc(state.clientId)})</div>
          <div><strong>Project Name:</strong> ${esc(state.projectName)} (${esc(state.registrationId)})</div>
          <div><strong>Original Contract:</strong> ${formatINR(c.originalContractAmount)}</div>
          <div><strong>Approved Revisions:</strong> +${formatINR(c.approvedAdditionalWork)} / -${formatINR(c.approvedDiscounts)}</div>
          <div><strong>Current Approved Contract:</strong> <strong>${formatINR(c.currentApprovedContractAmount)}</strong></div>
          <div><strong>Statement Date:</strong> ${esc(state.statementGeneratedAt)}</div>
          <div><strong>Total Paid (Verified):</strong> <strong style="color:#10B981;">${formatINR(p.totalNetPayments)}</strong></div>
          <div><strong>Remaining Balance:</strong> <strong style="color:#2563EB;">${formatINR(p.outstandingAmount)}</strong></div>
          <div><strong>EMI Progress:</strong> ${e.emiPaidCount} paid / ${e.emiRemainingCount} remaining (${e.totalInstallments} total)</div>
          <div><strong>Monthly EMI:</strong> ${formatINR(e.monthlyEmiAmount)} • Next Due: ${esc(e.nextDueDate || 'Settled')}</div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
          <a href="/api/portal/payments/export?format=xlsx" class="btn btn-sm btn-outline" download>Download 4-Sheet Excel (.xlsx)</a>
          <a href="/api/portal/payments/export?format=pdf" class="btn btn-sm btn-primary" download>Download Official PDF Statement</a>
        </div>
      </div>`
    );
  }

  function openSubmitProofModal() {
    if (!state) return;
    const esc = window.bfUI.escapeHtml;
    const methods = (state.allowedMethods || ['UPI', 'Bank Transfer', 'NEFT', 'RTGS', 'Cheque', 'Online Payment Gateway'])
      .map((m) => `<option value="${esc(m)}">${esc(m)}</option>`)
      .join('');
    const emiOpts = state.emi.installments
      .filter((i) => i.remainingAmount > 0)
      .map((i) => `<option value="${i.emiNumber}">EMI ${i.emiNumber} (Due ${i.dueDate} • Bal ${formatINR(i.remainingAmount)})</option>`)
      .join('');

    window.bfUI.openModal(
      'Submit Payment Reference for Finance Verification',
      `
      <form id="cpay-proof-form">
        <div class="fin-alert-box info" style="margin-bottom:12px;font-size:0.8rem;">
          Client-submitted references are logged with status <strong>Payment Under Verification</strong> and only increase Total Paid after verified Finance clearance.
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Amount (₹) *</label><input id="cp-amt" type="number" min="1" class="form-control" value="${state.emi.nextEmiAmount || state.emi.monthlyEmiAmount || 100000}" required /></div>
          <div class="form-group"><label class="form-label">Payment Date *</label><input id="cp-date" type="date" class="form-control" value="2026-12-10" required /></div>
        </div>
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Payment Method *</label><select id="cp-method" class="form-control">${methods}</select></div>
          <div class="form-group"><label class="form-label">Target EMI Installment</label><select id="cp-emi" class="form-control"><option value="">General / Advance</option>${emiOpts}</select></div>
        </div>
        <div class="form-group"><label class="form-label">Transaction / UTR / Cheque Reference *</label><input id="cp-ref" type="text" class="form-control" placeholder="e.g. UTR-6349012881" required /></div>
        <div class="form-group"><label class="form-label">Receipt / Screenshot File Name</label><input id="cp-file" type="text" class="form-control" placeholder="e.g. bank-transfer-receipt.pdf" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Submit for Finance Verification</button>
      </form>`
    );

    document.getElementById('cpay-proof-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const res = await fetch('/api/portal/payments/proof', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
        body: JSON.stringify({
          amount: Number(document.getElementById('cp-amt').value),
          paymentDate: document.getElementById('cp-date').value,
          paymentMethod: document.getElementById('cp-method').value,
          emiNumber: document.getElementById('cp-emi').value || null,
          transactionReference: document.getElementById('cp-ref').value.trim(),
          proofAttachment: document.getElementById('cp-file').value.trim()
        })
      });
      const json = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(json.error || 'Submission failed.', 'error');
        return;
      }
      state = json.data;
      window.bfUI.closeModal();
      renderAll();
      window.bfUI.showToast(json.message || 'Submitted for verification.', 'success');
    });
  }
})();
