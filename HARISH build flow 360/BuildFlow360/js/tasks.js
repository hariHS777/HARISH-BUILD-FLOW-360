/**
 * BUILDFLOW 360 — Task Management (Kanban + Status Switcher)
 */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const board = document.getElementById('tasks-kanban-board');
    if (!board) return;

    const addBtn = document.getElementById('create-task-btn');
    const cols = ['To Do', 'In Progress', 'Review', 'Done'];
    let searchTerm = '';

    document.addEventListener('bf:search', (e) => {
      searchTerm = e.detail;
      render();
    });

    addBtn?.addEventListener('click', async () => {
      const projects = await window.bfData.list('projects');
      window.bfUI.openModal('Create Task', `
        <form id="new-task-form">
          <div class="form-group"><label class="form-label">Task Title *</label><input id="nt-title" class="form-control" required /></div>
          <div class="form-grid">
            <div class="form-group"><label class="form-label">Project</label>
              <select id="nt-proj" class="form-control">${projects.map((p) => `<option value="${window.bfUI.escapeHtml(p.name)}">${window.bfUI.escapeHtml(p.name)}</option>`).join('')}</select>
            </div>
            <div class="form-group"><label class="form-label">Assignee</label><input id="nt-assignee" class="form-control" value="Meera Kapoor" /></div>
            <div class="form-group"><label class="form-label">Priority</label>
              <select id="nt-prio" class="form-control"><option>Medium</option><option>High</option><option>Urgent</option><option>Low</option></select>
            </div>
            <div class="form-group"><label class="form-label">Due Date</label><input type="date" id="nt-due" class="form-control" value="2026-12-18" /></div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Add Task</button>
        </form>
      `);
      document.getElementById('new-task-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        await window.bfData.create('tasks', {
          title: document.getElementById('nt-title').value.trim(),
          project_name: document.getElementById('nt-proj').value,
          assignee_name: document.getElementById('nt-assignee').value.trim(),
          priority: document.getElementById('nt-prio').value,
          status: 'To Do',
          due_date: document.getElementById('nt-due').value
        });
        window.bfUI.closeModal();
        window.bfUI.showToast('Task added to board.', 'success');
        render();
      });
    });

    async function render() {
      const tasks = (await window.bfData.list('tasks')).filter(
        (t) => !searchTerm || t.title.toLowerCase().includes(searchTerm) || (t.project_name || '').toLowerCase().includes(searchTerm)
      );

      board.innerHTML = cols
        .map((col) => {
          const colTasks = tasks.filter((t) => t.status === col);
          return `
          <div class="kanban-col">
            <div class="kanban-col-head">
              <span>${col}</span>
              <span class="badge badge-neutral">${colTasks.length}</span>
            </div>
            ${colTasks
              .map(
                (t) => `
              <div class="kanban-card">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span class="badge ${t.priority === 'Urgent' ? 'badge-danger' : t.priority === 'High' ? 'badge-warning' : 'badge-info'}">${t.priority}</span>
                  <span style="font-size:0.74rem;color:var(--text-muted);">${t.due_date}</span>
                </div>
                <strong style="font-size:0.9rem;display:block;margin-bottom:4px;">${window.bfUI.escapeHtml(t.title)}</strong>
                <p style="font-size:0.78rem;color:var(--text-muted);margin-bottom:10px;">${window.bfUI.escapeHtml(t.project_name)} &bull; ${window.bfUI.escapeHtml(t.assignee_name)}</p>
                <select class="form-control task-status-sel" data-id="${t.id}" style="padding:5px 8px;font-size:0.78rem;">
                  ${cols.map((c) => `<option value="${c}" ${t.status === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
              </div>`
              )
              .join('')}
          </div>`;
        })
        .join('');

      board.querySelectorAll('.task-status-sel').forEach((sel) => {
        sel.addEventListener('change', async () => {
          await window.bfData.update('tasks', sel.dataset.id, { status: sel.value });
          window.bfUI.showToast(`Task moved to ${sel.value}.`, 'success');
          render();
        });
      });
    }
    render();
  });
})();
