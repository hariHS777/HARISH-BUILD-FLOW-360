/**
 * BUILDFLOW 360 — Client Payment, EMI Allocation & Financial Control Engine
 * Single verified financial source of truth shared across Client Portal,
 * Business Dashboard, and CEO Financial Overview with strict RBAC & tenant isolation.
 */
const crypto = require('crypto');

const CURRENT_REF_DATE = '2026-12-10';

const ALLOWED_PAYMENT_METHODS = [
  'Bank Transfer',
  'UPI',
  'NEFT',
  'RTGS',
  'Cheque',
  'Online Payment Gateway',
  'Escrow Wire'
];

// Normalized per-project Contract Financials
const contractFinancials = {
  p1: {
    companyId: 'BF-IND-001',
    projectId: 'p1',
    clientId: 'CLI-101',
    currency: 'INR',
    originalContractAmount: 52500000,
    approvedAdditionalWork: 2000000,
    approvedDiscounts: 500000,
    approvedAdjustments: 0,
    applicableTaxes: 0,
    otherAuthorizedCredits: 0,
    revisionNotes: 'Rev R2 (+₹20L Sky-Deck Structural Glass, -₹5L Early Commitment Privilege)',
    contractDocuments: [
      { id: 'CDOC-SKY-01', title: 'Signed Turnkey Architecture & Construction Agreement', date: '2026-03-25', docType: 'Contract' },
      { id: 'CDOC-SKY-02', title: 'Approved Revision Order #2 (Cantilever Sky-Deck)', date: '2026-06-12', docType: 'Contract Revision' }
    ]
  },
  p2: {
    companyId: 'BF-IND-001',
    projectId: 'p2',
    clientId: 'CLI-102',
    currency: 'INR',
    originalContractAmount: 32000000,
    approvedAdditionalWork: 0,
    approvedDiscounts: 0,
    approvedAdjustments: 0,
    applicableTaxes: 0,
    otherAuthorizedCredits: 0,
    revisionNotes: 'Pending final executive kickoff sign-off.',
    contractDocuments: [
      { id: 'CDOC-SER-01', title: 'Draft Penthouse Interior Turnkey Proposal', date: '2026-12-01', docType: 'Contract' }
    ]
  },
  p3: {
    companyId: 'BF-IND-001',
    projectId: 'p3',
    clientId: 'CLI-103',
    currency: 'INR',
    originalContractAmount: 90000000,
    approvedAdditionalWork: 2500000,
    approvedDiscounts: 500000,
    approvedAdjustments: 0,
    applicableTaxes: 0,
    otherAuthorizedCredits: 0,
    revisionNotes: 'Final reconciled completion contract (+₹25L Curtain Wall Upgrade, -₹5L Timely Handover Rebate)',
    contractDocuments: [
      { id: 'CDOC-CRS-01', title: 'Crestline Master Turnkey Contract & Final Handover Closure', date: '2026-10-12', docType: 'Contract' }
    ]
  },
  'aur-p1': {
    companyId: 'AUR-MUM-002',
    projectId: 'aur-p1',
    clientId: 'AUR-CLI-01',
    currency: 'INR',
    originalContractAmount: 145000000,
    approvedAdditionalWork: 0,
    approvedDiscounts: 0,
    approvedAdjustments: 0,
    applicableTaxes: 0,
    otherAuthorizedCredits: 0,
    revisionNotes: 'Aurora Infra BKC Commercial Agreement',
    contractDocuments: [
      { id: 'CDOC-AUR-01', title: 'Aurora BKC Tower Turnkey Contract', date: '2026-02-15', docType: 'Contract' }
    ]
  }
};

// EMI Plans & Installment Schedules (Reconciled with Current Approved Contract Amount)
const emiPlans = {
  p1: {
    id: 'EMI-PLAN-p1',
    companyId: 'BF-IND-001',
    projectId: 'p1',
    clientId: 'CLI-101',
    planName: 'Skyline 12-Month Milestone EMI Plan',
    startDate: '2026-05-15',
    nonEmiAdvanceAmount: 12000000,
    monthlyEmiAmount: 3500000,
    totalInstallments: 12,
    allocationPolicy: 'FIFO_EARLIEST_UNPAID',
    installments: [
      { emiNumber: 1, dueDate: '2026-05-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 2, dueDate: '2026-06-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 3, dueDate: '2026-07-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 4, dueDate: '2026-08-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 5, dueDate: '2026-09-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 6, dueDate: '2026-10-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 7, dueDate: '2026-11-25', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 8, dueDate: '2026-12-20', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 9, dueDate: '2027-01-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 10, dueDate: '2027-02-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 11, dueDate: '2027-03-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' },
      { emiNumber: 12, dueDate: '2027-04-15', installmentAmount: 3500000, waivedAmount: 0, waivedApprovedBy: '', waivedReason: '' }
    ]
  },
  p2: {
    id: 'EMI-PLAN-p2',
    companyId: 'BF-IND-001',
    projectId: 'p2',
    clientId: 'CLI-102',
    planName: 'Serene Living 10-Month Interior EMI Plan',
    startDate: '2027-01-10',
    nonEmiAdvanceAmount: 5000000,
    monthlyEmiAmount: 2700000,
    totalInstallments: 10,
    allocationPolicy: 'FIFO_EARLIEST_UNPAID',
    installments: Array.from({ length: 10 }, (_, idx) => ({
      emiNumber: idx + 1,
      dueDate: `2027-${String(idx + 1).padStart(2, '0')}-10`,
      installmentAmount: 2700000,
      waivedAmount: 0,
      waivedApprovedBy: '',
      waivedReason: ''
    }))
  },
  p3: {
    id: 'EMI-PLAN-p3',
    companyId: 'BF-IND-001',
    projectId: 'p3',
    clientId: 'CLI-103',
    planName: 'Crestline 10-Tranche Completed EMI Plan',
    startDate: '2026-01-10',
    nonEmiAdvanceAmount: 22000000,
    monthlyEmiAmount: 7000000,
    totalInstallments: 10,
    allocationPolicy: 'FIFO_EARLIEST_UNPAID',
    installments: Array.from({ length: 10 }, (_, idx) => ({
      emiNumber: idx + 1,
      dueDate: `2026-${String(idx + 1).padStart(2, '0')}-10`,
      installmentAmount: 7000000,
      waivedAmount: 0,
      waivedApprovedBy: '',
      waivedReason: ''
    }))
  },
  'aur-p1': {
    id: 'EMI-PLAN-aur-p1',
    companyId: 'AUR-MUM-002',
    projectId: 'aur-p1',
    clientId: 'AUR-CLI-01',
    planName: 'Aurora Commercial 10-Month Structure EMI Plan',
    startDate: '2026-03-15',
    nonEmiAdvanceAmount: 25000000,
    monthlyEmiAmount: 12000000,
    totalInstallments: 10,
    allocationPolicy: 'FIFO_EARLIEST_UNPAID',
    installments: Array.from({ length: 10 }, (_, idx) => {
      const m = idx + 3;
      const yr = m > 12 ? 2027 : 2026;
      const mo = m > 12 ? m - 12 : m;
      return {
        emiNumber: idx + 1,
        dueDate: `${yr}-${String(mo).padStart(2, '0')}-15`,
        installmentAmount: 12000000,
        waivedAmount: 0,
        waivedApprovedBy: '',
        waivedReason: ''
      };
    })
  }
};

