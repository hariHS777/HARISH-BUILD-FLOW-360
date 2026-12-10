/**
 * BUILDFLOW 360 — Core UI Utilities, Modals, Toasts, Animations & Comparisons
 */
(function () {
  function formatCurrency(amount) {
    const num = Number(amount || 0);
    const mode = window.bfData?.getSettings?.()?.currencyMode || 'inr_compact';
    if (mode === 'usd') {
      const usd = Math.round(num / 84);
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(usd);
    }
    if (mode === 'inr_exact') {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(num);
    }
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1)} L`;
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(num);
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('bf-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'bf-toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div style="flex:1">${escapeHtml(message)}</div>
      <button type="button" aria-label="Close" style="color:rgba(255,255,255,0.7);font-size:1.1rem;line-height:1;">&times;</button>
    `;
    toast.querySelector('button').addEventListener('click', () => toast.remove());
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 4500);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function openModal(title, bodyHtml) {
    let backdrop = document.getElementById('bf-global-modal');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'bf-global-modal';
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal-dialog" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3 id="bf-modal-title" style="font-size:1.15rem;font-weight:700;"></h3>
            <button type="button" class="modal-close" aria-label="Close modal">&times;</button>
          </div>
          <div id="bf-modal-body"></div>
        </div>
      `;
      document.body.appendChild(backdrop);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop || e.target.closest('.modal-close')) {
          closeModal();
        }
      });
    }
    backdrop.querySelector('#bf-modal-title').textContent = title;
    backdrop.querySelector('#bf-modal-body').innerHTML = bodyHtml;
    backdrop.classList.add('open');
    return backdrop;
  }

  function closeModal() {
    const backdrop = document.getElementById('bf-global-modal');
    if (backdrop) backdrop.classList.remove('open');
  }

  function initRevealObserver() {
    const els = document.querySelectorAll('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => observer.observe(el));
  }

  function initBeforeAfterSliders() {
    document.querySelectorAll('[data-ba-slider]').forEach((wrapper) => {
      const range = wrapper.querySelector('.ba-range');
      const beforeWrap = wrapper.querySelector('.ba-before-wrap');
      const divider = wrapper.querySelector('.ba-divider');
      const handle = wrapper.querySelector('.ba-handle');
      const beforeImg = beforeWrap?.querySelector('img');

      function syncWidth() {
        if (beforeImg) beforeImg.style.width = `${wrapper.offsetWidth}px`;
      }
      function update(val) {
        const pct = Math.max(5, Math.min(95, Number(val)));
        if (beforeWrap) beforeWrap.style.width = `${pct}%`;
        if (divider) divider.style.left = `${pct}%`;
        if (handle) handle.style.left = `${pct}%`;
      }
      syncWidth();
      window.addEventListener('resize', syncWidth);
      if (range) {
        update(range.value);
        range.addEventListener('input', (e) => update(e.target.value));
      }
    });
  }

  function renderSupabaseBanner(containerSelector = '.app-content') {
    const target = document.querySelector(containerSelector);
    if (!target || document.querySelector('.supabase-banner')) return;
    const configured = window.bfSupabase?.isConfigured?.();
    const banner = document.createElement('div');
    banner.className = 'supabase-banner';
    if (configured) {
      banner.innerHTML = `
        <div><strong style="color:var(--cyan);">Supabase Connected</strong> &mdash; Live PostgreSQL + Row Level Security active.</div>
        <a href="../auth/login.html" class="btn btn-sm btn-outline-light">Switch Account</a>
      `;
    } else {
      banner.innerHTML = `
        <div><strong style="color:var(--gold);">Interactive Workspace Mode</strong> &mdash; Connect your Supabase Project URL &amp; public anon key in <code>js/supabase-config.js</code> and run <code>supabase/schema.sql</code> for live RLS auth &amp; PostgreSQL persistence.</div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="btn btn-sm btn-outline-light" id="bf-config-sb-btn">Supabase Setup</button>
        </div>
      `;
    }
    target.prepend(banner);

    const setupBtn = banner.querySelector('#bf-config-sb-btn');
    if (setupBtn) {
      setupBtn.addEventListener('click', () => {
        openModal('Supabase Backend Connection', `
          <p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:14px;">
            BuildFlow 360 uses Supabase Auth + PostgreSQL Row Level Security (RLS) defined in <code>supabase/schema.sql</code>.
            Only your public Project URL and public Anon Key belong in browser JavaScript (<code>js/supabase-config.js</code>).
          </p>
          <div style="background:#07182F;color:#E2E8F0;padding:14px;border-radius:10px;font-family:monospace;font-size:0.8rem;margin-bottom:16px;overflow-x:auto;">
window.BUILDFLOW_SUPABASE_CONFIG = {<br>
&nbsp;&nbsp;url: 'https://YOUR-REF.supabase.co',<br>
&nbsp;&nbsp;anonKey: 'YOUR_PUBLIC_ANON_KEY'<br>
};
          </div>
          <p style="font-size:0.84rem;color:var(--text-muted);">Never paste your <code>service_role</code> key into frontend files.</p>
        `);
      });
    }
  }

  function mountBuildFlowAIWidget() {
    const p = window.location.pathname;
    if (p.includes('/auth/') || p.endsWith('ai-assistant.html')) return;
    const prefix = p.includes('/dashboard/') || p.includes('/portal/') ? '../' : '';
    if (!document.querySelector('link[href*="ai-widget.css"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `${prefix}css/ai-widget.css`;
      document.head.appendChild(link);
    }
    if (!document.querySelector('script[src*="ai-widget.js"]')) {
      const s = document.createElement('script');
      s.src = `${prefix}js/ai-widget.js`;
      document.body.appendChild(s);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initRevealObserver();
    initBeforeAfterSliders();
    mountBuildFlowAIWidget();
  });

  window.bfUI = {
    formatCurrency,
    showToast,
    escapeHtml,
    openModal,
    closeModal,
    renderSupabaseBanner
  };
})();
