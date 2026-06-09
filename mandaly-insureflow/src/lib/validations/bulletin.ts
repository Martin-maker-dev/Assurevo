import { z } from "zod";

// Section 2: Adhérent (état civil)
export const adherentSchema = z.object({
  civilite: z.enum(["Femme", "Homme"]),
  nomUsage: z.string().min(1, "Le nom d'usage est requis"),
  prenom: z.string().min(1, "Le prénom est requis"),
  nomNaissance: z.string().min(1, "Le nom de naissance est requis"),
  dateNaissance: z.string().min(1, "La date de naissance est requise"),
  codePostalNaissance: z.string().min(1, "Le code postal de naissance est requis"),
  communeNaissance: z.string().min(1, "La commune de naissance est requise"),
  departementNaissance: z.string().min(1, "Le département de naissance est requis"),
  paysNaissance: z.string().min(1, "Le pays de naissance est requis"),
  domicileFiscal: z.enum(["France métropolitaine", "Autre"]),
  situationFamiliale: z.enum([
    "Célibataire",
    "Divorcé(e)",
    "Veuf(ve)",
    "Marié(e)",
    "Partenaire lié par un Pacte Civil de Solidarité",
    "Concubin(e)"
  ]),
  profession: z.string().min(1, "La profession est requise"),
  statutProfessionnel: z.enum([
    "Exploitant Agricole",
    "TNS",
    "Fonctionnaire",
    "Salarié",
    "Autre"
  ]),
  statutProfessionnelAutre: z.string().optional(),
  adresse: z.string().min(1, "L'adresse est requise"),
  codePostal: z.string().min(1, "Le code postal est requis"),
  ville: z.string().min(1, "La ville est requise"),
  pays: z.string().default("France"),
  telephoneFixe: z.string().optional(),
  telephoneMobile: z.string().min(1, "Le téléphone mobile est requis"),
  email: z.string().email("Email invalide"),
  documentPresente: z.enum(["CNI", "Passeport", "Permis de conduire", "Carte de séjour ou de résident"])
});

// Section 3: Choix de l'option
export const optionSchema = z.object({
  typeOption: z.enum(["Rente individuelle", "Rente couple"]),
  optionRenteIndividuelle: z.enum(["SR sans réversion"]).optional(),
  optionRenteCouple: z.enum(["RT réversion totale (100 %)", "RP réversion partielle (60 %)"]).optional()
});

// Section 4: Contractant personne morale (optionnel)
export const contractantMoraleSchema = z.object({
  raisonSociale: z.string().optional(),
  representePar: z.string().optional(),
  siret: z.string().optional(),
  formeJuridique: z.string().optional(),
  dateCreation: z.string().optional(),
  adresse: z.string().optional(),
  codePostal: z.string().optional(),
  ville: z.string().optional(),
  paysResidence: z.string().optional(),
  nomTitulairePaiement: z.string().optional()
}).optional();

// Section 5: Conjoint (si rente couple)
export const conjointSchema = z.object({
  civilite: z.enum(["Femme", "Homme"]),
  nomUsage: z.string().min(1, "Le nom du conjoint est requis"),
  prenom: z.string().min(1, "Le prénom du conjoint est requis"),
  nomNaissance: z.string().min(1, "Le nom de naissance du conjoint est requis"),
  dateNaissance: z.string().min(1, "La date de naissance du conjoint est requise"),
  codePostalNaissance: z.string().min(1, "Le code postal de naissance est requis"),
  communeNaissance: z.string().min(1, "La commune de naissance est requise"),
  departementNaissance: z.string().min(1, "Le département de naissance est requis"),
  paysNaissance: z.string().min(1, "Le pays de naissance est requis"),
  adresse: z.string().min(1, "L'adresse du conjoint est requise"),
  codePostal: z.string().min(1, "Le code postal est requis"),
  ville: z.string().min(1, "La ville est requise"),
  pays: z.string().default("France")
}).optional();

// Section 6: Cotisation
export const cotisationSchema = z.object({
  montantAnnuel: z.number().positive("Le montant doit être positif"),
  periodicite: z.enum(["Mensuelle", "Trimestrielle", "Semestrielle", "Annuelle"]),
  moyenPaiement: z.enum(["Prélèvement automatique"]).default("Prélèvement automatique"),
  dateEcheancePrincipale: z.string().optional(), // Format MM (mois), pour TNS uniquement
  cotisationsDeductibles: z.boolean().default(false),
  regimeFiscal: z.enum([
    "Article 154 bis et 154 bis 0-A du CGI", // Pour TNS
    "Article 163 quatervicies du CGI"
  ]).optional()
});

// Section 7: Plan d'investissement
export const fondsSchema = z.object({
  codeISIN: z.string().min(1, "Le code ISIN est requis"),
  nomFonds: z.string().min(1, "Le nom du fonds est requis"),
  repartition: z.number().min(0).max(100, "La répartition doit être entre 0 et 100")
});