// Client Payment Transactions (Only Verified increase Net Paid)
const paymentTransactions = [
  // p1 (The Skyline Residence): Advance ₹1.20 Cr + EMI 1..5 (₹1.75 Cr) + Partial EMI 6 (₹20 L) = ₹3.15 Cr Verified
  { id: 'TXN-SKY-1001', companyId: 'BF-IND-001', projectId: 'p1', clientId: 'CLI-101', paymentDate: '2026-03-29', amount: 12000000, paymentMethod: 'RTGS', transactionReference: 'RTGS-BF-9011', paymentType: 'Advance', verificationStatus: 'Verified', emiNumber: null, receiptId: 'REC-SKY-1001', proofAttachment: 'rtgs-adv-9011.pdf', notes: 'Initial booking & design mobilization advance (non-EMI).', createdBy: 'Diya Sengupta', verifiedBy: 'Aarav Nair', createdAt: '2026-03-29 11:20', verifiedAt: '2026-03-29 14:05' },
  { id: 'TXN-SKY-1002', companyId: 'BF-IND-001', projectId: 'p1', clientId: 'CLI-101', paymentDate: '2026-05-14', amount: 3500000, paymentMethod: 'RTGS', transactionReference: 'RTGS-BF-9021', paymentType: 'EMI', verificationStatus: 'Verified', emiNumber: 1, receiptId: 'REC-SKY-1002', proofAttachment: 'rec-1002.pdf', notes: 'EMI 1 settled on schedule.', createdBy: 'Diya Sengupta', verifiedBy: 'Diya Sengupta', createdAt: '2026-05-14 10:12', verifiedAt: '2026-05-14 12:30' },
  { id: 'TXN-SKY-1003', companyId: 'BF-IND-001', projectId: 'p1', clientId: 'CLI-101', paymentDate: '2026-06-15', amount: 3500000, paymentMethod: 'NEFT', transactionReference: 'NEFT-BF-9033', paymentType: 'EMI', verificationStatus: 'Verified', emiNumber: 2, receiptId: 'REC-SKY-1003', proofAttachment: 'rec-1003.pdf', notes: 'EMI 2 verified.', createdBy: 'Diya Sengupta', verifiedBy: 'Diya Sengupta', createdAt: '2026-06-15 09:45', verifiedAt: '2026-06-15 11:10' },
  { id: 'TXN-SKY-1004', companyId: 'BF-IND-001', projectId: 'p1', clientId: 'CLI-101', paymentDate: '2026-07-14', amount: 7000000, paymentMethod: 'RTGS', transactionReference: 'RTGS-BF-9042', paymentType: 'Advance', verificationStatus: 'Verified', emiNumber: 3, receiptId: 'REC-SKY-1004', proofAttachment: 'rec-1004.pdf', notes: 'Combined advance remittance covering EMI 3 and EMI 4.', createdBy: 'Diya Sengupta', verifiedBy: 'Aarav Nair', createdAt: '2026-07-14 15:00', verifiedAt: '2026-07-14 16:20' },
  { id: 'TXN-SKY-1005', companyId: 'BF-IND-001', projectId: 'p1', clientId: 'CLI-101', paymentDate: '2026-09-14', amount: 3500000, paymentMethod: 'Bank Transfer', transactionReference: 'IMPS-BF-9060', paymentType: 'EMI', verificationStatus: 'Verified', emiNumber: 5, receiptId: 'REC-SKY-1005', proofAttachment: 'rec-1005.pdf', notes: 'EMI 5 settled via Bank Transfer.', createdBy: 'Diya Sengupta', verifiedBy: 'Diya Sengupta', createdAt: '2026-09-14 10:30', verifiedAt: '2026-09-14 13:15' },
  { id: 'TXN-SKY-1006', companyId: 'BF-IND-001', projectId: 'p1', clientId: 'CLI-101', paymentDate: '2026-10-18', amount: 2000000, paymentMethod: 'UPI', transactionReference: 'UPI-BF-9075', paymentType: 'Partial', verificationStatus: 'Verified', emiNumber: 6, receiptId: 'REC-SKY-1006', proofAttachment: 'rec-1006.pdf', notes: 'Partial remittance towards EMI 6 (₹15,00,000 balance pending).', createdBy: 'Diya Sengupta', verifiedBy: 'Diya Sengupta', createdAt: '2026-10-18 11:10', verifiedAt: '2026-10-18 14:40' },
  { id: 'TXN-SKY-1007', companyId: 'BF-IND-001', projectId: 'p1', clientId: 'CLI-101', paymentDate: '2026-12-09', amount: 3500000, paymentMethod: 'Cheque', transactionReference: 'CHQ-BF-4410', paymentType: 'EMI', verificationStatus: 'Payment Under Verification', emiNumber: 8, receiptId: '', proofAttachment: 'cheque-scan-4410.jpg', notes: 'Client submitted cheque deposit slip — awaiting bank clearing confirmation.', createdBy: 'Vikram Rao (Client)', verifiedBy: '', createdAt: '2026-12-09 17:15', verifiedAt: '' },

  // p3 (Crestline Glass Pavilion - Fully Paid)
  { id: 'TXN-CRS-2001', companyId: 'BF-IND-001', projectId: 'p3', clientId: 'CLI-103', paymentDate: '2026-01-05', amount: 22000000, paymentMethod: 'RTGS', transactionReference: 'RTGS-CRS-100', paymentType: 'Advance', verificationStatus: 'Verified', emiNumber: null, receiptId: 'REC-CRS-2001', proofAttachment: 'crs-adv.pdf', notes: 'Initial mobilization advance.', createdBy: 'Diya Sengupta', verifiedBy: 'Aarav Nair', createdAt: '2026-01-05 11:00', verifiedAt: '2026-01-05 14:00' },
  { id: 'TXN-CRS-2002', companyId: 'BF-IND-001', projectId: 'p3', clientId: 'CLI-103', paymentDate: '2026-10-10', amount: 70000000, paymentMethod: 'RTGS', transactionReference: 'RTGS-CRS-999', paymentType: 'Full', verificationStatus: 'Verified', emiNumber: 1, receiptId: 'REC-CRS-2002', proofAttachment: 'crs-final.pdf', notes: 'Consolidated 10-tranche settlement cleared.', createdBy: 'Diya Sengupta', verifiedBy: 'Aarav Nair', createdAt: '2026-10-10 15:30', verifiedAt: '2026-10-10 17:00' },

  // aur-p1 (Aurora Infra Mumbai - Tenant Isolated)
  { id: 'TXN-AUR-3001', companyId: 'AUR-MUM-002', projectId: 'aur-p1', clientId: 'AUR-CLI-01', paymentDate: '2026-03-10', amount: 25000000, paymentMethod: 'RTGS', transactionReference: 'RTGS-AUR-001', paymentType: 'Advance', verificationStatus: 'Verified', emiNumber: null, receiptId: 'REC-AUR-3001', proofAttachment: 'aur-adv.pdf', notes: 'BKC Tower mobilization.', createdBy: 'Siddharth Malhotra', verifiedBy: 'Siddharth Malhotra', createdAt: '2026-03-10 10:00', verifiedAt: '2026-03-10 11:00' },
  { id: 'TXN-AUR-3002', companyId: 'AUR-MUM-002', projectId: 'aur-p1', clientId: 'AUR-CLI-01', paymentDate: '2026-07-15', amount: 48000000, paymentMethod: 'Online Payment Gateway', transactionReference: 'PG-AUR-4419', paymentType: 'Advance', verificationStatus: 'Verified', emiNumber: 1, receiptId: 'REC-AUR-3002', proofAttachment: 'aur-emi1to4.pdf', notes: 'Quarterly tranche covering EMI 1 to 4.', createdBy: 'Siddharth Malhotra', verifiedBy: 'Siddharth Malhotra', createdAt: '2026-07-15 12:10', verifiedAt: '2026-07-15 12:30' }
];

