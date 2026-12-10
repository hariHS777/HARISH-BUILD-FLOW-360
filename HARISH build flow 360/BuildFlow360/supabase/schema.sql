-- ============================================================================
-- BUILDFLOW 360 — PostgreSQL + Supabase Auth + Organization RLS Schema
-- Execute this script in your Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Organizations (Multi-tenant company workspaces)
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  plan TEXT NOT NULL DEFAULT 'enterprise',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. User Profiles (Linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'architect', 'project_manager', 'finance', 'client')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Customers
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  company_name TEXT,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  city TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. CRM Leads
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  company TEXT,
  project_type TEXT NOT NULL,
  budget_estimate NUMERIC(14,2) DEFAULT 0,
  source TEXT DEFAULT 'Website',
  stage TEXT NOT NULL DEFAULT 'New' CHECK (stage IN ('New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost')),
  assigned_to TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Residential', 'Commercial', 'Interior Design', 'Consultancy')),
  location TEXT,
  area_sqft INTEGER DEFAULT 0,
  budget NUMERIC(14,2) DEFAULT 0,
  spent NUMERIC(14,2) DEFAULT 0,
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'Design Phase',
  phase TEXT NOT NULL DEFAULT 'Concept & BIM',
  start_date DATE,
  target_end_date DATE,
  cover_image TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Project Milestones
CREATE TABLE IF NOT EXISTS public.project_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  phase TEXT,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('completed', 'in_progress', 'pending')),
  sort_order INTEGER NOT NULL DEFAULT 1
);

-- 7. Tasks
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  assignee_name TEXT,
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status TEXT NOT NULL DEFAULT 'To Do' CHECK (status IN ('To Do', 'In Progress', 'Review', 'Done')),
  due_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Drawings & Revisions
CREATE TABLE IF NOT EXISTS public.drawings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  sheet_no TEXT NOT NULL,
  title TEXT NOT NULL,
  discipline TEXT NOT NULL,
  current_revision TEXT NOT NULL DEFAULT 'R1',
  status TEXT NOT NULL DEFAULT 'Issued for Review',
  file_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.drawing_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  drawing_id UUID NOT NULL REFERENCES public.drawings(id) ON DELETE CASCADE,
  revision_code TEXT NOT NULL,
  change_summary TEXT NOT NULL,
  uploaded_by TEXT,
  file_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Client Approvals
CREATE TABLE IF NOT EXISTS public.approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Changes Requested')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ,
  client_notes TEXT
);

-- 10. Interior Material Selections
CREATE TABLE IF NOT EXISTS public.material_selections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  room TEXT NOT NULL,
  item_name TEXT NOT NULL,
  finish TEXT,
  color_hex TEXT,
  supplier_name TEXT,
  unit_cost NUMERIC(12,2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Ordered'))
);

-- 11. Suppliers & Inventory & Procurement
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  city TEXT,
  rating NUMERIC(2,1) DEFAULT 4.8
);

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity NUMERIC(12,2) NOT NULL DEFAULT 0,
  reorder_level NUMERIC(12,2) NOT NULL DEFAULT 10,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  warehouse TEXT DEFAULT 'Central Yard'
);

CREATE TABLE IF NOT EXISTS public.procurement_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  po_number TEXT NOT NULL,
  item_summary TEXT NOT NULL,
  total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Ordered',
  expected_date DATE
);

-- 12. BOQ & Financial Records
CREATE TABLE IF NOT EXISTS public.boq_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  section TEXT NOT NULL,
  description TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity NUMERIC(12,2) NOT NULL DEFAULT 1,
  rate NUMERIC(12,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.financial_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  record_type TEXT NOT NULL CHECK (record_type IN ('Revenue', 'Expense', 'Invoice')),
  reference_no TEXT NOT NULL,
  counterparty TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'Paid',
  record_date DATE NOT NULL DEFAULT CURRENT_DATE
);

