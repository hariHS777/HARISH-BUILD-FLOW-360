/**
 * BUILDFLOW 360 — Client Budget Portal, Support Centre & Employee Responsibility Store
 * Strictly scoped by companyId and projectId. Never exposes private worker payroll or internal margins to clients.
 */
const crypto = require('crypto');

const companyContactSettings = {
  'BF-IND-001': {
    companyId: 'BF-IND-001',
    companyName: 'BuildFlow 360 Studio Pvt Ltd',
    ceoName: 'Aarav Nair, COA',
    ceoDesignation: 'Founder & Chief Executive Officer',
    ceoPhone: '+91 80 4120 3601',
    managementEmail: 'management@buildflow360.com',
    officeAddress: 'Level 8, Horizon Square, 100 Feet Road, Indiranagar, Bengaluru 560038',
    officeHours: 'Mon–Sat, 9:30 AM – 6:30 PM IST',
    supportPhone: '+91 80 4120 3600',
    supportEmail: 'support@buildflow360.com',
    supportHours: 'Mon–Sat, 9:00 AM – 7:00 PM IST',
    supportAvailability: 'Available (Avg Response < 2 hrs)',
    emailIntegrationConfigured: false // Honest status until SMTP/Resend env vars are supplied
  },
  'AUR-MUM-002': {
    companyId: 'AUR-MUM-002',
    companyName: 'Aurora Infra Partners Ltd',
    ceoName: 'Siddharth Malhotra',
    ceoDesignation: 'Managing Director & CEO',
    ceoPhone: '+91 22 6180 4401',
    managementEmail: 'ceo.office@aurorainfra.com',
    officeAddress: 'Bandra Kurla Complex, Mumbai 400051',
    officeHours: 'Mon–Fri, 9:30 AM – 6:30 PM IST',
    supportPhone: '+91 22 6180 4400',
    supportEmail: 'support@aurorainfra.com',
    supportHours: 'Mon–Sat, 9:00 AM – 6:00 PM IST',
    supportAvailability: 'Available',
    emailIntegrationConfigured: false
  }
};

