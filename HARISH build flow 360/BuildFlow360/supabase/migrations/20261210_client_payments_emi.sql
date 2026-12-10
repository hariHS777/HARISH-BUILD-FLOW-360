-- ============================================================================
-- BUILDFLOW 360 — Incremental Migration: Client Payment, EMI & Financial Control
-- Preserves all existing schema tables and financial records.
-- ============================================================================

CREATE TABLE IF NOT EXISTS project_contract_financials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL UNIQUE,
  client_id TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  original_contract_amount NUMERIC(14,2) NOT NULL CHECK (original_contract_amount >= 0),
  approved_additional_work NUMERIC(14,2) NOT NULL DEFAULT 0,
  approved_discounts NUMERIC(14,2) NOT NULL DEFAULT 0,
  approved_adjustments NUMERIC(14,2) NOT NULL DEFAULT 0,
  applicable_taxes NUMERIC(14,2) NOT NULL DEFAULT 0,
  other_authorized_credits NUMERIC(14,2) NOT NULL DEFAULT 0,
  revision_notes TEXT,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_emi_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL UNIQUE,
  client_id TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  total_installments INTEGER NOT NULL CHECK (total_installments >= 0),
  monthly_emi_amount NUMERIC(14,2) NOT NULL CHECK (monthly_emi_amount >= 0),
  non_emi_advance_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  allocation_policy TEXT NOT NULL DEFAULT 'FIFO_EARLIEST_UNPAID',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed', 'Paused', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS project_emi_installments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id TEXT NOT NULL,
  emi_plan_id UUID NOT NULL REFERENCES project_emi_plans(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  emi_number INTEGER NOT NULL CHECK (emi_number > 0),
  due_date DATE NOT NULL,
  installment_amount NUMERIC(14,2) NOT NULL CHECK (installment_amount >= 0),
  waived_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (waived_amount >= 0),
  waived_approved_by TEXT,
  waived_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, emi_number)
);

CREATE TABLE IF NOT EXISTS client_payment_transactions (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  payment_date DATE NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL,
  transaction_reference TEXT NOT NULL,
  payment_type TEXT NOT NULL CHECK (payment_type IN ('Advance', 'EMI', 'Partial', 'Full', 'Late Payment', 'Refund')),
  verification_status TEXT NOT NULL DEFAULT 'Payment Under Verification'
    CHECK (verification_status IN ('Verified', 'Payment Under Verification', 'Pending', 'Rejected')),
  primary_emi_number INTEGER,
  proof_attachment TEXT,
  notes TEXT,
  created_by TEXT NOT NULL,
  verified_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS payment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL REFERENCES client_payment_transactions(id) ON DELETE RESTRICT,
  installment_id UUID REFERENCES project_emi_installments(id) ON DELETE RESTRICT,
  emi_number INTEGER,
  allocated_amount NUMERIC(14,2) NOT NULL CHECK (allocated_amount > 0),
  allocated_by TEXT NOT NULL,
  allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_receipts (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL UNIQUE REFERENCES client_payment_transactions(id) ON DELETE RESTRICT,
  receipt_number TEXT NOT NULL UNIQUE,
  issued_amount NUMERIC(14,2) NOT NULL CHECK (issued_amount > 0),
  issued_by TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financial_adjustments (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('Additional Work', 'Contract Revision', 'Discount', 'Tax', 'Credit Note', 'Correction')),
  amount NUMERIC(14,2) NOT NULL,
  previous_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  updated_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  reason TEXT NOT NULL,
  approval_status TEXT NOT NULL DEFAULT 'Approved' CHECK (approval_status IN ('Approved', 'Pending', 'Rejected')),
  created_by TEXT NOT NULL,
  approved_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_refunds (
  id TEXT PRIMARY KEY,
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  original_transaction_id TEXT REFERENCES client_payment_transactions(id) ON DELETE RESTRICT,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  refund_date DATE NOT NULL,
  refund_reference TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Processed' CHECK (status IN ('Pending', 'Approved', 'Processed', 'Rejected')),
  credit_note_doc TEXT,
  created_by TEXT NOT NULL,
  approved_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financial_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  previous_state JSONB,
  updated_state JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS financial_statement_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id TEXT NOT NULL,
  project_id TEXT,
  exported_by TEXT NOT NULL,
  exporter_role TEXT NOT NULL,
  export_format TEXT NOT NULL CHECK (export_format IN ('XLSX', 'PDF', 'PRINT')),
  export_scope TEXT NOT NULL CHECK (export_scope IN ('CLIENT_SAFE', 'BUSINESS_DETAIL', 'CEO_CONSOLIDATED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cpt_org_proj ON client_payment_transactions (organisation_id, project_id, payment_date);
CREATE INDEX IF NOT EXISTS idx_emi_inst_proj ON project_emi_installments (organisation_id, project_id, emi_number);
CREATE INDEX IF NOT EXISTS idx_alloc_proj_txn ON payment_allocations (project_id, transaction_id);
CREATE INDEX IF NOT EXISTS idx_fin_audit_org ON financial_audit_logs (organisation_id, project_id, created_at DESC);

-- Enable Row Level Security across all payment & EMI tables
ALTER TABLE project_contract_financials ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_emi_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_emi_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE client_payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_statement_exports ENABLE ROW LEVEL SECURITY;

-- Tenant & Client Isolation Policies (using JWT claims or workspace_memberships)
CREATE POLICY "Org finance staff & authorized clients read contract financials"
  ON project_contract_financials FOR SELECT
  USING (
    organisation_id = current_setting('app.current_company_id', true)
    AND (
      current_setting('app.current_env', true) = 'business'
      OR (current_setting('app.current_env', true) = 'client' AND project_id = current_setting('app.current_project_id', true))
    )
  );

CREATE POLICY "Org finance staff & authorized clients read EMI plans"
  ON project_emi_plans FOR SELECT
  USING (
    organisation_id = current_setting('app.current_company_id', true)
    AND (
      current_setting('app.current_env', true) = 'business'
      OR (current_setting('app.current_env', true) = 'client' AND project_id = current_setting('app.current_project_id', true))
    )
  );

CREATE POLICY "Org finance staff & authorized clients read EMI installments"
  ON project_emi_installments FOR SELECT
  USING (
    organisation_id = current_setting('app.current_company_id', true)
    AND (
      current_setting('app.current_env', true) = 'business'
      OR (current_setting('app.current_env', true) = 'client' AND project_id = current_setting('app.current_project_id', true))
    )
  );

CREATE POLICY "Org finance staff & authorized clients read verified/own transactions"
  ON client_payment_transactions FOR SELECT
  USING (
    organisation_id = current_setting('app.current_company_id', true)
    AND (
      current_setting('app.current_env', true) = 'business'
      OR (current_setting('app.current_env', true) = 'client' AND project_id = current_setting('app.current_project_id', true))
    )
  );

CREATE POLICY "Only Business Finance Admins manage transactions and adjustments"
  ON client_payment_transactions FOR ALL
  USING (
    organisation_id = current_setting('app.current_company_id', true)
    AND current_setting('app.current_env', true) = 'business'
  );
