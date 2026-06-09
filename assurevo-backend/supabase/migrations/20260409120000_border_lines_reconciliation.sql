-- Add reconciliation and de-commission confirmation fields to border_lines
-- Run via: supabase db push OR paste into Supabase SQL Editor

ALTER TABLE public.border_lines
  ADD COLUMN IF NOT EXISTS reconciliation_status text
    CHECK (reconciliation_status IN ('OK_100', 'TO_REVIEW')),
  ADD COLUMN IF NOT EXISTS decommission_confirmed_at timestamptz;

-- DB-level constraint: DE-COMMISSION lines cannot be confirmed without a reason
ALTER TABLE public.border_lines
  DROP CONSTRAINT IF EXISTS chk_decommission_reason;

ALTER TABLE public.border_lines
  ADD CONSTRAINT chk_decommission_reason CHECK (
    NOT (
      line_type = 'DE-COMMISSION'
      AND decommission_confirmed_at IS NOT NULL
      AND (cancellation_reason IS NULL OR cancellation_reason = '')
    )
  );

COMMENT ON COLUMN public.border_lines.reconciliation_status IS 'OK_100 = insurer commission matches expected; TO_REVIEW = discrepancy or unmatched';
COMMENT ON COLUMN public.border_lines.decommission_confirmed_at IS 'Timestamp when a DE-COMMISSION line was confirmed with a reason by the cabinet user';