// Client-safe Project Budget & Expense Tracker records (clearly tagged isSampleData: true for demo)
const projectBudgets = {
  p1: {
    companyId: 'BF-IND-001',
    projectId: 'p1',
    projectName: 'The Skyline Residence',
    isSampleData: true,
    totalProjectBudget: 2500000,
    totalApprovedAmount: 2200000,
    upcomingEstimatedExpenses: 350000,
    materials: [
      { id: 'EXP-MAT-101', projectId: 'p1', materialName: 'OPC 53 Grade Cement', category: 'Cement', qty: 650, unit: 'Bags', unitPrice: 410, totalAmount: 266500, supplier: 'UltraBuild Dealers', date: '2026-12-02', status: 'Approved', billDoc: 'INV-CEM-101.pdf', stage: 'Superstructure & Slab', createdBy: 'Meera Kapoor', updatedAt: '2026-12-03', sharedWithClient: true },
      { id: 'EXP-MAT-102', projectId: 'p1', materialName: 'Fe550D TMT Steel Rebar', category: 'Steel', qty: 6.5, unit: 'Tons', unitPrice: 62000, totalAmount: 403000, supplier: 'Apex Structural Steel', date: '2026-11-28', status: 'Approved', billDoc: 'INV-STL-102.pdf', stage: 'Cantilever Framing', createdBy: 'Meera Kapoor', updatedAt: '2026-11-29', sharedWithClient: true },
      { id: 'EXP-MAT-103', projectId: 'p1', materialName: 'AAC Solid Bricks & River Sand', category: 'Bricks & Sand', qty: 1, unit: 'Lot', unitPrice: 130500, totalAmount: 130500, supplier: 'Deccan Aggregates', date: '2026-12-06', status: 'Approved', billDoc: 'INV-BRK-103.pdf', stage: 'Masonry Walls', createdBy: 'Ritesh Kulkarni', updatedAt: '2026-12-06', sharedWithClient: true },
      { id: 'EXP-MAT-104', projectId: 'p1', materialName: 'Roman Travertine Tiles & Paint', category: 'Tiles & Paint', qty: 1, unit: 'Lot', unitPrice: 100000, totalAmount: 100000, supplier: 'Italia Stone Guild', date: '2026-12-08', status: 'Approved', billDoc: 'INV-TIL-104.pdf', stage: 'Interior Finishing', createdBy: 'Kabir Verma', updatedAt: '2026-12-08', sharedWithClient: true },
      { id: 'EXP-MAT-105', projectId: 'p1', materialName: 'KNX Electrical & CPVC Plumbing Kit', category: 'Electrical & Plumbing', qty: 1, unit: 'Lot', unitPrice: 95000, totalAmount: 95000, supplier: 'Schneider & Astral Hub', date: '2026-12-09', status: 'Pending Approval', billDoc: 'QUO-MEP-105.pdf', stage: 'MEP Rough-In', createdBy: 'Ritesh Kulkarni', updatedAt: '2026-12-09', sharedWithClient: false }
    ],
    toolsEquipment: [
      { id: 'EXP-EQP-201', projectId: 'p1', name: 'Cantilever Scaffolding & Props', qty: 24, type: 'Rental', purchaseCost: 0, rentalCost: 110000, usagePeriod: '60 Days', supplier: 'BuildLift Rentals', paymentStatus: 'Paid', status: 'Approved', stage: 'Cantilever Slab', date: '2026-11-25', doc: 'RENT-SCF-201.pdf', sharedWithClient: true },
      { id: 'EXP-EQP-202', projectId: 'p1', name: 'Laser Level & Concrete Vibrator Kit', qty: 2, type: 'Purchase', purchaseCost: 55000, rentalCost: 0, usagePeriod: 'Project Asset', supplier: 'Bosch Pro Supply', paymentStatus: 'Paid', status: 'Approved', stage: 'Site Execution', date: '2026-11-12', doc: 'BILL-EQP-202.pdf', sharedWithClient: true },
      { id: 'EXP-EQP-203', projectId: 'p1', name: 'Boom Pump & Hoist Crane', qty: 1, type: 'Rental', purchaseCost: 0, rentalCost: 35000, usagePeriod: '6 Days', supplier: 'Metro Crane Ops', paymentStatus: 'Paid', status: 'Approved', stage: 'Roofing Pour', date: '2026-12-05', doc: 'RENT-CRN-203.pdf', sharedWithClient: true }
    ],
    // Aggregated approved labour cost summaries ONLY (zero private individual worker payroll/personal data)
    labourSummaries: [
      { id: 'EXP-LAB-301', projectId: 'p1', category: 'Mason', workerCount: 12, workDesc: 'Blockwork, plastering & plinth masonry', period: 'Nov–Dec 2026', rateLabel: '₹950 / day avg', totalCost: 240000, paymentStatus: 'Paid', status: 'Approved', stage: 'Masonry & Structure', date: '2026-12-04', doc: 'LAB-STMT-301.pdf', sharedWithClient: true },
      { id: 'EXP-LAB-302', projectId: 'p1', category: 'Carpenter', workerCount: 6, workDesc: 'Formwork shuttering & timber door frames', period: 'Nov–Dec 2026', rateLabel: '₹1,100 / day avg', totalCost: 140000, paymentStatus: 'Paid', status: 'Approved', stage: 'Framing & Joinery', date: '2026-12-05', doc: 'LAB-STMT-302.pdf', sharedWithClient: true },
      { id: 'EXP-LAB-303', projectId: 'p1', category: 'Electrician & Plumber', workerCount: 6, workDesc: 'Conduit chasing & concealed CPVC lines', period: 'Dec 2026', rateLabel: '₹1,150 / day avg', totalCost: 120000, paymentStatus: 'Paid', status: 'Approved', stage: 'MEP Rough-In', date: '2026-12-07', doc: 'LAB-STMT-303.pdf', sharedWithClient: true },
      { id: 'EXP-LAB-304', projectId: 'p1', category: 'Site Supervisor & Welder', workerCount: 4, workDesc: 'Daily QA supervision & pergola steel welding', period: 'Nov–Dec 2026', rateLabel: 'Monthly Contract', totalCost: 100000, paymentStatus: 'Paid', status: 'Approved', stage: 'Superstructure', date: '2026-12-08', doc: 'LAB-STMT-304.pdf', sharedWithClient: true }
    ],
    otherExpenses: [
      { id: 'EXP-OTH-401', projectId: 'p1', category: 'Transportation', description: 'Aggregate, steel & stone freight deliveries', date: '2026-12-03', amount: 35000, status: 'Approved', doc: 'FRT-401.pdf', createdBy: 'Ritesh Kulkarni', updatedAt: '2026-12-03', sharedWithClient: true },
      { id: 'EXP-OTH-402', projectId: 'p1', category: 'Government and Permit Fees', description: 'BBMP structural inspection & utility NOC fees', date: '2026-11-18', amount: 32000, status: 'Approved', doc: 'PERMIT-402.pdf', createdBy: 'Aarav Nair', updatedAt: '2026-11-18', sharedWithClient: true },
      { id: 'EXP-OTH-403', projectId: 'p1', category: 'Electricity & Water', description: 'Temporary 3-phase site meter & curing water', date: '2026-12-06', amount: 18000, status: 'Approved', doc: 'UTIL-403.pdf', createdBy: 'Diya Sengupta', updatedAt: '2026-12-06', sharedWithClient: true },
      { id: 'EXP-OTH-404', projectId: 'p1', category: 'Safety Equipment & Waste Management', description: 'Perimeter safety netting & debris haulage', date: '2026-12-08', amount: 15000, status: 'Approved', doc: 'SAFE-404.pdf', createdBy: 'Ritesh Kulkarni', updatedAt: '2026-12-08', sharedWithClient: true }
    ],
    documents: [
      { id: 'DOC-1', title: 'Material Invoices Bundle (Cement, Steel, Tiles)', docType: 'Material Invoice', date: '2026-12-08', ref: 'INV-MAT-BUNDLE', amount: 900000, sharedWithClient: true },
      { id: 'DOC-2', title: 'Approved Labour Cost Summary Statement (Nov–Dec)', docType: 'Labour Expense Statement', date: '2026-12-08', ref: 'LAB-STMT-NOVDEC', amount: 600000, sharedWithClient: true },
      { id: 'DOC-3', title: 'Equipment Rental & Tool Purchase Bills', docType: 'Equipment Rental Bill', date: '2026-12-05', ref: 'EQP-BILLS-201', amount: 200000, sharedWithClient: true },
      { id: 'DOC-4', title: 'Skyline Residence Approved Financial Statement', docType: 'Project Financial Statement', date: '2026-12-09', ref: 'STMT-SKY-2026', amount: 1800000, sharedWithClient: true }
    ]
  },
  p3: {
    companyId: 'BF-IND-001',
    projectId: 'p3',
    projectName: 'Crestline Glass Pavilion',
    isSampleData: true,
    totalProjectBudget: 92000000,
    totalApprovedAmount: 92000000,
    upcomingEstimatedExpenses: 0,
    materials: [],
    toolsEquipment: [],
    labourSummaries: [],
    otherExpenses: [],
    documents: [
      { id: 'DOC-CRS-1', title: 'Crestline Final Completion Financial Statement', docType: 'Project Financial Statement', date: '2026-10-12', ref: 'STMT-CRS-FINAL', amount: 71800000, sharedWithClient: true }
    ]
  }
};