// Explicit Payment-to-EMI Allocations (No double counting)
const paymentAllocations = [
  { id: 'ALLOC-1', projectId: 'p1', transactionId: 'TXN-SKY-1002', emiNumber: 1, amount: 3500000 },
  { id: 'ALLOC-2', projectId: 'p1', transactionId: 'TXN-SKY-1003', emiNumber: 2, amount: 3500000 },
  { id: 'ALLOC-3', projectId: 'p1', transactionId: 'TXN-SKY-1004', emiNumber: 3, amount: 3500000 },
  { id: 'ALLOC-4', projectId: 'p1', transactionId: 'TXN-SKY-1004', emiNumber: 4, amount: 3500000 },
  { id: 'ALLOC-5', projectId: 'p1', transactionId: 'TXN-SKY-1005', emiNumber: 5, amount: 3500000 },
  { id: 'ALLOC-6', projectId: 'p1', transactionId: 'TXN-SKY-1006', emiNumber: 6, amount: 2000000 },
  { id: 'ALLOC-7', projectId: 'p1', transactionId: 'TXN-SKY-1007', emiNumber: 8, amount: 3500000 },

  ...Array.from({ length: 10 }, (_, idx) => ({
    id: `ALLOC-CRS-${idx + 1}`,
    projectId: 'p3',
    transactionId: 'TXN-CRS-2002',
    emiNumber: idx + 1,
    amount: 7000000
  })),

  ...[1, 2, 3, 4].map((emiNumber) => ({
    id: `ALLOC-AUR-${emiNumber}`,
    projectId: 'aur-p1',
    transactionId: 'TXN-AUR-3002',
    emiNumber,
    amount: 12000000
  }))
];

