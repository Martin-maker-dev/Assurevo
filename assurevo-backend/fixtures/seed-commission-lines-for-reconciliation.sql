-- Seed commission_lines so the insurer import CSV can reconcile to OK 100%.
--
-- BEFORE RUNNING:
-- 1) Supabase → Authentication → Users → copy one mandataire UUID (auth.users.id)
--    that appears as an agent in your cabinet commission list.
-- 2) Replace EVERY occurrence of YOUR_AGENT_USER_ID below with that UUID (keep quotes).
-- 3) Table Editor → commission_lines → if INSERT fails, align columns to your schema.
-- 4) Run script, then upload fixtures/sample-bordereau-reconciliation-match.csv

INSERT INTO public.commission_lines (
  agent_id,
  client_name,
  company_name,
  product_name,
  commission_amount,
  status,
  base_ht,
  commission_rate,
  created_at
) VALUES
  (
    'YOUR_AGENT_USER_ID'::uuid,
    'Martin Claire',
    'AXA France',
    'MRH Habitation',
    112.09,
    'en_attente',
    1245.50,
    9.0,
    now()
  ),
  (
    'YOUR_AGENT_USER_ID'::uuid,
    'Dupont Jean',
    'Groupama',
    'Auto Tous Risques',
    80.28,
    'en_attente',
    892.00,
    9.0,
    now()
  ),
  (
    'YOUR_AGENT_USER_ID'::uuid,
    'Bernard Sophie',
    'Malakoff Humanis',
    'Santé Individuelle',
    41.11,
    'en_attente',
    456.75,
    9.0,
    now()
  );