export const planInvestissementSchema = z.object({
  typeGestion: z.enum(["Gestion pilotée Horizon Retraite", "Gestion libre"]),
  // Pour gestion pilotée
  profilGestionPilotee: z.enum([
    "Équilibre Horizon Retraite",
    "Prudent Horizon Retraite",
    "Dynamique Horizon Retraite"
  ]).optional(),
  demandeNonSecurisation: z.boolean().default(false), // Pour Prudent ou Dynamique
  // Pour gestion libre
  retraiteEnEuro: z.number().min(0, "Le pourcentage doit être positif").max(100, "Le pourcentage ne peut pas dépasser 100").optional(),
  epargneEnUC: z.number().min(0, "Le pourcentage doit être positif").max(100, "Le pourcentage ne peut pas dépasser 100").optional(),
  fondsUC: z.array(fondsSchema).optional(),
  tauxSortieRente: z.number().min(0).max(100).optional().default(0) // Par défaut 0%
});

// Section 8: Conversion
export const planConversionSchema = z.object({
  typeConversion: z.enum([
    "Aucun plan de conversion",
    "Plan de conversion 55",
    "Plan de conversion libre",
    "Plan de sécurisation des plus-values"
  ]),
  // Pour plan de conversion libre
  ageDebut: z.number().min(18).max(65).optional(),
  duree: z.number().min(1).max(47).optional(), // âge + durée ≤ 65 ans
  // Pour plan de sécurisation
  securisationTousFonds: z.boolean().optional(),
  fondsSecurisation: z.array(z.object({
    codeISIN: z.string(),
    nomFonds: z.string()
  })).optional()
});

// Section 9: Clause bénéficiaire
export const clauseBeneficiaireSchema = z.object({
  typeClause: z.enum(["Clause standard", "Clause spéciale"]),
  clauseSpeciale: z.string().optional() // Texte libre pour clause personnalisée
});

// Section 10: Déclarations
export const declarationsSchema = z.object({
  accepteStatutsAssociation: z.boolean().refine(val => val === true, {
    message: "Vous devez accepter les statuts de l'association"
  }),
  accepteDocumentsContractuels: z.boolean().refine(val => val === true, {
    message: "Vous devez confirmer avoir reçu les documents contractuels"
  }),
  accepteInformationDonnees: z.boolean().refine(val => val === true, {
    message: "Vous devez accepter l'information sur les données personnelles"
  }),
  accepteOffresCommerciales: z.boolean().default(false),
  accepteDematerialisation: z.boolean().default(true),
  refuseDematerialisation: z.boolean().default(false)
});

// Schema complet du bulletin
export const bulletinSouscriptionSchema = z.object({
  // Section 1
  dateEffet: z.string().min(1, "La date d'effet est requise"),
  convention: z.enum(["La Retraite", "La Retraite Salariés"]),

  // Section 2
  adherent: adherentSchema,

  // Section 3
  option: optionSchema,

  // Section 4
  contractantMorale: contractantMoraleSchema,

  // Section 5
  conjoint: conjointSchema,

  // Section 6
  cotisation: cotisationSchema,

  // Section 7
  planInvestissement: planInvestissementSchema,

  // Section 8
  conversion: planConversionSchema,

  // Section 9
  clauseBeneficiaire: clauseBeneficiaireSchema,

  // Section 10
  declarations: declarationsSchema,

  // Informations complémentaires
  codeConseil: z.string().optional(),
  nomConseil: z.string().optional(),
  nomInspecteur: z.string().optional(),
  numeroProposition: z.string().optional(),

  // Signature
  lieuSignature: z.string().min(1, "Le lieu de signature est requis"),
  dateSignature: z.string().min(1, "La date de signature est requise")
}).refine((data) => {
  // Validation: si gestion libre, retraiteEnEuro + epargneEnUC doit = 100
  if (data.planInvestissement.typeGestion === "Gestion libre") {
    const total = (data.planInvestissement.retraiteEnEuro || 0) + (data.planInvestissement.epargneEnUC || 0);
    return total === 100;
  }
  return true;
}, {
  message: "La somme de RETRAITE EN EURO et ÉPARGNE EN UC doit égaler 100%",
  path: ["planInvestissement"]
}).refine((data) => {
  // Validation: si gestion libre avec UC, les fonds doivent totaliser 100%
  if (data.planInvestissement.typeGestion === "Gestion libre" &&
      data.planInvestissement.epargneEnUC &&
      data.planInvestissement.epargneEnUC > 0 &&
      data.planInvestissement.fondsUC) {
    const total = data.planInvestissement.fondsUC.reduce((sum, fonds) => sum + fonds.repartition, 0);
    return Math.abs(total - 100) < 0.01; // Tolérance pour les erreurs d'arrondi
  }
  return true;
}, {
  message: "La répartition des fonds en UC doit totaliser 100%",
  path: ["planInvestissement", "fondsUC"]
}).refine((data) => {
  // Validation: si plan de conversion libre, âge + durée ≤ 65
  if (data.conversion.typeConversion === "Plan de conversion libre" &&
      data.conversion.ageDebut &&
      data.conversion.duree) {
    return data.conversion.ageDebut + data.conversion.duree <= 65;
  }
  return true;
}, {
  message: "L'âge de début + la durée du plan de conversion doit être ≤ 65 ans",
  path: ["conversion"]
}).refine((data) => {
  // Validation: si Rente couple, le conjoint est requis
  if (data.option.typeOption === "Rente couple") {
    return data.conjoint !== undefined && data.conjoint !== null;
  }
  return true;
}, {
  message: "Les informations du conjoint sont requises pour l'option Rente couple",
  path: ["conjoint"]
});

export type BulletinSouscriptionFormData = z.infer<typeof bulletinSouscriptionSchema>;
