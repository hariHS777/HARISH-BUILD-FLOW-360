/**
 * BUILDFLOW 360 — Project Management Controller
 */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('dash-projects-grid');
    if (!grid) return;

    const addBtn = document.getElementById('create-project-btn');
    const filterEl = document.getElementById('project-cat-filter');
    let searchTerm = '';

    document.addEventListener('bf:search', (e) => {
      searchTerm = e.detail;
      render();
    });
    filterEl?.addEventListener('change', render);

    addBtn?.addEventListener('click', () => {
      window.bfUI.openModal('Create New Project', `
        <form id="new-project-form">
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project Name *</label><input id="np-name" class="form-control" required placeholder="e.g. Emerald Courtyard Villa" /></div>
            <div class="form-group"><label class="form-label">Client Name *</label><input id="np-client" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Category</label>
              <select id="np-cat" class="form-control"><option>Residential</option><option>Commercial</option><option>Interior Design</option></select>
            </div>
            <div class="form-group"><label class="form-label">Location</label><input id="np-loc" class="form-control" value="Bengaluru" /></div>
            <div class="form-group"><label class="form-label">Area (sq.ft)</label><input type="number" id="np-area" class="form-control" value="4000" /></div>
            <div class="form-group"><label class="form-label">Budget (INR)</label><input type="number" id="np-budget" class="form-control" value="45000000" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Launch Project</button>
        </form>
      `);
      document.getElementById('new-project-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('projects', {
          code: `BF-2026-${Math.floor(10 + Math.random() * 89)}`,
          name: document.getElementById('np-name').value.trim(),
          client: document.getElementById('np-client').value.trim(),
          category: document.getElementById('np-cat').value,
          location: document.getElementById('np-loc').value.trim(),
          area_sqft: Number(document.getElementById('np-area').value || 0),
          budget: Number(document.getElementById('np-budget').value || 0),
          spent: 0,
          progress_pct: 5,
          status: 'Design Phase',
          phase: 'Concept & BIM Kickoff',
          target_end_date: '2027-08-30',
          cover_image: '../assets/images/hero-villa.jpg'
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Project created and synced!', 'success');
        render();
      });
    });

    async function render() {
      const cat = filterEl?.value || 'All';
      const projects = (await window.bfData.list('projects')).filter((p) => {
        const cOk = cat === 'All' || p.category === cat;
        const qOk = !searchTerm || p.name.toLowerCase().includes(searchTerm) || p.client.toLowerCase().includes(searchTerm);
        return cOk && qOk;
      });

      grid.innerHTML = projects
        .map((p) => {
          const imgSrc = p.cover_image.startsWith('..') ? p.cover_image : `../${p.cover_image}`;
          return `
          <div class="project-card">
            <div class="project-thumb" style="height:185px;">
              <img src="${imgSrc}" alt="${window.bfUI.escapeHtml(p.name)}" />
              <span class="project-tag">${window.bfUI.escapeHtml(p.code)} &bull; ${window.bfUI.escapeHtml(p.category)}</span>
            </div>
            <div class="project-body">
              <h3 class="project-title">${window.bfUI.escapeHtml(p.name)}</h3>
              <p class="project-meta">${window.bfUI.escapeHtml(p.client)} &bull; ${window.bfUI.escapeHtml(p.location)}</p>
              <div style="display:flex;justify-content:space-between;font-size:0.82rem;margin-bottom:6px;">
                <span>Budget: <strong>${window.bfUI.formatCurrency(p.budget)}</strong></span>
                <strong>${p.progress_pct}%</strong>
              </div>
              <div class="progress-track" style="margin-bottom:12px;"><div class="progress-fill" style="width:${p.progress_pct}%"></div></div>
              <div class="project-footer">
                <span class="badge ${p.progress_pct === 100 ? 'badge-success' : 'badge-info'}">${window.bfUI.escapeHtml(p.status)}</span>
                <button type="button" class="btn btn-sm btn-outline update-prog-btn" data-id="${p.id}">Update %</button>
              </div>
            </div>
          </div>`;
        })
        .join('');

      grid.querySelectorAll('.update-prog-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const proj = projects.find((x) => x.id === btn.dataset.id);
          if (!proj) return;
          window.bfUI.openModal(`Update Progress — ${proj.name}`, `
            <form id="prog-update-form">
              <div class="form-group">
                <label class="form-label">Completion %: <strong id="pu-val">${proj.progress_pct}%</strong></label>
                <input type="range" id="pu-range" min="0" max="100" value="${proj.progress_pct}" style="width:100%;" />
              </div>
              <div class="form-group">
                <label class="form-label">Current Phase</label>
                <input id="pu-phase" class="form-control" value="${window.bfUI.escapeHtml(proj.phase)}" />
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%;">Save Progress</button>
            </form>
          `);
          const range = document.getElementById('pu-range');
          range.addEventListener('input', () => (document.getElementById('pu-val').textContent = `${range.value}%`));
          document.getElementById('prog-update-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const pct = Number(range.value);
            await window.bfData.update('projects', proj.id, {
              progress_pct: pct,
              phase: document.getElementById('pu-phase').value.trim(),
              status: pct === 100 ? 'Completed' : pct >= 85 ? 'Finishing & Handover' : 'Construction in Progress'
            });
            window.bfUI.closeModal();
            window.bfUI.showToast('Project progress updated.', 'success');
            render();
          });
        });
      });
    }
    render();
  });
})();
