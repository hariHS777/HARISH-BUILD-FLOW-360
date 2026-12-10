/**
 * BUILDFLOW 360 — Enterprise Security Store
 * Provides Argon2id password hashing, MFA verification, rate limiting, account lockout,
 * multi-company tenant isolation, RBAC permissions, project-status client access rules,
 * HttpOnly session management, and tamper-resistant audit logging.
 */
const crypto = require('crypto');

const ARGON2_OPTS = {
  parallelism: 1,
  tagLength: 32,
  memory: 16384,
  passes: 2
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.argon2Sync('argon2id', {
    message: String(password),
    nonce: salt,
    ...ARGON2_OPTS
  });
  return `argon2id$${salt.toString('hex')}$${derived.toString('hex')}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'argon2id') return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  const actual = crypto.argon2Sync('argon2id', {
    message: String(password),
    nonce: salt,
    ...ARGON2_OPTS
  });
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function sha256(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

function sanitizeText(str) {
  return String(str ?? '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 1000);
}

// Granular RBAC Permission Catalog
const ROLE_PERMISSIONS = {
  Founder: [
    'business.access',
    'finance.company_wide',
    'finance.project',
    'finance.approve',
    'projects.all',
    'projects.status',
    'employees.manage',
    'roles.manage',
    'clients.manage',
    'audit.view'
  ],
  'Super Admin': [
    'business.access',
    'finance.project',
    'projects.all',
    'projects.status',
    'employees.manage',
    'roles.manage',
    'clients.manage',
    'audit.view'
  ],
  'Finance Manager': [
    'business.access',
    'finance.company_wide',
    'finance.project',
    'finance.approve',
    'projects.all'
  ],
  Accountant: [
    'business.access',
    'finance.project',
    'finance.approve',
    'projects.all'
  ],
  'Project Manager': [
    'business.access',
    'finance.project',
    'projects.assigned',
    'projects.status'
  ],
  'Site Engineer': [
    'business.access',
    'projects.assigned',
    'site.logs'
  ],
  'HR Manager': [
    'business.access',
    'employees.view'
  ],
  Employee: [
    'business.access',
    'tasks.assigned'
  ]
};

const PRIVILEGED_MFA_ROLES = new Set(['Founder', 'Super Admin', 'Finance Manager']);
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 10 * 1000; // 10 seconds retry wait window

// Server-side multi-tenant enterprise store
const companies = [
  { companyId: 'BF-IND-001', name: 'BuildFlow 360 Studio Pvt Ltd', status: 'ACTIVE', city: 'Bengaluru' },
  { companyId: 'AUR-MUM-002', name: 'Aurora Infra Partners Ltd', status: 'ACTIVE', city: 'Mumbai' }
];

const employees = [
  {
    id: 'emp-1',
    companyId: 'BF-IND-001',
    employeeId: 'EMP-001',
    fullName: 'Aarav Nair',
    email: 'founder@buildflow360.com',
    username: 'aarav.founder',
    mobile: '+91 98450 10001',
    department: 'Executive & Architecture',
    designation: 'Founder & Principal Architect',
    role: 'Founder',
    status: 'ACTIVE',
    emailVerified: true,
    mfaRequired: true,
    mfaSecretCode: '360911',
    passwordHash: hashPassword('Founder@BF360!'),
    assignedProjects: ['p1', 'p2', 'p3'],
    failedAttempts: 0,
    lockedUntil: 0
  },
  {
    id: 'emp-2',
    companyId: 'BF-IND-001',
    employeeId: 'EMP-002',
    fullName: 'Meera Kapoor',
    email: 'meera.pm@buildflow360.com',
    username: 'meera.pm',
    mobile: '+91 98450 10002',
    department: 'Construction & Delivery',
    designation: 'Senior Project Manager',
    role: 'Project Manager',
    status: 'ACTIVE',
    emailVerified: true,
    mfaRequired: false,
    mfaSecretCode: '204811',
    passwordHash: hashPassword('Manager@BF360!'),
    assignedProjects: ['p1', 'p3'],
    failedAttempts: 0,
    lockedUntil: 0
  },
  {
    id: 'emp-3',
    companyId: 'BF-IND-001',
    employeeId: 'EMP-003',
    fullName: 'Diya Sengupta',
    email: 'diya.fin@buildflow360.com',
    username: 'diya.fin',
    mobile: '+91 98450 10003',
    department: 'Finance & BOQ',
    designation: 'Finance Manager',
    role: 'Finance Manager',
    status: 'ACTIVE',
    emailVerified: true,
    mfaRequired: true,
    mfaSecretCode: '449200',
    passwordHash: hashPassword('Finance@BF360!'),
    assignedProjects: ['p1', 'p2', 'p3'],
    failedAttempts: 0,
    lockedUntil: 0
  },
  {
    id: 'emp-4',
    companyId: 'BF-IND-001',
    employeeId: 'EMP-004',
    fullName: 'Ritesh Kulkarni',
    email: 'ritesh.site@buildflow360.com',
    username: 'ritesh.site',
    mobile: '+91 98450 10004',
    department: 'Site Engineering',
    designation: 'Site Engineer',
    role: 'Site Engineer',
    status: 'ACTIVE',
    emailVerified: true,
    mfaRequired: false,
    mfaSecretCode: '',
    passwordHash: hashPassword('Site@BF360!'),
    assignedProjects: ['p1'],
    failedAttempts: 0,
    lockedUntil: 0
  },
  {
    id: 'emp-aur-1',
    companyId: 'AUR-MUM-002',
    employeeId: 'AUR-001',
    fullName: 'Siddharth Malhotra',
    email: 'founder@aurorainfra.com',
    username: 'siddharth.aur',
    mobile: '+91 98204 88120',
    department: 'Executive',
    designation: 'Founder',
    role: 'Founder',
    status: 'ACTIVE',
    emailVerified: true,
    mfaRequired: true,
    mfaSecretCode: '882100',
    passwordHash: hashPassword('Aurora@2026!'),
    assignedProjects: ['aur-p1'],
    failedAttempts: 0,
    lockedUntil: 0
  }
];

// Company-isolated Projects & Client Assignments
const projects = [
  {
    id: 'p1',
    companyId: 'BF-IND-001',
    registrationId: 'PRJ-SKY-2026',
    name: 'The Skyline Residence',
    location: 'Whitefield, Bengaluru',
    status: 'ONGOING',
    progressPct: 78,
    contractValue: 54000000,
    estimatedBudget: 43200000,
    actualExpenses: 18630000,
    internalMarginPct: 21.4,
    internalNotes: 'CONFIDENTIAL: Stone supplier rebate 6% negotiated.',
    clientId: 'CLI-101',
    clientName: 'Vikram Rao',
    milestones: [
      { title: 'Concept Architecture & BIM Approval', status: 'COMPLETED', date: '2026-04-15' },
      { title: 'Municipal Permits & Structural Sign-off', status: 'COMPLETED', date: '2026-06-10' },
      { title: 'Cantilever RCC, Glazing & MEP Rough-In', status: 'IN_PROGRESS', date: '2026-12-20' },
      { title: 'Interior Joinery & Final Handover', status: 'PENDING', date: '2027-02-18' }
    ],
    approvedImages: [
      { title: 'Twilight Elevation Render', url: '../assets/images/hero-villa.jpg' },
      { title: 'Interior Living Material Study', url: '../assets/images/interior-living.jpg' }
    ],
    clientPayments: [
      { stage: 'Initial Advance', amount: 12000000, dueDate: '2026-04-01', paidDate: '2026-03-29', status: 'Confirmed', ref: 'RTGS-BF-9011', invoiceUrl: 'REC-SKY-001.pdf' },
      { stage: 'Foundation & Plinth', amount: 14500000, dueDate: '2026-07-15', paidDate: '2026-07-14', status: 'Confirmed', ref: 'NEFT-BF-9042', invoiceUrl: 'REC-SKY-002.pdf' },
      { stage: 'Roofing & Cantilever Slab', amount: 12500000, dueDate: '2026-11-20', paidDate: '2026-12-04', status: 'Confirmed', ref: 'RTGS-BF-9089', invoiceUrl: 'REC-SKY-003.pdf' },
      { stage: 'Electrical & Glazing Milestone', amount: 8500000, dueDate: '2026-12-02', paidDate: '', status: 'Overdue', ref: 'DUE-SKY-004', invoiceUrl: '' }
    ],
    documents: [
      { name: 'Sheet A-101 Ground & Pool Plan (Rev R4)', type: 'Approved Drawing', approved: true },
      { name: 'Skyline Turnkey Agreement & Schedule', type: 'Contract', approved: true },
      { name: 'Final Handover Completion Certificate', type: 'Completion Report', approved: true }
    ]
  },
  {
    id: 'p2',
    companyId: 'BF-IND-001',
    registrationId: 'PRJ-SER-2026',
    name: 'Serene Living Penthouse',
    location: 'Koregaon Park, Pune',
    status: 'PENDING APPROVAL',
    progressPct: 15,
    contractValue: 32000000,
    estimatedBudget: 25600000,
    actualExpenses: 3200000,
    internalMarginPct: 20.0,
    internalNotes: 'CONFIDENTIAL: Pending legal title verification.',
    clientId: 'CLI-102',
    clientName: 'Ananya Deshmukh',
    milestones: [{ title: 'Interior Concept & Budget Review', status: 'PENDING', date: '2026-12-28' }],
    approvedImages: [{ title: 'Penthouse Living Concept', url: '../assets/images/interior-living.jpg' }],
    clientPayments: [
      { stage: 'Initial Advance', amount: 5000000, dueDate: '2026-12-20', paidDate: '', status: 'Pending', ref: 'DUE-SER-001', invoiceUrl: '' }
    ],
    documents: [{ name: 'Draft Concept Scope', type: 'Preliminary', approved: false }]
  },
  {
    id: 'p3',
    companyId: 'BF-IND-001',
    registrationId: 'PRJ-CRS-2025',
    name: 'Crestline Glass Pavilion',
    location: 'CyberHub, Gurugram',
    status: 'COMPLETED',
    progressPct: 100,
    contractValue: 92000000,
    estimatedBudget: 74000000,
    actualExpenses: 71800000,
    internalMarginPct: 21.9,
    internalNotes: 'CONFIDENTIAL: Post-completion margin closed at 21.9%.',
    clientId: 'CLI-103',
    clientName: 'Karan Oberoi',
    milestones: [{ title: 'Final Handover & Warranty Issuance', status: 'COMPLETED', date: '2026-10-12' }],
    approvedImages: [{ title: 'Completed Glass Pavilion', url: '../assets/images/project-corporate.jpg' }],
    clientPayments: [
      { stage: 'Final Handover Settlement', amount: 92000000, dueDate: '2026-10-10', paidDate: '2026-10-10', status: 'Confirmed', ref: 'RTGS-CRS-999', invoiceUrl: 'REC-CRS-FINAL.pdf' }
    ],
    documents: [
      { name: 'Final Handover Completion Report', type: 'Completion Report', approved: true },
      { name: 'As-Built Structural Drawing Set', type: 'Approved Historical Document', approved: true },
      { name: 'Internal Margin Reconciliation Sheet', type: 'Confidential Internal', approved: false }
    ]
  },
  {
    id: 'aur-p1',
    companyId: 'AUR-MUM-002',
    registrationId: 'PRJ-AUR-2026',
    name: 'Aurora BKC Tower',
    location: 'BKC, Mumbai',
    status: 'ONGOING',
    progressPct: 54,
    contractValue: 145000000,
    estimatedBudget: 116000000,
    actualExpenses: 62000000,
    internalMarginPct: 19.5,
    internalNotes: 'CONFIDENTIAL: Aurora Infra tenant-isolated project.',
    clientId: 'AUR-CLI-01',
    clientName: 'Rohan Mehta',
    milestones: [],
    approvedImages: [],
    clientPayments: [],
    documents: []
  }
];

// Client Accounts & Authorized Invitations (Prevents registration with just a Project ID)
const clientInvitations = [
  {
    companyId: 'BF-IND-001',
    clientId: 'CLI-101',
    projectRegId: 'PRJ-SKY-2026',
    projectId: 'p1',
    verificationCode: 'SKY-8841',
    invitedEmail: 'vikram.rao@studio.in',
    invitedMobile: '+91 97411 66520',
    approved: true
  },
  {
    companyId: 'BF-IND-001',
    clientId: 'CLI-102',
    projectRegId: 'PRJ-SER-2026',
    projectId: 'p2',
    verificationCode: 'SER-4412',
    invitedEmail: 'ananya@sereneliving.in',
    invitedMobile: '+91 98801 55410',
    approved: true
  },
  {
    companyId: 'BF-IND-001',
    clientId: 'CLI-103',
    projectRegId: 'PRJ-CRS-2025',
    projectId: 'p3',
    verificationCode: 'CRS-2025',
    invitedEmail: 'karan@crestline.co',
    invitedMobile: '+91 98100 44902',
    approved: true
  }
];

const clientAccounts = [
  {
    id: 'cli-acc-1',
    companyId: 'BF-IND-001',
    clientId: 'CLI-101',
    projectRegId: 'PRJ-SKY-2026',
    projectId: 'p1',
    fullName: 'Vikram Rao',
    email: 'vikram.rao@studio.in',
    mobile: '+91 97411 66520',
    passwordHash: hashPassword('ClientSky@2026!'),
    verified: true,
    approved: true,
    status: 'ACTIVE',
    failedAttempts: 0,
    lockedUntil: 0
  },
  {
    id: 'cli-acc-2',
    companyId: 'BF-IND-001',
    clientId: 'CLI-102',
    projectRegId: 'PRJ-SER-2026',
    projectId: 'p2',
    fullName: 'Ananya Deshmukh',
    email: 'ananya@sereneliving.in',
    mobile: '+91 98801 55410',
    passwordHash: hashPassword('ClientSer@2026!'),
    verified: true,
    approved: true,
    status: 'ACTIVE',
    failedAttempts: 0,
    lockedUntil: 0
  },
  {
    id: 'cli-acc-3',
    companyId: 'BF-IND-001',
    clientId: 'CLI-103',
    projectRegId: 'PRJ-CRS-2025',
    projectId: 'p3',
    fullName: 'Karan Oberoi',
    email: 'karan@crestline.co',
    mobile: '+91 98100 44902',
    passwordHash: hashPassword('ClientCrs@2026!'),
    verified: true,
    approved: true,
    status: 'ACTIVE',
    failedAttempts: 0,
    lockedUntil: 0
  }
];

// Active sessions keyed by SHA-256(rawToken)
const sessions = new Map();
// Pending MFA challenges keyed by challengeId
const mfaChallenges = new Map();
// Password reset tokens
const resetTokens = new Map();
// IP rate limit map
const ipRateLimits = new Map();
// Tamper-resistant security audit logs
const auditLogs = [
  {
    id: 'sec-1',
    timestamp: new Date().toISOString(),
    companyId: 'BF-IND-001',
    userId: 'emp-1',
    actorName: 'Aarav Nair',
    action: 'SYSTEM_INIT',
    severity: 'INFO',
    details: 'Enterprise RBAC, Argon2id password policy, and multi-company isolation initialized.'
  }
];

function recordAudit({ companyId = 'SYSTEM', userId = 'anonymous', actorName = 'anonymous', action, severity = 'INFO', details, ip = '' }) {
  const entry = Object.freeze({
    id: `sec_${crypto.randomBytes(6).toString('hex')}`,
    timestamp: new Date().toISOString(),
    companyId,
    userId,
    actorName,
    action,
    severity,
    ip,
    details: sanitizeText(details)
  });
  auditLogs.unshift(entry);
  if (auditLogs.length > 500) auditLogs.pop();
  return entry;
}

function checkRateLimit(key) {
  const now = Date.now();
  const rec = ipRateLimits.get(key) || { count: 0, resetAt: now + LOCKOUT_MS };
  if (now > rec.resetAt) {
    ipRateLimits.delete(key);
    return { blocked: false };
  }
  if (rec.count >= MAX_FAILED_ATTEMPTS) {
    return { blocked: true, retryAfterSec: Math.ceil((rec.resetAt - now) / 1000) };
  }
  return { blocked: false };
}

function registerFailure(key, account, meta) {
  const now = Date.now();
  const rec = ipRateLimits.get(key) || { count: 0, resetAt: now + LOCKOUT_MS };
  rec.count += 1;
  ipRateLimits.set(key, rec);

  if (account) {
    account.failedAttempts = (account.failedAttempts || 0) + 1;
    if (account.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      account.lockedUntil = now + LOCKOUT_MS;
      recordAudit({
        companyId: account.companyId,
        userId: account.id,
        actorName: account.fullName,
        action: 'ACCOUNT_LOCKOUT',
        severity: 'HIGH',
        ip: meta.ip,
        details: `Account temporarily locked for 10 seconds after ${MAX_FAILED_ATTEMPTS} consecutive failed login attempts.`
      });
    }
  }
}

function clearFailures(key, account) {
  ipRateLimits.delete(key);
  if (account) {
    account.failedAttempts = 0;
    account.lockedUntil = 0;
  }
}

function createSession({ userId, companyId, env, role, fullName, assignedProjects = [], clientProjectId = null, userAgent = '' }) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const session = {
    tokenHash,
    userId,
    companyId,
    env,
    role,
    fullName,
    assignedProjects,
    clientProjectId,
    csrfToken,
    userAgentHash: sha256(userAgent),
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
    revoked: false
  };
  sessions.set(tokenHash, session);
  return { rawToken, session };
}

function validateSession(rawToken, userAgent = '') {
  if (!rawToken) return null;
  const session = sessions.get(sha256(rawToken));
  if (!session || session.revoked) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(session.tokenHash);
    return null;
  }
  // Bind session softly to user-agent hash to deter token theft replay
  if (userAgent && session.userAgentHash && session.userAgentHash !== sha256(userAgent)) {
    recordAudit({
      companyId: session.companyId,
      userId: session.userId,
      actorName: session.fullName,
      action: 'SESSION_UA_MISMATCH',
      severity: 'HIGH',
      details: 'Session rejected due to User-Agent mismatch (possible hijacking attempt).'
    });
    return null;
  }
  return session;
}

function revokeSession(rawToken) {
  if (!rawToken) return;
  const s = sessions.get(sha256(rawToken));
  if (s) {
    s.revoked = true;
    sessions.delete(s.tokenHash);
  }
}

function revokeAllUserSessions(userId) {
  let count = 0;
  for (const [k, s] of sessions.entries()) {
    if (s.userId === userId) {
      s.revoked = true;
      sessions.delete(k);
      count++;
    }
  }
  return count;
}

function hasPermission(role, perm) {
  const list = ROLE_PERMISSIONS[role] || [];
  return list.includes(perm);
}

function evaluateClientProjectAccess(clientAcc, project) {
  if (!clientAcc || !clientAcc.verified || !clientAcc.approved || clientAcc.status !== 'ACTIVE') {
    return { allowed: false, mode: 'DENIED', reason: 'Access Denied – Client account is not verified, approved, or active.' };
  }
  if (!project || project.companyId !== clientAcc.companyId || project.id !== clientAcc.projectId || project.registrationId !== clientAcc.projectRegId) {
    return { allowed: false, mode: 'DENIED', reason: 'Access Denied – You Are Not Authorized To View This Resource.' };
  }
  switch (project.status) {
    case 'ONGOING':
      return { allowed: true, mode: 'FULL_ONGOING', reason: 'Authorized ongoing project access.' };
    case 'COMPLETED':
      return { allowed: true, mode: 'COMPLETED_ARCHIVE', reason: 'Project completed: ongoing operations locked; only approved historical documents, payment records, and completion reports are available.' };
    case 'PENDING APPROVAL':
      return { allowed: false, mode: 'PENDING_APPROVAL', reason: 'Restricted Access – Project is Pending Approval. Dashboard access unlocks once approved.' };
    case 'NOT STARTED':
      return { allowed: false, mode: 'NOT_STARTED', reason: 'Restricted Access – Project has Not Started yet.' };
    case 'ON HOLD':
      return { allowed: false, mode: 'ON_HOLD', reason: 'Restricted Access – Project is currently On Hold per company policy.' };
    case 'CANCELLED':
      return { allowed: false, mode: 'CANCELLED', reason: 'Access Revoked – This project has been Cancelled.' };
    default:
      return { allowed: false, mode: 'DENIED', reason: 'Access Denied – Project status does not permit access.' };
  }
}

module.exports = {
  ROLE_PERMISSIONS,
  PRIVILEGED_MFA_ROLES,
  companies,
  employees,
  projects,
  clientInvitations,
  clientAccounts,
  mfaChallenges,
  resetTokens,
  auditLogs,
  hashPassword,
  verifyPassword,
  sanitizeText,
  recordAudit,
  checkRateLimit,
  registerFailure,
  clearFailures,
  createSession,
  validateSession,
  revokeSession,
  revokeAllUserSessions,
  hasPermission,
  evaluateClientProjectAccess
};