-- 13. Employees, Site Logs, Messages, Notifications
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  department TEXT NOT NULL,
  email TEXT,
  utilization_pct INTEGER DEFAULT 85,
  status TEXT DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS public.site_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  weather TEXT,
  crew_count INTEGER DEFAULT 0,
  safety_status TEXT DEFAULT 'Compliant',
  summary TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- HELPER FUNCTIONS FOR ORGANIZATION & CLIENT RLS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_org_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT org_id FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_org_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'architect', 'project_manager', 'finance')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_authorized_client_project(p_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.projects pr
    JOIN public.customers cu ON cu.id = pr.customer_id
    WHERE pr.id = p_project_id
      AND pr.org_id = public.current_org_id()
      AND cu.profile_id = auth.uid()
  );
$$;

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY & DEFINE POLICIES
-- ============================================================================

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drawings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drawing_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Organizations & Profiles
CREATE POLICY "org_member_read" ON public.organizations
  FOR SELECT USING (id = public.current_org_id());

CREATE POLICY "profile_self_or_staff" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR (org_id = public.current_org_id() AND public.is_org_staff()));

CREATE POLICY "profile_self_update" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

-- Staff full org access helper policies
CREATE POLICY "leads_staff_all" ON public.leads
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff())
  WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());

-- Allow public lead capture from Start a Project form (insert-only for anon)
CREATE POLICY "leads_public_insert" ON public.leads
  FOR INSERT WITH CHECK (true);

CREATE POLICY "customers_staff_all" ON public.customers
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff())
  WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "customers_self_read" ON public.customers
  FOR SELECT USING (profile_id = auth.uid());

-- Projects: Staff full access; Client ONLY authorized projects
CREATE POLICY "projects_staff_all" ON public.projects
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff())
  WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "projects_client_read" ON public.projects
  FOR SELECT USING (public.is_authorized_client_project(id));

-- Milestones, Drawings, Approvals, Materials, Messages (Staff + Authorized Client)
CREATE POLICY "milestones_staff_all" ON public.project_milestones
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "milestones_client_read" ON public.project_milestones
  FOR SELECT USING (public.is_authorized_client_project(project_id));

CREATE POLICY "drawings_staff_all" ON public.drawings
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "drawings_client_read" ON public.drawings
  FOR SELECT USING (public.is_authorized_client_project(project_id));

CREATE POLICY "revisions_staff_all" ON public.drawing_revisions
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "approvals_staff_all" ON public.approvals
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "approvals_client_read" ON public.approvals
  FOR SELECT USING (public.is_authorized_client_project(project_id));
CREATE POLICY "approvals_client_decide" ON public.approvals
  FOR UPDATE USING (public.is_authorized_client_project(project_id));

CREATE POLICY "materials_staff_all" ON public.material_selections
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "materials_client_read" ON public.material_selections
  FOR SELECT USING (public.is_authorized_client_project(project_id));
CREATE POLICY "materials_client_update" ON public.material_selections
  FOR UPDATE USING (public.is_authorized_client_project(project_id));

CREATE POLICY "messages_staff_all" ON public.messages
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "messages_client_read" ON public.messages
  FOR SELECT USING (public.is_authorized_client_project(project_id));
CREATE POLICY "messages_client_send" ON public.messages
  FOR INSERT WITH CHECK (public.is_authorized_client_project(project_id));

-- Internal Staff-Only Tables
CREATE POLICY "tasks_staff_all" ON public.tasks
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "suppliers_staff_all" ON public.suppliers
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "inventory_staff_all" ON public.inventory_items
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "procurement_staff_all" ON public.procurement_orders
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "boq_staff_all" ON public.boq_items
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "finance_staff_all" ON public.financial_records
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "employees_staff_all" ON public.employees
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "site_logs_staff_all" ON public.site_logs
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "notifications_user_read" ON public.notifications
  FOR ALL USING (user_id = auth.uid() OR (org_id = public.current_org_id() AND public.is_org_staff()));

-- ============================================================================
-- ADVANCED CONSTRUCTION FINANCIAL MANAGEMENT MODULE TABLES & RLS
-- ============================================================================