const financialAdjustments = [
  { id: 'ADJ-SKY-01', companyId: 'BF-IND-001', projectId: 'p1', adjustmentType: 'Additional Work', amount: 2000000, previousValue: 52500000, updatedValue: 54500000, reason: 'Client approved Sky-Deck Structural Glazing Upgrade', approvalStatus: 'Approved', createdBy: 'Aarav Nair', approvedBy: 'Aarav Nair', createdAt: '2026-06-12 11:00' },
  { id: 'ADJ-SKY-02', companyId: 'BF-IND-001', projectId: 'p1', adjustmentType: 'Discount', amount: -500000, previousValue: 54500000, updatedValue: 54000000, reason: 'Early Structural Milestone Commitment Privilege', approvalStatus: 'Approved', createdBy: 'Diya Sengupta', approvedBy: 'Aarav Nair', createdAt: '2026-06-15 16:00' }
];

const paymentRefunds = [];

const financialAuditLogs = [
  { id: 'FAUD-1001', companyId: 'BF-IND-001', projectId: 'p1', actorUserId: 'emp-1', actorName: 'Aarav Nair', actorRole: 'Founder', action: 'PAYMENT_VERIFIED', entityType: 'Transaction', entityId: 'TXN-SKY-1004', previousState: { status: 'Payment Under Verification' }, updatedState: { status: 'Verified', amount: 7000000 }, reason: 'RTGS bank statement matched for EMI 3 & EMI 4', timestamp: '2026-07-14 16:20' },
  { id: 'FAUD-1002', companyId: 'BF-IND-001', projectId: 'p1', actorUserId: 'emp-3', actorName: 'Diya Sengupta', actorRole: 'Finance Manager', action: 'PARTIAL_PAYMENT_ALLOCATED', entityType: 'Installment', entityId: 'EMI-6', previousState: { paid: 0 }, updatedState: { paid: 2000000, remaining: 1500000 }, reason: 'Partial UPI remittance allocated to EMI 6', timestamp: '2026-10-18 14:40' },
  { id: 'FAUD-1003', companyId: 'BF-IND-001', projectId: 'p1', actorUserId: 'cli-acc-1', actorName: 'Vikram Rao', actorRole: 'Client', action: 'PAYMENT_PROOF_SUBMITTED', entityType: 'Transaction', entityId: 'TXN-SKY-1007', previousState: null, updatedState: { status: 'Payment Under Verification', amount: 3500000 }, reason: 'Client uploaded cheque reference CHQ-BF-4410 for EMI 8', timestamp: '2026-12-09 17:15' }
];

const paymentNotifications = [];
const exportedStatementsLog = [];

function nextId(prefix, list) {
  return `${prefix}-${1001 + list.length}`;
}

