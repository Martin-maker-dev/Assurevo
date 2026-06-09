/**
 * Base de connaissances réglementaires pour l'assurance en France.
 * Contenu statique utilisé par l'outil get_regulatory_info.
 */

export const REGULATORY_KNOWLEDGE: Record<string, string> = {
  dda: `# Directive sur la Distribution d'Assurances (DDA / IDD)

## Cadre général
La DDA (Directive 2016/97/UE), transposée en droit français depuis le 1er octobre 2018, encadre la distribution de produits d'assurance.

## Obligations principales

### 1. Devoir d'information précontractuelle
- Remise du Document d'Information sur le Produit d'Assurance (DIPA/IPID) avant la souscription
- Information sur l'identité du distributeur, son inscription ORIAS, ses liens avec les compagnies
- Transparence sur la rémunération (nature et base de calcul)

### 2. Évaluation des besoins du client
- Recueil des exigences et besoins du client avant toute recommandation
- Pour les produits d'investissement (IBIPs) : test d'adéquation obligatoire
- Documentation et traçabilité du conseil donné

### 3. Gouvernance produit
- Marché cible défini pour chaque produit
- Révision périodique des produits distribués

### 4. Formation continue (DCI)
- 15 heures minimum par an pour tous les distributeurs
- Justificatifs à conserver et à présenter à l'ACPR sur demande

### 5. Gestion des conflits d'intérêts
- Politique écrite de prévention des conflits d'intérêts
- Rémunération ne doit pas aller à l'encontre de l'intérêt du client

## Sanctions
L'ACPR peut prononcer des sanctions allant de l'avertissement au retrait d'agrément, avec des amendes pouvant atteindre 100 millions d'euros.`,

  acpr: `# Autorité de Contrôle Prudentiel et de Résolution (ACPR)

## Rôle
L'ACPR est l'autorité administrative indépendante adossée à la Banque de France. Elle supervise les secteurs de la banque et de l'assurance en France.

## Missions principales
1. **Contrôle prudentiel** : solidité financière des organismes d'assurance
2. **Protection des clients** : contrôle des pratiques commerciales
3. **Lutte anti-blanchiment** : conformité LCB-FT
4. **Résolution** : gestion des défaillances d'établissements

## Pouvoirs de contrôle sur les intermédiaires
- Contrôle sur place et sur pièces
- Vérification du respect de la DDA
- Contrôle de la formation continue

## Sanctions possibles
- Avertissement / Blâme
- Interdiction temporaire d'exercer (max 10 ans)
- Radiation du registre ORIAS
- Sanction pécuniaire (jusqu'à 100M€ pour une personne morale)

## Obligations de déclaration
- Déclaration annuelle d'activité
- Signalement des incidents significatifs
- Archivage des documents contractuels (5 ans minimum)`,

  orias: `# ORIAS — Registre des Intermédiaires en Assurance

## Présentation
L'ORIAS gère le registre national des intermédiaires. L'inscription est obligatoire pour exercer.

## Catégories d'inscription

### COA — Courtier d'Assurance
- Exerce en vertu d'un mandat du client, indépendant vis-à-vis des compagnies
- Capacité professionnelle de niveau I (150h ou BTS/Licence)

### MIA — Mandataire d'Intermédiaire d'Assurance
- Agit pour le compte d'un courtier (COA) ou agent général
- Capacité professionnelle de niveau II ou III selon activités
- Le mandant est responsable des actes du MIA

### MIOBSPCE
- Combine distribution de produits bancaires et d'assurance

## Conditions d'inscription
1. **Capacité professionnelle** : formation ou expérience requise
2. **Honorabilité** : absence de condamnations pénales incompatibles
3. **Assurance RC Pro** : couverture minimale 1,5M€/sinistre, 2M€/an
4. **Garantie financière** : si encaissement de fonds (115 000€ minimum)

## Renouvellement annuel
- Justificatifs : RC Pro, garantie financière, capacité professionnelle, DCI
- Défaut de renouvellement = radiation automatique
- Le numéro ORIAS doit figurer sur tous les documents commerciaux`,

  devoir_de_conseil: `# Devoir de Conseil en Assurance

## Fondement juridique
Articles L. 521-1 à L. 521-6 du Code des assurances, renforcés par la DDA.

## Les 3 piliers

### 1. Recueil des besoins
- Questionnaire structuré sur la situation personnelle, familiale, professionnelle
- Identification des risques à couvrir
- Évaluation de la capacité financière

### 2. Adéquation du conseil
- La recommandation doit correspondre aux besoins identifiés
- Justification écrite du choix du produit recommandé
- Présentation des garanties, exclusions et limitations

### 3. Traçabilité
- Fiche de conseil signée par le client
- Conservation minimum 5 ans (recommandé 10 ans)
- Archivage des échanges

## Responsabilité
- Le défaut de conseil engage la responsabilité civile du distributeur
- Charge de la preuve inversée : c'est au distributeur de prouver qu'il a rempli son obligation
- Prescription : 5 ans`,

  formation_continue: `# Formation Continue — DCI

## Obligation légale
15 heures de formation continue par an (article R. 512-13-1 du Code des assurances).

## Qui est concerné ?
- Courtiers (COA) et leurs salariés
- Mandataires d'intermédiaires (MIA)
- Agents généraux et leurs collaborateurs

## Contenu obligatoire
1. **Compétences générales** : cadre juridique, réglementaire et fiscal
2. **Compétences professionnelles** : techniques d'assurance, analyse des risques
3. **Compétences organisationnelles** : conformité, LCB-FT, protection des données
4. **Compétences relatives aux produits** : connaissance des produits distribués

## Modalités
- Formations présentielles ou distancielles (e-learning validé)
- Dispensées par des organismes agréés
- Auto-formation non acceptée

## Sanctions en cas de non-respect
- Non-renouvellement de l'inscription ORIAS
- Sanction disciplinaire de l'ACPR`,

  lcb_ft: `# LCB-FT — Lutte Contre le Blanchiment et le Financement du Terrorisme

## Obligations des intermédiaires
Les courtiers sont assujettis aux obligations LCB-FT pour les contrats d'assurance-vie et de capitalisation.

## Mesures de vigilance
1. **Identification du client (KYC)** : vérification d'identité, bénéficiaire effectif, PPE
2. **Vigilance constante** : surveillance des opérations inhabituelles
3. **Déclaration de soupçon** : obligation de déclaration à TRACFIN, interdiction du tipping off

## Procédures internes obligatoires
- Classification des risques
- Procédures écrites de vigilance
- Formation des collaborateurs
- Désignation d'un responsable LCB-FT

## Sanctions
- Sanctions ACPR : blâme, amende, interdiction d'exercer
- Sanctions pénales : jusqu'à 5 ans d'emprisonnement et 375 000€ d'amende`,

  reclamations: `# Gestion des Réclamations

## Obligation réglementaire
Recommandation ACPR 2022-R-01 — tout distributeur doit disposer d'un dispositif de traitement des réclamations.

## Dispositif obligatoire
1. **Organisation** : procédure écrite, registre chronologique
2. **Accusé de réception** : sous 10 jours ouvrables
3. **Réponse** : délai maximum de 2 mois, réponse motivée
4. **Médiation** : information du client sur le médiateur compétent (mediation-assurance.org)

## Suivi
- Analyse des causes récurrentes
- Actions correctives
- Bilan annuel
- Conservation des dossiers pendant 5 ans`,

  rgpd: `# RGPD — Protection des Données Personnelles

## Données traitées par les courtiers
- Données d'identification, financières, de santé (données sensibles), professionnelles, familiales

## Obligations principales
1. **Base légale** : exécution du contrat, obligation légale, intérêt légitime, consentement
2. **Information des personnes** : politique de confidentialité, mentions obligatoires
3. **Droits des personnes** : accès, rectification, effacement, portabilité, opposition — réponse sous 1 mois
4. **Sécurité** : chiffrement, gestion des accès, notification des violations sous 72h à la CNIL

## Durées de conservation
- Données clients : durée du contrat + 5 ans
- Données prospects : 3 ans après le dernier contact
- Données LCB-FT : 5 ans après la fin de la relation
- Registre des traitements obligatoire (article 30 RGPD)`,

  coa_mia: `# Statuts COA, MIA et MIOBSPCE

## COA — Courtier d'Assurance
- Indépendant, mandat du client
- Capacité professionnelle niveau I (150h)
- RC Pro propre (min 1 568 000€/sinistre)
- Garantie financière si encaissement (min 115 000€)

## MIA — Mandataire d'Intermédiaire
- Agit sous la responsabilité d'un COA ou agent général
- Capacité professionnelle niveau II ou III
- RC Pro via le mandant
- Le COA est co-responsable des actes du MIA

## MIOBSPCE
- Double inscription ORIAS (MIOBSP + assurance)
- Soumis aux réglementations des deux secteurs

## Tableau comparatif
| Critère | COA | MIA |
|---------|-----|-----|
| Indépendance | Oui | Non (mandaté) |
| Capacité pro | Niveau I | Niveau II ou III |
| RC Pro | Propre | Via le mandant |
| Garantie financière | Si encaissement | Via le mandant |
| Responsabilité | Directe | Mandant co-responsable |`,
};
