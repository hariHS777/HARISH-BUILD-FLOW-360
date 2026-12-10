/**
 * BUILDFLOW 360 — Secure Authentication Controller
 * Connects Business OS Login (with MFA), Client Portal Login, Verified Client Registration,
 * and Password Reset directly to backend security APIs.
 */
(function () {
  document.addEventListener('DOMContentLoaded', () => {
    const bizForm = document.getElementById('business-login-form');
    const cliLoginForm = document.getElementById('client-login-form');
    const cliRegForm = document.getElementById('client-register-form');

    // Toggle tabs on client-login.html
    const tabSignIn = document.getElementById('tab-client-signin');
    const tabReg = document.getElementById('tab-client-register');
    if (tabSignIn && tabReg && cliLoginForm && cliRegForm) {
      const showMode = (mode) => {
        const isReg = mode === 'register';
        tabSignIn.classList.toggle('active', !isReg);
        tabReg.classList.toggle('active', isReg);
        cliLoginForm.style.display = isReg ? 'none' : 'block';
        cliRegForm.style.display = isReg ? 'block' : 'none';
      };
      tabSignIn.addEventListener('click', () => showMode('signin'));
      tabReg.addEventListener('click', () => showMode('register'));
      if (new URLSearchParams(window.location.search).get('mode') === 'register') {
        showMode('register');
      }
    }

    // 1. Private Business OS Login + MFA
    if (bizForm) {
      let pendingChallengeId = '';
      let retryTimerId = null;
      const errBox = document.getElementById('auth-error-msg');
      const mfaBox = document.getElementById('biz-step-mfa');
      const mfaMsg = document.getElementById('biz-mfa-msg');
      const credBox = document.getElementById('biz-step-credentials');
      const submitBtn = document.getElementById('biz-submit-btn');
      const defaultSubmitText = submitBtn ? submitBtn.textContent : 'Authenticate to Business OS →';

      const stopRetryCountdown = () => {
        if (retryTimerId) {
          clearInterval(retryTimerId);
          retryTimerId = null;
        }
      };

      const startRetryCountdown = (seconds = 10) => {
        stopRetryCountdown();
        let remaining = Math.max(1, Math.min(10, Number(seconds) || 10));
        if (submitBtn) submitBtn.disabled = true;

        const renderTick = () => {
          if (remaining > 0) {
            errBox.style.display = 'block';
            errBox.textContent = `Incorrect login details. Please try again in ${remaining} second${remaining === 1 ? '' : 's'}.`;
            if (submitBtn) {
              submitBtn.textContent = `Retry available in ${remaining}s...`;
            }
          } else {
            stopRetryCountdown();
            errBox.style.display = 'none';
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = pendingChallengeId ? 'Verify MFA & Enter Business OS →' : defaultSubmitText;
            }
          }
        };

        renderTick();
        retryTimerId = setInterval(() => {
          remaining -= 1;
          renderTick();
        }, 1000);
      };

      bizForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (submitBtn && submitBtn.disabled) return;
        errBox.style.display = 'none';

        const payload = pendingChallengeId
          ? {
              challengeId: pendingChallengeId,
              mfaCode: document.getElementById('biz-mfa-code').value.trim(),
              companyId: document.getElementById('biz-company-id').value.trim(),
              identifier: document.getElementById('biz-identifier').value.trim()
            }
          : {
              companyId: document.getElementById('biz-company-id').value.trim(),
              employeeId: document.getElementById('biz-employee-id').value.trim(),
              identifier: document.getElementById('biz-identifier').value.trim(),
              password: document.getElementById('biz-password').value
            };

        const res = await fetch('/api/auth/business/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (!res.ok) {
          startRetryCountdown(data.retryAfterSec || 10);
          return;
        }

        stopRetryCountdown();
        if (data.mfaRequired) {
          pendingChallengeId = data.challengeId;
          credBox.style.display = 'none';
          mfaBox.style.display = 'block';
          mfaMsg.textContent = data.message;
          submitBtn.textContent = 'Verify MFA & Enter Business OS →';
          document.getElementById('biz-mfa-code').focus();
          return;
        }

        const nextUrl = new URLSearchParams(window.location.search).get('next');
        window.location.href = nextUrl && nextUrl.startsWith('/dashboard') ? nextUrl : data.redirect || '../dashboard/index.html';
      });
    }

    // 2. Restricted Client Portal Login
    if (cliLoginForm) {
      const errBox = document.getElementById('cli-login-error');
      cliLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errBox.style.display = 'none';
        const res = await fetch('/api/auth/client/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            identifier: document.getElementById('cli-identifier').value.trim(),
            clientId: document.getElementById('cli-id-opt').value.trim(),
            password: document.getElementById('cli-password').value
          })
        });
        const data = await res.json();
        if (!res.ok) {
          errBox.style.display = 'block';
          errBox.textContent = data.error || 'Client authentication failed.';
          return;
        }
        if (data.access && !data.access.allowed) {
          errBox.style.display = 'block';
          errBox.textContent = data.access.reason;
          return;
        }
        const nextUrl = new URLSearchParams(window.location.search).get('next');
        window.location.href = nextUrl && nextUrl.startsWith('/portal') ? nextUrl : data.redirect || '../portal/index.html';
      });
    }

    // 3. Verified Client Self-Registration
    if (cliRegForm) {
      const errBox = document.getElementById('cli-reg-error');
      const okBox = document.getElementById('cli-reg-success');
      cliRegForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errBox.style.display = 'none';
        okBox.style.display = 'none';
        const res = await fetch('/api/auth/client/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: document.getElementById('cr-name').value.trim(),
            email: document.getElementById('cr-email').value.trim(),
            mobile: document.getElementById('cr-mobile').value.trim(),
            clientId: document.getElementById('cr-client-id').value.trim(),
            projectRegId: document.getElementById('cr-proj-id').value.trim(),
            verificationCode: document.getElementById('cr-code').value.trim(),
            password: document.getElementById('cr-password').value
          })
        });
        const data = await res.json();
        if (!res.ok) {
          errBox.style.display = 'block';
          errBox.textContent = data.error || 'Verification failed.';
          return;
        }
        okBox.style.display = 'block';
        okBox.textContent = data.message;
        cliRegForm.reset();
      });
    }

    // 4. Password Reset Modal
    document.getElementById('forgot-pw-btn')?.addEventListener('click', () => {
      window.bfUI.openModal('Secure Password Reset', `
        <form id="pw-reset-req-form">
          <p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:14px;">Enter your registered email address to request a secure reset token.</p>
          <div class="form-group"><label class="form-label">Registered Email *</label><input type="email" id="pwr-email" class="form-control" required /></div>
          <button type="submit" class="btn btn-primary" style="width:100%;">Request Password Reset</button>
        </form>
      `);
      document.getElementById('pw-reset-req-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await fetch('/api/auth/password-reset/request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: document.getElementById('pwr-email').value.trim() })
        });
        const data = await res.json();
        window.bfUI.closeModal();
        window.bfUI.showToast(data.message || 'Reset instructions sent.', 'info');
      });
    });
  });
})();
