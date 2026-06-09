/**
 * Field Mapper for DocuSeal Bulletin de Souscription
 *
 * Maps BulletinSouscriptionFormData to DocuSeal field values
 *
 * CRITICAL: Field names MUST match exactly the field names in the DocuSeal template
 * Use French names as they appear in the official Generali PDF
 */

// Type definitions matching the Zod schemas from src/lib/validations/bulletin.ts

export interface AdherentData {
  civilite: string;
  nomUsage: string;
  prenom: string;
  nomNaissance: string;
  dateNaissance: string;
  codePostalNaissance: string;
  communeNaissance: string;
  departementNaissance: string;
  paysNaissance: string;
  domicileFiscal: string;
  situationFamiliale: string;
  profession: string;
  statutProfessionnel: string;
  statutProfessionnelAutre?: string;
  adresse: string;
  codePostal: string;
  ville: string;
  pays: string;
  telephoneFixe?: string;
  telephoneMobile: string;
  email: string;
  documentPresente: string;
}

export interface OptionData {
  typeOption: string;
  optionRenteIndividuelle?: string;
  optionRenteCouple?: string;
}

export interface ContractantMoraleData {
  raisonSociale?: string;
  representePar?: string;
  siret?: string;
  formeJuridique?: string;
  dateCreation?: string;
  adresse?: string;
  codePostal?: string;
  ville?: string;
  paysResidence?: string;
  nomTitulairePaiement?: string;
}

export interface ConjointData {
  civilite: string;
  nomUsage: string;
  prenom: string;
  nomNaissance: string;
  dateNaissance: string;
  codePostalNaissance: string;
  communeNaissance: string;
  departementNaissance: string;
  paysNaissance: string;
  adresse: string;
  codePostal: string;
  ville: string;
  pays: string;
}

export interface CotisationData {
  montantAnnuel: number;
  periodicite: string;
  moyenPaiement: string;
  dateEcheancePrincipale?: string;
  cotisationsDeductibles: boolean;
  regimeFiscal?: string;
}

export interface FondsData {
  codeISIN: string;
  nomFonds: string;
  repartition: number;
}

export interface PlanInvestissementData {
  typeGestion: string;
  profilGestionPilotee?: string;
  demandeNonSecurisation?: boolean;
  retraiteEnEuro?: number;
  epargneEnUC?: number;
  fondsUC?: FondsData[];
  tauxSortieRente?: number;
}

export interface ConversionData {
  typeConversion?: string;
  ageDebut?: number;
  duree?: number;
  securisationTousFonds?: boolean;
  fondsSecurises?: { codeISIN: string; nomFonds: string }[];
}

export interface ClauseBeneficiaireData {
  typeClause: string;
  clauseSpeciale?: string;
}

export interface DeclarationsData {
  accepteStatutsAssociation: boolean;
  accepteDocumentsContractuels: boolean;
  accepteInformationDonnees: boolean;
  accepteOffresCommerciales?: boolean;
  refuseDematerialisation?: boolean;
}

export interface BulletinFormData {
  dateEffet: string;
  convention: string;
  codeConseil?: string;
  nomConseil?: string;
  nomInspecteur?: string;
  numeroProposition?: string;
  adherent: AdherentData;
  option: OptionData;
  contractantMorale?: ContractantMoraleData;
  conjoint?: ConjointData;
  cotisation: CotisationData;
  planInvestissement: PlanInvestissementData;
  conversion?: ConversionData;
  clauseBeneficiaire: ClauseBeneficiaireData;
  declarations: DeclarationsData;
  lieuSignature?: string;
  dateSignature?: string;
}

/**
 * Maps BulletinFormData to DocuSeal field values
 *
 * @param formData - The bulletin form data from frontend
 * @param lead - Lead data from database (for fallback values)
 * @param contract - Contract data from database
 * @param profile - User profile data (agent info)
 * @returns Record of field names to values for DocuSeal pre-filling
 *
 * IMPORTANT: The keys in the returned object MUST match EXACTLY
 * the field names in your DocuSeal template. Use French names as they
 * appear in the official Generali PDF.
 */
