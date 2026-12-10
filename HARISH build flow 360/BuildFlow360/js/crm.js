/**
 * BUILDFLOW 360 — CRM, Leads & Customers Controller
 */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('crm-leads-table')) initLeadsPage();
    if (document.getElementById('customers-table')) initCustomersPage();
  });

  async function initLeadsPage() {
    const tbody = document.getElementById('crm-leads-table');
    const stageFilter = document.getElementById('lead-stage-filter');
    const addBtn = document.getElementById('add-lead-btn');
    let searchTerm = '';

    document.addEventListener('bf:search', (e) => {
      searchTerm = e.detail;
      render();
    });
    stageFilter?.addEventListener('change', render);

    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Add New Lead', `
        <form id="new-lead-modal-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Lead Name *</label><input id="nl-name" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Company</label><input id="nl-company" class="form-control" /></div>
            <div class="form-group"><label class="form-label">Email *</label><input type="email" id="nl-email" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Phone</label><input id="nl-phone" class="form-control" /></div>
            <div class="form-group"><label class="form-label">Project Type</label>
              <select id="nl-type" class="form-control">
                <option>Residential Villa</option><option>Commercial HQ</option><option>Interior Design</option><option>Turnkey Construction</option>
              </select>
            </div>
            <div class="form-group"><label class="form-label">Est. Budget (INR)</label><input type="number" id="nl-budget" class="form-control" value="25000000" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Save Lead</button>
        </form>
      `);
      document.getElementById('new-lead-modal-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('leads', {
          name: document.getElementById('nl-name').value.trim(),
          company: document.getElementById('nl-company').value.trim() || 'Private Client',
          email: document.getElementById('nl-email').value.trim(),
          phone: document.getElementById('nl-phone').value.trim() || '+91 98000 00000',
          project_type: document.getElementById('nl-type').value,
          budget_estimate: Number(document.getElementById('nl-budget').value || 0),
          source: 'Direct Entry',
          stage: 'New',
          assigned_to: 'Aarav Nair',
          created_at: new Date().toISOString().slice(0, 10)
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('New lead added to pipeline.', 'success');
        render();
      });
    });

    async function render() {
      const leads = await window.bfData.list('leads');
      const stage = stageFilter?.value || 'All';
      const filtered = leads.filter((l) => {
        const sOk = stage === 'All' || l.stage === stage;
        const qOk = !searchTerm || l.name.toLowerCase().includes(searchTerm) || (l.company || '').toLowerCase().includes(searchTerm);
        return sOk && qOk;
      });
      tbody.innerHTML = filtered
        .map(
          (l) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(l.name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(l.company)}</div></td>
          <td>${window.bfUI.escapeHtml(l.project_type)}</td>
          <td><strong>${window.bfUI.formatCurrency(l.budget_estimate)}</strong></td>
          <td>${window.bfUI.escapeHtml(l.source)}</td>
          <td>
            <select class="form-control lead-stage-select" data-id="${l.id}" style="padding:5px 8px;font-size:0.8rem;">
              ${['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'].map((st) => `<option value="${st}" ${l.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </td>
          <td>${window.bfUI.escapeHtml(l.assigned_to)}</td>
          <td><button type="button" class="btn btn-sm btn-outline convert-lead-btn" data-id="${l.id}">Convert &rarr;</button></td>
        </tr>`
        )
        .join('');

      tbody.querySelectorAll('.lead-stage-select').forEach((sel) => {
        sel.addEventListener('change', async () => {
          await window.bfData.update('leads', sel.dataset.id, { stage: sel.value });
          window.bfUI.showToast(`Lead stage updated to ${sel.value}.`, 'success');
        });
      });

      tbody.querySelectorAll('.convert-lead-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const lead = leads.find((x) => x.id === btn.dataset.id);
          if (!lead) return;
          await window.bfData.create('customers', {
            company_name: lead.company || lead.name,
            contact_name: lead.name,
            email: lead.email,
            phone: lead.phone,
            city: 'Bengaluru',
            projects_count: 1,
            total_value: lead.budget_estimate,
            status: 'Active'
          });
          await window.bfData.update('leads', lead.id, { stage: 'Won' });
          window.bfUI.showToast(`${lead.name} converted to Customer!`, 'success');
          render();
        });
      });
    }
    render();
  }

  async function initCustomersPage() {
    const tbody = document.getElementById('customers-table');
    const addBtn = document.getElementById('add-customer-btn');
    let q = '';
    document.addEventListener('bf:search', (e) => {
      q = e.detail;
      render();
    });

    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Add Customer', `
        <form id="new-cust-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Contact Name *</label><input id="nc-name" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Company / Trust</label><input id="nc-company" class="form-control" /></div>
            <div class="form-group"><label class="form-label">Email *</label><input type="email" id="nc-email" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">City</label><input id="nc-city" class="form-control" value="Mumbai" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Create Customer</button>
        </form>
      `);
      document.getElementById('new-cust-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('customers', {
          contact_name: document.getElementById('nc-name').value.trim(),
          company_name: document.getElementById('nc-company').value.trim() || 'Private Client',
          email: document.getElementById('nc-email').value.trim(),
          phone: '+91 98200 00000',
          city: document.getElementById('nc-city').value.trim(),
          projects_count: 0,
          total_value: 0,
          status: 'Active'
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Customer added.', 'success');
        render();
      });
    });

    async function render() {
      const list = (await window.bfData.list('customers')).filter(
        (c) => !q || c.contact_name.toLowerCase().includes(q) || (c.company_name || '').toLowerCase().includes(q)
      );
      tbody.innerHTML = list
        .map(
          (c) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(c.contact_name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(c.company_name)}</div></td>
          <td>${window.bfUI.escapeHtml(c.email)}<div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(c.phone)}</div></td>
          <td>${window.bfUI.escapeHtml(c.city)}</td>
          <td>${c.projects_count}</td>
          <td><strong>${window.bfUI.formatCurrency(c.total_value)}</strong></td>
          <td><span class="badge ${c.status === 'Active' ? 'badge-success' : 'badge-neutral'}">${c.status}</span></td>
        </tr>`
        )
        .join('');
    }
    render();
  }
})();
