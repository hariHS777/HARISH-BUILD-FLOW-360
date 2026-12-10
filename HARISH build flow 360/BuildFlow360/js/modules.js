/**
 * BUILDFLOW 360 — Extended Dashboard Modules Controller
 * Architecture, Interior Design, Site Management, Procurement, Suppliers,
 * Inventory, BOQ, Finance, Employees, Marketing, AI Assistant, Reports, Settings
 */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('arch-drawings-table')) initArchitecture();
    if (document.getElementById('interior-materials-grid')) initInterior();
    if (document.getElementById('site-logs-list')) initSiteManagement();
    if (document.getElementById('procurement-table')) initProcurement();
    if (document.getElementById('suppliers-table')) initSuppliers();
    if (document.getElementById('inventory-table')) initInventory();
    if (document.getElementById('boq-table')) initBOQ();
    if (document.getElementById('finance-table')) initFinance();
    if (document.getElementById('employees-table')) initEmployees();
    if (document.getElementById('marketing-campaigns')) initMarketing();
    if (document.getElementById('reports-chart-canvas')) initReports();
  });

  // 1. Architecture Studio & Drawing Revisions
  async function initArchitecture() {
    const tbody = document.getElementById('arch-drawings-table');
    const addBtn = document.getElementById('add-drawing-btn');

    addBtn?.addEventListener('click', async () => {
      const projects = await window.bfData.list('projects');
      window.bfUI.openModal('Upload Drawing Revision', `
        <form id="new-dwg-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Sheet No *</label><input id="nd-sheet" class="form-control" placeholder="A-305" required /></div>
            <div class="form-group"><label class="form-label">Revision</label><input id="nd-rev" class="form-control" value="R1" /></div>
            <div class="form-group full"><label class="form-label">Drawing Title *</label><input id="nd-title" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Project</label>
              <select id="nd-proj" class="form-control">${projects.map((p) => `<option value="${p.id}|${window.bfUI.escapeHtml(p.name)}">${window.bfUI.escapeHtml(p.name)}</option>`).join('')}</select>
            </div>
            <div class="form-group"><label class="form-label">Discipline</label>
              <select id="nd-disc" class="form-control"><option>Architecture</option><option>Structural</option><option>MEP</option><option>Interior Design</option></select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Issue Drawing</button>
        </form>
      `);
      document.getElementById('new-dwg-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const [pid, pname] = document.getElementById('nd-proj').value.split('|');
        await window.bfData.create('drawings', {
          project_id: pid,
          project_name: pname,
          sheet_no: document.getElementById('nd-sheet').value.trim(),
          title: document.getElementById('nd-title').value.trim(),
          discipline: document.getElementById('nd-disc').value,
          current_revision: document.getElementById('nd-rev').value.trim(),
          status: 'Issued for Client Review',
          updated_at: new Date().toISOString().slice(0, 10)
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Drawing sheet issued!', 'success');
        render();
      });
    });

    async function render() {
      const list = await window.bfData.list('drawings');
      tbody.innerHTML = list
        .map(
          (d) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(d.sheet_no)}</strong></td>
          <td>${window.bfUI.escapeHtml(d.title)}<div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(d.project_name)}</div></td>
          <td>${window.bfUI.escapeHtml(d.discipline)}</td>
          <td><span class="badge badge-info">${window.bfUI.escapeHtml(d.current_revision)}</span></td>
          <td><span class="badge ${d.status.includes('Approved') ? 'badge-success' : 'badge-warning'}">${window.bfUI.escapeHtml(d.status)}</span></td>
          <td><button type="button" class="btn btn-sm btn-outline bump-rev-btn" data-id="${d.id}">+ New Rev</button></td>
        </tr>`
        )
        .join('');

      tbody.querySelectorAll('.bump-rev-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const item = list.find((x) => x.id === btn.dataset.id);
          const nextNum = Number((item.current_revision || 'R1').replace(/\D/g, '')) + 1;
          await window.bfData.update('drawings', item.id, { current_revision: `R${nextNum}`, updated_at: new Date().toISOString().slice(0, 10) });
          window.bfUI.showToast(`${item.sheet_no} bumped to R${nextNum}.`, 'success');
          render();
        });
      });
    }
    render();
  }

  // 2. Interior Design Studio
  async function initInterior() {
    const grid = document.getElementById('interior-materials-grid');
    const addBtn = document.getElementById('add-material-btn');

    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Add Material Specification', `
        <form id="new-mat-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Room / Zone *</label><input id="nm-room" class="form-control" required placeholder="Master Bedroom" /></div>
            <div class="form-group"><label class="form-label">Material Name *</label><input id="nm-item" class="form-control" required placeholder="Fluted Oak Paneling" /></div>
            <div class="form-group"><label class="form-label">Finish</label><input id="nm-finish" class="form-control" value="Matte Natural Oil" /></div>
            <div class="form-group"><label class="form-label">Swatch Color</label><input type="color" id="nm-color" class="form-control" value="#8B6F4E" style="height:42px;" /></div>
            <div class="form-group"><label class="form-label">Supplier</label><input id="nm-sup" class="form-control" value="TimberCraft Studio" /></div>
            <div class="form-group"><label class="form-label">Rate / sq.ft (INR)</label><input type="number" id="nm-cost" class="form-control" value="550" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Add to Moodboard</button>
        </form>
      `);
      document.getElementById('new-mat-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('materials', {
          project_id: 'p1',
          room: document.getElementById('nm-room').value.trim(),
          item_name: document.getElementById('nm-item').value.trim(),
          finish: document.getElementById('nm-finish').value.trim(),
          color_hex: document.getElementById('nm-color').value,
          supplier_name: document.getElementById('nm-sup').value.trim(),
          unit_cost: Number(document.getElementById('nm-cost').value || 0),
          status: 'Pending'
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Material added to interior board.', 'success');
        render();
      });
    });

    async function render() {
      const mats = await window.bfData.list('materials');
      grid.innerHTML = mats
        .map(
          (m) => `
        <div class="panel" style="padding:18px;">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px;">
            <div style="width:48px;height:48px;border-radius:10px;background:${m.color_hex};border:1px solid rgba(0,0,0,0.12);flex-shrink:0;"></div>
            <div>
              <span style="font-size:0.75rem;color:var(--text-muted);text-transform:uppercase;font-weight:700;">${window.bfUI.escapeHtml(m.room)}</span>
              <h4 style="font-size:1rem;">${window.bfUI.escapeHtml(m.item_name)}</h4>
            </div>
          </div>
          <p style="font-size:0.84rem;color:var(--text-secondary);">Finish: ${window.bfUI.escapeHtml(m.finish)} &bull; ${window.bfUI.escapeHtml(m.supplier_name)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
            <strong>₹${m.unit_cost}/sq.ft</strong>
            <span class="badge ${m.status === 'Approved' ? 'badge-success' : m.status === 'Ordered' ? 'badge-info' : 'badge-warning'}">${m.status}</span>
          </div>
        </div>`
        )
        .join('');
    }
    render();
  }

  // 3. Site Management
  async function initSiteManagement() {
    const listEl = document.getElementById('site-logs-list');
    const addBtn = document.getElementById('add-site-log-btn');

    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Record Daily Site Log', `
        <form id="new-site-log">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project</label><input id="sl-proj" class="form-control" value="The Skyline Residence" /></div>
            <div class="form-group"><label class="form-label">Crew On Site</label><input type="number" id="sl-crew" class="form-control" value="38" /></div>
            <div class="form-group"><label class="form-label">Weather</label><input id="sl-weather" class="form-control" value="27°C Clear" /></div>
            <div class="form-group"><label class="form-label">Safety Status</label><select id="sl-safe" class="form-control"><option>Zero Incidents</option><option>PPE Verified</option><option>Inspection Needed</option></select></div>
            <div class="form-group full"><label class="form-label">Work Summary *</label><textarea id="sl-sum" class="form-control" rows="3" required></textarea></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Submit Site Log</button>
        </form>
      `);
      document.getElementById('new-site-log').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('siteLogs', {
          project_name: document.getElementById('sl-proj').value.trim(),
          log_date: new Date().toISOString().slice(0, 10),
          weather: document.getElementById('sl-weather').value.trim(),
          crew_count: Number(document.getElementById('sl-crew').value || 0),
          safety_status: document.getElementById('sl-safe').value,
          summary: document.getElementById('sl-sum').value.trim()
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Daily site log recorded.', 'success');
        render();
      });
    });

    async function render() {
      const logs = await window.bfData.list('siteLogs');
      listEl.innerHTML = logs
        .map(
          (l) => `
        <div class="panel" style="padding:20px;margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:8px;">
            <strong>${window.bfUI.escapeHtml(l.project_name)} &bull; ${l.log_date}</strong>
            <div style="display:flex;gap:8px;">
              <span class="badge badge-info">${l.crew_count} Crew</span>
              <span class="badge badge-neutral">${window.bfUI.escapeHtml(l.weather)}</span>
              <span class="badge badge-success">${window.bfUI.escapeHtml(l.safety_status)}</span>
            </div>
          </div>
          <p style="font-size:0.9rem;color:var(--text-secondary);">${window.bfUI.escapeHtml(l.summary)}</p>
        </div>`
        )
        .join('');
    }
    render();
  }

  // 4. Procurement
  async function initProcurement() {
    const tbody = document.getElementById('procurement-table');
    const addBtn = document.getElementById('add-po-btn');
    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Create Purchase Order', `
        <form id="new-po-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project</label><input id="po-proj" class="form-control" value="The Skyline Residence" /></div>
            <div class="form-group"><label class="form-label">Supplier</label><input id="po-sup" class="form-control" value="Italia Stone Guild" /></div>
            <div class="form-group full"><label class="form-label">Item Summary *</label><input id="po-item" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Total Amount (INR)</label><input type="number" id="po-amt" class="form-control" value="450000" /></div>
            <div class="form-group"><label class="form-label">Expected Date</label><input type="date" id="po-date" class="form-control" value="2026-12-22" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Issue PO</button>
        </form>
      `);
      document.getElementById('new-po-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('procurement', {
          po_number: `PO-2026-${Math.floor(110 + Math.random() * 80)}`,
          project_name: document.getElementById('po-proj').value.trim(),
          supplier_name: document.getElementById('po-sup').value.trim(),
          item_summary: document.getElementById('po-item').value.trim(),
          total_amount: Number(document.getElementById('po-amt').value || 0),
          status: 'Ordered',
          expected_date: document.getElementById('po-date').value
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Purchase order issued.', 'success');
        render();
      });
    });

    async function render() {
      const list = await window.bfData.list('procurement');
      tbody.innerHTML = list
        .map(
          (po) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(po.po_number)}</strong></td>
          <td>${window.bfUI.escapeHtml(po.project_name)}</td>
          <td>${window.bfUI.escapeHtml(po.supplier_name)}</td>
          <td>${window.bfUI.escapeHtml(po.item_summary)}</td>
          <td><strong>${window.bfUI.formatCurrency(po.total_amount)}</strong></td>
          <td>${po.expected_date}</td>
          <td><span class="badge ${po.status === 'Delivered' ? 'badge-success' : po.status === 'In Transit' ? 'badge-info' : 'badge-warning'}">${po.status}</span></td>
        </tr>`
        )
        .join('');
    }
    render();
  }

  // 5. Suppliers
  async function initSuppliers() {
    const tbody = document.getElementById('suppliers-table');
    const addBtn = document.getElementById('add-supplier-btn');
    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Add Vetted Supplier', `
        <form id="new-sup-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Vendor Name *</label><input id="ns-name" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Category</label><input id="ns-cat" class="form-control" value="MEP & Lighting" /></div>
            <div class="form-group"><label class="form-label">Contact Person</label><input id="ns-person" class="form-control" /></div>
            <div class="form-group"><label class="form-label">City</label><input id="ns-city" class="form-control" value="Bengaluru" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Save Supplier</button>
        </form>
      `);
      document.getElementById('new-sup-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('suppliers', {
          name: document.getElementById('ns-name').value.trim(),
          category: document.getElementById('ns-cat').value.trim(),
          contact_person: document.getElementById('ns-person').value.trim() || 'Sales Desk',
          phone: '+91 98000 12345',
          email: 'orders@vendor.in',
          city: document.getElementById('ns-city').value.trim(),
          rating: 4.8
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Supplier added.', 'success');
        render();
      });
    });

    async function render() {
      const list = await window.bfData.list('suppliers');
      tbody.innerHTML = list
        .map(
          (s) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(s.name)}</strong></td>
          <td>${window.bfUI.escapeHtml(s.category)}</td>
          <td>${window.bfUI.escapeHtml(s.contact_person)}<div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(s.phone)}</div></td>
          <td>${window.bfUI.escapeHtml(s.city)}</td>
          <td><span class="badge badge-gold">&#9733; ${s.rating}</span></td>
        </tr>`
        )
        .join('');
    }
    render();
  }

  // 6. Inventory
  async function initInventory() {
    const tbody = document.getElementById('inventory-table');
    async function render() {
      const items = await window.bfData.list('inventory');
      tbody.innerHTML = items
        .map((i) => {
          const low = i.quantity <= i.reorder_level;
          return `
          <tr>
            <td><code>${window.bfUI.escapeHtml(i.sku)}</code></td>
            <td><strong>${window.bfUI.escapeHtml(i.name)}</strong><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(i.warehouse)}</div></td>
            <td>${window.bfUI.escapeHtml(i.category)}</td>
            <td><strong>${i.quantity}</strong> ${window.bfUI.escapeHtml(i.unit)}</td>
            <td>₹${Number(i.unit_cost).toLocaleString('en-IN')}</td>
            <td><span class="badge ${low ? 'badge-danger' : 'badge-success'}">${low ? 'Low Stock' : 'Healthy'}</span></td>
            <td>
              <button type="button" class="btn btn-sm btn-outline stock-adj-btn" data-id="${i.id}" data-delta="50">+50</button>
              <button type="button" class="btn btn-sm btn-outline stock-adj-btn" data-id="${i.id}" data-delta="-25">-25</button>
            </td>
          </tr>`;
        })
        .join('');

      tbody.querySelectorAll('.stock-adj-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const item = items.find((x) => x.id === btn.dataset.id);
          const next = Math.max(0, Number(item.quantity) + Number(btn.dataset.delta));
          await window.bfData.update('inventory', item.id, { quantity: next });
          window.bfUI.showToast(`Updated ${item.sku} stock to ${next} ${item.unit}.`, 'info');
          render();
        });
      });
    }
    render();
  }

  // 7. BOQ & Estimation
  async function initBOQ() {
    const tbody = document.getElementById('boq-table');
    const totalEl = document.getElementById('boq-grand-total');
    const addBtn = document.getElementById('add-boq-btn');

    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Add BOQ Line Item', `
        <form id="new-boq-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Section</label><input id="nb-sec" class="form-control" value="Finishing & Millwork" /></div>
            <div class="form-group"><label class="form-label">Unit</label><input id="nb-unit" class="form-control" value="Sq.ft" /></div>
            <div class="form-group full"><label class="form-label">Description *</label><input id="nb-desc" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Quantity</label><input type="number" id="nb-qty" class="form-control" value="100" /></div>
            <div class="form-group"><label class="form-label">Rate (INR)</label><input type="number" id="nb-rate" class="form-control" value="950" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Add BOQ Item</button>
        </form>
      `);
      document.getElementById('new-boq-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('boq', {
          project_name: 'The Skyline Residence',
          section: document.getElementById('nb-sec').value.trim(),
          description: document.getElementById('nb-desc').value.trim(),
          unit: document.getElementById('nb-unit').value.trim(),
          quantity: Number(document.getElementById('nb-qty').value || 1),
          rate: Number(document.getElementById('nb-rate').value || 0)
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('BOQ item added.', 'success');
        render();
      });
    });

    async function render() {
      const items = await window.bfData.list('boq');
      let sum = 0;
      tbody.innerHTML = items
        .map((b) => {
          const amt = Number(b.quantity) * Number(b.rate);
          sum += amt;
          return `
          <tr>
            <td><strong>${window.bfUI.escapeHtml(b.section)}</strong></td>
            <td>${window.bfUI.escapeHtml(b.description)}</td>
            <td>${b.quantity} ${window.bfUI.escapeHtml(b.unit)}</td>
            <td>₹${Number(b.rate).toLocaleString('en-IN')}</td>
            <td><strong>${window.bfUI.formatCurrency(amt)}</strong></td>
          </tr>`;
        })
        .join('');
      if (totalEl) totalEl.textContent = window.bfUI.formatCurrency(sum);
    }
    render();
  }

  // 8. Finance
  async function initFinance() {
    const tbody = document.getElementById('finance-table');
    const addBtn = document.getElementById('add-fin-btn');
    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Record Invoice / Expense', `
        <form id="new-fin-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Type</label><select id="nf-type" class="form-control"><option>Revenue</option><option>Expense</option><option>Invoice</option></select></div>
            <div class="form-group"><label class="form-label">Amount (INR)</label><input type="number" id="nf-amt" class="form-control" value="500000" /></div>
            <div class="form-group full"><label class="form-label">Counterparty *</label><input id="nf-cp" class="form-control" required /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Save Record</button>
        </form>
      `);
      document.getElementById('new-fin-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('finance', {
          record_type: document.getElementById('nf-type').value,
          reference_no: `FIN-${Math.floor(400 + Math.random() * 500)}`,
          counterparty: document.getElementById('nf-cp').value.trim(),
          amount: Number(document.getElementById('nf-amt').value || 0),
          status: 'Pending',
          record_date: new Date().toISOString().slice(0, 10)
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Financial entry saved.', 'success');
        render();
      });
    });

    async function render() {
      const list = await window.bfData.list('finance');
      const rev = list.filter((f) => f.record_type === 'Revenue').reduce((s, f) => s + Number(f.amount), 0);
      const exp = list.filter((f) => f.record_type === 'Expense').reduce((s, f) => s + Number(f.amount), 0);
      const revEl = document.getElementById('fin-rev');
      const expEl = document.getElementById('fin-exp');
      const netEl = document.getElementById('fin-net');
      if (revEl) revEl.textContent = window.bfUI.formatCurrency(rev);
      if (expEl) expEl.textContent = window.bfUI.formatCurrency(exp);
      if (netEl) netEl.textContent = window.bfUI.formatCurrency(rev - exp);

      tbody.innerHTML = list
        .map(
          (f) => `
        <tr>
          <td><strong>${window.bfUI.escapeHtml(f.reference_no)}</strong></td>
          <td><span class="badge ${f.record_type === 'Revenue' ? 'badge-success' : f.record_type === 'Expense' ? 'badge-danger' : 'badge-info'}">${f.record_type}</span></td>
          <td>${window.bfUI.escapeHtml(f.counterparty)}</td>
          <td>${f.record_date}</td>
          <td><strong>${window.bfUI.formatCurrency(f.amount)}</strong></td>
          <td><span class="badge ${f.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${f.status}</span></td>
        </tr>`
        )
        .join('');
    }
    render();
  }

  // 9. Employees & Enterprise Security Governance
  async function initEmployees() {
    const tbody = document.getElementById('employees-table');
    const provBtn = document.getElementById('btn-provision-employee');
    const auditPanel = document.getElementById('security-audit-panel');
    const auditTbody = document.getElementById('sec-audit-table');

    async function renderEmployees() {
      let list = [];
      try {
        const res = await fetch('/api/business/employees');
        if (res.ok) {
          const data = await res.json();
          list = data.employees || [];
        }
      } catch (_) {}

      tbody.innerHTML = list.length
        ? list
            .map(
              (e) => `
          <tr>
            <td><strong>${window.bfUI.escapeHtml(e.fullName)}</strong> <code style="font-size:0.75rem;">${window.bfUI.escapeHtml(e.employeeId)}</code><div style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(e.email)}</div></td>
            <td><span class="badge badge-info">${window.bfUI.escapeHtml(e.role)}</span><div style="font-size:0.75rem;color:var(--text-muted);">${window.bfUI.escapeHtml(e.designation)}</div></td>
            <td>${window.bfUI.escapeHtml(e.department)}</td>
            <td><span class="badge ${e.mfaRequired ? 'badge-gold' : 'badge-neutral'}">${e.mfaRequired ? 'MFA Enforced' : 'Standard'}</span></td>
            <td><span class="badge badge-success">${window.bfUI.escapeHtml(e.status)}</span></td>
          </tr>`
            )
            .join('')
        : '<tr><td colspan="5" style="color:var(--text-muted);">No personnel records accessible for your current role.</td></tr>';
    }

    async function renderAuditLogs() {
      try {
        const res = await fetch('/api/business/audit-logs');
        if (res.ok && auditPanel && auditTbody) {
          const data = await res.json();
          auditPanel.style.display = 'block';
          auditTbody.innerHTML = (data.logs || [])
            .slice(0, 25)
            .map(
              (l) => `
            <tr>
              <td style="font-size:0.78rem;">${window.bfUI.escapeHtml(l.timestamp.replace('T', ' ').slice(0, 19))}</td>
              <td><strong>${window.bfUI.escapeHtml(l.actorName)}</strong></td>
              <td><code>${window.bfUI.escapeHtml(l.action)}</code></td>
              <td><span class="badge ${l.severity === 'HIGH' ? 'badge-danger' : l.severity === 'WARN' ? 'badge-warning' : 'badge-info'}">${l.severity}</span></td>
              <td style="font-size:0.82rem;">${window.bfUI.escapeHtml(l.details)}</td>
            </tr>`
            )
            .join('');
        }
      } catch (_) {}
    }

    await renderEmployees();
    await renderAuditLogs();

    provBtn?.addEventListener('click', () => {
      const sess = window.bfAuthSession || {};
      if (!(sess.permissions || []).includes('employees.manage')) {
        window.bfUI.showToast('Access Denied – Only Founder or Super Admin can provision Business OS accounts.', 'error');
        return;
      }
      window.bfUI.openModal('Provision Authorized Business OS Account', `
        <form id="prov-emp-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Company ID</label><input id="pe-comp" class="form-control" value="${window.bfUI.escapeHtml(sess.companyId || 'BF-IND-001')}" readonly /></div>
            <div class="form-group"><label class="form-label">Employee ID *</label><input id="pe-empid" class="form-control" placeholder="EMP-009" required /></div>
            <div class="form-group"><label class="form-label">Full Name *</label><input id="pe-name" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Official Email *</label><input type="email" id="pe-email" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Mobile Number *</label><input id="pe-mobile" class="form-control" placeholder="+91 98450 00000" required /></div>
            <div class="form-group"><label class="form-label">Department *</label><input id="pe-dept" class="form-control" value="Construction & Delivery" required /></div>
            <div class="form-group"><label class="form-label">Designation *</label><input id="pe-desig" class="form-control" value="Site Engineer" required /></div>
            <div class="form-group"><label class="form-label">Assigned Role *</label>
              <select id="pe-role" class="form-control">
                <option>Employee</option><option>Site Engineer</option><option>Project Manager</option><option>Accountant</option><option>Finance Manager</option><option>HR Manager</option><option>Super Admin</option>
              </select>
            </div>
            <div class="form-group"><label class="form-label">Account Status</label><select id="pe-status" class="form-control"><option>ACTIVE</option><option>SUSPENDED</option></select></div>
            <div class="form-group"><label class="form-label">Initial Password (min 8 chars) *</label><input type="password" id="pe-pass" class="form-control" required /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Provision Account</button>
        </form>
      `);
      document.getElementById('prov-emp-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await fetch('/api/business/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': sess.csrfToken || '' },
          body: JSON.stringify({
            companyId: document.getElementById('pe-comp').value,
            employeeId: document.getElementById('pe-empid').value.trim(),
            fullName: document.getElementById('pe-name').value.trim(),
            email: document.getElementById('pe-email').value.trim(),
            mobile: document.getElementById('pe-mobile').value.trim(),
            department: document.getElementById('pe-dept').value.trim(),
            designation: document.getElementById('pe-desig').value.trim(),
            role: document.getElementById('pe-role').value,
            status: document.getElementById('pe-status').value,
            password: document.getElementById('pe-pass').value
          })
        });
        const data = await res.json();
        if (!res.ok) {
          window.bfUI.showToast(data.error || 'Failed to provision user.', 'error');
          return;
        }
        window.bfUI.closeModal();
        window.bfUI.showToast('Authorized Business OS user provisioned!', 'success');
        await renderEmployees();
        await renderAuditLogs();
      });
    });
  }

  // 10. Marketing
  function initMarketing() {
    const el = document.getElementById('marketing-campaigns');
    const campaigns = [
      { name: 'Luxury Villas South India 2026', channel: 'Google Search & Display', leads: 54, cpl: '₹2,150', roi: '4.8x', status: 'Active' },
      { name: 'BKC Corporate Turnkey Showcase', channel: 'LinkedIn Executive ABM', leads: 28, cpl: '₹4,400', roi: '6.2x', status: 'Active' },
      { name: 'Architectural Digest Material Series', channel: 'Instagram Reels', leads: 46, cpl: '₹1,420', roi: '3.9x', status: 'Active' }
    ];
    el.innerHTML = campaigns
      .map(
        (c) => `
      <div class="panel" style="padding:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="badge badge-info">${c.channel}</span>
          <span class="badge badge-success">${c.status}</span>
        </div>
        <h3 style="font-size:1.05rem;margin-bottom:12px;">${c.name}</h3>
        <div style="display:flex;justify-content:space-between;font-size:0.86rem;color:var(--text-secondary);">
          <span>Leads: <strong>${c.leads}</strong></span>
          <span>CPL: <strong>${c.cpl}</strong></span>
          <span>Pipeline ROI: <strong style="color:var(--success);">${c.roi}</strong></span>
        </div>
      </div>`
      )
      .join('');
  }

  // 12. Reports
  function initReports() {
    function draw() {
      window.bfCharts.drawBarChart('reports-chart-canvas', {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        datasets: [
          { label: 'Billed Revenue', color: '#2563EB', data: [410, 520, 610, 745] },
          { label: 'Project Costs', color: '#102A50', data: [275, 340, 395, 460] }
        ]
      });
    }
    draw();
    window.addEventListener('resize', draw);

    document.getElementById('export-csv-btn')?.addEventListener('click', async () => {
      const projects = await window.bfData.list('projects');
      const csv = ['Code,Name,Category,Budget,Spent,Progress%,Status']
        .concat(projects.map((p) => `${p.code},"${p.name}",${p.category},${p.budget},${p.spent},${p.progress_pct},${p.status}`))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'buildflow360-projects-report.csv';
      a.click();
      URL.revokeObjectURL(url);
      window.bfUI.showToast('CSV report exported.', 'success');
    });
  }
})();
