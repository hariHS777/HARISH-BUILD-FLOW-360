/**
 * BUILDFLOW 360 — Unified Data Service
 * Uses live Supabase PostgreSQL + RLS when configured & signed in.
 * Falls back to an in-memory runtime preview dataset when Supabase keys are not yet configured.
 */
(function () {
  const store = {
    leads: [
      { id: 'l1', name: 'Rohan Mehta', company: 'Mehta Estates', email: 'rohan@mehtaestates.in', phone: '+91 98201 44210', project_type: 'Residential Villa', budget_estimate: 42000000, source: 'Website', stage: 'New', assigned_to: 'Aarav Nair', created_at: '2026-12-08' },
      { id: 'l2', name: 'Global Heights Co.', company: 'Global Heights Co.', email: 'dev@globalheights.com', phone: '+91 98112 77091', project_type: 'Commercial HQ', budget_estimate: 125000000, source: 'Referral', stage: 'Proposal', assigned_to: 'Meera Kapoor', created_at: '2026-12-07' },
      { id: 'l3', name: 'Priya Sharma', company: 'Private Client', email: 'priya.sharma@mail.com', phone: '+91 99004 11820', project_type: 'Interior Design', budget_estimate: 18500000, source: 'Instagram', stage: 'Qualified', assigned_to: 'Kabir Verma', created_at: '2026-12-06' },
      { id: 'l4', name: 'Apex Horizon Developers', company: 'Apex Horizon', email: 'tenders@apexhorizon.in', phone: '+91 98450 33109', project_type: 'Turnkey Construction', budget_estimate: 210000000, source: 'LinkedIn', stage: 'Negotiation', assigned_to: 'Aarav Nair', created_at: '2026-12-04' },
      { id: 'l5', name: 'Neha & Vikram Rao', company: 'Private Client', email: 'vikram.rao@studio.in', phone: '+91 97411 66520', project_type: 'Residential Villa', budget_estimate: 54000000, source: 'Website', stage: 'Won', assigned_to: 'Meera Kapoor', created_at: '2026-12-01' }
    ],
    customers: [
      { id: 'c1', company_name: 'Rao Family Trust', contact_name: 'Vikram Rao', email: 'vikram.rao@studio.in', phone: '+91 97411 66520', city: 'Bengaluru', projects_count: 1, total_value: 54000000, status: 'Active' },
      { id: 'c2', company_name: 'Aurora Ventures Ltd.', contact_name: 'Siddharth Malhotra', email: 's.malhotra@auroraventures.com', phone: '+91 98204 88120', city: 'Mumbai', projects_count: 2, total_value: 185000000, status: 'Active' },
      { id: 'c3', company_name: 'Serene Hospitality', contact_name: 'Ananya Deshmukh', email: 'ananya@sereneliving.in', phone: '+91 98801 55410', city: 'Pune', projects_count: 1, total_value: 32000000, status: 'Active' },
      { id: 'c4', company_name: 'Crestline Towers', contact_name: 'Karan Oberoi', email: 'karan@crestline.co', phone: '+91 98100 44902', city: 'Gurugram', projects_count: 1, total_value: 92000000, status: 'Completed' }
    ],
    projects: [
      { id: 'p1', code: 'BF-2026-01', name: 'The Skyline Residence', client: 'Vikram Rao', category: 'Residential', location: 'Whitefield, Bengaluru', area_sqft: 4500, budget: 54000000, spent: 41200000, progress_pct: 78, status: 'Construction in Progress', phase: 'MEP & Facade Glazing', target_end_date: '2027-02-18', cover_image: 'assets/images/hero-villa.jpg' },
      { id: 'p2', code: 'BF-2026-02', name: 'Aurora Corporate HQ', client: 'Aurora Ventures Ltd.', category: 'Commercial', location: 'BKC, Mumbai', area_sqft: 12000, budget: 145000000, spent: 78000000, progress_pct: 54, status: 'Construction in Progress', phase: 'Structural Superstructure', target_end_date: '2027-06-30', cover_image: 'assets/images/project-corporate.jpg' },
      { id: 'p3', code: 'BF-2026-03', name: 'Serene Living Penthouse', client: 'Ananya Deshmukh', category: 'Interior Design', location: 'Koregaon Park, Pune', area_sqft: 3200, budget: 32000000, spent: 28800000, progress_pct: 91, status: 'Finishing & Handover', phase: 'Custom Millwork & Lighting', target_end_date: '2026-12-28', cover_image: 'assets/images/interior-living.jpg' },
      { id: 'p4', code: 'BF-2026-04', name: 'Monolith Culinary Lounge', client: 'Aurora Ventures Ltd.', category: 'Interior Design', location: 'Worli, Mumbai', area_sqft: 2800, budget: 24000000, spent: 9600000, progress_pct: 40, status: 'Design Phase', phase: '3D Visualization & BOQ', target_end_date: '2027-04-15', cover_image: 'assets/images/interior-kitchen.jpg' },
      { id: 'p5', code: 'BF-2025-19', name: 'Crestline Glass Pavilion', client: 'Karan Oberoi', category: 'Commercial', location: 'CyberHub, Gurugram', area_sqft: 8400, budget: 92000000, spent: 90400000, progress_pct: 100, status: 'Completed', phase: 'Final Handover Complete', target_end_date: '2026-10-12', cover_image: 'assets/images/studio-architecture.jpg' }
    ],
    milestones: [
      { id: 'm1', project_id: 'p1', title: 'Concept Architecture & BIM Approval', due_date: '2026-04-15', status: 'completed' },
      { id: 'm2', project_id: 'p1', title: 'Municipal Permits & Structural Sign-off', due_date: '2026-06-10', status: 'completed' },
      { id: 'm3', project_id: 'p1', title: 'RCC Frame, Cantilever Slab & MEP Rough-In', due_date: '2026-12-20', status: 'in_progress' },
      { id: 'm4', project_id: 'p1', title: 'Interior Joinery, Stone & Final Handover', due_date: '2027-02-18', status: 'pending' }
    ],
    tasks: [
      { id: 't1', project_id: 'p1', project_name: 'The Skyline Residence', title: 'Finalize Curtain Wall Mullion Detail R4', assignee_name: 'Meera Kapoor', priority: 'High', status: 'In Progress', due_date: '2026-12-11' },
      { id: 't2', project_id: 'p2', project_name: 'Aurora Corporate HQ', title: 'Structural Steel Truss Inspection - Level 6', assignee_name: 'Ritesh Kulkarni', priority: 'Urgent', status: 'To Do', due_date: '2026-12-10' },
      { id: 't3', project_id: 'p3', project_name: 'Serene Living Penthouse', title: 'Travertine Slab Bookmatching Sign-off', assignee_name: 'Kabir Verma', priority: 'Medium', status: 'Review', due_date: '2026-12-12' },
      { id: 't4', project_id: 'p1', project_name: 'The Skyline Residence', title: 'Infinity Pool Waterproofing Pressure Test', assignee_name: 'Arjun Menon', priority: 'High', status: 'Done', due_date: '2026-12-06' },
      { id: 't5', project_id: 'p4', project_name: 'Monolith Culinary Lounge', title: 'Issue Kitchen Island Millwork BOQ', assignee_name: 'Kabir Verma', priority: 'Medium', status: 'To Do', due_date: '2026-12-14' }
    ],
    drawings: [
      { id: 'd1', project_id: 'p1', project_name: 'The Skyline Residence', sheet_no: 'A-101', title: 'Ground & Infinity Pool Deck Plan', discipline: 'Architecture', current_revision: 'R4', status: 'Approved for Construction', updated_at: '2026-12-05' },
      { id: 'd2', project_id: 'p1', project_name: 'The Skyline Residence', sheet_no: 'A-204', title: 'North Cantilever Facade Glazing Section', discipline: 'Architecture', current_revision: 'R3', status: 'Issued for Client Review', updated_at: '2026-12-07' },
      { id: 'd3', project_id: 'p2', project_name: 'Aurora Corporate HQ', sheet_no: 'S-302', title: 'Core Shear Wall & Composite Beam Grid', discipline: 'Structural', current_revision: 'R5', status: 'Approved for Construction', updated_at: '2026-12-03' },
      { id: 'd4', project_id: 'p3', project_name: 'Serene Living Penthouse', sheet_no: 'ID-108', title: 'Double-Height Walnut Wall & Cove Lighting', discipline: 'Interior Design', current_revision: 'R2', status: 'Issued for Client Review', updated_at: '2026-12-08' }
    ],
    approvals: [
      { id: 'a1', project_id: 'p1', project_name: 'The Skyline Residence', title: 'North Facade Low-E Acoustic Glazing Spec', category: 'Architecture', description: 'Double-glazed tempered bronze-tinted glass (U-value 1.4 W/m2K) with anodized dark bronze mullions.', status: 'Pending', requested_at: '2026-12-07', client_notes: '' },
      { id: 'a2', project_id: 'p1', project_name: 'The Skyline Residence', title: 'Master Suite Fluted Walnut & Brass Joinery', category: 'Interior Design', description: 'Shop drawing ID-202 showing integrated warm 2700K LED channels and brushed brass inlay.', status: 'Pending', requested_at: '2026-12-08', client_notes: '' },
      { id: 'a3', project_id: 'p3', project_name: 'Serene Living Penthouse', title: 'Living Room Roman Travertine Flooring Layout', category: 'Materials', description: 'Vein-cut honed Roman travertine slabs in 1200x2400mm format.', status: 'Approved', requested_at: '2026-12-01', client_notes: 'Approved as presented in R2.' },
      { id: 'a4', project_id: 'p2', project_name: 'Aurora Corporate HQ', title: 'Atrium Suspended Acoustic Baffle Ceiling', category: 'Architecture', description: 'Custom perforated aluminum baffles in matte navy finish.', status: 'Pending', requested_at: '2026-12-06', client_notes: '' }
    ],
    materials: [
      { id: 'mat1', project_id: 'p1', room: 'Main Living & Gallery', item_name: 'Honed Roman Travertine Slab', finish: 'Matte Honed', color_hex: '#D7CBB8', supplier_name: 'Italia Stone Guild', unit_cost: 680, status: 'Approved' },
      { id: 'mat2', project_id: 'p1', room: 'Kitchen Island', item_name: 'Calacatta Viola Marble', finish: 'Satin Polished', color_hex: '#EAE4DE', supplier_name: 'Italia Stone Guild', unit_cost: 1450, status: 'Pending' },
      { id: 'mat3', project_id: 'p1', room: 'Study & Feature Wall', item_name: 'Smoked American Walnut Veneer', finish: 'Natural Oil', color_hex: '#5C4033', supplier_name: 'TimberCraft Studio', unit_cost: 420, status: 'Pending' },
      { id: 'mat4', project_id: 'p1', room: 'Hardware & Trim', item_name: 'Brushed Champagne Brass', finish: 'PVD Satin', color_hex: '#D6AC67', supplier_name: 'LuxeMetal Works', unit_cost: 290, status: 'Ordered' }
    ],
    suppliers: [
      { id: 's1', name: 'Italia Stone Guild', category: 'Natural Stone & Marble', contact_person: 'Marco Bellini', phone: '+91 98200 11920', email: 'orders@italiastone.in', city: 'Mumbai', rating: 4.9 },
      { id: 's2', name: 'Apex Structural Steel', category: 'Steel & Rebar', contact_person: 'Rajesh Bansal', phone: '+91 98110 77812', email: 'supply@apexsteel.in', city: 'Pune', rating: 4.7 },
      { id: 's3', name: 'TimberCraft Studio', category: 'Architectural Veneers & Wood', contact_person: 'Devika Joshi', phone: '+91 98451 99034', email: 'studio@timbercraft.in', city: 'Bengaluru', rating: 4.8 },
      { id: 's4', name: 'VetroGlaze Facades', category: 'Architectural Glass & Facades', contact_person: 'Sandeep Shah', phone: '+91 98211 45011', email: 'projects@vetroglaze.com', city: 'Ahmedabad', rating: 4.9 }
    ],
    inventory: [
      { id: 'i1', sku: 'MAT-CEM-01', name: 'OPC 53 Grade Structural Cement', category: 'Civil & Concrete', unit: 'Bags', quantity: 1450, reorder_level: 400, unit_cost: 410, warehouse: 'Whitefield Yard' },
      { id: 'i2', sku: 'MAT-STL-16', name: 'Fe550D TMT Steel Bar 16mm', category: 'Steel & Rebar', unit: 'Tons', quantity: 18, reorder_level: 10, unit_cost: 62500, warehouse: 'Central Yard' },
      { id: 'i3', sku: 'MAT-GLZ-12', name: 'Low-E Double Glazed Unit (24mm)', category: 'Facade & Glass', unit: 'Sq.ft', quantity: 320, reorder_level: 500, unit_cost: 890, warehouse: 'Whitefield Yard' },
      { id: 'i4', sku: 'MAT-WOD-08', name: 'Smoked Walnut Fluted Panels', category: 'Interior Finishes', unit: 'Sheets', quantity: 84, reorder_level: 30, unit_cost: 4200, warehouse: 'Design Depot' }
    ],
    procurement: [
      { id: 'po1', po_number: 'PO-2026-104', project_name: 'The Skyline Residence', supplier_name: 'VetroGlaze Facades', item_summary: 'Low-E Acoustic Facade Glass (1,200 sq.ft)', total_amount: 1068000, status: 'In Transit', expected_date: '2026-12-14' },
      { id: 'po2', po_number: 'PO-2026-105', project_name: 'Aurora Corporate HQ', supplier_name: 'Apex Structural Steel', item_summary: 'Fe550D Structural Steel (35 Tons)', total_amount: 2187500, status: 'Delivered', expected_date: '2026-12-05' },
      { id: 'po3', po_number: 'PO-2026-106', project_name: 'Serene Living Penthouse', supplier_name: 'Italia Stone Guild', item_summary: 'Honed Roman Travertine Slabs', total_amount: 816000, status: 'Ordered', expected_date: '2026-12-18' }
    ],
    boq: [
      { id: 'b1', project_name: 'The Skyline Residence', section: 'Substructure & RCC', description: 'M30 Ready-Mix Concrete & Shuttering', unit: 'Cu.m', quantity: 420, rate: 8400 },
      { id: 'b2', project_name: 'The Skyline Residence', section: 'Facade & Glazing', description: 'Minimal Slim-Frame Anodized Glazing System', unit: 'Sq.ft', quantity: 1850, rate: 1150 },
      { id: 'b3', project_name: 'The Skyline Residence', section: 'Interior Stone & Wood', description: 'Roman Travertine Flooring & Walnut Panelling', unit: 'Sq.ft', quantity: 3400, rate: 780 },
      { id: 'b4', project_name: 'The Skyline Residence', section: 'MEP & Smart Automation', description: 'KNX Lighting, VRV HVAC & Solar Integration', unit: 'Lump Sum', quantity: 1, rate: 4800000 }
    ],
    finance: [
      { id: 'f1', record_type: 'Revenue', reference_no: 'INV-2026-089', counterparty: 'Vikram Rao (Skyline Residence)', amount: 12500000, status: 'Paid', record_date: '2026-12-04' },
      { id: 'f2', record_type: 'Revenue', reference_no: 'INV-2026-090', counterparty: 'Aurora Ventures Ltd.', amount: 24000000, status: 'Paid', record_date: '2026-12-01' },
      { id: 'f3', record_type: 'Expense', reference_no: 'EXP-2026-312', counterparty: 'Apex Structural Steel', amount: 2187500, status: 'Paid', record_date: '2026-12-05' },
      { id: 'f4', record_type: 'Invoice', reference_no: 'INV-2026-091', counterparty: 'Serene Hospitality', amount: 6400000, status: 'Pending', record_date: '2026-12-08' },
      { id: 'f5', record_type: 'Expense', reference_no: 'EXP-2026-314', counterparty: 'VetroGlaze Facades', amount: 1068000, status: 'Scheduled', record_date: '2026-12-07' }
    ],
    employees: [
      { id: 'e1', full_name: 'Aarav Nair', role_title: 'Principal Architect', department: 'Architecture Studio', email: 'aarav@buildflow360.com', utilization_pct: 92, status: 'Active' },
      { id: 'e2', full_name: 'Meera Kapoor', role_title: 'Senior Project Manager', department: 'Construction & Site', email: 'meera@buildflow360.com', utilization_pct: 88, status: 'Active' },
      { id: 'e3', full_name: 'Kabir Verma', role_title: 'Lead Interior Architect', department: 'Interior Design Studio', email: 'kabir@buildflow360.com', utilization_pct: 85, status: 'Active' },
      { id: 'e4', full_name: 'Ritesh Kulkarni', role_title: 'Site Operations Lead', department: 'Site Engineering', email: 'ritesh@buildflow360.com', utilization_pct: 95, status: 'On Site' },
      { id: 'e5', full_name: 'Diya Sengupta', role_title: 'QS & Finance Controller', department: 'BOQ & Finance', email: 'diya@buildflow360.com', utilization_pct: 79, status: 'Active' }
    ],
    siteLogs: [
      { id: 'sl1', project_name: 'The Skyline Residence', log_date: '2026-12-08', weather: '26°C Clear', crew_count: 34, safety_status: 'Zero Incidents', summary: 'Completed cantilever soffit formwork stripping and commenced mullion anchor layout on North Terrace.' },
      { id: 'sl2', project_name: 'Aurora Corporate HQ', log_date: '2026-12-08', weather: '29°C Humid', crew_count: 68, safety_status: 'PPE Verified', summary: 'Level 6 composite deck welding at 75% completion; tower crane scheduled for facade bracket lift.' }
    ],
    messages: [
      { id: 'msg1', project_id: 'p1', sender_name: 'Aarav Nair (Principal Architect)', sender_role: 'team', body: 'Good afternoon Vikram! We uploaded Sheet A-204 (Rev R3) for the North Cantilever glazing. Please review the bronze mullion detail in the Approvals tab.', created_at: 'Today, 10:20 AM' },
      { id: 'msg2', project_id: 'p1', sender_name: 'Vikram Rao (Client)', sender_role: 'client', body: 'Looks fantastic. Can we also confirm the lead time on the Calacatta Viola kitchen island marble before I approve?', created_at: 'Today, 11:45 AM' },
      { id: 'msg3', project_id: 'p1', sender_name: 'Kabir Verma (Interior Lead)', sender_role: 'team', body: 'Italia Stone Guild confirmed 14-day delivery from Mumbai yard. Two bookmatched slabs are reserved under your project code.', created_at: 'Today, 02:15 PM' }
    ],
    notifications: [
      { id: 'n1', title: 'New Lead Captured', body: 'Rohan Mehta submitted a ₹4.2 Cr Residential Villa inquiry.', time: '12m ago', is_read: false },
      { id: 'n2', title: 'Pending Client Approval', body: 'Skyline Residence North Facade Glazing Spec awaiting sign-off.', time: '1h ago', is_read: false },
      { id: 'n3', title: 'Low Stock Alert', body: 'Low-E Double Glazed Unit (24mm) fell below 500 sq.ft threshold.', time: '3h ago', is_read: false },
      { id: 'n4', title: 'Milestone Completed', body: 'Infinity Pool Waterproofing Pressure Test passed on Skyline Residence.', time: 'Yesterday', is_read: true }
    ],
    journalPosts: [
      { id: 'j1', category: 'Architecture', title: 'Designing Cantilevered Concrete Villas for Tropical Climates', date: 'Dec 04, 2026', readTime: '5 min read', image: 'assets/images/hero-villa.jpg', excerpt: 'How passive solar overhangs, thermal mass, and cross-ventilation cut cooling loads by 38% without compromising glass aesthetics.' },
      { id: 'j2', category: 'Construction Tech', title: 'Eliminating Cost Overruns with Live BOQ & Site Telemetry', date: 'Nov 26, 2026', readTime: '4 min read', image: 'assets/images/studio-architecture.jpg', excerpt: 'Connecting architectural drawing revisions directly to procurement orders prevents rework on high-velocity commercial builds.' },
      { id: 'j3', category: 'Interior Design', title: 'The Tactile Palette: Roman Travertine, Smoked Walnut & Brushed Brass', date: 'Nov 14, 2026', readTime: '6 min read', image: 'assets/images/interior-living.jpg', excerpt: 'Inside our material library selection methodology for timeless, low-maintenance luxury residences.' }
    ],
    settings: {
      companyName: 'BuildFlow 360 Studio',
      tagline: 'Design. Build. Manage. Grow.',
      city: 'Bengaluru',
      gstin: '29AABCB3600F1Z5',
      signatoryName: 'Aarav Nair',
      contactEmail: 'concierge@buildflow360.com',
      currencyMode: 'inr_compact',
      gstRate: 18,
      contingencyPct: 5,
      drawingPrefix: 'R1',
      lowStockBufferPct: 25,
      autoNotifyDrawings: true,
      requireApprovalBeforePO: true,
      showBoqToClients: false,
      allowClientMaterialNotes: true,
      approvalSlaHours: 48,
      alertNewLead: true,
      alertPendingApproval: true,
      alertLowStock: true,
      alertDailySiteLog: true
    },
    clientPayments: [
      { id: 'cp1', project_id: 'p1', project_name: 'The Skyline Residence', client_name: 'Vikram Rao', payment_stage: 'Initial Advance', milestone_name: 'Booking & Concept Kickoff', amount: 12000000, due_date: '2026-04-01', payment_date: '2026-03-29', status: 'Confirmed', payment_method: 'RTGS', transaction_ref: 'RTGS-BF-9011', receipt_name: 'REC-SKY-001.pdf' },
      { id: 'cp2', project_id: 'p1', project_name: 'The Skyline Residence', client_name: 'Vikram Rao', payment_stage: 'Milestone Payment', milestone_name: 'Foundation & Plinth Completion', amount: 14500000, due_date: '2026-07-15', payment_date: '2026-07-14', status: 'Confirmed', payment_method: 'NEFT', transaction_ref: 'NEFT-BF-9042', receipt_name: 'REC-SKY-002.pdf' },
      { id: 'cp3', project_id: 'p1', project_name: 'The Skyline Residence', client_name: 'Vikram Rao', payment_stage: 'Milestone Payment', milestone_name: 'Roofing & Cantilever Slab', amount: 12500000, due_date: '2026-11-20', payment_date: '2026-12-04', status: 'Confirmed', payment_method: 'RTGS', transaction_ref: 'RTGS-BF-9089', receipt_name: 'REC-SKY-003.pdf' },
      { id: 'cp4', project_id: 'p1', project_name: 'The Skyline Residence', client_name: 'Vikram Rao', payment_stage: 'Milestone Payment', milestone_name: 'Electrical, Plumbing & Glazing', amount: 8500000, due_date: '2026-12-02', payment_date: '', status: 'Overdue', payment_method: 'Pending', transaction_ref: 'DUE-SKY-004', receipt_name: '' },
      { id: 'cp5', project_id: 'p2', project_name: 'Aurora Corporate HQ', client_name: 'Aurora Ventures Ltd.', payment_stage: 'Initial Advance', milestone_name: 'Contract Mobilization', amount: 35000000, due_date: '2026-05-05', payment_date: '2026-05-04', status: 'Confirmed', payment_method: 'RTGS', transaction_ref: 'RTGS-AUR-401', receipt_name: 'REC-AUR-001.pdf' },
      { id: 'cp6', project_id: 'p2', project_name: 'Aurora Corporate HQ', client_name: 'Aurora Ventures Ltd.', payment_stage: 'Milestone Payment', milestone_name: 'Superstructure Level 6', amount: 24000000, due_date: '2026-12-01', payment_date: '2026-12-01', status: 'Confirmed', payment_method: 'RTGS', transaction_ref: 'RTGS-AUR-488', receipt_name: 'REC-AUR-002.pdf' },
      { id: 'cp7', project_id: 'p2', project_name: 'Aurora Corporate HQ', client_name: 'Aurora Ventures Ltd.', payment_stage: 'Additional Advance', milestone_name: 'Facade Glazing Mobilization', amount: 18000000, due_date: '2026-12-22', payment_date: '', status: 'Pending', payment_method: 'Scheduled', transaction_ref: 'SCH-AUR-502', receipt_name: '' },
      { id: 'cp8', project_id: 'p3', project_name: 'Serene Living Penthouse', client_name: 'Ananya Deshmukh', payment_stage: 'Milestone Payment', milestone_name: 'Interior Millwork & Stone', amount: 26000000, due_date: '2026-11-30', payment_date: '2026-11-28', status: 'Confirmed', payment_method: 'NEFT', transaction_ref: 'NEFT-SER-211', receipt_name: 'REC-SER-001.pdf' }
    ],
    materialPurchases: [
      { id: 'mp1', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'OPC 53 Grade Cement', category: 'Cement', supplier_name: 'UltraBuild Dealers', purchased_qty: 1800, used_qty: 1350, required_project_qty: 2200, unit: 'Bags', unit_price: 410, purchase_date: '2026-11-18', invoice_ref: 'INV-MAT-701' },
      { id: 'mp2', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'Fe550D TMT Steel Bar', category: 'Steel', supplier_name: 'Apex Structural Steel', purchased_qty: 42, used_qty: 34, required_project_qty: 48, unit: 'Tons', unit_price: 62500, purchase_date: '2026-11-10', invoice_ref: 'INV-MAT-702' },
      { id: 'mp3', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'Washed River Sand (M-Sand)', category: 'Sand', supplier_name: 'Deccan Aggregates', purchased_qty: 160, used_qty: 148, required_project_qty: 220, unit: 'Cu.m', unit_price: 2150, purchase_date: '2026-11-22', invoice_ref: 'INV-MAT-703' },
      { id: 'mp4', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'AAC Solid Blocks', category: 'Bricks', supplier_name: 'EcoBlock Infra', purchased_qty: 9500, used_qty: 8800, required_project_qty: 10000, unit: 'Units', unit_price: 58, purchase_date: '2026-10-28', invoice_ref: 'INV-MAT-704' },
      { id: 'mp5', project_id: 'p1', project_name: 'The Skyline Residence', material_name: '20mm Crushed Gravel', category: 'Gravel', supplier_name: 'Deccan Aggregates', purchased_qty: 120, used_qty: 95, required_project_qty: 135, unit: 'Cu.m', unit_price: 1850, purchase_date: '2026-10-18', invoice_ref: 'INV-MAT-705' },
      { id: 'mp6', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'Roman Travertine & Porcelain Tiles', category: 'Tiles', supplier_name: 'Italia Stone Guild', purchased_qty: 2200, used_qty: 600, required_project_qty: 3400, unit: 'Sq.ft', unit_price: 680, purchase_date: '2026-12-01', invoice_ref: 'INV-MAT-706' },
      { id: 'mp7', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'Low-VOC Exterior & Interior Paint', category: 'Paint', supplier_name: 'Asian Paints Pro', purchased_qty: 400, used_qty: 80, required_project_qty: 900, unit: 'Liters', unit_price: 540, purchase_date: '2026-12-03', invoice_ref: 'INV-MAT-707' },
      { id: 'mp8', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'KNX Smart Wiring & Switchgear', category: 'Electrical Materials', supplier_name: 'Schneider Partner Hub', purchased_qty: 18, used_qty: 10, required_project_qty: 26, unit: 'Lots', unit_price: 48000, purchase_date: '2026-11-28', invoice_ref: 'INV-MAT-708' },
      { id: 'mp9', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'CPVC Piping & Concealed Cisterns', category: 'Plumbing Materials', supplier_name: 'Grohe & Astral Supply', purchased_qty: 30, used_qty: 22, required_project_qty: 34, unit: 'Sets', unit_price: 22000, purchase_date: '2026-11-15', invoice_ref: 'INV-MAT-709' },
      { id: 'mp10', project_id: 'p1', project_name: 'The Skyline Residence', material_name: 'Smoked Walnut Architectural Timber', category: 'Wood', supplier_name: 'TimberCraft Studio', purchased_qty: 640, used_qty: 190, required_project_qty: 920, unit: 'Sq.ft', unit_price: 840, purchase_date: '2026-12-04', invoice_ref: 'INV-MAT-710' },
      { id: 'mp11', project_id: 'p2', project_name: 'Aurora Corporate HQ', material_name: 'Low-E Acoustic Curtain Wall Glass', category: 'Other Construction Materials', supplier_name: 'VetroGlaze Facades', purchased_qty: 3800, used_qty: 1900, required_project_qty: 7500, unit: 'Sq.ft', unit_price: 920, purchase_date: '2026-12-02', invoice_ref: 'INV-MAT-801' }
    ],
    projectExpenses: [
      { id: 'ex1', expense_code: 'EXP-1001', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Material Expenses', description: 'TMT Steel & OPC 53 Cement Batch 4', amount: 6850000, transaction_date: '2026-11-18', paid_to: 'Apex Structural Steel', payment_method: 'RTGS', transaction_ref: 'TXN-EXP-501', receipt_name: 'INV-STL-501.pdf', approval_status: 'Approved', recorded_by: 'Diya Sengupta' },
      { id: 'ex2', expense_code: 'EXP-1002', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Labour Expenses', description: 'Masonry, Bar-Bending & Shuttering Crew (Nov)', amount: 4400000, transaction_date: '2026-11-30', paid_to: 'Kaveri Civil Workforce', payment_method: 'NEFT', transaction_ref: 'TXN-EXP-502', receipt_name: 'PAY-NOV-502.pdf', approval_status: 'Approved', recorded_by: 'Meera Kapoor' },
      { id: 'ex3', expense_code: 'EXP-1003', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Contractor Payments', description: 'MEP & HVAC Rough-In Subcontractor Tranche 2', amount: 5200000, transaction_date: '2026-12-02', paid_to: 'CoolAir MEP Systems', payment_method: 'RTGS', transaction_ref: 'TXN-EXP-503', receipt_name: 'MEP-BILL-503.pdf', approval_status: 'Approved', recorded_by: 'Diya Sengupta' },
      { id: 'ex4', expense_code: 'EXP-1004', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Equipment Rental', description: 'Cantilever Scaffolding & Concrete Boom Pump', amount: 780000, transaction_date: '2026-12-04', paid_to: 'BuildLift Rentals', payment_method: 'Bank Transfer', transaction_ref: 'TXN-EXP-504', receipt_name: 'RENT-504.pdf', approval_status: 'Approved', recorded_by: 'Ritesh Kulkarni' },
      { id: 'ex5', expense_code: 'EXP-1005', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Transportation Expenses', description: 'Travertine Slab & Timber Freight Logistics', amount: 340000, transaction_date: '2026-12-05', paid_to: 'BlueLine Freight', payment_method: 'UPI', transaction_ref: 'TXN-EXP-505', receipt_name: 'LR-505.pdf', approval_status: 'Approved', recorded_by: 'Ritesh Kulkarni' },
      { id: 'ex6', expense_code: 'EXP-1006', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Machinery Expenses', description: 'DG Set Fuel & Laser Level Calibration', amount: 215000, transaction_date: '2026-12-06', paid_to: 'PowerRent Ops', payment_method: 'Corporate Card', transaction_ref: 'TXN-EXP-506', receipt_name: 'MACH-506.pdf', approval_status: 'Approved', recorded_by: 'Ritesh Kulkarni' },
      { id: 'ex7', expense_code: 'EXP-1007', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Electricity and Water', description: 'Temporary 3-Phase Site Power & Tanker Supply', amount: 145000, transaction_date: '2026-12-07', paid_to: 'BESCOM & Site Utilities', payment_method: 'NEFT', transaction_ref: 'TXN-EXP-507', receipt_name: 'UTIL-507.pdf', approval_status: 'Approved', recorded_by: 'Diya Sengupta' },
      { id: 'ex8', expense_code: 'EXP-1008', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Administrative Expenses', description: 'Structural Audit & Municipal Inspection Fees', amount: 420000, transaction_date: '2026-12-07', paid_to: 'Bureau Veritas & Civic', payment_method: 'NEFT', transaction_ref: 'TXN-EXP-508', receipt_name: 'ADM-508.pdf', approval_status: 'Approved', recorded_by: 'Aarav Nair' },
      { id: 'ex9', expense_code: 'EXP-1009', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Maintenance Expenses', description: 'Pool Membrane Protection & Site Drainage', amount: 185000, transaction_date: '2026-12-08', paid_to: 'HydroSeal Services', payment_method: 'UPI', transaction_ref: 'TXN-EXP-509', receipt_name: 'MNT-509.pdf', approval_status: 'Pending', recorded_by: 'Meera Kapoor' },
      { id: 'ex10', expense_code: 'EXP-1010', project_id: 'p1', project_name: 'The Skyline Residence', category: 'Miscellaneous Expenses', description: 'Perimeter Safety Netting & PPE Kit Restock', amount: 95000, transaction_date: '2026-12-08', paid_to: 'SafeSite Gear', payment_method: 'UPI', transaction_ref: 'TXN-EXP-510', receipt_name: 'PPE-510.pdf', approval_status: 'Approved', recorded_by: 'Ritesh Kulkarni' },
      { id: 'ex11', expense_code: 'EXP-2001', project_id: 'p2', project_name: 'Aurora Corporate HQ', category: 'Material Expenses', description: 'Composite Structural Steel Decking Level 5-6', amount: 24500000, transaction_date: '2026-12-01', paid_to: 'Apex Structural Steel', payment_method: 'RTGS', transaction_ref: 'TXN-EXP-601', receipt_name: 'AUR-STL-601.pdf', approval_status: 'Approved', recorded_by: 'Diya Sengupta' },
      { id: 'ex12', expense_code: 'EXP-2002', project_id: 'p2', project_name: 'Aurora Corporate HQ', category: 'Labour Expenses', description: 'Tower Crane Crew & High-Rise Welders', amount: 12800000, transaction_date: '2026-12-05', paid_to: 'Metro Erectors Pvt Ltd', payment_method: 'RTGS', transaction_ref: 'TXN-EXP-602', receipt_name: 'AUR-LAB-602.pdf', approval_status: 'Approved', recorded_by: 'Meera Kapoor' }
    ],
    milestoneFinances: [
      { id: 'mf1', project_id: 'p1', milestone_name: 'Foundation Completion', planned_cost: 4800000, actual_cost: 4650000, completion_pct: 100, client_payment_due: 6000000, payment_received: 6000000 },
      { id: 'mf2', project_id: 'p1', milestone_name: 'Basement Completion', planned_cost: 4200000, actual_cost: 4350000, completion_pct: 100, client_payment_due: 5500000, payment_received: 5500000 },
      { id: 'mf3', project_id: 'p1', milestone_name: 'Ground Floor Completion', planned_cost: 5600000, actual_cost: 5480000, completion_pct: 100, client_payment_due: 7500000, payment_received: 7500000 },
      { id: 'mf4', project_id: 'p1', milestone_name: 'First Floor Completion', planned_cost: 5900000, actual_cost: 6100000, completion_pct: 100, client_payment_due: 8000000, payment_received: 8000000 },
      { id: 'mf5', project_id: 'p1', milestone_name: 'Roofing Completion', planned_cost: 3800000, actual_cost: 3920000, completion_pct: 100, client_payment_due: 6000000, payment_received: 6000000 },
      { id: 'mf6', project_id: 'p1', milestone_name: 'Electrical Work', planned_cost: 3400000, actual_cost: 2150000, completion_pct: 68, client_payment_due: 5000000, payment_received: 3200000 },
      { id: 'mf7', project_id: 'p1', milestone_name: 'Plumbing Work', planned_cost: 2900000, actual_cost: 1980000, completion_pct: 72, client_payment_due: 4000000, payment_received: 2800000 },
      { id: 'mf8', project_id: 'p1', milestone_name: 'Painting', planned_cost: 2400000, actual_cost: 420000, completion_pct: 20, client_payment_due: 4000000, payment_received: 0 },
      { id: 'mf9', project_id: 'p1', milestone_name: 'Final Handover', planned_cost: 3500000, actual_cost: 0, completion_pct: 0, client_payment_due: 8000000, payment_received: 0 },
      { id: 'mf10', project_id: 'p2', milestone_name: 'Foundation Completion', planned_cost: 18500000, actual_cost: 18200000, completion_pct: 100, client_payment_due: 25000000, payment_received: 25000000 },
      { id: 'mf11', project_id: 'p2', milestone_name: 'Ground Floor Completion', planned_cost: 24000000, actual_cost: 24800000, completion_pct: 100, client_payment_due: 34000000, payment_received: 34000000 },
      { id: 'mf12', project_id: 'p2', milestone_name: 'Roofing Completion', planned_cost: 28000000, actual_cost: 12000000, completion_pct: 42, client_payment_due: 32000000, payment_received: 0 }
    ],
    financialAuditLogs: [
      { id: 'aud1', project_id: 'p1', actor_name: 'Diya Sengupta', actor_role: 'Accountant', entity_type: 'Client Payment', entity_id: 'RTGS-BF-9089', action: 'Confirmed Receipt', details: 'Confirmed ₹1.25 Cr milestone receipt for Roofing & Cantilever Slab.', created_at: '2026-12-04 14:22' },
      { id: 'aud2', project_id: 'p1', actor_name: 'Meera Kapoor', actor_role: 'Project Manager', entity_type: 'Project Expense', entity_id: 'EXP-1009', action: 'Submitted for Approval', details: 'Logged ₹1.85 L Pool Membrane Protection expense (Pending Accountant verification).', created_at: '2026-12-08 11:05' },
      { id: 'aud3', project_id: 'p2', actor_name: 'Aarav Nair', actor_role: 'Admin', entity_type: 'Milestone Finance', entity_id: 'mf11', action: 'Budget Variance Flagged', details: 'Ground Floor actual exceeded planned by ₹8.0 L due to steel reinforcement upgrade.', created_at: '2026-12-06 16:40' }
    ]
  };

  const DEFAULT_SETTINGS = { ...store.settings };

  try {
    const savedPrefs = sessionStorage.getItem('bf360_ui_prefs');
    if (savedPrefs) {
      store.settings = { ...store.settings, ...JSON.parse(savedPrefs) };
    }
  } catch (_) {}

  function getSettings() {
    return { ...store.settings };
  }

  function updateSettings(patch) {
    store.settings = { ...store.settings, ...patch };
    try {
      sessionStorage.setItem('bf360_ui_prefs', JSON.stringify(store.settings));
    } catch (_) {}
    return { ...store.settings };
  }

  function resetSettings() {
    store.settings = { ...DEFAULT_SETTINGS };
    try {
      sessionStorage.removeItem('bf360_ui_prefs');
    } catch (_) {}
    return { ...store.settings };
  }

  function uid(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
  }

  async function list(key) {
    const sb = window.bfSupabase?.getClient?.();
    if (sb) {
      const { data, error } = await sb.from(key).select('*');
      if (!error && Array.isArray(data)) return data;
    }
    return [...(store[key] || [])];
  }

  async function create(key, item) {
    const sb = window.bfSupabase?.getClient?.();
    if (sb) {
      const { data, error } = await sb.from(key).insert([item]).select().single();
      if (!error && data) return data;
    }
    const record = { id: uid(key.slice(0, 3)), ...item };
    if (!store[key]) store[key] = [];
    store[key].unshift(record);
    return record;
  }

  async function update(key, id, patch) {
    const sb = window.bfSupabase?.getClient?.();
    if (sb) {
      const { data, error } = await sb.from(key).update(patch).eq('id', id).select().single();
      if (!error && data) return data;
    }
    const listRef = store[key] || [];
    const idx = listRef.findIndex((r) => r.id === id);
    if (idx !== -1) {
      listRef[idx] = { ...listRef[idx], ...patch };
      return listRef[idx];
    }
    return null;
  }

  async function remove(key, id) {
    const sb = window.bfSupabase?.getClient?.();
    if (sb) {
      const { error } = await sb.from(key).delete().eq('id', id);
      if (!error) return true;
    }
    if (!store[key]) return false;
    store[key] = store[key].filter((r) => r.id !== id);
    return true;
  }

  window.bfData = {
    store,
    list,
    create,
    update,
    remove,
    getSettings,
    updateSettings,
    resetSettings
  };
})();