-- 14. Client Payments (Confirmed vs Pending/Overdue strictly separated)
CREATE TABLE IF NOT EXISTS public.client_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL,
  payment_stage TEXT NOT NULL CHECK (payment_stage IN ('Initial Advance', 'Additional Advance', 'Milestone Payment')),
  milestone_name TEXT,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  due_date DATE NOT NULL,
  payment_date DATE,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Confirmed', 'Pending', 'Overdue')),
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer (RTGS/NEFT)',
  transaction_ref TEXT NOT NULL,
  receipt_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, transaction_ref)
);

-- 15. Material Purchases & Site Inventory Tracking
CREATE TABLE IF NOT EXISTS public.material_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  material_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Cement', 'Steel', 'Sand', 'Bricks', 'Gravel', 'Tiles', 'Paint',
    'Electrical Materials', 'Plumbing Materials', 'Wood', 'Other Construction Materials'
  )),
  supplier_name TEXT NOT NULL,
  purchased_qty NUMERIC(12,2) NOT NULL CHECK (purchased_qty >= 0),
  used_qty NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (used_qty >= 0),
  required_project_qty NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (required_project_qty >= 0),
  unit TEXT NOT NULL,
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  invoice_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. Project Expenses (10 Construction Categories + Duplicate Reference Guard)
CREATE TABLE IF NOT EXISTS public.project_expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  expense_code TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Material Expenses', 'Labour Expenses', 'Transportation Expenses',
    'Equipment Rental', 'Machinery Expenses', 'Electricity and Water',
    'Contractor Payments', 'Administrative Expenses', 'Maintenance Expenses',
    'Miscellaneous Expenses'
  )),
  description TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  paid_to TEXT NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer',
  transaction_ref TEXT NOT NULL,
  receipt_name TEXT,
  approval_status TEXT NOT NULL DEFAULT 'Pending' CHECK (approval_status IN ('Pending', 'Approved', 'Rejected')),
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, transaction_ref)
);

-- 17. Milestone Finance
CREATE TABLE IF NOT EXISTS public.milestone_finances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_name TEXT NOT NULL,
  planned_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  actual_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  completion_pct INTEGER NOT NULL DEFAULT 0 CHECK (completion_pct BETWEEN 0 AND 100),
  client_payment_due NUMERIC(14,2) NOT NULL DEFAULT 0,
  payment_received NUMERIC(14,2) NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 1
);

-- 18. Immutable Financial Audit Trail
CREATE TABLE IF NOT EXISTS public.financial_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.client_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_finances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "client_payments_staff_all" ON public.client_payments
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff())
  WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "client_payments_client_read" ON public.client_payments
  FOR SELECT USING (public.is_authorized_client_project(project_id));

CREATE POLICY "material_purchases_staff_all" ON public.material_purchases
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff())
  WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "project_expenses_staff_all" ON public.project_expenses
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff())
  WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "milestone_finances_staff_all" ON public.milestone_finances
  FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff())
  WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "milestone_finances_client_read" ON public.milestone_finances
  FOR SELECT USING (public.is_authorized_client_project(project_id));

CREATE POLICY "financial_audit_staff_read_insert" ON public.financial_audit_logs
  FOR SELECT USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "financial_audit_staff_insert" ON public.financial_audit_logs
  FOR INSERT WITH CHECK (org_id = public.current_org_id() AND public.is_org_staff());

-- ============================================================================
-- ENTERPRISE MULTI-COMPANY RBAC, SESSIONS, MFA & SECURITY AUDIT SCHEMA
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  perm_key TEXT UNIQUE NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.business_employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  employee_id TEXT NOT NULL,
  full_name TEXT NOT NULL,
  official_email TEXT NOT NULL,
  mobile TEXT NOT NULL,
  department TEXT NOT NULL,
  designation TEXT NOT NULL,
  role_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'LOCKED')),
  mfa_required BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, employee_id),
  UNIQUE (company_id, official_email)
);

CREATE TABLE IF NOT EXISTS public.user_role_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  employee_record_id UUID NOT NULL REFERENCES public.business_employees(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  assigned_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (employee_record_id, role_id)
);

