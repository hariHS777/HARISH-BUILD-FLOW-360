/**
 * BUILDFLOW 360 — Employee & Project Responsibility Management Controller
 */
(function () {
  let respData = null;

  document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('emp-manager-kpis')) return;

    document.querySelectorAll('.fin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fin-tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.fin-panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.tab));
      });
    });

    ['wl-dept-filter', 'wl-status-filter'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', renderWorkload);
    });

    document.getElementById('btn-assign-resp')?.addEventListener('click', openAssignRespModal);
    await loadResponsibility();
  });

  async function loadResponsibility() {
    try {
      const res = await fetch('/api/business/responsibility');
      if (res.ok) {
        respData = await res.json();
        renderAll();
      }
    } catch (_) {}
  }

  function renderAll() {
    if (!respData) return;
    const esc = window.bfUI.escapeHtml;
    const emps = respData.employees || [];
    const pms = respData.managerAssignments || [];
    const resps = respData.responsibilities || [];

    const activePMs = emps.filter((e) => e.role === 'Project Manager').length;
    const unassignedProjects = pms.filter((p) => !p.managerEmployeeId).length;
    const overdueTasks = resps.reduce((s, r) => s + Number(r.overdueTasks || 0), 0);
    const completedTasks = resps.reduce((s, r) => s + Number(r.completedTasks || 0), 0);

    document.getElementById('emp-manager-kpis').innerHTML = `
      <div class="fin-kpi-card"><span class="kpi-label">Total Employees</span><div class="kpi-value">${emps.length}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Active Project Managers</span><div class="kpi-value">${activePMs}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Active Projects</span><div class="kpi-value">${pms.filter((p) => p.status === 'ONGOING').length}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Unassigned Projects</span><div class="kpi-value" style="color:${unassignedProjects > 0 ? 'var(--warning)' : 'var(--success)'};">${unassignedProjects}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Completed Tasks</span><div class="kpi-value" style="color:var(--success);">${completedTasks}</div></div>
      <div class="fin-kpi-card"><span class="kpi-label">Overdue Tasks</span><div class="kpi-value" style="color:${overdueTasks > 0 ? 'var(--danger)' : 'var(--success)'};">${overdueTasks}</div></div>
    `;

    // Enhance directory contact column if present
    const empTbody = document.getElementById('employees-table');
    if (empTbody && emps.length) {
      empTbody.innerHTML = emps
        .map(
          (e) => `
        <tr>
          <td><strong>${esc(e.fullName)}</strong> <code>${esc(e.employeeId)}</code><div style="font-size:0.76rem;color:var(--text-muted);">${esc(e.email)}</div></td>
          <td><span class="badge badge-info">${esc(e.role)}</span><div style="font-size:0.75rem;color:var(--text-muted);">${esc(e.designation)}</div></td>
          <td>${esc(e.department)}</td>
          <td style="font-size:0.8rem;">${esc(e.mobile)}<div style="color:var(--text-muted);">${(e.assignedProjects || []).length} Project(s)</div></td>
          <td><span class="badge ${e.mfaRequired ? 'badge-gold' : 'badge-neutral'}">${e.mfaRequired ? 'MFA Enforced' : 'Standard'}</span></td>
          <td><span class="badge badge-success">${esc(e.status)}</span></td>
        </tr>`
        )
        .join('');
    }

    // PM Assignments
    document.getElementById('emp-pm-tbody').innerHTML = pms
      .map(
        (p) => `
      <tr>
        <td><strong>${esc(p.projectName)}</strong><div style="font-size:0.75rem;color:var(--text-muted);">${esc(p.projectCode)}</div></td>
        <td><strong>${esc(p.clientName)}</strong><div style="font-size:0.75rem;color:var(--text-muted);">${esc(p.clientContact)}</div></td>
        <td><strong>${esc(p.managerName)}</strong><div style="font-size:0.75rem;color:var(--text-muted);">${esc(p.managerPhone)} &bull; ${esc(p.managerEmail)}</div></td>
        <td>${p.startDate} &rarr; ${p.expectedCompletion}<div><span class="badge ${p.status === 'ONGOING' ? 'badge-info' : p.status === 'COMPLETED' ? 'badge-success' : 'badge-warning'}">${esc(p.status)}</span></div></td>
        <td><button type="button" class="btn btn-sm btn-outline reassign-pm-btn" data-pid="${esc(p.projectId)}" data-pname="${esc(p.projectName)}">Assign / Reassign</button></td>
      </tr>`
      )
      .join('');

    document.querySelectorAll('.reassign-pm-btn').forEach((btn) => {
      btn.addEventListener('click', () => openReassignPmModal(btn.dataset.pid, btn.dataset.pname));
    });

    // Responsibility Matrix
    document.getElementById('emp-matrix-tbody').innerHTML = resps
      .map(
        (r) => `
      <tr>
        <td><strong>${esc(r.employeeName)}</strong></td>
        <td>${esc(r.designation)}<div style="font-size:0.75rem;color:var(--text-muted);">${esc(r.department)}</div></td>
        <td><strong>${esc(r.projectName)}</strong></td>
        <td>${esc(r.clientName)}</td>
        <td><span class="badge badge-neutral">${esc(r.teamRole)}</span> ${esc(r.responsibility)}</td>
        <td><span class="badge ${r.taskStatus === 'Completed' ? 'badge-success' : r.taskStatus === 'Pending' ? 'badge-warning' : 'badge-info'}">${esc(r.taskStatus)}</span></td>
      </tr>`
      )
      .join('');

    renderWorkload();

    // Assignment History
    document.getElementById('emp-history-tbody').innerHTML = (respData.history || [])
      .map(
        (h) => `
      <tr>
        <td>${esc(h.date)}</td>
        <td><strong>${esc(h.projectName)}</strong></td>
        <td>${esc(h.employeeName)}</td>
        <td style="color:var(--text-muted);">${esc(h.previousResponsibility)}</td>
        <td><strong>${esc(h.newResponsibility)}</strong></td>
        <td>${esc(h.assignedBy)}<div style="font-size:0.75rem;color:var(--text-muted);">${esc(h.reason)}</div></td>
      </tr>`
      )
      .join('');

    // Support Queries Desk
    const qDesk = document.getElementById('emp-queries-desk');
    const queries = respData.queries || [];
    qDesk.innerHTML = queries.length
      ? queries
          .map(
            (q) => `
          <div style="border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:8px;">
              <div><code>${esc(q.id)}</code> &bull; <strong>${esc(q.projectName)}</strong> &bull; Client: ${esc(q.customerName)}<h4 style="margin-top:4px;">${esc(q.subject)}</h4></div>
              <span class="badge badge-warning">${esc(q.status)}</span>
            </div>
            <p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:10px;">${esc(q.detailedQuestion)}</p>
            <form class="emp-q-reply-form" data-qid="${esc(q.id)}" style="display:flex;gap:8px;flex-wrap:wrap;">
              <input type="text" class="form-control" style="flex:1;min-width:220px;" placeholder="Reply to client..." required />
              <select class="form-control" style="width:auto;"><option>In Progress</option><option>Waiting for Customer</option><option>Resolved</option><option>Closed</option></select>
              <button type="submit" class="btn btn-sm btn-primary">Send Reply</button>
            </form>
          </div>`
          )
          .join('')
      : '<p style="color:var(--text-muted);">No client support queries found.</p>';

    qDesk.querySelectorAll('.emp-q-reply-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = form.querySelector('input').value.trim();
        const status = form.querySelector('select').value;
        const csrf = window.bfAuthSession?.csrfToken || '';
        const res = await fetch(`/api/business/queries/${encodeURIComponent(form.dataset.qid)}/reply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({ message: msg, status })
        });
        if (res.ok) {
          window.bfUI.showToast('Reply sent to client portal.', 'success');
          await loadResponsibility();
        }
      });
    });
  }

  function renderWorkload() {
    if (!respData) return;
    const esc = window.bfUI.escapeHtml;
    const dept = document.getElementById('wl-dept-filter')?.value || 'ALL';
    const status = document.getElementById('wl-status-filter')?.value || 'ALL';
    const filtered = (respData.responsibilities || []).filter(
      (r) => (dept === 'ALL' || r.department.includes(dept)) && (status === 'ALL' || r.taskStatus === status)
    );
    document.getElementById('emp-workload-tbody').innerHTML = filtered
      .map((r) => {
        const load = r.overdueTasks > 0 ? 'Overloaded' : r.activeTasks >= 4 ? 'High' : 'Balanced';
        return `
        <tr>
          <td><strong>${esc(r.employeeName)}</strong><div style="font-size:0.74rem;color:var(--text-muted);">${esc(r.department)}</div></td>
          <td>${esc(r.projectName)}</td>
          <td>${r.activeTasks}</td>
          <td style="color:var(--success);font-weight:700;">${r.completedTasks}</td>
          <td>${r.pendingTasks}</td>
          <td style="color:${r.overdueTasks > 0 ? 'var(--danger)' : 'inherit'};font-weight:700;">${r.overdueTasks}</td>
          <td><span class="badge ${load === 'Overloaded' ? 'badge-danger' : load === 'High' ? 'badge-warning' : 'badge-success'}">${load}</span></td>
        </tr>`;
      })
      .join('');
  }

  function openReassignPmModal(pid, pname) {
    const emps = respData.employees || [];
    window.bfUI.openModal(`Assign Project Manager — ${pname}`, `
      <form id="reassign-pm-form">
        <div class="form-group"><label class="form-label">Select Manager *</label>
          <select id="rpm-emp" class="form-control">${emps.map((e) => `<option value="${e.employeeId}">${window.bfUI.escapeHtml(e.fullName)} (${e.role})</option>`).join('')}</select>
        </div>
        <div class="form-group"><label class="form-label">Reason for Assignment *</label><input id="rpm-reason" class="form-control" required placeholder="e.g. Phase 3 construction supervision" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Confirm Assignment</button>
      </form>
    `);
    document.getElementById('reassign-pm-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const csrf = window.bfAuthSession?.csrfToken || '';
      const res = await fetch(`/api/business/projects/${encodeURIComponent(pid)}/assign-manager`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify({
          managerEmployeeId: document.getElementById('rpm-emp').value,
          reason: document.getElementById('rpm-reason').value.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(data.error || 'Assignment denied.', 'error');
        return;
      }
      window.bfUI.closeModal();
      window.bfUI.showToast('Project Manager assigned & logged in history.', 'success');
      await loadResponsibility();
    });
  }

  function openAssignRespModal() {
    if (!respData) return;
    const emps = respData.employees || [];
    const pms = respData.managerAssignments || [];
    window.bfUI.openModal('Assign Employee Project Responsibility', `
      <form id="assign-resp-form">
        <div class="form-grid">
          <div class="form-group"><label class="form-label">Employee *</label>
            <select id="ar-emp" class="form-control">${emps.map((e) => `<option value="${e.employeeId}">${window.bfUI.escapeHtml(e.fullName)} (${e.designation})</option>`).join('')}</select>
          </div>
          <div class="form-group"><label class="form-label">Project *</label>
            <select id="ar-proj" class="form-control">${pms.map((p) => `<option value="${p.projectId}">${window.bfUI.escapeHtml(p.projectName)}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label class="form-label">Project Team Role</label>
            <select id="ar-role" class="form-control"><option>Site Engineer</option><option>Architect</option><option>Interior Designer</option><option>Procurement Manager</option><option>Finance Contact</option><option>Project Manager</option></select>
          </div>
          <div class="form-group"><label class="form-label">Task Status</label>
            <select id="ar-status" class="form-control"><option>In Progress</option><option>Pending</option><option>Completed</option></select>
          </div>
          <div class="form-group full"><label class="form-label">Responsibility Description *</label><input id="ar-desc" class="form-control" required placeholder="e.g. Electrical conduit inspection & QA" /></div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Assign Responsibility</button>
      </form>
    `);
    document.getElementById('assign-resp-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const csrf = window.bfAuthSession?.csrfToken || '';
      const res = await fetch('/api/business/responsibility', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify({
          employeeId: document.getElementById('ar-emp').value,
          projectId: document.getElementById('ar-proj').value,
          teamRole: document.getElementById('ar-role').value,
          taskStatus: document.getElementById('ar-status').value,
          responsibility: document.getElementById('ar-desc').value.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        window.bfUI.showToast(data.error || 'Could not assign responsibility.', 'error');
        return;
      }
      window.bfUI.closeModal();
      window.bfUI.showToast('Responsibility assigned & recorded in audit history.', 'success');
      await loadResponsibility();
    });
  }
})();
