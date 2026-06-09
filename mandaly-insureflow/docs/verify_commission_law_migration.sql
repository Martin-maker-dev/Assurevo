-- Script de vérification post-déploiement
-- Vérifier que la colonne commission_law_code a été ajoutée

-- 1. Vérifier la structure de la table contracts
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns
WHERE table_name = 'contracts'
  AND column_name = 'commission_law_code';

-- 2. Vérifier les contrats signés avec leurs lois de commission
SELECT 
    contract_number,
    status,
    commission_law_code,
    premium_amount,
    commission_rate,
    commission_amount,
    created_at,
    updated_at
FROM contracts
WHERE status = 'bulletin_signe'
ORDER BY updated_at DESC
LIMIT 10;

-- 3. Statistiques par loi de commission
SELECT 
    commission_law_code,
    COUNT(*) as nb_contrats,
    SUM(premium_amount) as total_primes,
    SUM(commission_amount) as total_commissions,
    ROUND(AVG(commission_rate), 2) as taux_moyen
FROM contracts
WHERE commission_law_code IS NOT NULL
GROUP BY commission_law_code
ORDER BY nb_contrats DESC;

-- 4. Contrats signés récemment sans loi de commission (potentiel problème)
SELECT 
    contract_number,
    status,
    premium_amount,
    commission_amount,
    created_at
FROM contracts
WHERE status = 'bulletin_signe'
  AND commission_law_code IS NULL
  AND created_at > NOW() - INTERVAL '7 days'
ORDER BY created_at DESC;