// Support Queries & Direct Communication History
const projectQueries = [
  {
    id: 'QRY-1001',
    companyId: 'BF-IND-001',
    projectId: 'p1',
    projectName: 'The Skyline Residence',
    customerName: 'Vikram Rao',
    customerEmail: 'vikram.rao@studio.in',
    category: 'Material Purchase',
    subject: 'Confirmation on Roman Travertine lot delivery date',
    detailedQuestion: 'Could you confirm when the remaining travertine slabs for the double-height living room arrive on site?',
    priority: 'Medium',
    status: 'In Progress',
    assignedStaffName: 'Meera Kapoor (Project Manager)',
    attachment: 'living-layout-r4.pdf',
    createdAt: '2026-12-07 10:15',
    resolutionDate: '',
    messages: [
      { senderName: 'Vikram Rao', senderRole: 'Client', body: 'Could you confirm when the remaining travertine slabs for the double-height living room arrive on site?', timestamp: '2026-12-07 10:15' },
      { senderName: 'Meera Kapoor', senderRole: 'Project Manager', body: 'Hi Vikram, Italia Stone Guild dispatched Lot #2 yesterday. Site arrival and dry-lay inspection are scheduled for Dec 14.', timestamp: '2026-12-07 13:40' }
    ]
  }
];

