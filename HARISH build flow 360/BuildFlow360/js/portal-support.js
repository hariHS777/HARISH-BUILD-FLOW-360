/**
 * BUILDFLOW 360 — Client Support & Direct Communication Centre Controller
 */
(function () {
  let supportState = null;

  document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('portal-support-root')) return;
    await loadSupportData();
    bindQueryForm();
  });

  async function loadSupportData() {
    try {
      const res = await fetch('/api/portal/support');
      if (res.ok) {
        supportState = await res.json();
        renderSupport();
      }
    } catch (_) {}
  }

  function renderSupport() {
    if (!supportState) return;
    const esc = window.bfUI.escapeHtml;
    const pm = supportState.projectManager;
    const sup = supportState.companySupport;
    const ceo = supportState.ceoOffice;

    // Prefill readonly fields in Query form
    document.getElementById('pq-name').value = supportState.client.name;
    document.getElementById('pq-email').value = supportState.client.email;
    document.getElementById('pq-proj-name').value = supportState.project.name;
    document.getElementById('pq-proj-id').value = supportState.project.registrationId;

    // A. Project Manager Card
    document.getElementById('ps-pm-card').innerHTML = pm
      ? `
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
        <span class="avatar-circle" style="width:46px;height:46px;">${pm.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
        <div>
          <span class="badge badge-info" style="margin-bottom:4px;">Project Manager</span>
          <h3 style="font-size:1.08rem;">${esc(pm.name)}</h3>
          <span style="font-size:0.78rem;color:var(--text-muted);">${esc(pm.designation)}</span>
        </div>
      </div>
      <div style="font-size:0.84rem;color:var(--text-secondary);display:grid;gap:6px;margin-bottom:16px;">
        <div><strong>Project:</strong> ${esc(pm.assignedProject)}</div>
        <div><strong>Phone:</strong> <a href="tel:${esc(pm.phone)}" style="color:var(--electric-blue);font-weight:600;">${esc(pm.phone)}</a></div>
        <div><strong>Email:</strong> <a href="mailto:${esc(pm.email)}" style="color:var(--electric-blue);font-weight:600;">${esc(pm.email)}</a></div>
        <div><strong>Availability:</strong> ${esc(pm.availability)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="tel:${esc(pm.phone)}" class="btn btn-sm btn-primary">Call Project Manager</a>
        <button type="button" class="btn btn-sm btn-outline ps-email-btn" data-recipient="PM">Email Manager</button>
        <a href="#query-submit-panel" class="btn btn-sm btn-outline">Send Query</a>
      </div>`
      : '<p style="color:var(--text-muted);">Project Manager assignment pending.</p>';

    // B. Company Support Card
    document.getElementById('ps-support-card').innerHTML = `
      <span class="badge badge-success" style="margin-bottom:10px;">Company Support</span>
      <h3 style="font-size:1.08rem;margin-bottom:12px;">Customer Support Desk</h3>
      <div style="font-size:0.84rem;color:var(--text-secondary);display:grid;gap:7px;margin-bottom:18px;">
        <div><strong>Support Phone:</strong> <a href="tel:${esc(sup.phone)}" style="color:var(--electric-blue);font-weight:600;">${esc(sup.phone)}</a></div>
        <div><strong>Support Email:</strong> <a href="mailto:${esc(sup.email)}" style="color:var(--electric-blue);font-weight:600;">${esc(sup.email)}</a></div>
        <div><strong>Working Hours:</strong> ${esc(sup.hours)}</div>
        <div><strong>Availability:</strong> ${esc(sup.availability)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="tel:${esc(sup.phone)}" class="btn btn-sm btn-primary">Call Support</a>
        <button type="button" class="btn btn-sm btn-outline ps-email-btn" data-recipient="SUPPORT">Email Support</button>
      </div>`;

    // C. CEO / Management Office Card
    document.getElementById('ps-ceo-card').innerHTML = `
      <span class="badge badge-gold" style="margin-bottom:10px;">Company Management &amp; CEO Office</span>
      <h3 style="font-size:1.1rem;color:#FFFFFF;margin-bottom:2px;">${esc(ceo.ceoName)}</h3>
      <p style="font-size:0.78rem;color:var(--gold);margin-bottom:12px;">${esc(ceo.ceoDesignation)}</p>
      <div style="font-size:0.83rem;color:rgba(255,255,255,0.84);display:grid;gap:6px;margin-bottom:16px;">
        <div><strong>Office Phone:</strong> <a href="tel:${esc(ceo.phone)}" style="color:var(--cyan);">${esc(ceo.phone)}</a></div>
        <div><strong>Management Email:</strong> <a href="mailto:${esc(ceo.email)}" style="color:var(--cyan);">${esc(ceo.email)}</a></div>
        <div><strong>Office Address:</strong> ${esc(ceo.address)}</div>
        <div><strong>Hours:</strong> ${esc(ceo.hours)}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="tel:${esc(ceo.phone)}" class="btn btn-sm btn-gold-outline">Call CEO Office</a>
        <button type="button" class="btn btn-sm btn-primary ps-email-btn" data-recipient="CEO">Email Management</button>
        <a href="#query-submit-panel" class="btn btn-sm btn-outline-light" id="btn-mgmt-query">Management Query</a>
      </div>`;

    // Project Team Table
    document.getElementById('ps-team-tbody').innerHTML = (supportState.projectTeam || [])
      .map(
        (t) => `
      <tr>
        <td><strong>${esc(t.name)}</strong></td>
        <td><span class="badge badge-info">${esc(t.role)}</span></td>
        <td>${esc(t.department)}</td>
        <td>${esc(t.responsibility)}</td>
        <td style="font-size:0.82rem;">
          <a href="tel:${esc(t.officialPhone)}" style="color:var(--electric-blue);">${esc(t.officialPhone)}</a><br>
          <a href="mailto:${esc(t.officialEmail)}" style="color:var(--text-muted);">${esc(t.officialEmail)}</a>
        </td>
      </tr>`
      )
      .join('');

    // Queries History
    const qList = document.getElementById('ps-queries-list');
    qList.innerHTML = (supportState.queries || []).length
      ? supportState.queries
          .map(
            (q) => `
          <div style="border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:14px;background:#FAFBFD;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <code>${esc(q.id)}</code> &bull; <span class="badge badge-neutral">${esc(q.category)}</span>
                <h4 style="font-size:0.96rem;margin-top:4px;">${esc(q.subject)}</h4>
                <span style="font-size:0.76rem;color:var(--text-muted);">Assigned: ${esc(q.assignedStaffName)} &bull; ${q.createdAt}</span>
              </div>
              <span class="badge ${q.status === 'Resolved' || q.status === 'Closed' ? 'badge-success' : 'badge-warning'}">${esc(q.status)}</span>
            </div>
            ${q.attachment ? `<div style="font-size:0.76rem;color:var(--electric-blue);margin-bottom:8px;">Attachment: ${esc(q.attachment)}</div>` : ''}
            <div style="display:grid;gap:8px;margin-bottom:10px;">
              ${q.messages
                .map(
                  (m) => `
                <div style="padding:10px 12px;border-radius:8px;font-size:0.84rem;background:${m.senderRole === 'Client' ? '#EFF6FF' : '#FFFFFF'};border:1px solid var(--border);">
                  <strong style="font-size:0.76rem;">${esc(m.senderName)} (${esc(m.senderRole)}) &bull; ${m.timestamp}</strong>
                  <div style="margin-top:3px;">${esc(m.body)}</div>
                </div>`
                )
                .join('')}
            </div>
            <form class="ps-reply-form" data-qid="${esc(q.id)}" style="display:flex;gap:8px;">
              <input type="text" class="form-control" placeholder="Add a follow-up message..." required />
              <button type="submit" class="btn btn-sm btn-primary">Reply</button>
            </form>
          </div>`
          )
          .join('')
      : '<p style="color:var(--text-muted);">No support queries submitted yet.</p>';

    qList.querySelectorAll('.ps-reply-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = form.querySelector('input');
        const sess = await fetch('/api/auth/session').then((r) => r.json());
        const res = await fetch(`/api/portal/queries/${encodeURIComponent(form.dataset.qid)}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': sess.csrfToken || '' },
          body: JSON.stringify({ message: input.value.trim() })
        });
        if (res.ok) {
          window.bfUI.showToast('Follow-up sent.', 'success');
          await loadSupportData();
        }
      });
    });

    document.querySelectorAll('.ps-email-btn').forEach((btn) => {
      btn.addEventListener('click', () => openEmailModal(btn.dataset.recipient));
    });

    document.getElementById('btn-mgmt-query')?.addEventListener('click', () => {
      document.getElementById('pq-prio').value = 'High';
      document.getElementById('pq-cat').value = 'Other';
    });
  }

  function openEmailModal(recipientType) {
    const label = recipientType === 'CEO' ? 'Company Management & CEO Office' : recipientType === 'PM' ? 'Project Manager' : 'Customer Support';
    window.bfUI.openModal(`Direct Official Email — ${label}`, `
      <form id="ps-email-modal-form">
        <p style="font-size:0.84rem;color:var(--text-secondary);margin-bottom:12px;">
          Project: <strong>${window.bfUI.escapeHtml(supportState.project.name)}</strong> (${window.bfUI.escapeHtml(supportState.project.registrationId)})
        </p>
        <div class="form-group"><label class="form-label">Subject *</label><input id="pem-sub" class="form-control" required /></div>
        <div class="form-group"><label class="form-label">Message *</label><textarea id="pem-msg" class="form-control" rows="4" required></textarea></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Send via Official Company Relay</button>
      </form>
    `);
    document.getElementById('ps-email-modal-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const sess = await fetch('/api/auth/session').then((r) => r.json());
      const res = await fetch('/api/portal/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': sess.csrfToken || '' },
        body: JSON.stringify({
          recipientType,
          subject: document.getElementById('pem-sub').value.trim(),
          message: document.getElementById('pem-msg').value.trim()
        })
      });
      const data = await res.json();
      window.bfUI.closeModal();
      window.bfUI.showToast(data.notice || 'Email processed.', data.smtpConfigured ? 'success' : 'info');
    });
  }

  function bindQueryForm() {
    const form = document.getElementById('ps-query-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fileInput = document.getElementById('pq-file');
      const fileName = fileInput.files?.[0]?.name || '';
      const sess = await fetch('/api/auth/session').then((r) => r.json());
      const res = await fetch('/api/portal/queries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': sess.csrfToken || '' },
        body: JSON.stringify({
          category: document.getElementById('pq-cat').value,
          priority: document.getElementById('pq-prio').value,
          subject: document.getElementById('pq-subject').value.trim(),
          detailedQuestion: document.getElementById('pq-detail').value.trim(),
          attachment: fileName
        })
      });
      const data = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(data.error || 'Could not submit query.', 'error');
        return;
      }
      document.getElementById('pq-subject').value = '';
      document.getElementById('pq-detail').value = '';
      fileInput.value = '';
      window.bfUI.showToast(`Query ${data.query.id} submitted & assigned to ${data.query.assignedStaffName}.`, 'success');
      await loadSupportData();
    });
  }
})();