function recordFinancialAudit({ companyId, projectId, userId, actorName, role, action, entityType, entityId, previousState, updatedState, reason }) {
  const entry = Object.freeze({
    id: `FAUD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    companyId,
    projectId,
    actorUserId: userId,
    actorName,
    actorRole: role,
    action,
    entityType,
    entityId,
    previousState: previousState || null,
    updatedState: updatedState || null,
    reason: reason || '',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16)
  });
  financialAuditLogs.unshift(entry);
  return entry;
}

function pushDeduplicatedNotification({ companyId, projectId, clientId, eventKey, audience, title, message, type }) {
  if (paymentNotifications.some((n) => n.eventKey === eventKey)) return null;
  const note = {
    id: `PNTF-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
    companyId,
    projectId,
    clientId,
    eventKey,
    audience, // 'client' | 'business' | 'both'
    title,
    message,
    type: type || 'info',
    createdAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    read: false
  };
  paymentNotifications.unshift(note);
  return note;
}

/**
 * Reconcile & Compute Complete Authoritative Financials for a Single Project.
 * Enforces every Section 10 calculation rule identically across Client, Business, and CEO views.
 */
function computeProjectPaymentState(project, clientAcc = null, pmName = 'Assigned Project Manager') {
  const cf = contractFinancials[project.id] || {
    companyId: project.companyId,
    projectId: project.id,
    clientId: project.clientId,
    currency: 'INR',
    originalContractAmount: project.contractValue,
    approvedAdditionalWork: 0,
    approvedDiscounts: 0,
    approvedAdjustments: 0,
    applicableTaxes: 0,
    otherAuthorizedCredits: 0,
    revisionNotes: '',
    contractDocuments: []
  };

  const currentApprovedContractAmount =
    Number(cf.originalContractAmount) +
    Number(cf.approvedAdditionalWork) -
    Number(cf.approvedDiscounts) +
    Number(cf.approvedAdjustments) +
    Number(cf.applicableTaxes);

  const projTxns = paymentTransactions
    .filter((t) => t.companyId === project.companyId && t.projectId === project.id)
    .sort((a, b) => (b.paymentDate > a.paymentDate ? 1 : b.paymentDate < a.paymentDate ? -1 : b.id.localeCompare(a.id)));

  const projRefunds = paymentRefunds.filter((r) => r.companyId === project.companyId && r.projectId === project.id);
  const projAdjustments = financialAdjustments.filter((a) => a.companyId === project.companyId && a.projectId === project.id);

  // Strictly sum ONLY Verified payments and Approved/Processed refunds
  const verifiedTxns = projTxns.filter((t) => t.verificationStatus === 'Verified');
  const underVerificationTxns = projTxns.filter((t) => t.verificationStatus === 'Payment Under Verification');

  const verifiedPaymentsReceived = verifiedTxns.reduce((s, t) => s + Number(t.amount), 0);
  const verifiedRefunds = projRefunds
    .filter((r) => r.status === 'Approved' || r.status === 'Processed')
    .reduce((s, r) => s + Number(r.amount), 0);

  const totalNetPayments = Math.max(0, verifiedPaymentsReceived - verifiedRefunds);
  const otherAuthorizedCredits = Number(cf.otherAuthorizedCredits || 0);
  const outstandingAmount = Math.max(0, currentApprovedContractAmount - totalNetPayments - otherAuthorizedCredits);
  const underVerificationAmount = underVerificationTxns.reduce((s, t) => s + Number(t.amount), 0);

  const plan = emiPlans[project.id] || {
    id: `EMI-PLAN-${project.id}`,
    companyId: project.companyId,
    projectId: project.id,
    clientId: project.clientId,
    planName: 'Standard Payment Plan',
    startDate: '2026-04-01',
    nonEmiAdvanceAmount: 0,
    monthlyEmiAmount: 0,
    totalInstallments: 0,
    allocationPolicy: 'FIFO_EARLIEST_UNPAID',
    installments: []
  };

  const projAllocs = paymentAllocations.filter((a) => a.projectId === project.id);

  // Determine first upcoming candidate for 'Pending' vs future 'Upcoming'
  let pendingCandidateAssigned = false;

  const computedInstallments = plan.installments.map((inst) => {
    const instAllocs = projAllocs.filter((a) => Number(a.emiNumber) === Number(inst.emiNumber));
    let paidAmount = 0;
    let pendingVerifAmt = 0;
    let latestPaidDate = '';
    let latestRef = '';
    let latestReceiptId = '';

    for (const al of instAllocs) {
      const txn = projTxns.find((t) => t.id === al.transactionId);
      if (!txn) continue;
      if (txn.verificationStatus === 'Verified') {
        paidAmount += Number(al.amount);
        if (!latestPaidDate || txn.paymentDate >= latestPaidDate) {
          latestPaidDate = txn.paymentDate;
          latestRef = txn.transactionReference;
          latestReceiptId = txn.receiptId || '';
        }
      } else if (txn.verificationStatus === 'Payment Under Verification') {
        pendingVerifAmt += Number(al.amount);
        if (!latestRef) latestRef = `${txn.transactionReference} (Unverified)`;
      }
    }

    const cappedPaid = Math.min(Number(inst.installmentAmount), paidAmount);
    const waivedAmt = Math.min(Number(inst.installmentAmount) - cappedPaid, Number(inst.waivedAmount || 0));
    const remainingInstAmount = Math.max(0, Number(inst.installmentAmount) - cappedPaid - waivedAmt);

    let status = 'Upcoming';
    if (waivedAmt > 0 && remainingInstAmount === 0 && cappedPaid === 0) {
      status = 'Waived';
    } else if (remainingInstAmount === 0) {
      status = 'Paid';
    } else if (pendingVerifAmt > 0 && cappedPaid === 0) {
      status = 'Payment Under Verification';
    } else if (cappedPaid > 0 && remainingInstAmount > 0) {
      status = 'Partially Paid';
    } else if (inst.dueDate < CURRENT_REF_DATE) {
      status = 'Overdue';
    } else if (!pendingCandidateAssigned) {
      status = 'Pending';
      pendingCandidateAssigned = true;
    } else {
      status = 'Upcoming';
    }

    return {
      emiNumber: inst.emiNumber,
      dueDate: inst.dueDate,
      installmentAmount: Number(inst.installmentAmount),
      paidAmount: cappedPaid,
      pendingVerificationAmount: pendingVerifAmt,
      waivedAmount: waivedAmt,
      waivedApprovedBy: inst.waivedApprovedBy || '',
      remainingAmount: remainingInstAmount,
      paymentDate: latestPaidDate,
      paymentStatus: status,
      paymentReference: latestRef,
      receiptId: latestReceiptId
    };
  });

  const totalInstallments = computedInstallments.length;
  const emiPaidCount = computedInstallments.filter((i) => i.paymentStatus === 'Paid' || i.paymentStatus === 'Waived').length;
  const emiRemainingCount = totalInstallments - emiPaidCount;
  const totalEmiAmountPaid = computedInstallments.reduce((s, i) => s + i.paidAmount, 0);
  const emiRemainingAmount = computedInstallments.reduce((s, i) => s + i.remainingAmount, 0);
  const overdueInstallments = computedInstallments.filter((i) => i.paymentStatus === 'Overdue');
  const overdueAmount = overdueInstallments.reduce((s, i) => s + i.remainingAmount, 0);
  const nextUnpaidEmi =
    computedInstallments.find((i) => i.paymentStatus === 'Pending') ||
    computedInstallments.find((i) => i.paymentStatus === 'Partially Paid') ||
    computedInstallments.find((i) => i.paymentStatus === 'Upcoming') ||
    null;

  const upcomingScheduleAmount = computedInstallments
    .filter((i) => i.paymentStatus === 'Pending' || i.paymentStatus === 'Upcoming')
    .reduce((s, i) => s + i.remainingAmount, 0);

  const paymentProgressPct =
    currentApprovedContractAmount > 0
      ? Math.min(100, Math.round((totalNetPayments / currentApprovedContractAmount) * 1000) / 10)
      : 0;

  const emiCompletionPct =
    totalInstallments > 0 ? Math.round((emiPaidCount / totalInstallments) * 1000) / 10 : 0;

  // Reconciliation Check: contract vs non-EMI advance + scheduled EMIs
  const scheduledEmiTotal = computedInstallments.reduce((s, i) => s + i.installmentAmount, 0);
  const expectedContractCoverage = Number(plan.nonEmiAdvanceAmount || 0) + scheduledEmiTotal;
  const reconciliationDiff = currentApprovedContractAmount - expectedContractCoverage;
  const reconciliationWarning =
    Math.abs(reconciliationDiff) > 1
      ? `Contract (₹${currentApprovedContractAmount.toLocaleString('en-IN')}) differs from Advance + EMI Total (₹${expectedContractCoverage.toLocaleString('en-IN')}) by ₹${Math.abs(reconciliationDiff).toLocaleString('en-IN')}. Finance review required.`
      : '';

  const emiStatus =
    totalInstallments === 0
      ? 'No EMI Plan'
      : emiRemainingCount === 0
        ? 'Completed'
        : overdueInstallments.length > 0
          ? 'Overdue Attention'
          : 'Active';

  const overallPaymentStatus =
    outstandingAmount === 0
      ? 'Paid'
      : overdueInstallments.length > 0
        ? 'Overdue'
        : underVerificationTxns.length > 0
          ? 'Verification Pending'
          : 'Pending';

  // Automatic deduplicated event notifications
  if (overdueInstallments.length > 0) {
    pushDeduplicatedNotification({
      companyId: project.companyId,
      projectId: project.id,
      clientId: project.clientId,
      eventKey: `overdue:${project.id}:${overdueInstallments.map((o) => o.emiNumber).join(',')}`,
      audience: 'both',
      title: `Overdue EMI Alert — ${project.name}`,
      message: `${overdueInstallments.length} installment(s) totaling ₹${overdueAmount.toLocaleString('en-IN')} passed due date.`,
      type: 'danger'
    });
  }
  if (nextUnpaidEmi) {
    pushDeduplicatedNotification({
      companyId: project.companyId,
      projectId: project.id,
      clientId: project.clientId,
      eventKey: `upcoming:${project.id}:emi-${nextUnpaidEmi.emiNumber}`,
      audience: 'client',
      title: `Upcoming EMI ${nextUnpaidEmi.emiNumber} Reminder`,
      message: `EMI ${nextUnpaidEmi.emiNumber} (₹${nextUnpaidEmi.remainingAmount.toLocaleString('en-IN')}) is due on ${nextUnpaidEmi.dueDate}.`,
      type: 'warning'
    });
  }
  if (totalInstallments > 0 && emiRemainingCount === 0) {
    pushDeduplicatedNotification({
      companyId: project.companyId,
      projectId: project.id,
      clientId: project.clientId,
      eventKey: `completed:${project.id}`,
      audience: 'both',
      title: `EMI Plan Completed — ${project.name}`,
      message: `All ${totalInstallments} EMI installments have been verified and settled.`,
      type: 'success'
    });
  }

  return {
    projectId: project.id,
    registrationId: project.registrationId,
    projectName: project.name,
    projectStatus: project.status,
    location: project.location,
    companyId: project.companyId,
    clientId: project.clientId,
    clientName: project.clientName,
    clientEmail: clientAcc?.email || '',
    clientMobile: clientAcc?.mobile || '',
    projectManager: pmName,
    currency: cf.currency || 'INR',
    contract: {
      originalContractAmount: Number(cf.originalContractAmount),
      approvedAdditionalWork: Number(cf.approvedAdditionalWork),
      approvedDiscounts: Number(cf.approvedDiscounts),
      approvedAdjustments: Number(cf.approvedAdjustments),
      applicableTaxes: Number(cf.applicableTaxes),
      otherAuthorizedCredits,
      currentApprovedContractAmount,
      revisionNotes: cf.revisionNotes,
      contractDocuments: cf.contractDocuments || []
    },
    payments: {
      verifiedPaymentsReceived,
      verifiedRefunds,
      totalNetPayments,
      outstandingAmount,
      underVerificationAmount,
      overdueAmount,
      upcomingScheduleAmount,
      paymentProgressPct,
      overallPaymentStatus,
      latestTransaction: projTxns[0] || null
    },
    emi: {
      planId: plan.id,
      planName: plan.planName,
      startDate: plan.startDate,
      nonEmiAdvanceAmount: Number(plan.nonEmiAdvanceAmount || 0),
      monthlyEmiAmount: Number(plan.monthlyEmiAmount || 0),
      allocationPolicy: plan.allocationPolicy,
      totalInstallments,
      emiPaidCount,
      emiRemainingCount,
      totalEmiAmountPaid,
      emiRemainingAmount,
      overdueCount: overdueInstallments.length,
      nextDueDate: nextUnpaidEmi ? nextUnpaidEmi.dueDate : null,
      nextEmiNumber: nextUnpaidEmi ? nextUnpaidEmi.emiNumber : null,
      nextEmiAmount: nextUnpaidEmi ? nextUnpaidEmi.remainingAmount : 0,
      emiCompletionPct,
      emiStatus,
      installments: computedInstallments
    },
    transactions: projTxns,
    refunds: projRefunds,
    adjustments: projAdjustments,
    receipts: verifiedTxns.map((t) => ({
      receiptId: t.receiptId || `REC-${t.id}`,
      transactionId: t.id,
      paymentDate: t.paymentDate,
      amount: t.amount,
      paymentMethod: t.paymentMethod,
      transactionReference: t.transactionReference,
      emiNumber: t.emiNumber,
      verifiedBy: t.verifiedBy
    })),
    reconciliationWarning
  };
}

/**
 * Strip strictly internal / confidential company fields for Client Portal views & exports.
 */
function sanitizeStateForClient(state) {
  return {
    projectId: state.projectId,
    registrationId: state.registrationId,
    projectName: state.projectName,
    projectStatus: state.projectStatus,
    location: state.location,
    clientId: state.clientId,
    clientName: state.clientName,
    projectManager: state.projectManager,
    currency: state.currency,
    statementGeneratedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    allowedMethods: ALLOWED_PAYMENT_METHODS,
    contract: {
      originalContractAmount: state.contract.originalContractAmount,
      approvedAdditionalWork: state.contract.approvedAdditionalWork,
      approvedDiscounts: state.contract.approvedDiscounts,
      approvedAdjustments: state.contract.approvedAdjustments,
      applicableTaxes: state.contract.applicableTaxes,
      otherAuthorizedCredits: state.contract.otherAuthorizedCredits,
      currentApprovedContractAmount: state.contract.currentApprovedContractAmount,
      revisionNotes: state.contract.revisionNotes,
      contractDocuments: state.contract.contractDocuments
    },
    payments: {
      verifiedPaymentsReceived: state.payments.verifiedPaymentsReceived,
      verifiedRefunds: state.payments.verifiedRefunds,
      totalNetPayments: state.payments.totalNetPayments,
      outstandingAmount: state.payments.outstandingAmount,
      underVerificationAmount: state.payments.underVerificationAmount,
      overdueAmount: state.payments.overdueAmount,
      upcomingScheduleAmount: state.payments.upcomingScheduleAmount,
      paymentProgressPct: state.payments.paymentProgressPct,
      overallPaymentStatus: state.payments.overallPaymentStatus
    },
    emi: state.emi,
    transactions: state.transactions.map((t) => ({
      id: t.id,
      projectName: state.projectName,
      paymentDate: t.paymentDate,
      amount: t.amount,
      paymentMethod: t.paymentMethod,
      transactionReference: t.transactionReference,
      paymentType: t.paymentType,
      verificationStatus: t.verificationStatus,
      emiNumber: t.emiNumber,
      receiptId: t.verificationStatus === 'Verified' ? t.receiptId : ''
    })),
    refunds: state.refunds.filter((r) => r.status === 'Approved' || r.status === 'Processed'),
    receipts: state.receipts,
    reconciliationWarning: state.reconciliationWarning,
    notifications: paymentNotifications.filter(
      (n) => n.companyId === state.companyId && n.projectId === state.projectId && (n.audience === 'client' || n.audience === 'both')
    )
  };
}

/**
 * Allocate a verified (or pending verification) payment amount across EMI installments.
 */
function allocatePaymentToEmis({ projectId, transactionId, amount, preferredEmiNumber }) {
  const plan = emiPlans[projectId];
  if (!plan || !plan.installments.length) return [];

  // Calculate currently allocated verified + pending amounts per installment
  const usedPerEmi = {};
  for (const al of paymentAllocations) {
    if (al.projectId !== projectId) continue;
    const tx = paymentTransactions.find((t) => t.id === al.transactionId);
    if (!tx || tx.verificationStatus === 'Rejected') continue;
    usedPerEmi[al.emiNumber] = (usedPerEmi[al.emiNumber] || 0) + Number(al.amount);
  }

  let remainingToAllocate = Number(amount);
  const created = [];

  // Order candidate installments: preferred first (if valid), then chronological unpaid
  const ordered = [...plan.installments].sort((a, b) => a.emiNumber - b.emiNumber);
  if (preferredEmiNumber) {
    const idx = ordered.findIndex((i) => i.emiNumber === Number(preferredEmiNumber));
    if (idx > 0) {
      const [pref] = ordered.splice(idx, 1);
      ordered.unshift(pref);
    }
  }

  for (const inst of ordered) {
    if (remainingToAllocate <= 0) break;
    const alreadyUsed = usedPerEmi[inst.emiNumber] || 0;
    const gap = Math.max(0, Number(inst.installmentAmount) - Number(inst.waivedAmount || 0) - alreadyUsed);
    if (gap <= 0) continue;
    const slice = Math.min(gap, remainingToAllocate);
    const alloc = {
      id: `ALLOC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      projectId,
      transactionId,
      emiNumber: inst.emiNumber,
      amount: slice
    };
    paymentAllocations.push(alloc);
    created.push(alloc);
    remainingToAllocate -= slice;
  }

  return created;
}

function buildCeoFinancialOverview({ companyName, projects, clientAccounts, managerAssignments, employees, filters = {} }) {
  const states = projects.map((proj) => {
    const cli = clientAccounts.find((c) => c.projectId === proj.id && c.companyId === proj.companyId);
    const pmAssign = managerAssignments[proj.id];
    const pmEmp = pmAssign
      ? employees.find((e) => e.companyId === proj.companyId && e.employeeId === pmAssign.managerEmployeeId)
      : null;
    return computeProjectPaymentState(proj, cli, pmEmp ? pmEmp.fullName : 'Assigned PM');
  });

  const filtered = states.filter((st) => {
    if (filters.projectId && filters.projectId !== 'ALL' && st.projectId !== filters.projectId) return false;
    if (filters.clientId && filters.clientId !== 'ALL' && st.clientId !== filters.clientId) return false;
    if (filters.paymentStatus && filters.paymentStatus !== 'ALL' && st.payments.overallPaymentStatus !== filters.paymentStatus) {
      return false;
    }
    if (filters.emiStatus && filters.emiStatus !== 'ALL' && st.emi.emiStatus !== filters.emiStatus) {
      return false;
    }
    if (filters.fy && filters.fy !== 'ALL') {
      const hasMatchInFy =
        st.transactions.some((t) => {
          const yr = Number(t.paymentDate.slice(0, 4));
          const mo = Number(t.paymentDate.slice(5, 7));
          const fyLabel = mo >= 4 ? `FY ${yr}-${String(yr + 1).slice(2)}` : `FY ${yr - 1}-${String(yr).slice(2)}`;
          return fyLabel === filters.fy;
        }) ||
        st.emi.installments.some((i) => {
          const yr = Number(i.dueDate.slice(0, 4));
          const mo = Number(i.dueDate.slice(5, 7));
          const fyLabel = mo >= 4 ? `FY ${yr}-${String(yr + 1).slice(2)}` : `FY ${yr - 1}-${String(yr).slice(2)}`;
          return fyLabel === filters.fy;
        });
      if (!hasMatchInFy) return false;
    }
    if (filters.month && filters.month !== 'ALL') {
      const hasMonth =
        st.transactions.some((t) => t.paymentDate.startsWith(filters.month)) ||
        st.emi.installments.some((i) => i.dueDate.startsWith(filters.month));
      if (!hasMonth) return false;
    }
    return true;
  });

  const summary = {
    totalContractValue: filtered.reduce((s, st) => s + st.contract.currentApprovedContractAmount, 0),
    totalVerifiedCollections: filtered.reduce((s, st) => s + st.payments.totalNetPayments, 0),
    totalOutstandingReceivables: filtered.reduce((s, st) => s + st.payments.outstandingAmount, 0),
    totalOverdueReceivables: filtered.reduce((s, st) => s + st.payments.overdueAmount, 0),
    totalActiveEmiPlans: filtered.filter((st) => st.emi.emiStatus === 'Active' || st.emi.emiStatus === 'Overdue Attention').length,
    totalCompletedEmiPlans: filtered.filter((st) => st.emi.emiStatus === 'Completed').length,
    totalEmiInstallmentsReceived: filtered.reduce((s, st) => s + st.emi.emiPaidCount, 0),
    totalEmiInstallmentsPending: filtered.reduce((s, st) => s + st.emi.emiRemainingCount, 0)
  };

  const monthBuckets = new Map();
  filtered.forEach((st) => {
    st.transactions
      .filter((t) => t.verificationStatus === 'Verified')
      .forEach((t) => {
        if (filters.month && filters.month !== 'ALL' && !t.paymentDate.startsWith(filters.month)) return;
        const mKey = t.paymentDate.slice(0, 7);
        const cur = monthBuckets.get(mKey) || { month: mKey, amount: 0, count: 0 };
        cur.amount += Number(t.amount);
        cur.count += 1;
        monthBuckets.set(mKey, cur);
      });
  });
  const monthlyTrends = Array.from(monthBuckets.values()).sort((a, b) => a.month.localeCompare(b.month));

  const upcomingCollections = [];
  filtered.forEach((st) => {
    st.emi.installments
      .filter((i) => i.paymentStatus === 'Pending' || i.paymentStatus === 'Upcoming' || i.paymentStatus === 'Partially Paid' || i.paymentStatus === 'Overdue')
      .slice(0, 4)
      .forEach((i) => {
        upcomingCollections.push({
          projectId: st.projectId,
          registrationId: st.registrationId,
          projectName: st.projectName,
          clientName: st.clientName,
          emiNumber: i.emiNumber,
          dueDate: i.dueDate,
          remainingAmount: i.remainingAmount,
          status: i.paymentStatus
        });
      });
  });
  upcomingCollections.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    companyName,
    generatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    summary,
    projectReports: filtered.map((st) => ({
      projectId: st.projectId,
      registrationId: st.registrationId,
      projectName: st.projectName,
      clientId: st.clientId,
      clientName: st.clientName,
      projectStatus: st.projectStatus,
      contractAmount: st.contract.currentApprovedContractAmount,
      totalPaid: st.payments.totalNetPayments,
      outstandingAmount: st.payments.outstandingAmount,
      overdueAmount: st.payments.overdueAmount,
      installmentsPaid: st.emi.emiPaidCount,
      totalInstallments: st.emi.totalInstallments,
      emiStatus: st.emi.emiStatus,
      paymentStatus: st.payments.overallPaymentStatus,
      reconciliationWarning: st.reconciliationWarning
    })),
    clientReports: filtered.map((st) => ({
      clientId: st.clientId,
      clientName: st.clientName,
      projectId: st.projectId,
      projectName: st.projectName,
      contractAmount: st.contract.currentApprovedContractAmount,
      totalPaid: st.payments.totalNetPayments,
      outstandingAmount: st.payments.outstandingAmount,
      nextDueDate: st.emi.nextDueDate || '-',
      emiCompletionPct: st.emi.emiCompletionPct
    })),
    monthlyTrends,
    upcomingCollections,
    reconciliationAlerts: filtered.filter((st) => st.reconciliationWarning).map((st) => ({ projectName: st.projectName, warning: st.reconciliationWarning }))
  };
}

module.exports = {
  CURRENT_REF_DATE,
  ALLOWED_PAYMENT_METHODS,
  contractFinancials,
  emiPlans,
  paymentTransactions,
  paymentAllocations,
  financialAdjustments,
  paymentRefunds,
  financialAuditLogs,
  paymentNotifications,
  exportedStatementsLog,
  nextId,
  recordFinancialAudit,
  pushDeduplicatedNotification,
  computeProjectPaymentState,
  sanitizeStateForClient,
  allocatePaymentToEmis,
  buildCeoFinancialOverview
};
