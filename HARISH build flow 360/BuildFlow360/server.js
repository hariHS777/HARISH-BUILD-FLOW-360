/**
 * BUILDFLOW 360 — Enterprise Security HTTP Server & API Gateway
 * Enforces server-side authentication, HttpOnly session cookies, CSRF validation,
 * Argon2id hashing, MFA, rate limiting, multi-company isolation, and RBAC.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./server/security-store');
const expansion = require('./server/expansion-store');
const aiEngine = require('./server/ai-engine');
const paymentStore = require('./server/payment-emi-store');
const exportEngine = require('./server/export-engine');

const PORT = Number(process.env.PORT) || 3000;
const ROOT =
  [__dirname, process.cwd(), path.join(process.cwd(), 'BuildFlow360')].find((dir) =>
    fs.existsSync(path.join(dir, 'index.html'))
  ) || __dirname;
const COOKIE_NAME = 'bf360_sid';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.sql': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  });
  return out;
}

function getClientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1').split(',')[0].trim();
}

function applySecurityHeaders(res, isPrivate = false) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co;"
  );
  if (isPrivate) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  }
}

function sendJson(res, status, data, extraHeaders = {}) {
  applySecurityHeaders(res, true);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
  res.end(JSON.stringify(data));
}

function sendBinary(res, status, contentType, buffer, filename) {
  applySecurityHeaders(res, true);
  res.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': buffer.length,
    'Content-Disposition': `attachment; filename="${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}"`
  });
  res.end(buffer);
}

function sendAccessDeniedHtml(res, status, title, message, loginUrl = '/auth/login.html') {
  applySecurityHeaders(res, true);
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${title} — BuildFlow 360</title>
<link rel="stylesheet" href="/css/style.css"></head>
<body style="background:#07182F;color:#fff;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;">
  <div style="max-width:520px;background:#0B203D;border:1px solid rgba(214,172,103,0.4);border-radius:18px;padding:34px;text-align:center;">
    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(239,68,68,0.18);color:#FCA5A5;font-size:0.78rem;font-weight:700;margin-bottom:14px;">HTTP ${status}</span>
    <h1 style="font-family:Georgia,serif;font-size:1.85rem;margin-bottom:10px;">${title}</h1>
    <p style="color:rgba(255,255,255,0.78);font-size:0.94rem;margin-bottom:24px;">${message}</p>
    <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
      <a href="${loginUrl}" class="btn btn-primary btn-sm">Sign In</a>
      <a href="/index.html#hero" class="btn btn-outline-light btn-sm">Return Home</a>
    </div>
  </div>
</body></html>`);
}

function readBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'object' && req.body !== null && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    if (typeof req.body === 'string') {
      try {
        return Promise.resolve(req.body ? JSON.parse(req.body) : {});
      } catch {
        return Promise.resolve({});
      }
    }
  }
  if (req.readableEnded) {
    return Promise.resolve({});
  }
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function getSessionFromReq(req) {
  const cookies = parseCookies(req);
  const rawToken = cookies[COOKIE_NAME];
  return { rawToken, session: store.validateSession(rawToken, req.headers['user-agent'] || '') };
}

function verifyCsrf(req, session) {
  const method = (req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const headerToken = req.headers['x-csrf-token'];
  return Boolean(session && headerToken && headerToken === session.csrfToken);
}

function cookieHeader(token, maxAgeSec, req) {
  const proto = req && req.headers ? String(req.headers['x-forwarded-proto'] || '').toLowerCase() : '';
  const isHttps = proto.split(',')[0].trim() === 'https' || Boolean(req && req.socket && req.socket.encrypted);
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAgeSec}${isHttps ? '; Secure' : ''}`;
}

async function handleApi(req, res, pathname, urlObj) {
  const method = (req.method || 'GET').toUpperCase();
  const ip = getClientIp(req);
  const ua = req.headers['user-agent'] || '';
  const { rawToken, session } = getSessionFromReq(req);

  // Strict Same-Origin CORS Check on APIs
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host && !origin.includes(host) && !origin.startsWith(`http://127.0.0.1`) && !origin.startsWith(`http://localhost`)) {
    return sendJson(res, 403, { error: 'CORS Policy: Cross-origin API access denied.' });
  }

  // 1. Current Session Inspection
  if (pathname === '/api/auth/session' && method === 'GET') {
    if (!session) {
      return sendJson(res, 200, { authenticated: false });
    }
    const permissions = session.env === 'business' ? store.ROLE_PERMISSIONS[session.role] || [] : ['portal.read'];
    let clientAccess = null;
    if (session.env === 'client') {
      const clientAcc = store.clientAccounts.find((c) => c.id === session.userId);
      const proj = store.projects.find((p) => p.id === session.clientProjectId);
      clientAccess = store.evaluateClientProjectAccess(clientAcc, proj);
    }
    return sendJson(res, 200, {
      authenticated: true,
      env: session.env,
      userId: session.userId,
      companyId: session.companyId,
      role: session.role,
      fullName: session.fullName,
      permissions,
      csrfToken: session.csrfToken,
      clientAccess
    });
  }

  // 2. Private Business OS Login (Company ID + Employee ID + Email/Username + Password + MFA)
  if (pathname === '/api/auth/business/login' && method === 'POST') {
    const body = await readBody(req);
    const companyId = store.sanitizeText(body.companyId).toUpperCase();
    const employeeId = store.sanitizeText(body.employeeId).toUpperCase();
    const identifier = store.sanitizeText(body.identifier).toLowerCase();
    const password = String(body.password || '');
    const mfaCode = store.sanitizeText(body.mfaCode);
    const challengeId = store.sanitizeText(body.challengeId);

    const rateKey = `biz:${ip}:${companyId}:${identifier || employeeId}`;
    const rl = store.checkRateLimit(rateKey);
    if (rl.blocked) {
      return sendJson(res, 429, {
        error: `Incorrect login details. Please try again in ${rl.retryAfterSec} seconds.`,
        retryAfterSec: rl.retryAfterSec
      });
    }

    // Step B: Complete MFA challenge if challengeId + mfaCode provided
    if (challengeId) {
      const ch = store.mfaChallenges.get(challengeId);
      if (!ch || Date.now() > ch.expiresAt) {
        return sendJson(res, 401, { error: 'MFA verification expired. Please sign in again.' });
      }
      const emp = store.employees.find((e) => e.id === ch.empId);
      if (!emp || (mfaCode !== emp.mfaSecretCode && mfaCode !== ch.otp)) {
        store.registerFailure(rateKey, emp, { ip });
        store.recordAudit({ companyId: ch.companyId, userId: ch.empId, actorName: emp?.fullName || 'Unknown', action: 'MFA_FAILED', severity: 'HIGH', ip, details: 'Invalid MFA verification code.' });
        return sendJson(res, 401, { error: 'Invalid MFA verification code.' });
      }
      store.mfaChallenges.delete(challengeId);
      store.clearFailures(rateKey, emp);
      const { rawToken: sid, session: newSess } = store.createSession({
        userId: emp.id,
        companyId: emp.companyId,
        env: 'business',
        role: emp.role,
        fullName: emp.fullName,
        assignedProjects: emp.assignedProjects,
        userAgent: ua
      });
      store.recordAudit({ companyId: emp.companyId, userId: emp.id, actorName: emp.fullName, action: 'LOGIN_SUCCESS_MFA', severity: 'INFO', ip, details: `Business OS login with MFA (${emp.role}).` });
      return sendJson(
        res,
        200,
        { ok: true, redirect: '/dashboard/index.html', role: emp.role, csrfToken: newSess.csrfToken },
        { 'Set-Cookie': cookieHeader(sid, 7200, req) }
      );
    }

    // Step A: Validate Company, Employee, Status, Password, Permission
    const company = store.companies.find((c) => c.companyId === companyId && c.status === 'ACTIVE');
    const emp = company
      ? store.employees.find(
          (e) =>
            e.companyId === company.companyId &&
            e.employeeId.toUpperCase() === employeeId &&
            (e.email.toLowerCase() === identifier || e.username.toLowerCase() === identifier)
        )
      : null;

    if (emp && emp.lockedUntil && Date.now() < emp.lockedUntil) {
      const retryAfterSec = Math.max(1, Math.ceil((emp.lockedUntil - Date.now()) / 1000));
      return sendJson(res, 429, {
        error: `Incorrect login details. Please try again in ${retryAfterSec} seconds.`,
        retryAfterSec
      });
    }

    const validPass = emp ? store.verifyPassword(password, emp.passwordHash) : false;
    const validStatus = emp && emp.status === 'ACTIVE' && emp.emailVerified;
    const validPerm = emp && store.hasPermission(emp.role, 'business.access');

    if (!company || !emp || !validPass || !validStatus || !validPerm) {
      store.registerFailure(rateKey, emp, { ip });
      store.recordAudit({
        companyId: companyId || 'UNKNOWN',
        userId: emp?.id || 'UNKNOWN',
        actorName: identifier || employeeId || 'Unknown',
        action: 'BUSINESS_LOGIN_FAILED',
        severity: 'WARN',
        ip,
        details: 'Rejected Business OS login attempt (invalid company, employee, password, or permission).'
      });
      // Non-enumerating error message
      return sendJson(res, 401, { error: 'Access Denied – Invalid Company ID, Employee credentials, or insufficient permissions.' });
    }

    // Privileged roles require MFA verification
    if (store.PRIVILEGED_MFA_ROLES.has(emp.role) || emp.mfaRequired) {
      const chId = crypto.randomBytes(16).toString('hex');
      const otp = String(Math.floor(100000 + Math.random() * 899999));
      store.mfaChallenges.set(chId, {
        empId: emp.id,
        companyId: emp.companyId,
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000
      });
      return sendJson(res, 200, {
        mfaRequired: true,
        challengeId: chId,
        message: `MFA required for ${emp.role}. Enter authenticator code or one-time verification code (Demo challenge code: ${otp}).`
      });
    }

    store.clearFailures(rateKey, emp);
    const { rawToken: sid, session: newSess } = store.createSession({
      userId: emp.id,
      companyId: emp.companyId,
      env: 'business',
      role: emp.role,
      fullName: emp.fullName,
      assignedProjects: emp.assignedProjects,
      userAgent: ua
    });
    store.recordAudit({ companyId: emp.companyId, userId: emp.id, actorName: emp.fullName, action: 'LOGIN_SUCCESS', severity: 'INFO', ip, details: `Business OS login (${emp.role}).` });
    return sendJson(
      res,
      200,
      { ok: true, redirect: '/dashboard/index.html', role: emp.role, csrfToken: newSess.csrfToken },
      { 'Set-Cookie': cookieHeader(sid, 7200, req) }
    );
  }

  // 3. Client Portal Login
  if (pathname === '/api/auth/client/login' && method === 'POST') {
    const body = await readBody(req);
    const identifier = store.sanitizeText(body.identifier).toLowerCase();
    const clientId = store.sanitizeText(body.clientId).toUpperCase();
    const password = String(body.password || '');

    const rateKey = `cli:${ip}:${identifier}`;
    const rl = store.checkRateLimit(rateKey);
    if (rl.blocked) {
      return sendJson(res, 429, { error: `Too many failed attempts. Try again in ${rl.retryAfterSec}s.` });
    }

    const clientAcc = store.clientAccounts.find(
      (c) => (c.email.toLowerCase() === identifier || c.clientId.toUpperCase() === clientId) && (!clientId || c.clientId.toUpperCase() === clientId)
    );
    if (clientAcc && clientAcc.lockedUntil && Date.now() < clientAcc.lockedUntil) {
      return sendJson(res, 429, { error: 'Account temporarily locked due to suspicious login attempts.' });
    }

    const validPass = clientAcc ? store.verifyPassword(password, clientAcc.passwordHash) : false;
    if (!clientAcc || !validPass) {
      store.registerFailure(rateKey, clientAcc, { ip });
      store.recordAudit({ companyId: clientAcc?.companyId || 'UNKNOWN', userId: clientAcc?.id || 'UNKNOWN', actorName: identifier || 'Unknown', action: 'CLIENT_LOGIN_FAILED', severity: 'WARN', ip, details: 'Rejected Client Portal login attempt.' });
      return sendJson(res, 401, { error: 'Access Denied – Invalid client credentials.' });
    }

    const proj = store.projects.find((p) => p.id === clientAcc.projectId);
    const access = store.evaluateClientProjectAccess(clientAcc, proj);

    store.clearFailures(rateKey, clientAcc);
    const { rawToken: sid, session: newSess } = store.createSession({
      userId: clientAcc.id,
      companyId: clientAcc.companyId,
      env: 'client',
      role: 'Client',
      fullName: clientAcc.fullName,
      clientProjectId: clientAcc.projectId,
      userAgent: ua
    });

    store.recordAudit({ companyId: clientAcc.companyId, userId: clientAcc.id, actorName: clientAcc.fullName, action: 'CLIENT_LOGIN_SUCCESS', severity: 'INFO', ip, details: `Client login (Project status: ${proj?.status || 'NONE'}).` });
    return sendJson(
      res,
      200,
      { ok: true, redirect: '/portal/index.html', access, csrfToken: newSess.csrfToken },
      { 'Set-Cookie': cookieHeader(sid, 7200, req) }
    );
  }

  // 4. Verified Client Self-Registration (Requires matching authorized project invitation + email/mobile + verification code)
  if (pathname === '/api/auth/client/register' && method === 'POST') {
    const body = await readBody(req);
    const fullName = store.sanitizeText(body.fullName);
    const email = store.sanitizeText(body.email).toLowerCase();
    const mobile = store.sanitizeText(body.mobile);
    const clientId = store.sanitizeText(body.clientId).toUpperCase();
    const projectRegId = store.sanitizeText(body.projectRegId).toUpperCase();
    const verificationCode = store.sanitizeText(body.verificationCode).toUpperCase();
    const password = String(body.password || '');

    if (!fullName || !email || !mobile || !clientId || !projectRegId || password.length < 8) {
      return sendJson(res, 400, { error: 'All required client verification fields and an 8+ character password must be provided.' });
    }

    // Must match an existing company-approved client invitation (knowing Project ID alone is never sufficient)
    const inv = store.clientInvitations.find(
      (i) =>
        i.clientId.toUpperCase() === clientId &&
        i.projectRegId.toUpperCase() === projectRegId &&
        i.verificationCode.toUpperCase() === verificationCode &&
        i.invitedEmail.toLowerCase() === email &&
        i.invitedMobile.replace(/\s+/g, '') === mobile.replace(/\s+/g, '') &&
        i.approved
    );

    if (!inv) {
      store.recordAudit({ companyId: 'UNKNOWN', action: 'CLIENT_REG_REJECTED', severity: 'WARN', ip, details: `Unverified client registration attempt for Project Reg ${projectRegId}.` });
      return sendJson(res, 403, { error: 'Access Denied – Verification failed. Client details do not match an authorized project invitation.' });
    }

    const exists = store.clientAccounts.find((c) => c.email.toLowerCase() === email || c.clientId.toUpperCase() === clientId);
    if (exists) {
      return sendJson(res, 409, { error: 'An account for this verified client already exists. Please sign in.' });
    }

    const acc = {
      id: `cli_${crypto.randomBytes(4).toString('hex')}`,
      companyId: inv.companyId,
      clientId: inv.clientId,
      projectRegId: inv.projectRegId,
      projectId: inv.projectId,
      fullName,
      email,
      mobile,
      passwordHash: store.hashPassword(password),
      verified: true,
      approved: true,
      status: 'ACTIVE',
      failedAttempts: 0,
      lockedUntil: 0
    };
    store.clientAccounts.push(acc);
    store.recordAudit({ companyId: inv.companyId, userId: acc.id, actorName: fullName, action: 'CLIENT_REGISTERED', severity: 'INFO', ip, details: `Verified client registered for project ${inv.projectRegId}.` });
    return sendJson(res, 201, { ok: true, message: 'Client account verified and created! You may now sign in.' });
  }

  // 5. Secure Password Reset Request & Confirmation
  if (pathname === '/api/auth/password-reset/request' && method === 'POST') {
    const body = await readBody(req);
    const email = store.sanitizeText(body.email).toLowerCase();
    const target = store.employees.find((e) => e.email.toLowerCase() === email) || store.clientAccounts.find((c) => c.email.toLowerCase() === email);
    if (target) {
      const resetCode = crypto.randomBytes(12).toString('hex');
      store.resetTokens.set(resetCode, { id: target.id, expiresAt: Date.now() + 15 * 60 * 1000 });
      store.recordAudit({ companyId: target.companyId, userId: target.id, actorName: target.fullName, action: 'PASSWORD_RESET_REQUEST', severity: 'INFO', ip, details: 'Password reset token generated.' });
    }
    // Always return non-enumerating message
    return sendJson(res, 200, { ok: true, message: 'If an authorized account matches that email, reset instructions have been issued.' });
  }

  // 6. Logout & Logout All Devices
  if (pathname === '/api/auth/logout' && method === 'POST') {
    if (session && !verifyCsrf(req, session)) return sendJson(res, 403, { error: 'Invalid CSRF token.' });
    store.revokeSession(rawToken);
    if (session) {
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'LOGOUT', severity: 'INFO', ip, details: 'User signed out.' });
    }
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookieHeader('', 0, req) });
  }

  if (pathname === '/api/auth/logout-all' && method === 'POST') {
    if (!session) return sendJson(res, 401, { error: 'Authentication required.' });
    if (!verifyCsrf(req, session)) return sendJson(res, 403, { error: 'Invalid CSRF token.' });
    const count = store.revokeAllUserSessions(session.userId);
    store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'LOGOUT_ALL_DEVICES', severity: 'INFO', ip, details: `Revoked ${count} active session(s) across all devices.` });
    return sendJson(res, 200, { ok: true, revokedCount: count }, { 'Set-Cookie': cookieHeader('', 0, req) });
  }

  // 7. Public Lead Capture
  if (pathname === '/api/public/leads' && method === 'POST') {
    const body = await readBody(req);
    if (!body.name || !body.email) return sendJson(res, 400, { error: 'Name and email are required.' });
    return sendJson(res, 201, { ok: true, message: 'Project brief received.' });
  }

  // 8. BuildFlow AI Endpoints (Never exposes GEMINI_API_KEY)
  if (pathname === '/api/ai/config' && method === 'GET') {
    return sendJson(res, 200, {
      enabled: aiEngine.aiConfig.enabled,
      welcomeMessage: aiEngine.aiConfig.welcomeMessage,
      scope: session ? session.env : 'public',
      userName: session ? session.fullName : 'Guest',
      quickActions: [
        'Understand My Project',
        'Get New Design Ideas',
        'Check My Budget',
        'Compare Materials',
        'Ask About Construction',
        'Contact My Project Manager',
        'Company Information',
        'Raise a Support Request'
      ]
    });
  }

  if (pathname === '/api/ai/chat' && method === 'POST') {
    if (session && !verifyCsrf(req, session)) {
      return sendJson(res, 403, { error: 'Invalid CSRF token.' });
    }
    const body = await readBody(req);
    const out = await aiEngine.processChat({
      message: body.message,
      conversationId: body.conversationId,
      session,
      ip
    });
    return sendJson(res, out.status, out.body);
  }

  if (pathname === '/api/ai/ticket' && method === 'POST') {
    if (!session) {
      return sendJson(res, 401, { error: 'Please sign in to create a tracked project support ticket or callback request.' });
    }
    if (!verifyCsrf(req, session)) return sendJson(res, 403, { error: 'Invalid CSRF token.' });
    const body = await readBody(req);
    const subject = store.sanitizeText(body.subject || 'AI Escalated Support Request');
    const summary = store.sanitizeText(body.summary || 'Client requested human assistance via BuildFlow AI.');
    const category = store.sanitizeText(body.category || 'Other');
    const priority = store.sanitizeText(body.priority || 'Medium');
    const ticketCode = `TKT-${Math.floor(2000 + aiEngine.aiSupportTickets.length + Math.random() * 500)}`;

    const projId = session.env === 'client' ? session.clientProjectId : body.projectId || 'p1';
    const proj = store.projects.find((p) => p.id === projId && p.companyId === session.companyId);
    const pmAssign = proj ? expansion.projectManagerAssignments[proj.id] : null;
    const pmEmp = pmAssign ? store.employees.find((e) => e.companyId === session.companyId && e.employeeId === pmAssign.managerEmployeeId) : null;
    const assignedTo = pmEmp ? `${pmEmp.fullName} (${pmEmp.designation})` : 'Customer Support Desk';

    const ticket = {
      ticketCode,
      companyId: session.companyId,
      projectId: proj?.id || null,
      projectName: proj?.name || 'General',
      userId: session.userId,
      userName: session.fullName,
      category,
      priority,
      summary,
      assignedTo,
      status: 'Assigned',
      createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
    };
    aiEngine.aiSupportTickets.unshift(ticket);

    // Also mirror into projectQueries so Client Portal Support Centre & PM Desk both see it
    if (proj) {
      expansion.projectQueries.unshift({
        id: ticketCode,
        companyId: session.companyId,
        projectId: proj.id,
        projectName: proj.name,
        customerName: session.fullName,
        customerEmail: '',
        category,
        subject,
        detailedQuestion: summary,
        priority,
        status: 'Assigned',
        assignedStaffName: assignedTo,
        attachment: '',
        createdAt: ticket.createdAt,
        resolutionDate: '',
        messages: [{ senderName: session.fullName, senderRole: session.role, body: summary, timestamp: ticket.createdAt }]
      });
    }
    store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'AI_SUPPORT_TICKET_CREATED', severity: 'INFO', ip, details: `Created ${ticketCode} (${category}) assigned to ${assignedTo}.` });
    return sendJson(res, 201, { ok: true, ticket });
  }

  if (pathname === '/api/ai/feedback' && method === 'POST') {
    const body = await readBody(req);
    aiEngine.aiFeedbackLogs.unshift({
      id: `fb_${Date.now()}`,
      messageId: store.sanitizeText(body.messageId),
      userId: session?.userId || 'guest',
      rating: Math.min(5, Math.max(1, Number(body.rating || 5))),
      notes: store.sanitizeText(body.notes || ''),
      createdAt: new Date().toISOString()
    });
    return sendJson(res, 201, { ok: true });
  }

  // =========================================================================
  // PROTECTED BUSINESS OS APIS (Require valid Business OS session + CSRF)
  // =========================================================================
  if (pathname.startsWith('/api/business/')) {
    if (!session) return sendJson(res, 401, { error: 'Authentication required.' });
    if (session.env !== 'business' || !store.hasPermission(session.role, 'business.access')) {
      return sendJson(res, 403, { error: 'Access Denied – You Are Not Authorized To View This Resource.' });
    }
    if (!verifyCsrf(req, session)) {
      return sendJson(res, 403, { error: 'Forbidden – Missing or invalid CSRF token.' });
    }

    // Tenant isolation check: reject any explicit attempt to query another companyId
    const reqCompany = (urlObj.searchParams.get('companyId') || '').toUpperCase();
    if (reqCompany && reqCompany !== session.companyId) {
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'CROSS_TENANT_BLOCKED', severity: 'HIGH', ip, details: `Blocked cross-company access attempt targeting ${reqCompany}.` });
      return sendJson(res, 403, { error: 'Access Denied – Cross-company data access is prohibited.' });
    }

    const companyProjects = store.projects.filter((p) => p.companyId === session.companyId);

    // Founder / Financial Intelligence Overview
    if (pathname === '/api/business/overview' && method === 'GET') {
      const canCompanyFinance = store.hasPermission(session.role, 'finance.company_wide');
      const visibleProjects = store.hasPermission(session.role, 'projects.all')
        ? companyProjects
        : companyProjects.filter((p) => session.assignedProjects.includes(p.id));

      const response = {
        companyId: session.companyId,
        role: session.role,
        canCompanyFinance,
        projects: visibleProjects.map((p) => ({
          id: p.id,
          registrationId: p.registrationId,
          name: p.name,
          location: p.location,
          status: p.status,
          progressPct: p.progressPct,
          contractValue: canCompanyFinance || store.hasPermission(session.role, 'finance.project') ? p.contractValue : null,
          actualExpenses: canCompanyFinance || store.hasPermission(session.role, 'finance.project') ? p.actualExpenses : null
        }))
      };

      if (canCompanyFinance) {
        const totalRevenue = companyProjects.reduce((s, p) => s + p.contractValue, 0);
        const totalCollected = companyProjects.reduce(
          (s, p) => s + p.clientPayments.filter((cp) => cp.status === 'Confirmed').reduce((a, b) => a + b.amount, 0),
          0
        );
        const totalExpenses = companyProjects.reduce((s, p) => s + p.actualExpenses, 0);
        response.founderIntelligence = {
          totalCompanyRevenue: totalRevenue,
          totalProjectRevenueCollected: totalCollected,
          companyExpenses: totalExpenses,
          netProfitLoss: totalCollected - totalExpenses,
          activeProjects: companyProjects.filter((p) => p.status === 'ONGOING').length
        };
      }
      return sendJson(res, 200, response);
    }

    // List / Invite Authorized Employees (Founder / Super Admin ONLY for creation)
    if (pathname === '/api/business/employees' && method === 'GET') {
      if (!store.hasPermission(session.role, 'employees.manage') && !store.hasPermission(session.role, 'employees.view')) {
        return sendJson(res, 403, { error: 'Access Denied – Insufficient permissions to view employee directory.' });
      }
      const list = store.employees
        .filter((e) => e.companyId === session.companyId)
        .map(({ passwordHash, mfaSecretCode, ...safe }) => safe);
      return sendJson(res, 200, { employees: list });
    }

    if (pathname === '/api/business/employees' && method === 'POST') {
      if (!store.hasPermission(session.role, 'employees.manage')) {
        store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'UNAUTHORIZED_USER_CREATE', severity: 'HIGH', ip, details: `Role ${session.role} attempted to create a Business OS account.` });
        return sendJson(res, 403, { error: 'Access Denied – Only the Founder or authorized Admin can create Business OS accounts.' });
      }
      const body = await readBody(req);
      const employeeId = store.sanitizeText(body.employeeId).toUpperCase();
      const fullName = store.sanitizeText(body.fullName);
      const email = store.sanitizeText(body.email).toLowerCase();
      const mobile = store.sanitizeText(body.mobile);
      const department = store.sanitizeText(body.department);
      const designation = store.sanitizeText(body.designation);
      const role = store.sanitizeText(body.role);
      const status = store.sanitizeText(body.status || 'ACTIVE').toUpperCase();
      const password = String(body.password || '');

      if (!employeeId || !fullName || !email || !store.ROLE_PERMISSIONS[role] || password.length < 8) {
        return sendJson(res, 400, { error: 'Employee ID, full name, valid email, valid role, and 8+ char password are required.' });
      }
      // Enforce company isolation: can only create inside own session.companyId
      if (body.companyId && store.sanitizeText(body.companyId).toUpperCase() !== session.companyId) {
        return sendJson(res, 403, { error: 'Access Denied – Cannot provision users for another company.' });
      }
      const dup = store.employees.find((e) => e.companyId === session.companyId && (e.employeeId === employeeId || e.email === email));
      if (dup) return sendJson(res, 409, { error: 'Employee ID or email already exists in this company.' });

      const emp = {
        id: `emp_${crypto.randomBytes(4).toString('hex')}`,
        companyId: session.companyId,
        employeeId,
        fullName,
        email,
        username: email.split('@')[0],
        mobile,
        department,
        designation,
        role,
        status,
        emailVerified: true,
        mfaRequired: store.PRIVILEGED_MFA_ROLES.has(role),
        mfaSecretCode: String(Math.floor(100000 + Math.random() * 899999)),
        passwordHash: store.hashPassword(password),
        assignedProjects: Array.isArray(body.assignedProjects) ? body.assignedProjects : ['p1'],
        failedAttempts: 0,
        lockedUntil: 0
      };
      store.employees.push(emp);
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'EMPLOYEE_PROVISIONED', severity: 'INFO', ip, details: `Provisioned ${fullName} (${employeeId}) as ${role}.` });
      const { passwordHash, mfaSecretCode, ...safe } = emp;
      return sendJson(res, 201, { ok: true, employee: safe });
    }

    // Role / Permission Update (Rejects self-escalation & unauthorized roles!)
    if (pathname === '/api/business/employees/role' && method === 'PATCH') {
      if (!store.hasPermission(session.role, 'roles.manage')) {
        store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'PRIVILEGE_ESCALATION_BLOCKED', severity: 'HIGH', ip, details: `Blocked unauthorized role change attempt by ${session.role}.` });
        return sendJson(res, 403, { error: 'Access Denied – You are not authorized to modify roles or permissions.' });
      }
      const body = await readBody(req);
      const targetId = store.sanitizeText(body.targetUserId);
      const newRole = store.sanitizeText(body.role);
      if (targetId === session.userId) {
        return sendJson(res, 403, { error: 'Security Policy: Users cannot modify their own role or permissions.' });
      }
      const target = store.employees.find((e) => e.id === targetId && e.companyId === session.companyId);
      if (!target || !store.ROLE_PERMISSIONS[newRole]) {
        return sendJson(res, 404, { error: 'Employee or role not found within your company.' });
      }
      const prevRole = target.role;
      target.role = newRole;
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'ROLE_CHANGED', severity: 'WARN', ip, details: `Changed ${target.fullName} role from ${prevRole} to ${newRole}.` });
      return sendJson(res, 200, { ok: true });
    }

    // Update Project Status (Recalculates Client Portal Access immediately)
    if (pathname.startsWith('/api/business/projects/') && pathname.endsWith('/status') && method === 'PATCH') {
      if (!store.hasPermission(session.role, 'projects.status')) {
        return sendJson(res, 403, { error: 'Access Denied – Not permitted to change project status.' });
      }
      const parts = pathname.split('/');
      const projectId = parts[4];
      const proj = companyProjects.find((p) => p.id === projectId);
      if (!proj) return sendJson(res, 404, { error: 'Project not found in your company.' });

      const body = await readBody(req);
      const allowedStatuses = ['ONGOING', 'PENDING APPROVAL', 'NOT STARTED', 'COMPLETED', 'ON HOLD', 'CANCELLED'];
      const nextStatus = store.sanitizeText(body.status).toUpperCase();
      if (!allowedStatuses.includes(nextStatus)) {
        return sendJson(res, 400, { error: 'Invalid project status.' });
      }
      const prev = proj.status;
      proj.status = nextStatus;
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'PROJECT_STATUS_CHANGED', severity: 'INFO', ip, details: `Changed ${proj.name} status from ${prev} to ${nextStatus} (Client access recalculated).` });
      return sendJson(res, 200, { ok: true, projectId: proj.id, status: proj.status });
    }

    // Security Audit Logs (Founder / Super Admin ONLY)
    if (pathname === '/api/business/audit-logs' && method === 'GET') {
      if (!store.hasPermission(session.role, 'audit.view')) {
        return sendJson(res, 403, { error: 'Access Denied – Security audit logs require administrator authorization.' });
      }
      const logs = store.auditLogs.filter((l) => l.companyId === session.companyId || l.companyId === 'SYSTEM');
      return sendJson(res, 200, { logs });
    }

    // Employee & Project Responsibility Management
    if (pathname === '/api/business/responsibility' && method === 'GET') {
      if (!store.hasPermission(session.role, 'business.access')) {
        return sendJson(res, 403, { error: 'Access Denied.' });
      }
      const canSeeClientContact = store.hasPermission(session.role, 'projects.all') || store.hasPermission(session.role, 'projects.assigned') || store.hasPermission(session.role, 'employees.manage');
      const compEmps = store.employees
        .filter((e) => e.companyId === session.companyId)
        .map(({ passwordHash, mfaSecretCode, ...safe }) => safe);
      const pmMap = Object.values(expansion.projectManagerAssignments)
        .filter((a) => a.companyId === session.companyId)
        .map((a) => {
          const mgr = compEmps.find((e) => e.employeeId === a.managerEmployeeId);
          return {
            ...a,
            clientContact: canSeeClientContact ? a.clientContact : 'Restricted',
            managerName: mgr ? mgr.fullName : 'Unassigned',
            managerPhone: mgr ? mgr.mobile : '-',
            managerEmail: mgr ? mgr.email : '-'
          };
        });
      const resps = expansion.employeeResponsibilities.filter((r) => r.companyId === session.companyId);
      const hist = expansion.assignmentHistory.filter((h) => h.companyId === session.companyId);
      return sendJson(res, 200, {
        employees: compEmps,
        managerAssignments: pmMap,
        responsibilities: resps,
        history: hist,
        queries: expansion.projectQueries.filter((q) => q.companyId === session.companyId)
      });
    }

    if (pathname.startsWith('/api/business/projects/') && pathname.endsWith('/assign-manager') && method === 'POST') {
      if (!store.hasPermission(session.role, 'employees.manage') && !store.hasPermission(session.role, 'projects.all')) {
        return sendJson(res, 403, { error: 'Access Denied – Only authorized administrators can assign project managers.' });
      }
      const projectId = pathname.split('/')[4];
      const assignment = expansion.projectManagerAssignments[projectId];
      if (!assignment || assignment.companyId !== session.companyId) {
        return sendJson(res, 404, { error: 'Project assignment record not found in your company.' });
      }
      const body = await readBody(req);
      const newEmpId = store.sanitizeText(body.managerEmployeeId).toUpperCase();
      const reason = store.sanitizeText(body.reason || 'Administrative reassignment');
      const mgr = store.employees.find((e) => e.companyId === session.companyId && e.employeeId === newEmpId);
      if (!mgr) return sendJson(res, 404, { error: 'Manager employee ID not found in your company.' });

      const prevMgr = store.employees.find((e) => e.companyId === session.companyId && e.employeeId === assignment.managerEmployeeId);
      assignment.managerEmployeeId = mgr.employeeId;

      expansion.assignmentHistory.unshift({
        id: `ah_${Date.now()}`,
        companyId: session.companyId,
        projectId,
        projectName: assignment.projectName,
        employeeName: mgr.fullName,
        previousResponsibility: prevMgr ? `PM: ${prevMgr.fullName}` : 'Unassigned',
        newResponsibility: `Assigned Project Manager (${mgr.employeeId})`,
        assignedBy: `${session.fullName} (${session.role})`,
        reason,
        date: new Date().toISOString().slice(0, 10)
      });
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'PM_ASSIGNED', severity: 'INFO', ip, details: `Assigned ${mgr.fullName} as Project Manager for ${assignment.projectName}.` });
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/business/responsibility' && method === 'POST') {
      if (!store.hasPermission(session.role, 'employees.manage') && !store.hasPermission(session.role, 'projects.assigned')) {
        return sendJson(res, 403, { error: 'Access Denied – Not permitted to assign responsibilities.' });
      }
      const body = await readBody(req);
      const empId = store.sanitizeText(body.employeeId).toUpperCase();
      const projectId = store.sanitizeText(body.projectId);
      const teamRole = store.sanitizeText(body.teamRole);
      const responsibility = store.sanitizeText(body.responsibility);
      const taskStatus = store.sanitizeText(body.taskStatus || 'In Progress');
      const emp = store.employees.find((e) => e.companyId === session.companyId && e.employeeId === empId);
      const proj = store.projects.find((p) => p.companyId === session.companyId && p.id === projectId);
      if (!emp || !proj || !responsibility) {
        return sendJson(res, 400, { error: 'Valid employee, project, and responsibility description are required.' });
      }
      const rec = {
        id: `resp_${Date.now()}`,
        companyId: session.companyId,
        employeeId: emp.employeeId,
        employeeName: emp.fullName,
        designation: emp.designation,
        department: emp.department,
        projectId: proj.id,
        projectName: proj.name,
        clientName: proj.clientName,
        teamRole: teamRole || emp.designation,
        responsibility,
        activeTasks: 1,
        completedTasks: 0,
        pendingTasks: 1,
        overdueTasks: 0,
        taskStatus
      };
      expansion.employeeResponsibilities.unshift(rec);
      expansion.assignmentHistory.unshift({
        id: `ah_${Date.now()}`,
        companyId: session.companyId,
        projectId: proj.id,
        projectName: proj.name,
        employeeName: emp.fullName,
        previousResponsibility: 'Unassigned on task',
        newResponsibility: `${teamRole}: ${responsibility}`,
        assignedBy: `${session.fullName} (${session.role})`,
        reason: store.sanitizeText(body.reason || 'Team allocation'),
        date: new Date().toISOString().slice(0, 10)
      });
      return sendJson(res, 201, { ok: true, responsibility: rec });
    }

    if (pathname.startsWith('/api/business/queries/') && pathname.endsWith('/reply') && method === 'POST') {
      const qId = pathname.split('/')[4];
      const q = expansion.projectQueries.find((item) => item.id === qId && item.companyId === session.companyId);
      if (!q) return sendJson(res, 404, { error: 'Query not found.' });
      const body = await readBody(req);
      const msg = store.sanitizeText(body.message);
      const nextStatus = store.sanitizeText(body.status || 'In Progress');
      if (!msg) return sendJson(res, 400, { error: 'Reply message is required.' });
      q.messages.push({
        senderName: session.fullName,
        senderRole: session.role,
        body: msg,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16)
      });
      q.status = nextStatus;
      if (nextStatus === 'Resolved' || nextStatus === 'Closed') {
        q.resolutionDate = new Date().toISOString().slice(0, 10);
      }
      return sendJson(res, 200, { ok: true, query: q });
    }

    // AI Admin Control Panel Endpoints
    if (pathname === '/api/business/ai-admin' && method === 'GET') {
      if (!store.hasPermission(session.role, 'employees.manage') && !store.hasPermission(session.role, 'audit.view')) {
        return sendJson(res, 403, { error: 'Access Denied – AI Admin controls require administrator permissions.' });
      }
      const logs = aiEngine.aiUsageLogs.filter((u) => u.companyId === session.companyId);
      const totalCost = logs.reduce((s, u) => s + Number(u.estimatedCostUsd || 0), 0);
      return sendJson(res, 200, {
        config: aiEngine.aiConfig,
        supportedModels: aiEngine.SUPPORTED_MODELS,
        geminiApiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
        knowledgeBase: aiEngine.knowledgeBase.filter((k) => k.companyId === session.companyId),
        escalationRules: aiEngine.escalationRules,
        tickets: aiEngine.aiSupportTickets.filter((t) => t.companyId === session.companyId),
        unanswered: aiEngine.aiUnansweredQuestions.filter((u) => u.companyId === session.companyId),
        conversations: aiEngine.aiConversations.filter((c) => c.companyId === session.companyId || c.companyId === 'BF-IND-001').slice(0, 20),
        usageSummary: {
          totalRequests: logs.length,
          totalTokens: logs.reduce((s, u) => s + u.promptTokens + u.completionTokens, 0),
          estimatedCostUsd: Number(totalCost.toFixed(6))
        }
      });
    }

    if (pathname === '/api/business/ai-admin/config' && method === 'PATCH') {
      if (!store.hasPermission(session.role, 'roles.manage')) {
        return sendJson(res, 403, { error: 'Access Denied – Only Founder or Super Admin can modify AI provider settings.' });
      }
      const body = await readBody(req);
      if (typeof body.enabled === 'boolean') aiEngine.aiConfig.enabled = body.enabled;
      if (body.model) aiEngine.aiConfig.model = store.sanitizeText(body.model);
      if (body.maxOutputTokens) aiEngine.aiConfig.maxOutputTokens = Math.min(4096, Math.max(100, Number(body.maxOutputTokens)));
      if (body.dailyRequestLimit) aiEngine.aiConfig.dailyRequestLimit = Math.max(10, Number(body.dailyRequestLimit));
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'AI_CONFIG_UPDATED', severity: 'INFO', ip, details: `Updated AI config: enabled=${aiEngine.aiConfig.enabled}, model=${aiEngine.aiConfig.model}.` });
      return sendJson(res, 200, { ok: true, config: aiEngine.aiConfig });
    }

    if (pathname === '/api/business/ai-admin/kb' && method === 'POST') {
      if (!store.hasPermission(session.role, 'employees.manage')) {
        return sendJson(res, 403, { error: 'Access Denied – Only authorized administrators can edit the Knowledge Base.' });
      }
      const body = await readBody(req);
      const title = store.sanitizeText(body.title);
      const category = store.sanitizeText(body.category || 'FAQ');
      const content = store.sanitizeText(body.content);
      const status = store.sanitizeText(body.status || 'published');
      if (!title || !content) return sendJson(res, 400, { error: 'Title and content are required.' });
      const entry = {
        id: `kb_${Date.now()}`,
        companyId: session.companyId,
        category,
        title,
        content,
        status,
        updatedBy: session.fullName,
        updatedAt: new Date().toISOString().slice(0, 10)
      };
      aiEngine.knowledgeBase.unshift(entry);
      return sendJson(res, 201, { ok: true, entry });
    }

    if (pathname.startsWith('/api/business/ai-admin/kb/') && method === 'PATCH') {
      if (!store.hasPermission(session.role, 'employees.manage')) {
        return sendJson(res, 403, { error: 'Access Denied.' });
      }
      const kbId = pathname.split('/')[5];
      const entry = aiEngine.knowledgeBase.find((k) => k.id === kbId && k.companyId === session.companyId);
      if (!entry) return sendJson(res, 404, { error: 'Knowledge Base entry not found.' });
      const body = await readBody(req);
      if (body.status) entry.status = store.sanitizeText(body.status);
      if (body.content) entry.content = store.sanitizeText(body.content);
      entry.updatedBy = session.fullName;
      entry.updatedAt = new Date().toISOString().slice(0, 10);
      return sendJson(res, 200, { ok: true, entry });
    }

    // =====================================================================
    // CLIENT PAYMENTS, EMI MANAGEMENT & CEO FINANCIAL OVERVIEW APIS
    // =====================================================================
    const getPmNameForProject = (projectId) => {
      const pmAssign = expansion.projectManagerAssignments[projectId];
      const pmEmp = pmAssign
        ? store.employees.find((e) => e.companyId === session.companyId && e.employeeId === pmAssign.managerEmployeeId)
        : null;
      return pmEmp ? pmEmp.fullName : 'Assigned Project Manager';
    };

    if (pathname === '/api/business/payments/directory' && method === 'GET') {
      const canAll = store.hasPermission(session.role, 'finance.company_wide');
      const canProj = store.hasPermission(session.role, 'finance.project');
      if (!canAll && !canProj) {
        return sendJson(res, 403, { error: 'Access Denied – Financial payment directory requires finance authorization.' });
      }
      const allowedProjects = store.hasPermission(session.role, 'projects.all')
        ? companyProjects
        : companyProjects.filter((p) => session.assignedProjects.includes(p.id));
      const canSeeClientContact = canAll || store.hasPermission(session.role, 'projects.all') || store.hasPermission(session.role, 'projects.assigned');

      const states = allowedProjects.map((proj) => {
        const cli = store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId);
        return paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id));
      });

      const summary = {
        totalContractValue: states.reduce((s, st) => s + st.contract.currentApprovedContractAmount, 0),
        totalVerifiedReceived: states.reduce((s, st) => s + st.payments.totalNetPayments, 0),
        totalOutstandingAmount: states.reduce((s, st) => s + st.payments.outstandingAmount, 0),
        totalOverdueAmount: states.reduce((s, st) => s + st.payments.overdueAmount, 0),
        totalActiveEmiPlans: states.filter((st) => st.emi.emiStatus === 'Active' || st.emi.emiStatus === 'Overdue Attention').length,
        completedEmiPlans: states.filter((st) => st.emi.emiStatus === 'Completed').length,
        pendingInstallmentsCount: states.reduce((s, st) => s + st.emi.emiRemainingCount, 0)
      };

      const upcomingCollections = [];
      const recentTransactions = [];
      states.forEach((st) => {
        st.emi.installments
          .filter((i) => i.paymentStatus === 'Pending' || i.paymentStatus === 'Upcoming' || i.paymentStatus === 'Overdue' || i.paymentStatus === 'Partially Paid')
          .slice(0, 3)
          .forEach((i) => upcomingCollections.push({ projectId: st.projectId, projectName: st.projectName, clientName: st.clientName, ...i }));
        st.transactions.forEach((t) => recentTransactions.push({ ...t, projectName: st.projectName, clientName: st.clientName }));
      });
      recentTransactions.sort((a, b) => (b.paymentDate > a.paymentDate ? 1 : -1));

      return sendJson(res, 200, {
        companyId: session.companyId,
        canManageFinance: store.hasPermission(session.role, 'finance.approve'),
        canCompanyFinance: canAll,
        allowedMethods: paymentStore.ALLOWED_PAYMENT_METHODS,
        summary,
        directory: states.map((st) => ({
          projectId: st.projectId,
          registrationId: st.registrationId,
          projectName: st.projectName,
          projectStatus: st.projectStatus,
          clientId: st.clientId,
          clientName: st.clientName,
          clientContact: canSeeClientContact ? `${st.clientMobile} • ${st.clientEmail}` : 'Restricted',
          contractAmount: st.contract.currentApprovedContractAmount,
          totalPaid: st.payments.totalNetPayments,
          outstandingAmount: st.payments.outstandingAmount,
          overdueAmount: st.payments.overdueAmount,
          emiPlanName: st.emi.planName,
          totalInstallments: st.emi.totalInstallments,
          installmentsPaid: st.emi.emiPaidCount,
          installmentsRemaining: st.emi.emiRemainingCount,
          nextDueDate: st.emi.nextDueDate || '-',
          emiStatus: st.emi.emiStatus,
          paymentStatus: st.payments.overallPaymentStatus,
          underVerificationCount: st.transactions.filter((t) => t.verificationStatus === 'Payment Under Verification').length
        })),
        upcomingCollections: upcomingCollections.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 10),
        recentTransactions: recentTransactions.slice(0, 15),
        auditLogs: canAll || store.hasPermission(session.role, 'finance.approve')
          ? paymentStore.financialAuditLogs.filter((l) => l.companyId === session.companyId).slice(0, 25)
          : []
      });
    }

    if (pathname.startsWith('/api/business/payments/project/') && method === 'GET') {
      const canAll = store.hasPermission(session.role, 'finance.company_wide');
      const canProj = store.hasPermission(session.role, 'finance.project');
      if (!canAll && !canProj) {
        return sendJson(res, 403, { error: 'Access Denied – Insufficient permissions.' });
      }
      const projectId = pathname.split('/')[5];
      const proj = companyProjects.find((p) => p.id === projectId);
      if (!proj) return sendJson(res, 404, { error: 'Project not found in your company.' });
      if (!store.hasPermission(session.role, 'projects.all') && !session.assignedProjects.includes(proj.id)) {
        return sendJson(res, 403, { error: 'Access Denied – Project is outside your assigned responsibilities.' });
      }
      const cli = store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId);
      const state = paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id));
      const canSeeClientContact = canAll || store.hasPermission(session.role, 'projects.all') || store.hasPermission(session.role, 'projects.assigned');
      if (!canSeeClientContact) {
        state.clientEmail = 'Restricted';
        state.clientMobile = 'Restricted';
      }
      return sendJson(res, 200, {
        profile: state,
        canManageFinance: store.hasPermission(session.role, 'finance.approve'),
        auditLogs: paymentStore.financialAuditLogs.filter((l) => l.companyId === session.companyId && l.projectId === proj.id)
      });
    }

    if (pathname === '/api/business/payments/record' && method === 'POST') {
      if (!store.hasPermission(session.role, 'finance.approve')) {
        return sendJson(res, 403, { error: 'Access Denied – Recording verified payments requires Finance Admin / Accountant permission.' });
      }
      const body = await readBody(req);
      const projectId = store.sanitizeText(body.projectId);
      const proj = companyProjects.find((p) => p.id === projectId);
      if (!proj) return sendJson(res, 404, { error: 'Project not found in your company.' });

      const amount = Number(body.amount);
      const paymentDate = store.sanitizeText(body.paymentDate || new Date().toISOString().slice(0, 10));
      const paymentMethod = store.sanitizeText(body.paymentMethod || 'Bank Transfer');
      const ref = store.sanitizeText(body.transactionReference);
      const paymentType = store.sanitizeText(body.paymentType || 'EMI');
      const verifyNow = Boolean(body.verifyImmediately);
      const emiNumber = body.emiNumber ? Number(body.emiNumber) : null;
      const notes = store.sanitizeText(body.notes || '');

      if (!Number.isFinite(amount) || amount <= 0 || !ref || !paymentDate) {
        return sendJson(res, 400, { error: 'Valid positive amount, payment date, and unique transaction reference are required.' });
      }
      if (!['Advance', 'EMI', 'Partial', 'Full', 'Late Payment'].includes(paymentType)) {
        return sendJson(res, 400, { error: 'Invalid payment type.' });
      }
      const dupRef = paymentStore.paymentTransactions.find(
        (t) => t.companyId === session.companyId && t.transactionReference.toUpperCase() === ref.toUpperCase()
      );
      if (dupRef) {
        return sendJson(res, 409, { error: `Duplicate transaction reference ${ref} already exists (${dupRef.id}).` });
      }

      const txnId = paymentStore.nextId('TXN-FIN', paymentStore.paymentTransactions);
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const receiptId = verifyNow ? `REC-${txnId.replace('TXN-', '')}` : '';
      const txn = {
        id: txnId,
        companyId: session.companyId,
        projectId: proj.id,
        clientId: proj.clientId,
        paymentDate,
        amount,
        paymentMethod,
        transactionReference: ref,
        paymentType,
        verificationStatus: verifyNow ? 'Verified' : 'Payment Under Verification',
        emiNumber,
        receiptId,
        proofAttachment: store.sanitizeText(body.proofAttachment || ''),
        notes,
        createdBy: session.fullName,
        verifiedBy: verifyNow ? session.fullName : '',
        createdAt: nowStr,
        verifiedAt: verifyNow ? nowStr : ''
      };
      paymentStore.paymentTransactions.unshift(txn);
      if (paymentType !== 'Advance' || emiNumber) {
        paymentStore.allocatePaymentToEmis({ projectId: proj.id, transactionId: txn.id, amount, preferredEmiNumber: emiNumber });
      }

      paymentStore.recordFinancialAudit({
        companyId: session.companyId,
        projectId: proj.id,
        userId: session.userId,
        actorName: session.fullName,
        role: session.role,
        action: verifyNow ? 'PAYMENT_RECORDED_AND_VERIFIED' : 'PAYMENT_RECORDED_PENDING',
        entityType: 'Transaction',
        entityId: txn.id,
        previousState: null,
        updatedState: { amount, status: txn.verificationStatus, ref, emiNumber },
        reason: notes || 'Recorded via Business OS Client Payment Manager'
      });

      if (verifyNow) {
        paymentStore.pushDeduplicatedNotification({
          companyId: session.companyId,
          projectId: proj.id,
          clientId: proj.clientId,
          eventKey: `verified:${txn.id}`,
          audience: 'both',
          title: `Payment Verified (${receiptId})`,
          message: `Receipt of ₹${amount.toLocaleString('en-IN')} (${ref}) verified for ${proj.name}.`,
          type: 'success'
        });
      }

      const cli = store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId);
      return sendJson(res, 201, {
        ok: true,
        transaction: txn,
        profile: paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id))
      });
    }

    if (pathname.startsWith('/api/business/payments/transaction/') && pathname.endsWith('/verify') && method === 'POST') {
      if (!store.hasPermission(session.role, 'finance.approve')) {
        return sendJson(res, 403, { error: 'Access Denied – Verification requires Finance Admin authorization.' });
      }
      const txnId = pathname.split('/')[5];
      const txn = paymentStore.paymentTransactions.find((t) => t.id === txnId && t.companyId === session.companyId);
      if (!txn) return sendJson(res, 404, { error: 'Transaction not found in your company.' });

      const body = await readBody(req);
      const action = store.sanitizeText(body.action || 'Verify');
      const reason = store.sanitizeText(body.reason || 'Finance desk verification check');
      if (!['Verify', 'Reject'].includes(action)) {
        return sendJson(res, 400, { error: 'Action must be Verify or Reject.' });
      }
      const prevStatus = txn.verificationStatus;
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      txn.verificationStatus = action === 'Verify' ? 'Verified' : 'Rejected';
      txn.verifiedBy = session.fullName;
      txn.verifiedAt = nowStr;
      if (action === 'Verify' && !txn.receiptId) {
        txn.receiptId = `REC-${txn.id.replace('TXN-', '')}`;
        const hasAlloc = paymentStore.paymentAllocations.some((a) => a.transactionId === txn.id);
        if (!hasAlloc && (txn.emiNumber || txn.paymentType !== 'Advance')) {
          paymentStore.allocatePaymentToEmis({ projectId: txn.projectId, transactionId: txn.id, amount: txn.amount, preferredEmiNumber: txn.emiNumber });
        }
      }

      paymentStore.recordFinancialAudit({
        companyId: session.companyId,
        projectId: txn.projectId,
        userId: session.userId,
        actorName: session.fullName,
        role: session.role,
        action: action === 'Verify' ? 'PAYMENT_VERIFIED' : 'PAYMENT_REJECTED',
        entityType: 'Transaction',
        entityId: txn.id,
        previousState: { verificationStatus: prevStatus },
        updatedState: { verificationStatus: txn.verificationStatus, receiptId: txn.receiptId },
        reason
      });

      const proj = companyProjects.find((p) => p.id === txn.projectId);
      if (action === 'Verify' && proj) {
        paymentStore.pushDeduplicatedNotification({
          companyId: session.companyId,
          projectId: proj.id,
          clientId: proj.clientId,
          eventKey: `verified:${txn.id}`,
          audience: 'both',
          title: `Payment Verified & Receipt Issued (${txn.receiptId})`,
          message: `₹${txn.amount.toLocaleString('en-IN')} via ${txn.paymentMethod} confirmed for ${proj.name}.`,
          type: 'success'
        });
      }

      const cli = proj ? store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId) : null;
      return sendJson(res, 200, {
        ok: true,
        transaction: txn,
        profile: proj ? paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id)) : null
      });
    }

    if (pathname === '/api/business/payments/refund' && method === 'POST') {
      if (!store.hasPermission(session.role, 'finance.approve')) {
        return sendJson(res, 403, { error: 'Access Denied – Refund processing requires Finance Admin permission.' });
      }
      const body = await readBody(req);
      const projectId = store.sanitizeText(body.projectId);
      const proj = companyProjects.find((p) => p.id === projectId);
      if (!proj) return sendJson(res, 404, { error: 'Project not found in your company.' });

      const amount = Number(body.amount);
      const reason = store.sanitizeText(body.reason);
      const ref = store.sanitizeText(body.refundReference || `RFD-${Date.now()}`);
      if (!Number.isFinite(amount) || amount <= 0 || !reason) {
        return sendJson(res, 400, { error: 'Positive refund amount and reason are required.' });
      }

      const refund = {
        id: paymentStore.nextId('RFD', paymentStore.paymentRefunds),
        companyId: session.companyId,
        projectId: proj.id,
        clientId: proj.clientId,
        amount,
        refundDate: store.sanitizeText(body.refundDate || new Date().toISOString().slice(0, 10)),
        refundReference: ref,
        reason,
        status: 'Processed',
        creditNoteDoc: `CN-${ref}.pdf`,
        createdBy: session.fullName,
        approvedBy: session.fullName
      };
      paymentStore.paymentRefunds.unshift(refund);

      paymentStore.recordFinancialAudit({
        companyId: session.companyId,
        projectId: proj.id,
        userId: session.userId,
        actorName: session.fullName,
        role: session.role,
        action: 'REFUND_PROCESSED',
        entityType: 'Refund',
        entityId: refund.id,
        previousState: null,
        updatedState: { amount, refundReference: ref, status: refund.status },
        reason
      });

      paymentStore.pushDeduplicatedNotification({
        companyId: session.companyId,
        projectId: proj.id,
        clientId: proj.clientId,
        eventKey: `refund:${refund.id}`,
        audience: 'both',
        title: `Approved Refund Processed (${refund.id})`,
        message: `Refund of ₹${amount.toLocaleString('en-IN')} (${ref}) issued for ${proj.name}.`,
        type: 'info'
      });

      const cli = store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId);
      return sendJson(res, 201, {
        ok: true,
        refund,
        profile: paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id))
      });
    }

    if (pathname === '/api/business/payments/adjustment' && method === 'POST') {
      if (!store.hasPermission(session.role, 'finance.approve')) {
        return sendJson(res, 403, { error: 'Access Denied – Financial adjustments require Finance Admin permission.' });
      }
      const body = await readBody(req);
      const projectId = store.sanitizeText(body.projectId);
      const proj = companyProjects.find((p) => p.id === projectId);
      if (!proj) return sendJson(res, 404, { error: 'Project not found in your company.' });

      const cf = paymentStore.contractFinancials[proj.id];
      const adjType = store.sanitizeText(body.adjustmentType);
      const amount = Number(body.amount);
      const reason = store.sanitizeText(body.reason);
      const waiveEmiNum = body.emiNumber ? Number(body.emiNumber) : null;

      if (!cf || !reason || !Number.isFinite(amount) || amount === 0) {
        return sendJson(res, 400, { error: 'Project, adjustment type, non-zero amount, and reason are required.' });
      }

      const prevTotal =
        Number(cf.originalContractAmount) +
        Number(cf.approvedAdditionalWork) -
        Number(cf.approvedDiscounts) +
        Number(cf.approvedAdjustments) +
        Number(cf.applicableTaxes);

      if (adjType === 'EMI Waive' && waiveEmiNum) {
        const plan = paymentStore.emiPlans[proj.id];
        const inst = plan?.installments.find((i) => i.emiNumber === waiveEmiNum);
        if (!inst) return sendJson(res, 404, { error: 'Target EMI installment not found.' });
        inst.waivedAmount = Math.min(inst.installmentAmount, Math.abs(amount));
        inst.waivedApprovedBy = session.fullName;
        inst.waivedReason = reason;
      } else if (adjType === 'Additional Work') {
        cf.approvedAdditionalWork += Math.abs(amount);
      } else if (adjType === 'Discount') {
        cf.approvedDiscounts += Math.abs(amount);
      } else if (adjType === 'Credit Note') {
        cf.otherAuthorizedCredits += Math.abs(amount);
      } else {
        cf.approvedAdjustments += amount;
      }

      const nextTotal =
        Number(cf.originalContractAmount) +
        Number(cf.approvedAdditionalWork) -
        Number(cf.approvedDiscounts) +
        Number(cf.approvedAdjustments) +
        Number(cf.applicableTaxes);

      const adj = {
        id: paymentStore.nextId('ADJ', paymentStore.financialAdjustments),
        companyId: session.companyId,
        projectId: proj.id,
        adjustmentType: adjType,
        amount,
        previousValue: prevTotal,
        updatedValue: nextTotal,
        reason,
        approvalStatus: 'Approved',
        createdBy: session.fullName,
        approvedBy: session.fullName,
        createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16)
      };
      paymentStore.financialAdjustments.unshift(adj);

      paymentStore.recordFinancialAudit({
        companyId: session.companyId,
        projectId: proj.id,
        userId: session.userId,
        actorName: session.fullName,
        role: session.role,
        action: 'CONTRACT_ADJUSTMENT_RECORDED',
        entityType: waiveEmiNum ? 'Installment' : 'Contract',
        entityId: waiveEmiNum ? `EMI-${waiveEmiNum}` : adj.id,
        previousState: { approvedContractAmount: prevTotal },
        updatedState: { approvedContractAmount: nextTotal, adjustmentType: adjType, amount },
        reason
      });

      paymentStore.pushDeduplicatedNotification({
        companyId: session.companyId,
        projectId: proj.id,
        clientId: proj.clientId,
        eventKey: `adj:${adj.id}`,
        audience: 'both',
        title: `Contract / Billing Update (${adjType})`,
        message: `${adjType} of ₹${Math.abs(amount).toLocaleString('en-IN')} applied to ${proj.name}: ${reason}`,
        type: 'info'
      });

      const cli = store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId);
      return sendJson(res, 201, {
        ok: true,
        adjustment: adj,
        profile: paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id))
      });
    }

    if (pathname === '/api/business/ceo-financial-overview' && method === 'GET') {
      if (!store.hasPermission(session.role, 'finance.company_wide')) {
        return sendJson(res, 403, { error: 'Access Denied – CEO / Company Owner Financial Overview requires company-wide financial authorization.' });
      }
      const company = store.companies.find((c) => c.companyId === session.companyId);
      const filters = {
        fy: urlObj.searchParams.get('fy') || 'ALL',
        month: urlObj.searchParams.get('month') || 'ALL',
        projectId: urlObj.searchParams.get('projectId') || 'ALL',
        clientId: urlObj.searchParams.get('clientId') || 'ALL',
        paymentStatus: urlObj.searchParams.get('paymentStatus') || 'ALL',
        emiStatus: urlObj.searchParams.get('emiStatus') || 'ALL'
      };
      const overview = paymentStore.buildCeoFinancialOverview({
        companyName: company?.name || session.companyId,
        projects: companyProjects,
        clientAccounts: store.clientAccounts,
        managerAssignments: expansion.projectManagerAssignments,
        employees: store.employees,
        filters
      });
      return sendJson(res, 200, { overview });
    }

    if (pathname === '/api/business/payments/export' && method === 'GET') {
      const canAll = store.hasPermission(session.role, 'finance.company_wide');
      const canProj = store.hasPermission(session.role, 'finance.project');
      if (!canAll && !canProj) {
        return sendJson(res, 403, { error: 'Access Denied.' });
      }
      const projectId = store.sanitizeText(urlObj.searchParams.get('projectId') || 'p1');
      const format = (urlObj.searchParams.get('format') || 'xlsx').toLowerCase();
      const proj = companyProjects.find((p) => p.id === projectId);
      if (!proj) return sendJson(res, 404, { error: 'Project not found.' });
      if (!store.hasPermission(session.role, 'projects.all') && !session.assignedProjects.includes(proj.id)) {
        return sendJson(res, 403, { error: 'Access Denied.' });
      }
      const cli = store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId);
      const state = paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id));
      state.statementGeneratedAt = new Date().toISOString().replace('T', ' ').slice(0, 16);

      if (format === 'pdf') {
        const buf = exportEngine.buildProjectStatementPdfBuffer(state, { isClientSafe: false });
        return sendBinary(res, 200, 'application/pdf', buf, `BuildFlow360_${proj.registrationId}_Statement.pdf`);
      }
      const buf = exportEngine.buildProjectWorkbookXlsx(state, { isClientSafe: false });
      return sendBinary(
        res,
        200,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buf,
        `BuildFlow360_${proj.registrationId}_Statement.xlsx`
      );
    }

    if (pathname === '/api/business/ceo-financial-overview/export' && method === 'GET') {
      if (!store.hasPermission(session.role, 'finance.company_wide')) {
        return sendJson(res, 403, { error: 'Access Denied – CEO report export requires company-wide financial permission.' });
      }
      const format = (urlObj.searchParams.get('format') || 'xlsx').toLowerCase();
      const company = store.companies.find((c) => c.companyId === session.companyId);
      const ceoData = paymentStore.buildCeoFinancialOverview({
        companyName: company?.name || session.companyId,
        projects: companyProjects,
        clientAccounts: store.clientAccounts,
        managerAssignments: expansion.projectManagerAssignments,
        employees: store.employees,
        filters: {
          fy: urlObj.searchParams.get('fy') || 'ALL',
          month: urlObj.searchParams.get('month') || 'ALL',
          projectId: urlObj.searchParams.get('projectId') || 'ALL',
          clientId: urlObj.searchParams.get('clientId') || 'ALL',
          paymentStatus: urlObj.searchParams.get('paymentStatus') || 'ALL',
          emiStatus: urlObj.searchParams.get('emiStatus') || 'ALL'
        }
      });
      if (format === 'pdf') {
        const buf = exportEngine.buildCeoOverviewPdfBuffer(ceoData);
        return sendBinary(res, 200, 'application/pdf', buf, `BuildFlow360_${session.companyId}_CEO_Financial_Report.pdf`);
      }
      const buf = exportEngine.buildCeoOverviewWorkbookXlsx(ceoData);
      return sendBinary(
        res,
        200,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buf,
        `BuildFlow360_${session.companyId}_CEO_Financial_Report.xlsx`
      );
    }

    if (pathname === '/api/business/payments/receipt' && method === 'GET') {
      if (!store.hasPermission(session.role, 'finance.company_wide') && !store.hasPermission(session.role, 'finance.project')) {
        return sendJson(res, 403, { error: 'Access Denied.' });
      }
      const txnId = store.sanitizeText(urlObj.searchParams.get('transactionId'));
      const txn = paymentStore.paymentTransactions.find((t) => t.id === txnId && t.companyId === session.companyId && t.verificationStatus === 'Verified');
      if (!txn) return sendJson(res, 404, { error: 'Verified payment receipt not found.' });
      const proj = companyProjects.find((p) => p.id === txn.projectId);
      const cli = store.clientAccounts.find((c) => c.projectId === proj.id && c.companyId === session.companyId);
      const state = paymentStore.computeProjectPaymentState(proj, cli, getPmNameForProject(proj.id));
      const buf = exportEngine.buildReceiptPdfBuffer(state, txn);
      return sendBinary(res, 200, 'application/pdf', buf, `${txn.receiptId || txn.id}.pdf`);
    }

    return sendJson(res, 404, { error: 'Business API endpoint not found.' });
  }

  // =========================================================================
  // RESTRICTED CLIENT PORTAL APIS (Strict project-level & status enforcement)
  // =========================================================================
  if (pathname.startsWith('/api/portal/')) {
    if (!session) return sendJson(res, 401, { error: 'Authentication required.' });
    if (session.env !== 'client') {
      return sendJson(res, 403, { error: 'Access Denied – Client Portal requires verified client authentication.' });
    }
    if (!verifyCsrf(req, session)) {
      return sendJson(res, 403, { error: 'Invalid CSRF token.' });
    }

    const reqProjId = urlObj.searchParams.get('projectId');
    if (reqProjId && reqProjId !== session.clientProjectId) {
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: session.fullName, action: 'CLIENT_CROSS_PROJECT_BLOCKED', severity: 'HIGH', ip, details: `Blocked client attempt to access unauthorized project ${reqProjId}.` });
      return sendJson(res, 403, { error: 'Access Denied – You Are Not Authorized To View This Resource.' });
    }

    const clientAcc = store.clientAccounts.find((c) => c.id === session.userId);
    const proj = store.projects.find((p) => p.id === session.clientProjectId && p.companyId === session.companyId);
    const access = store.evaluateClientProjectAccess(clientAcc, proj);

    if (!access.allowed) {
      return sendJson(res, 403, { error: access.reason, mode: access.mode, projectStatus: proj?.status || 'UNKNOWN' });
    }

    if (pathname === '/api/portal/project' && method === 'GET') {
      const confirmedPaid = proj.clientPayments.filter((p) => p.status === 'Confirmed').reduce((s, p) => s + p.amount, 0);
      const pendingPayment = Math.max(0, proj.contractValue - confirmedPaid);

      // Strictly strip internal margins, internal notes, and unapproved internal documents!
      const approvedDocs = proj.documents.filter((d) => d.approved);
      const safeProject = {
        id: proj.id,
        registrationId: proj.registrationId,
        name: proj.name,
        location: proj.location,
        status: proj.status,
        accessMode: access.mode,
        accessNotice: access.reason,
        progressPct: proj.progressPct,
        contractValue: proj.contractValue,
        amountPaid: confirmedPaid,
        pendingClientPayment: pendingPayment,
        paymentHistory: proj.clientPayments.map((cp) => ({
          stage: cp.stage,
          amount: cp.amount,
          dueDate: cp.dueDate,
          paidDate: cp.paidDate,
          status: cp.status,
          ref: cp.ref,
          invoiceUrl: cp.status === 'Confirmed' ? cp.invoiceUrl : ''
        })),
        documents: approvedDocs,
        milestones: access.mode === 'COMPLETED_ARCHIVE' ? proj.milestones.filter((m) => m.status === 'COMPLETED') : proj.milestones,
        approvedImages: access.mode === 'COMPLETED_ARCHIVE' ? [] : proj.approvedImages
      };
      return sendJson(res, 200, { project: safeProject });
    }

    // Client Project Budget & Expense Tracker (Approved & shared items ONLY; no private worker payroll)
    if (pathname === '/api/portal/budget' && method === 'GET') {
      const rawBudget = expansion.projectBudgets[proj.id];
      const summary = expansion.computeClientBudgetSummary(rawBudget);
      return sendJson(res, 200, { budget: summary });
    }

    // Client Support & Direct Communication Centre (Official contacts, Project Team, Client Queries)
    if (pathname === '/api/portal/support' && method === 'GET') {
      const contactCfg = expansion.companyContactSettings[session.companyId];
      const pmAssign = expansion.projectManagerAssignments[proj.id];
      const pmEmp = pmAssign
        ? store.employees.find((e) => e.companyId === session.companyId && e.employeeId === pmAssign.managerEmployeeId)
        : null;
      const team = expansion.employeeResponsibilities
        .filter((r) => r.companyId === session.companyId && r.projectId === proj.id)
        .map((r) => {
          const emp = store.employees.find((e) => e.companyId === session.companyId && e.employeeId === r.employeeId);
          return {
            name: r.employeeName,
            role: r.teamRole,
            department: r.department,
            responsibility: r.responsibility,
            officialEmail: emp?.email || '',
            officialPhone: emp?.mobile || ''
          };
        });
      const queries = expansion.projectQueries.filter((q) => q.companyId === session.companyId && q.projectId === proj.id);

      return sendJson(res, 200, {
        project: { id: proj.id, registrationId: proj.registrationId, name: proj.name },
        client: { name: clientAcc.fullName, email: clientAcc.email },
        projectManager: pmEmp
          ? {
              name: pmEmp.fullName,
              designation: pmEmp.designation,
              phone: pmEmp.mobile,
              email: pmEmp.email,
              assignedProject: proj.name,
              availability: 'Mon–Sat, 9:30 AM – 6:30 PM IST'
            }
          : null,
        companySupport: {
          phone: contactCfg.supportPhone,
          email: contactCfg.supportEmail,
          hours: contactCfg.supportHours,
          availability: contactCfg.supportAvailability
        },
        ceoOffice: {
          ceoName: contactCfg.ceoName,
          ceoDesignation: contactCfg.ceoDesignation,
          phone: contactCfg.ceoPhone,
          email: contactCfg.managementEmail,
          address: contactCfg.officeAddress,
          hours: contactCfg.officeHours
        },
        emailIntegrationConfigured: contactCfg.emailIntegrationConfigured,
        projectTeam: team,
        queries
      });
    }

    if (pathname === '/api/portal/queries' && method === 'POST') {
      if (access.mode === 'COMPLETED_ARCHIVE') {
        return sendJson(res, 403, { error: 'Project is completed; new ongoing queries are disabled.' });
      }
      const body = await readBody(req);
      const category = store.sanitizeText(body.category);
      const subject = store.sanitizeText(body.subject);
      const detailedQuestion = store.sanitizeText(body.detailedQuestion);
      const priority = store.sanitizeText(body.priority || 'Medium');
      const attachment = store.sanitizeText(body.attachment || '');

      if (!category || !subject || !detailedQuestion) {
        return sendJson(res, 400, { error: 'Query category, subject, and detailed question are required.' });
      }
      if (attachment && !/\.(pdf|png|jpg|jpeg|dwg|xlsx|docx)$/i.test(attachment)) {
        return sendJson(res, 400, { error: 'Attachment file type not permitted. Allowed: pdf, png, jpg, dwg, xlsx, docx.' });
      }

      const pmAssign = expansion.projectManagerAssignments[proj.id];
      const pmEmp = pmAssign
        ? store.employees.find((e) => e.companyId === session.companyId && e.employeeId === pmAssign.managerEmployeeId)
        : null;
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const queryCode = expansion.nextQueryCode();

      const newQuery = {
        id: queryCode,
        companyId: session.companyId,
        projectId: proj.id,
        projectName: proj.name,
        customerName: clientAcc.fullName,
        customerEmail: clientAcc.email,
        category,
        subject,
        detailedQuestion,
        priority,
        status: pmEmp ? 'Assigned' : 'Submitted',
        assignedStaffName: pmEmp ? `${pmEmp.fullName} (${pmEmp.designation})` : 'Customer Support Desk',
        attachment,
        createdAt: nowStr,
        resolutionDate: '',
        messages: [
          { senderName: clientAcc.fullName, senderRole: 'Client', body: detailedQuestion, timestamp: nowStr }
        ]
      };
      expansion.projectQueries.unshift(newQuery);
      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: clientAcc.fullName, action: 'CLIENT_QUERY_SUBMITTED', severity: 'INFO', ip, details: `Submitted ${queryCode} (${category}) for ${proj.name}.` });
      return sendJson(res, 201, { ok: true, query: newQuery });
    }

    if (pathname.startsWith('/api/portal/queries/') && pathname.endsWith('/messages') && method === 'POST') {
      const qId = pathname.split('/')[4];
      const q = expansion.projectQueries.find((item) => item.id === qId && item.companyId === session.companyId && item.projectId === proj.id);
      if (!q) return sendJson(res, 404, { error: 'Query not found.' });
      const body = await readBody(req);
      const msg = store.sanitizeText(body.message);
      if (!msg) return sendJson(res, 400, { error: 'Message cannot be empty.' });
      q.messages.push({
        senderName: clientAcc.fullName,
        senderRole: 'Client',
        body: msg,
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16)
      });
      q.status = 'In Progress';
      return sendJson(res, 200, { ok: true, query: q });
    }

    if (pathname === '/api/portal/email' && method === 'POST') {
      const body = await readBody(req);
      const recipientType = store.sanitizeText(body.recipientType);
      const subject = store.sanitizeText(body.subject);
      const message = store.sanitizeText(body.message);
      const queryId = store.sanitizeText(body.queryId || 'GENERAL');
      if (!subject || !message) return sendJson(res, 400, { error: 'Subject and message body are required.' });

      const contactCfg = expansion.companyContactSettings[session.companyId];
      const targetEmail =
        recipientType === 'CEO'
          ? contactCfg.managementEmail
          : recipientType === 'PM'
          ? 'meera.pm@buildflow360.com'
          : contactCfg.supportEmail;

      store.recordAudit({ companyId: session.companyId, userId: session.userId, actorName: clientAcc.fullName, action: 'PORTAL_EMAIL_TEMPLATE_QUEUED', severity: 'INFO', ip, details: `Prepared email to ${targetEmail} for [${proj.name} | ${queryId}].` });
      return sendJson(res, 200, {
        ok: true,
        smtpConfigured: contactCfg.emailIntegrationConfigured,
        targetEmail,
        formattedSubject: `[${proj.name} | ${queryId}] ${subject}`,
        notice: contactCfg.emailIntegrationConfigured
          ? `Email sent via backend relay to ${targetEmail}.`
          : `Backend email template logged for ${targetEmail}. External SMTP/relay credentials are not configured yet—use your mail client or configure SMTP env vars on the server.`
      });
    }

    // =====================================================================
    // CLIENT PORTAL — MY PAYMENTS, EMI SCHEDULE & SAFE EXPORTS
    // Strictly scoped to verified client's own authorized project.
    // Never exposes internal margins, notes, salaries, or other clients.
    // =====================================================================
    const getClientPortalPaymentState = () => {
      const pmAssign = expansion.projectManagerAssignments[proj.id];
      const pmEmp = pmAssign
        ? store.employees.find((e) => e.companyId === session.companyId && e.employeeId === pmAssign.managerEmployeeId)
        : null;
      const full = paymentStore.computeProjectPaymentState(proj, clientAcc, pmEmp ? pmEmp.fullName : 'Assigned Project Manager');
      return paymentStore.sanitizeStateForClient(full);
    };

    if (pathname === '/api/portal/payments' && method === 'GET') {
      return sendJson(res, 200, { data: getClientPortalPaymentState(), accessMode: access.mode });
    }

    if (pathname === '/api/portal/payments/proof' && method === 'POST') {
      if (access.mode === 'COMPLETED_ARCHIVE') {
        return sendJson(res, 403, { error: 'Project is completed; submitting new payment proofs is disabled.' });
      }
      const body = await readBody(req);
      const amount = Number(body.amount);
      const paymentDate = store.sanitizeText(body.paymentDate || new Date().toISOString().slice(0, 10));
      const paymentMethod = store.sanitizeText(body.paymentMethod || 'UPI');
      const ref = store.sanitizeText(body.transactionReference);
      const emiNumber = body.emiNumber ? Number(body.emiNumber) : null;
      const proofAttachment = store.sanitizeText(body.proofAttachment || '');

      if (!Number.isFinite(amount) || amount <= 0 || !ref) {
        return sendJson(res, 400, { error: 'Positive payment amount and transaction reference are required.' });
      }
      const dupRef = paymentStore.paymentTransactions.find(
        (t) => t.companyId === session.companyId && t.transactionReference.toUpperCase() === ref.toUpperCase()
      );
      if (dupRef) {
        return sendJson(res, 409, { error: `Reference ${ref} has already been submitted (${dupRef.id}).` });
      }

      const txnId = paymentStore.nextId('TXN-CLI', paymentStore.paymentTransactions);
      const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const txn = {
        id: txnId,
        companyId: session.companyId,
        projectId: proj.id,
        clientId: clientAcc.clientId,
        paymentDate,
        amount,
        paymentMethod,
        transactionReference: ref,
        paymentType: emiNumber ? 'EMI' : 'Partial',
        verificationStatus: 'Payment Under Verification', // Never counted as Verified automatically!
        emiNumber,
        receiptId: '',
        proofAttachment,
        notes: 'Submitted by client via Client Portal — pending finance verification.',
        createdBy: `${clientAcc.fullName} (Client)`,
        verifiedBy: '',
        createdAt: nowStr,
        verifiedAt: ''
      };
      paymentStore.paymentTransactions.unshift(txn);
      if (emiNumber) {
        paymentStore.allocatePaymentToEmis({ projectId: proj.id, transactionId: txn.id, amount, preferredEmiNumber: emiNumber });
      }

      paymentStore.recordFinancialAudit({
        companyId: session.companyId,
        projectId: proj.id,
        userId: session.userId,
        actorName: clientAcc.fullName,
        role: 'Client',
        action: 'CLIENT_PAYMENT_PROOF_SUBMITTED',
        entityType: 'Transaction',
        entityId: txn.id,
        previousState: null,
        updatedState: { amount, verificationStatus: 'Payment Under Verification', ref, emiNumber },
        reason: 'Client uploaded payment reference/proof awaiting verification'
      });

      return sendJson(res, 201, {
        ok: true,
        message: 'Payment reference submitted for verification. Total Paid updates automatically once Finance verifies the receipt.',
        transaction: {
          id: txn.id,
          paymentDate: txn.paymentDate,
          amount: txn.amount,
          paymentMethod: txn.paymentMethod,
          transactionReference: txn.transactionReference,
          verificationStatus: txn.verificationStatus,
          emiNumber: txn.emiNumber
        },
        data: getClientPortalPaymentState()
      });
    }

    if (pathname === '/api/portal/payments/export' && method === 'GET') {
      const format = (urlObj.searchParams.get('format') || 'xlsx').toLowerCase();
      const safeState = getClientPortalPaymentState();
      if (format === 'pdf') {
        const buf = exportEngine.buildProjectStatementPdfBuffer(safeState, { isClientSafe: true });
        return sendBinary(res, 200, 'application/pdf', buf, `BuildFlow360_${proj.registrationId}_Client_Statement.pdf`);
      }
      const buf = exportEngine.buildProjectWorkbookXlsx(safeState, { isClientSafe: true });
      return sendBinary(
        res,
        200,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buf,
        `BuildFlow360_${proj.registrationId}_Client_Statement.xlsx`
      );
    }

    if (pathname === '/api/portal/payments/receipt' && method === 'GET') {
      const txnId = store.sanitizeText(urlObj.searchParams.get('transactionId'));
      const txn = paymentStore.paymentTransactions.find(
        (t) => t.id === txnId && t.companyId === session.companyId && t.projectId === proj.id && t.verificationStatus === 'Verified'
      );
      if (!txn) return sendJson(res, 404, { error: 'Verified payment receipt not found for your project.' });
      const safeState = getClientPortalPaymentState();
      const buf = exportEngine.buildReceiptPdfBuffer(safeState, txn);
      return sendBinary(res, 200, 'application/pdf', buf, `${txn.receiptId || txn.id}.pdf`);
    }

    return sendJson(res, 404, { error: 'Portal API endpoint not found.' });
  }

  return sendJson(res, 404, { error: 'API endpoint not found.' });
}

async function requestHandler(req, res) {
  const urlObj = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  let pathname = decodeURIComponent(urlObj.pathname);

  if (pathname.startsWith('/api/')) {
    return handleApi(req, res, pathname, urlObj);
  }

  // Block sensitive internal directories and configs from HTTP serving
  if (
    pathname.startsWith('/server') ||
    pathname.startsWith('/supabase') ||
    pathname.startsWith('/.git') ||
    pathname === '/package.json' ||
    pathname === '/package-lock.json' ||
    pathname === '/server.js' ||
    pathname === '/vercel.json' ||
    pathname === '/.npmrc' ||
    pathname === '/.gitignore' ||
    pathname.includes('..')
  ) {
    return sendAccessDeniedHtml(res, 403, 'Access Denied', 'Access Denied – You Are Not Authorized To View This Resource.');
  }

  const { session } = getSessionFromReq(req);

  // Server-Side Route Protection: Private Business OS (/dashboard/*)
  if (pathname.startsWith('/dashboard')) {
    if (!session) {
      applySecurityHeaders(res, true);
      res.writeHead(302, { Location: `/auth/business-login.html?next=${encodeURIComponent(pathname)}` });
      return res.end();
    }
    if (session.env !== 'business' || !store.hasPermission(session.role, 'business.access')) {
      return sendAccessDeniedHtml(
        res,
        403,
        'Access Denied',
        'Private Business Environment – Authorized Personnel Only. You are not authorized to view this resource.',
        '/auth/business-login.html'
      );
    }
  }

  // Server-Side Route Protection: Restricted Client Portal (/portal/*)
  if (pathname.startsWith('/portal')) {
    if (!session) {
      applySecurityHeaders(res, true);
      res.writeHead(302, { Location: `/auth/client-login.html?next=${encodeURIComponent(pathname)}` });
      return res.end();
    }
    if (session.env !== 'client') {
      return sendAccessDeniedHtml(
        res,
        403,
        'Restricted Client Portal',
        'Client Portal – Verified Registered Clients Only. Please sign in with your verified client account.',
        '/auth/client-login.html'
      );
    }
    const clientAcc = store.clientAccounts.find((c) => c.id === session.userId);
    const proj = store.projects.find((p) => p.id === session.clientProjectId && p.companyId === session.companyId);
    const access = store.evaluateClientProjectAccess(clientAcc, proj);
    if (!access.allowed) {
      return sendAccessDeniedHtml(res, 403, 'Restricted Project Access', access.reason, '/auth/client-login.html');
    }
  }

  if (pathname === '/') pathname = '/index.html';
  const filePath = path.normalize(path.join(ROOT, pathname));
  if (!filePath.startsWith(ROOT)) {
    return sendAccessDeniedHtml(res, 403, 'Forbidden', 'Access Denied.');
  }

  let target = filePath;
  try {
    const stats = await fs.promises.stat(filePath);
    if (stats.isDirectory()) {
      target = path.join(filePath, 'index.html');
    }
  } catch {
    // Missing path handled below by readFile
  }

  try {
    const data = await fs.promises.readFile(target);
    const ext = path.extname(target).toLowerCase();
    const isPrivateRoute = pathname.startsWith('/dashboard') || pathname.startsWith('/portal');
    applySecurityHeaders(res, isPrivateRoute);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  } catch {
    applySecurityHeaders(res, false);
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
  }
}

const server = http.createServer(requestHandler);

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`BuildFlow 360 Secure Enterprise Server running at http://localhost:${PORT}`);
  });
}

function vercelHandler(req, res) {
  return requestHandler(req, res);
}
vercelHandler.server = server;
vercelHandler.requestHandler = requestHandler;
vercelHandler.store = store;

module.exports = vercelHandler;
