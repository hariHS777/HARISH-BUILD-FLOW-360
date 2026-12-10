/**
 * BUILDFLOW 360 — Navigation, Sidebar, Mobile Drawer & Notifications
 */
(function () {
  function initPublicNav() {
    const header = document.querySelector('.site-header');
    const mobileBtn = document.getElementById('mobile-menu-toggle');
    const navLinks = document.getElementById('public-nav-links');

    if (header) {
      const onScroll = () => {
        header.classList.toggle('scrolled', window.scrollY > 24);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    if (mobileBtn && navLinks) {
      mobileBtn.addEventListener('click', () => {
        const open = navLinks.classList.toggle('mobile-open');
        mobileBtn.setAttribute('aria-expanded', String(open));
      });
    }

    // Highlight active public page link & handle smooth scroll to hero on Home click
    const currentFile = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-links > .nav-item > a').forEach((link) => {
      const rawHref = link.getAttribute('href') || '';
      const hrefFile = rawHref.split('#')[0];
      if (hrefFile === currentFile || (currentFile === '' && hrefFile === 'index.html')) {
        link.classList.add('active');
      }
    });

    document.querySelectorAll('a[href="index.html#hero"], a[href="#hero"]').forEach((homeLink) => {
      homeLink.addEventListener('click', (e) => {
        const hero = document.getElementById('hero');
        if (hero && (currentFile === 'index.html' || currentFile === '')) {
          e.preventDefault();
          hero.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (navLinks?.classList.contains('mobile-open')) {
            navLinks.classList.remove('mobile-open');
            mobileBtn?.setAttribute('aria-expanded', 'false');
          }
        }
      });
    });
  }

  function initAppShell() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const toggleBtn = document.getElementById('sidebar-toggle-btn');

    if (toggleBtn && sidebar) {
      const closeSidebar = () => {
        sidebar.classList.remove('open');
        if (backdrop) backdrop.classList.remove('open');
      };
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        if (backdrop) backdrop.classList.toggle('open');
      });
      if (backdrop) backdrop.addEventListener('click', closeSidebar);
    }

    // Active sidebar link
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.sidebar-link').forEach((link) => {
      const href = (link.getAttribute('href') || '').split('/').pop();
      if (href === currentPage) {
        link.classList.add('active');
      }
    });

    // Notifications popover
    const notifBtn = document.getElementById('notif-btn');
    const notifPopover = document.getElementById('notif-popover');
    if (notifBtn && notifPopover) {
      renderNotifications(notifPopover);
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        notifPopover.classList.toggle('open');
      });
      document.addEventListener('click', (e) => {
        if (!notifPopover.contains(e.target) && e.target !== notifBtn) {
          notifPopover.classList.remove('open');
        }
      });
    }

    // Global topbar search filter event
    const searchInput = document.getElementById('global-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        document.dispatchEvent(new CustomEvent('bf:search', { detail: e.target.value.trim().toLowerCase() }));
      });
    }
  }

  function renderNotifications(popover) {
    const notifs = window.bfData?.store?.notifications || [];
    const unreadCount = notifs.filter((n) => !n.is_read).length;
    const badge = document.getElementById('notif-badge');
    if (badge) {
      badge.textContent = unreadCount;
      badge.style.display = unreadCount > 0 ? 'flex' : 'none';
    }
    popover.innerHTML = `
      <div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:0.88rem;">Notifications</strong>
        <button type="button" id="mark-all-read" style="font-size:0.78rem;color:var(--electric-blue);font-weight:600;">Mark all read</button>
      </div>
      <div style="max-height:280px;overflow-y:auto;">
        ${notifs
          .map(
            (n) => `
          <div class="notif-item ${n.is_read ? '' : 'unread'}">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <strong>${window.bfUI.escapeHtml(n.title)}</strong>
              <span style="font-size:0.74rem;color:var(--text-muted);">${window.bfUI.escapeHtml(n.time)}</span>
            </div>
            <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:3px;">${window.bfUI.escapeHtml(n.body)}</p>
          </div>`
          )
          .join('')}
      </div>
    `;
    popover.querySelector('#mark-all-read')?.addEventListener('click', () => {
      notifs.forEach((n) => (n.is_read = true));
      renderNotifications(popover);
      window.bfUI.showToast('All notifications marked as read.', 'success');
    });
  }

  window.bfRefreshNotifications = function () {
    const popover = document.getElementById('notif-popover');
    if (popover) renderNotifications(popover);
  };

  document.addEventListener('DOMContentLoaded', () => {
    initPublicNav();
    initAppShell();
  });
})();
