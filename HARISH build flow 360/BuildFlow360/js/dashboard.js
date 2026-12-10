/**
 * BUILDFLOW 360 — Business Dashboard Overview Controller
 */
(function () {
  document.addEventListener('DOMContentLoaded', async () => {
    if (!document.getElementById('dash-overview-root')) return;

    const [leads, projects, approvals, tasks, finance] = await Promise.all([
      window.bfData.list('leads'),
      window.bfData.list('projects'),
      window.bfData.list('approvals'),
      window.bfData.list('tasks'),
      window.bfData.list('finance')
    ]);

    // Check server RBAC for Founder / Company-wide Financial Intelligence
    let canCompanyFinance = false;
    let founderIntel = null;
    try {
      const ovRes = await fetch('/api/business/overview');
      if (ovRes.ok) {
        const ov = await ovRes.json();
        canCompanyFinance = Boolean(ov.canCompanyFinance);
        founderIntel = ov.founderIntelligence || null;
      }
    } catch (_) {}

    const activeProjects = projects.filter((p) => p.status !== 'Completed');
    const completedProjects = projects.filter((p) => p.status === 'Completed');
    const pendingApprovals = approvals.filter((a) => a.status === 'Pending');
    const revenue = founderIntel ? founderIntel.totalProjectRevenueCollected : finance.filter((f) => f.record_type === 'Revenue').reduce((s, f) => s + Number(f.amount), 0);
    const expenses = founderIntel ? founderIntel.companyExpenses : finance.filter((f) => f.record_type === 'Expense').reduce((s, f) => s + Number(f.amount), 0);

    document.getElementById('kpi-leads').textContent = leads.length;
    document.getElementById('kpi-active-projects').textContent = activeProjects.length;
    document.getElementById('kpi-completed-projects').textContent = completedProjects.length;
    document.getElementById('kpi-pending-approvals').textContent = pendingApprovals.length;

    const revCard = document.getElementById('kpi-revenue')?.closest('.kpi-card');
    const expCard = document.getElementById('kpi-expenses')?.closest('.kpi-card');
    if (canCompanyFinance) {
      document.getElementById('kpi-revenue').textContent = window.bfUI.formatCurrency(revenue);
      document.getElementById('kpi-expenses').textContent = window.bfUI.formatCurrency(expenses);
    } else {
      if (revCard) revCard.style.display = 'none';
      if (expCard) expCard.style.display = 'none';
    }

    // Revenue vs Expense Bar Chart (in Lakhs)
    function renderCharts() {
      window.bfCharts.drawBarChart('revenue-expense-chart', {
        labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
        datasets: [
          { label: 'Revenue', color: '#2563EB', data: [140, 185, 165, 220, 260, Math.round(revenue / 100000)] },
          { label: 'Expenses', color: '#D6AC67', data: [85, 102, 95, 128, 145, Math.round(expenses / 100000)] }
        ]
      });

      window.bfCharts.drawDonutChart('project-phase-donut', [
        { label: 'Design Phase', value: projects.filter((p) => p.status === 'Design Phase').length, color: '#22D3EE' },
        { label: 'In Construction', value: projects.filter((p) => p.status === 'Construction in Progress').length, color: '#2563EB' },
        { label: 'Finishing', value: projects.filter((p) => p.status === 'Finishing & Handover').length, color: '#D6AC67' },
        { label: 'Completed', value: completedProjects.length, color: '#10B981' }
      ]);
    }
    renderCharts();
    window.addEventListener('resize', renderCharts);

    // Project Progress list
    document.getElementById('overview-project-progress').innerHTML = projects
      .slice(0, 4)
      .map(
        (p) => `
      <div style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;font-size:0.86rem;font-weight:600;margin-bottom:6px;">
          <span>${window.bfUI.escapeHtml(p.name)}</span>
          <span style="color:var(--electric-blue);">${p.progress_pct}%</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${p.progress_pct}%"></div></div>
        <span style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(p.phase)} &bull; Target ${p.target_end_date}</span>
      </div>`
      )
      .join('');

    // Recent Leads
    document.getElementById('overview-recent-leads').innerHTML = leads
      .slice(0, 4)
      .map(
        (l) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--border);">
        <div style="display:flex;align-items:center;gap:11px;">
          <span class="avatar-circle" style="width:36px;height:36px;font-size:0.76rem;">${l.name.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span>
          <div>
            <strong style="font-size:0.88rem;display:block;">${window.bfUI.escapeHtml(l.name)}</strong>
            <span style="font-size:0.76rem;color:var(--text-muted);">${window.bfUI.escapeHtml(l.project_type)} &bull; ${window.bfUI.formatCurrency(l.budget_estimate)}</span>
          </div>
        </div>
        <span class="badge ${l.stage === 'New' ? 'badge-info' : l.stage === 'Won' ? 'badge-success' : 'badge-gold'}">${l.stage}</span>
      </div>`
      )
      .join('');

    // Upcoming Tasks
    document.getElementById('overview-upcoming-tasks').innerHTML = tasks
      .filter((t) => t.status !== 'Done')
      .slice(0, 4)
      .map(
        (t) => `
      <div class="timeline-item">
        <span class="timeline-dot ${t.priority === 'Urgent' ? 'gold' : ''}"></span>
        <div style="flex:1;">
          <strong style="font-size:0.86rem;display:block;">${window.bfUI.escapeHtml(t.title)}</strong>
          <span style="font-size:0.77rem;color:var(--text-muted);">${window.bfUI.escapeHtml(t.project_name)} &bull; Due ${t.due_date} &bull; ${window.bfUI.escapeHtml(t.assignee_name)}</span>
        </div>
        <span class="badge ${t.priority === 'Urgent' ? 'badge-danger' : 'badge-neutral'}">${t.priority}</span>
      </div>`
      )
      .join('');

    // Recent Activities
    document.getElementById('overview-activities').innerHTML = window.bfData.store.notifications
      .map(
        (n) => `
      <div class="timeline-item">
        <span class="timeline-dot green"></span>
        <div>
          <strong style="font-size:0.86rem;display:block;">${window.bfUI.escapeHtml(n.title)}</strong>
          <span style="font-size:0.79rem;color:var(--text-secondary);">${window.bfUI.escapeHtml(n.body)}</span>
          <div style="font-size:0.73rem;color:var(--text-muted);margin-top:2px;">${n.time}</div>
        </div>
      </div>`
      )
      .join('');
  });
})();