// Employee & Project Responsibility Data
const projectManagerAssignments = {
  p1: {
    projectId: 'p1',
    companyId: 'BF-IND-001',
    projectName: 'The Skyline Residence',
    projectCode: 'PRJ-SKY-2026',
    clientName: 'Vikram Rao',
    clientContact: '+91 97411 66520 • vikram.rao@studio.in',
    managerEmployeeId: 'EMP-002',
    startDate: '2026-04-01',
    expectedCompletion: '2027-02-18',
    status: 'ONGOING'
  },
  p2: {
    projectId: 'p2',
    companyId: 'BF-IND-001',
    projectName: 'Serene Living Penthouse',
    projectCode: 'PRJ-SER-2026',
    clientName: 'Ananya Deshmukh',
    clientContact: '+91 98801 55410 • ananya@sereneliving.in',
    managerEmployeeId: 'EMP-002',
    startDate: '2026-11-15',
    expectedCompletion: '2027-05-30',
    status: 'PENDING APPROVAL'
  },
  p3: {
    projectId: 'p3',
    companyId: 'BF-IND-001',
    projectName: 'Crestline Glass Pavilion',
    projectCode: 'PRJ-CRS-2025',
    clientName: 'Karan Oberoi',
    clientContact: '+91 98100 44902 • karan@crestline.co',
    managerEmployeeId: '', // Intentionally unassigned example for "Projects Without Assigned Managers" KPI
    startDate: '2025-11-01',
    expectedCompletion: '2026-10-12',
    status: 'COMPLETED'
  }
};

const employeeResponsibilities = [
  { id: 'resp-1', companyId: 'BF-IND-001', employeeId: 'EMP-002', employeeName: 'Meera Kapoor', designation: 'Project Manager', department: 'Project Management', projectId: 'p1', projectName: 'The Skyline Residence', clientName: 'Vikram Rao', teamRole: 'Project Manager', responsibility: 'Overall Delivery, Schedule & Client Liaison', activeTasks: 4, completedTasks: 14, pendingTasks: 2, overdueTasks: 0, taskStatus: 'In Progress' },
  { id: 'resp-2', companyId: 'BF-IND-001', employeeId: 'EMP-001', employeeName: 'Aarav Nair', designation: 'Principal Architect', department: 'Architecture', projectId: 'p1', projectName: 'The Skyline Residence', clientName: 'Vikram Rao', teamRole: 'Architect', responsibility: 'Facade Glazing Details & BIM Revisions', activeTasks: 2, completedTasks: 11, pendingTasks: 1, overdueTasks: 0, taskStatus: 'In Progress' },
  { id: 'resp-3', companyId: 'BF-IND-001', employeeId: 'EMP-004', employeeName: 'Ritesh Kulkarni', designation: 'Site Engineer', department: 'Site Engineering', projectId: 'p1', projectName: 'The Skyline Residence', clientName: 'Vikram Rao', teamRole: 'Site Engineer', responsibility: 'Site Execution, Safety Logs & Concrete QA', activeTasks: 5, completedTasks: 18, pendingTasks: 2, overdueTasks: 1, taskStatus: 'In Progress' },
  { id: 'resp-4', companyId: 'BF-IND-001', employeeId: 'EMP-003', employeeName: 'Diya Sengupta', designation: 'Finance Manager', department: 'Finance', projectId: 'p1', projectName: 'The Skyline Residence', clientName: 'Vikram Rao', teamRole: 'Finance Contact', responsibility: 'BOQ Verification, Expense Approvals & Billing', activeTasks: 3, completedTasks: 9, pendingTasks: 1, overdueTasks: 0, taskStatus: 'In Progress' },
  { id: 'resp-5', companyId: 'BF-IND-001', employeeId: 'EMP-002', employeeName: 'Meera Kapoor', designation: 'Project Manager', department: 'Project Management', projectId: 'p2', projectName: 'Serene Living Penthouse', clientName: 'Ananya Deshmukh', teamRole: 'Project Manager', responsibility: 'Pre-Construction & Approval Readiness', activeTasks: 2, completedTasks: 3, pendingTasks: 2, overdueTasks: 0, taskStatus: 'Pending' }
];