CREATE TABLE IF NOT EXISTS public.client_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  client_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  registered_email TEXT NOT NULL,
  mobile TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'LOCKED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, client_code)
);

CREATE TABLE IF NOT EXISTS public.project_client_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  client_account_id UUID NOT NULL REFERENCES public.client_accounts(id) ON DELETE CASCADE,
  project_registration_id TEXT NOT NULL,
  verification_code_hash TEXT NOT NULL,
  project_status TEXT NOT NULL DEFAULT 'ONGOING' CHECK (project_status IN ('ONGOING', 'PENDING APPROVAL', 'NOT STARTED', 'COMPLETED', 'ON HOLD', 'CANCELLED')),
  UNIQUE (project_id, client_account_id)
);

CREATE TABLE IF NOT EXISTS public.auth_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  environment TEXT NOT NULL CHECK (environment IN ('business', 'client')),
  token_hash TEXT UNIQUE NOT NULL,
  csrf_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mfa_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_record_id UUID NOT NULL REFERENCES public.business_employees(id) ON DELETE CASCADE,
  totp_secret_encrypted TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  user_id TEXT,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'INFO',
  ip_address TEXT,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_client_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mfa_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "security_audit_admin_read" ON public.security_audit_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin')
    )
  );

-- ============================================================================
-- CLIENT BUDGET PORTAL, PROJECT SUPPORT CENTRE & EMPLOYEE RESPONSIBILITY TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  group_type TEXT NOT NULL CHECK (group_type IN ('Material', 'Labour', 'Tools & Equipment', 'Other')),
  UNIQUE (org_id, name)
);

CREATE TABLE IF NOT EXISTS public.budget_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  total_project_budget NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_approved_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  upcoming_estimated_expenses NUMERIC(14,2) NOT NULL DEFAULT 0,
  shared_with_client BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.expense_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  expense_ref TEXT NOT NULL,
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL CHECK (doc_type IN (
    'Purchase Bill', 'Material Invoice', 'Labour Expense Statement',
    'Equipment Rental Bill', 'Payment Receipt', 'Approved Expense Report', 'Project Financial Statement'
  )),
  file_url TEXT,
  shared_with_client BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.financial_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  expense_id UUID REFERENCES public.project_expenses(id) ON DELETE CASCADE,
  approved_by UUID REFERENCES auth.users(id),
  status TEXT NOT NULL CHECK (status IN ('Approved', 'Rejected', 'Revision Requested')),
  notes TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.company_contact_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID UNIQUE NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  ceo_name TEXT NOT NULL,
  ceo_designation TEXT NOT NULL,
  ceo_phone TEXT NOT NULL,
  management_email TEXT NOT NULL,
  office_address TEXT NOT NULL,
  office_hours TEXT NOT NULL,
  support_phone TEXT NOT NULL,
  support_email TEXT NOT NULL,
  support_hours TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  query_code TEXT UNIQUE NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  detailed_question TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Assigned', 'In Progress', 'Waiting for Customer', 'Resolved', 'Closed')),
  assigned_staff_name TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.query_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  query_id UUID NOT NULL REFERENCES public.project_queries(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.query_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  query_id UUID NOT NULL REFERENCES public.project_queries(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size_bytes INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  query_id UUID NOT NULL REFERENCES public.project_queries(id) ON DELETE CASCADE,
  assigned_employee_id UUID REFERENCES public.business_employees(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.employee_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  employee_record_id UUID REFERENCES public.business_employees(id) ON DELETE CASCADE,
  photo_url TEXT,
  official_phone TEXT,
  workload_status TEXT DEFAULT 'Balanced',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  employee_record_id UUID REFERENCES public.business_employees(id) ON DELETE CASCADE,
  team_role TEXT NOT NULL,
  responsibility TEXT NOT NULL,
  task_status TEXT NOT NULL DEFAULT 'In Progress',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_manager_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  manager_employee_id UUID REFERENCES public.business_employees(id) ON DELETE SET NULL,
  assigned_by TEXT NOT NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.employee_task_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  employee_record_id UUID REFERENCES public.business_employees(id) ON DELETE CASCADE,
  task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'In Progress'
);

CREATE TABLE IF NOT EXISTS public.employee_assignment_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  employee_name TEXT NOT NULL,
  previous_responsibility TEXT,
  new_responsibility TEXT NOT NULL,
  assigned_by TEXT NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_contact_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.query_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.query_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_manager_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_assignment_history ENABLE ROW LEVEL SECURITY;

-- Client-restricted RLS on Budget, Documents, Support & Queries
CREATE POLICY "budget_allocations_staff" ON public.budget_allocations FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "budget_allocations_client" ON public.budget_allocations FOR SELECT USING (shared_with_client AND public.is_authorized_client_project(project_id));

CREATE POLICY "expense_docs_staff" ON public.expense_documents FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "expense_docs_client" ON public.expense_documents FOR SELECT USING (shared_with_client AND public.is_authorized_client_project(project_id));

CREATE POLICY "company_contacts_read" ON public.company_contact_settings FOR SELECT USING (org_id = public.current_org_id());
CREATE POLICY "company_contacts_staff_write" ON public.company_contact_settings FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "queries_staff_all" ON public.project_queries FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "queries_client_own" ON public.project_queries FOR SELECT USING (public.is_authorized_client_project(project_id));
CREATE POLICY "queries_client_insert" ON public.project_queries FOR INSERT WITH CHECK (public.is_authorized_client_project(project_id));

CREATE POLICY "query_msgs_staff" ON public.query_messages FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "query_msgs_client" ON public.query_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.project_queries q WHERE q.id = query_id AND public.is_authorized_client_project(q.project_id))
);