export function mapBulletinFormDataToDocuSealValues(
  formData: BulletinFormData,
  lead?: any,
  contract?: any,
  profile?: any
): Record<string, any> {
  const values: Record<string, any> = {};

  // Section 1: Effet de l'adhésion
  if (formData.dateEffet) {
    values["Date d'effet"] = formData.dateEffet;
  }

  // Section 2: Adhérent (État civil)
  const adherent = formData.adherent;
  if (adherent) {
    // Field names MUST match exactly your DocuSeal template field names
    values["Civilité"] = adherent.civilite;
    values["Nom d'usage"] = adherent.nomUsage || lead?.last_name || "";
    values["Prénom"] = adherent.prenom || lead?.first_name || "";
    values["Nom de naissance"] = adherent.nomNaissance || "";
    values["Date de naissance"] = adherent.dateNaissance || "";
    values["Code postal de la commune de naissance"] = adherent.codePostalNaissance || "";
    values["Commune de naissance"] = adherent.communeNaissance || "";
    values["Département de naissance"] = adherent.departementNaissance || "";
    values["Pays de naissance"] = adherent.paysNaissance || "France";
    values["Domicile fiscal"] = adherent.domicileFiscal;
    values["Situation de famille"] = adherent.situationFamiliale;
    values["Profession"] = adherent.profession || "";
    values["Statut professionnel"] = adherent.statutProfessionnel;
    if (adherent.statutProfessionnel === "Autre" && adherent.statutProfessionnelAutre) {
      values["Statut professionnel autre"] = adherent.statutProfessionnelAutre;
    }
    values["Adresse"] = adherent.adresse || lead?.address || "";
    values["Code Postal"] = adherent.codePostal || lead?.postal_code || "";
    values["Ville"] = adherent.ville || lead?.city || "";
    values["Pays"] = adherent.pays || "France";
    if (adherent.telephoneFixe) {
      values["N° de téléphone fixe"] = adherent.telephoneFixe;
    }
    values["N° de téléphone mobile"] = adherent.telephoneMobile || lead?.phone || "";
    values["Adresse Mail"] = adherent.email || lead?.email || "";
    values["Document présenté"] = adherent.documentPresente;
  }

  // Section 3: Choix de l'option
  if (formData.option) {
    values["Type d'option"] = formData.option.typeOption;
    if (formData.option.optionRenteIndividuelle) {
      values["Option Rente individuelle"] = formData.option.optionRenteIndividuelle;
    }
    if (formData.option.optionRenteCouple) {
      values["Option Rente couple"] = formData.option.optionRenteCouple;
    }
  }

  // Section 4: Contractant personne morale (if applicable)
  if (formData.contractantMorale && formData.contractantMorale.raisonSociale) {
    const morale = formData.contractantMorale;
    values["Raison sociale"] = morale.raisonSociale;
    if (morale.representePar) values["Représentée par"] = morale.representePar;
    if (morale.siret) values["N° Siret"] = morale.siret;
    if (morale.formeJuridique) values["Forme juridique"] = morale.formeJuridique;
    if (morale.dateCreation) values["Date de création"] = morale.dateCreation;
    if (morale.adresse) values["Adresse personne morale"] = morale.adresse;
    if (morale.codePostal) values["Code Postal personne morale"] = morale.codePostal;
    if (morale.ville) values["Ville personne morale"] = morale.ville;
    if (morale.paysResidence) values["Pays de résidence"] = morale.paysResidence;
    if (morale.nomTitulairePaiement) values["Nom du titulaire du moyen de paiement"] = morale.nomTitulairePaiement;
  }

  // Section 5: Conjoint (if applicable)
  if (formData.conjoint && formData.conjoint.nomUsage) {
    const conjoint = formData.conjoint;
    values["Civilité conjoint"] = conjoint.civilite;
    values["Nom d'usage du conjoint"] = conjoint.nomUsage;
    values["Prénom conjoint"] = conjoint.prenom;
    values["Nom de naissance conjoint"] = conjoint.nomNaissance;
    values["Date de naissance conjoint"] = conjoint.dateNaissance;
    values["Code postal de la commune de naissance conjoint"] = conjoint.codePostalNaissance;
    values["Commune de naissance conjoint"] = conjoint.communeNaissance;
    values["Département de naissance conjoint"] = conjoint.departementNaissance;
    values["Pays de naissance conjoint"] = conjoint.paysNaissance;
    values["Adresse conjoint"] = conjoint.adresse;
    values["Code Postal conjoint"] = conjoint.codePostal;
    values["Ville conjoint"] = conjoint.ville;
    values["Pays conjoint"] = conjoint.pays;
  }

  // Section 6: Cotisation
  if (formData.cotisation) {
    const cotisation = formData.cotisation;
    values["Montant de la cotisation annuelle"] = cotisation.montantAnnuel.toString();
    values["Périodicité du paiement"] = cotisation.periodicite;
    values["Moyen de paiement"] = cotisation.moyenPaiement || "Prélèvement automatique";
    if (cotisation.dateEcheancePrincipale) {
      values["Date d'échéance principale"] = cotisation.dateEcheancePrincipale;
    }
    values["Cotisations déductibles"] = cotisation.cotisationsDeductibles ? "Oui" : "Non";
    if (cotisation.cotisationsDeductibles && cotisation.regimeFiscal) {
      values["Régime fiscal"] = cotisation.regimeFiscal;
    }
  }

  // Section 7: Plan d'investissement
  if (formData.planInvestissement) {
    const plan = formData.planInvestissement;
    values["Type de gestion"] = plan.typeGestion;

    if (plan.typeGestion === "Gestion pilotée Horizon Retraite") {
      if (plan.profilGestionPilotee) {
        values["Profil gestion pilotée"] = plan.profilGestionPilotee;
      }
    } else if (plan.typeGestion === "Gestion libre") {
      if (plan.retraiteEnEuro !== undefined) {
        values["RETRAITE EN EURO"] = plan.retraiteEnEuro.toString() + " %";
      }
      if (plan.epargneEnUC !== undefined) {
        values["ÉPARGNE EN UC"] = plan.epargneEnUC.toString() + " %";
      }

      // Fonds UC - handle array of funds (may need custom DocuSeal template structure)
      if (plan.fondsUC && plan.fondsUC.length > 0) {
        // Note: This depends on how you structure multiple funds in DocuSeal template
        // You may need to create separate fields for each fund or use a different approach
        plan.fondsUC.forEach((fonds, index) => {
          values[`Fonds UC ${index + 1} - Code ISIN`] = fonds.codeISIN;
          values[`Fonds UC ${index + 1} - Nom`] = fonds.nomFonds;
          values[`Fonds UC ${index + 1} - Répartition`] = fonds.repartition.toString() + " %";
        });
      }
    }

    if (plan.tauxSortieRente !== undefined) {
      values["Taux de sortie en rente"] = plan.tauxSortieRente.toString() + " %";
    }
  }

  // Section 8: Conversion
  if (formData.conversion) {
    const conversion = formData.conversion;
    if (conversion.typeConversion) {
      values["Type de conversion"] = conversion.typeConversion;
    }
    if (conversion.ageDebut) {
      values["Âge de début du Plan de conversion libre"] = conversion.ageDebut.toString();
    }
    if (conversion.duree) {
      values["Durée du Plan de conversion libre"] = conversion.duree.toString();
    }
  }

  // Section 9: Clause Bénéficiaire
  if (formData.clauseBeneficiaire) {
    values["Type de clause bénéficiaire"] = formData.clauseBeneficiaire.typeClause;
    if (formData.clauseBeneficiaire.clauseSpeciale) {
      values["Clause bénéficiaire spéciale"] = formData.clauseBeneficiaire.clauseSpeciale;
    }
  }

  // Section 10: Déclarations
  // Note: Checkboxes in DocuSeal can be pre-checked or left for the signer
  // You may choose to pre-check these or leave them for manual validation
  if (formData.declarations) {
    // For now, we don't pre-check declarations - they should be checked by the signer
    // If you want to pre-check, uncomment these lines:
    // values["Accepte statuts association"] = formData.declarations.accepteStatutsAssociation;
    // values["Accepte documents contractuels"] = formData.declarations.accepteDocumentsContractuels;
    // values["Accepte information données"] = formData.declarations.accepteInformationDonnees;
  }

  // Section 11: Signatures (location and date)
  if (formData.lieuSignature) {
    values["Fait à"] = formData.lieuSignature;
  }
  if (formData.dateSignature) {
    values["Le"] = formData.dateSignature;
  }

  // Additional metadata fields (if needed)
  if (formData.convention) {
    values["Convention"] = formData.convention;
  }
  if (formData.numeroProposition) {
    values["N° de proposition"] = formData.numeroProposition;
  }
  if (formData.codeConseil || profile?.id) {
    values["Code conseil"] = formData.codeConseil || profile?.id || "";
  }
  if (formData.nomConseil || (profile?.first_name && profile?.last_name)) {
    values["Nom conseil"] = formData.nomConseil || (profile?.first_name && profile?.last_name ? `${profile.first_name} ${profile.last_name}` : "");
  }
  if (formData.nomInspecteur) {
    values["Nom inspecteur"] = formData.nomInspecteur;
  }

  // Contract-specific values
  if (contract) {
    if (contract.contract_number) {
      values["Numéro de contrat"] = contract.contract_number;
    }
    if (contract.premium_amount) {
      // Fallback if cotisation.montantAnnuel not provided
      if (!values["Montant de la cotisation annuelle"]) {
        values["Montant de la cotisation annuelle"] = contract.premium_amount.toString();
      }
    }
  }

  return values;
}

/**
 * Helper function to check if form data is valid and complete
 */
export function validateFormDataForPreFill(formData: BulletinFormData): { valid: boolean; missing: string[] } {
  const missing: string[] = [];

  if (!formData.dateEffet) missing.push("dateEffet");
  if (!formData.adherent) missing.push("adherent");
  if (!formData.option) missing.push("option");
  if (!formData.cotisation) missing.push("cotisation");
  if (!formData.planInvestissement) missing.push("planInvestissement");
  if (!formData.clauseBeneficiaire) missing.push("clauseBeneficiaire");
  if (!formData.declarations) missing.push("declarations");

  return {
    valid: missing.length === 0,
    missing
  };
}
