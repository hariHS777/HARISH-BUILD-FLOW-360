/**
 * BUILDFLOW 360 — Client Approvals Controller
 */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const listEl = document.getElementById('dash-approvals-list');
    if (!listEl) return;

    const reqBtn = document.getElementById('request-approval-btn');
    reqBtn?.addEventListener('click', async () => {
      const projects = await window.bfData.list('projects');
      window.bfUI.openModal('Send Approval Request to Client', `
        <form id="new-approval-form">
          <div class="form-group"><label class="form-label">Approval Title *</label><input id="na-title" class="form-control" required placeholder="e.g. Lobby Brass Chandelier Selection" /></div>
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project</label>
              <select id="na-proj" class="form-control">${projects.map((p) => `<option value="${p.id}|${window.bfUI.escapeHtml(p.name)}">${window.bfUI.escapeHtml(p.name)}</option>`).join('')}</select>
            </div>
            <div class="form-group"><label class="form-label">Category</label>
              <select id="na-cat" class="form-control"><option>Architecture</option><option>Interior Design</option><option>Materials</option></select>
            </div>
          </div>
          <div class="form-group"><label class="form-label">Specification Notes</label><textarea id="na-desc" class="form-control" rows="3"></textarea></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Dispatch to Client Portal</button>
        </form>
      `);
      document.getElementById('new-approval-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const [pid, pname] = document.getElementById('na-proj').value.split('|');
        await window.bfData.create('approvals', {
          project_id: pid,
          project_name: pname,
          title: document.getElementById('na-title').value.trim(),
          category: document.getElementById('na-cat').value,
          description: document.getElementById('na-desc').value.trim(),
          status: 'Pending',
          requested_at: new Date().toISOString().slice(0, 10),
          client_notes: ''
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Approval dispatched to Client Portal!', 'success');
        render();
      });
    });

    async function render() {
      const list = await window.bfData.list('approvals');
      listEl.innerHTML = list
        .map(
          (a) => `
        <div class="approval-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
            <div>
              <span class="badge badge-gold" style="margin-bottom:6px;">${window.bfUI.escapeHtml(a.category)} &bull; ${window.bfUI.escapeHtml(a.project_name)}</span>
              <h3 style="font-size:1.04rem;font-weight:700;">${window.bfUI.escapeHtml(a.title)}</h3>
            </div>
            <span class="badge ${a.status === 'Approved' ? 'badge-success' : a.status === 'Pending' ? 'badge-warning' : 'badge-danger'}">${a.status}</span>
          </div>
          <p style="font-size:0.88rem;color:var(--text-secondary);">${window.bfUI.escapeHtml(a.description)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;color:var(--text-muted);flex-wrap:wrap;gap:10px;">
            <span>Requested: ${a.requested_at}${a.client_notes ? ` &bull; Client note: "${window.bfUI.escapeHtml(a.client_notes)}"` : ''}</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-outline mark-app-btn" data-id="${a.id}" data-status="Approved">Mark Approved</button>
              <button type="button" class="btn btn-sm btn-outline mark-app-btn" data-id="${a.id}" data-status="Pending">Reopen</button>
            </div>
          </div>
        </div>`
        )
        .join('');

      listEl.querySelectorAll('.mark-app-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await window.bfData.update('approvals', btn.dataset.id, { status: btn.dataset.status });
          window.bfUI.showToast(`Approval marked ${btn.dataset.status}.`, 'success');
          render();
        });
      });
    }
    render();
  });
})();