const assignmentHistory = [
  { id: 'ah-1', companyId: 'BF-IND-001', projectId: 'p1', projectName: 'The Skyline Residence', employeeName: 'Meera Kapoor', previousResponsibility: 'Unassigned', newResponsibility: 'Assigned Project Manager (Delivery & Client Liaison)', assignedBy: 'Aarav Nair (Founder)', reason: 'Kickoff mobilization for Whitefield Villa', date: '2026-04-01' },
  { id: 'ah-2', companyId: 'BF-IND-001', projectId: 'p1', projectName: 'The Skyline Residence', employeeName: 'Ritesh Kulkarni', previousResponsibility: 'Junior Site Support', newResponsibility: 'Lead Site Engineer (Site Execution & QA)', assignedBy: 'Meera Kapoor', reason: 'Superstructure concrete pour & daily safety logs', date: '2026-06-15' }
];

function computeClientBudgetSummary(budgetRec) {
  if (!budgetRec) return null;
  const approvedMaterials = budgetRec.materials.filter((m) => m.sharedWithClient && m.status === 'Approved');
  const pendingMaterials = budgetRec.materials.filter((m) => m.status !== 'Approved');
  const approvedTools = budgetRec.toolsEquipment.filter((t) => t.sharedWithClient && t.status === 'Approved');
  const approvedLabour = budgetRec.labourSummaries.filter((l) => l.sharedWithClient && l.status === 'Approved');
  const approvedOther = budgetRec.otherExpenses.filter((o) => o.sharedWithClient && o.status === 'Approved');

  const totalMaterialCost = approvedMaterials.reduce((s, m) => s + Number(m.totalAmount || 0), 0);
  const totalToolsCost = approvedTools.reduce((s, t) => s + Number(t.purchaseCost || 0) + Number(t.rentalCost || 0), 0);
  const totalLabourCost = approvedLabour.reduce((s, l) => s + Number(l.totalCost || 0), 0);
  const totalOtherCost = approvedOther.reduce((s, o) => s + Number(o.amount || 0), 0);

  const totalAmountSpent = totalMaterialCost + totalToolsCost + totalLabourCost + totalOtherCost;
  const pendingExpenses = pendingMaterials.reduce((s, m) => s + Number(m.totalAmount || 0), 0);
  const remainingBudget = Math.max(0, Number(budgetRec.totalProjectBudget) - totalAmountSpent);

  return {
    isSampleData: budgetRec.isSampleData,
    projectId: budgetRec.projectId,
    projectName: budgetRec.projectName,
    totalProjectBudget: budgetRec.totalProjectBudget,
    totalApprovedAmount: budgetRec.totalApprovedAmount,
    totalAmountSpent,
    remainingBudget,
    pendingExpenses,
    upcomingEstimatedExpenses: budgetRec.upcomingEstimatedExpenses,
    totalLabourCost,
    totalMaterialCost,
    totalToolsCost,
    totalOtherCost,
    materials: approvedMaterials,
    toolsEquipment: approvedTools,
    labourSummaries: approvedLabour,
    otherExpenses: approvedOther,
    documents: budgetRec.documents.filter((d) => d.sharedWithClient)
  };
}

function nextQueryCode() {
  return `QRY-${Math.floor(1002 + projectQueries.length + Math.random() * 500)}`;
}

module.exports = {
  companyContactSettings,
  projectBudgets,
  projectQueries,
  projectManagerAssignments,
  employeeResponsibilities,
  assignmentHistory,
  computeClientBudgetSummary,
  nextQueryCode
};