CREATE POLICY "emp_resp_staff" ON public.project_team_members FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "pm_assign_staff" ON public.project_manager_assignments FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());
CREATE POLICY "emp_hist_staff" ON public.employee_assignment_history FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());

-- ============================================================================
-- BUILDFLOW AI PROJECT CONSULTANT TABLES & RLS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.ai_knowledge_base (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'Company Profile', 'Services', 'Policies', 'FAQ', 'Project Workflow',
    'Architecture', 'Interior Design', 'Construction', 'Materials', 'Support Procedures', 'Verified Contacts'
  )),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft', 'archived')),
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  environment TEXT NOT NULL CHECK (environment IN ('public', 'client', 'business')),
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'ai')),
  mode TEXT,
  classification TEXT,
  body TEXT NOT NULL,
  metadata_json JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT UNIQUE NOT NULL,
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  conversation_id UUID REFERENCES public.ai_conversations(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Medium',
  summary TEXT NOT NULL,
  assigned_to TEXT,
  status TEXT NOT NULL DEFAULT 'Assigned',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_escalation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  classification TEXT NOT NULL,
  escalate_to_role TEXT NOT NULL,
  auto_create_ticket BOOLEAN NOT NULL DEFAULT FALSE,
  min_confidence NUMERIC(3,2) DEFAULT 0.65
);

CREATE TABLE IF NOT EXISTS public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id TEXT,
  provider TEXT NOT NULL DEFAULT 'google-gemini',
  model TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID REFERENCES public.ai_messages(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_knowledge_base ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_escalation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_kb_public_published" ON public.ai_knowledge_base FOR SELECT USING (status = 'published');
CREATE POLICY "ai_kb_staff_manage" ON public.ai_knowledge_base FOR ALL USING (org_id = public.current_org_id() AND public.is_org_staff());

CREATE POLICY "ai_conv_own_or_staff" ON public.ai_conversations FOR SELECT USING (
  user_id = auth.uid() OR (org_id = public.current_org_id() AND public.is_org_staff())
);
CREATE POLICY "ai_tickets_own_or_staff" ON public.ai_support_tickets FOR SELECT USING (
  user_id = auth.uid() OR (org_id = public.current_org_id() AND public.is_org_staff())
);
CREATE POLICY "ai_usage_staff_read" ON public.ai_usage_logs FOR SELECT USING (org_id = public.current_org_id() AND public.is_org_staff());
