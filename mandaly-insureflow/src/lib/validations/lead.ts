import { z } from "zod";

// Validation pour le code postal français (5 chiffres)
const postalCodeRegex = /^\d{5}$/;

export const leadSchema = z.object({
  // Champs obligatoires de base
  civility: z.enum(['m', 'mme', 'mlle'], {
    errorMap: () => ({ message: "La civilité est obligatoire" })
  }),
  first_name: z.string().trim().min(1, "Le prénom est obligatoire").max(100, "Le prénom doit faire moins de 100 caractères"),
  last_name: z.string().trim().min(1, "Le nom est obligatoire").max(100, "Le nom doit faire moins de 100 caractères"),

  // Contact obligatoire
  phone: z.string().trim().min(1, "Le téléphone est obligatoire").max(20, "Le téléphone doit faire moins de 20 caractères"),
  email: z.string().trim().min(1, "L'email est obligatoire").email("Format d'email invalide").max(255, "L'email doit faire moins de 255 caractères"),
  mobile: z.string().trim().max(20, "Le mobile doit faire moins de 20 caractères").optional().or(z.literal("")),

  // Informations personnelles obligatoires
  date_of_birth: z.string().min(1, "La date de naissance est obligatoire"),
  city: z.string().trim().min(1, "La ville est obligatoire").max(100, "La ville doit faire moins de 100 caractères"),
  postal_code: z.string().trim().regex(postalCodeRegex, "Le code postal doit contenir 5 chiffres"),

  // Situation familiale et matrimoniale
  marital_status: z.enum(['marie', 'celibataire', 'pacse'], {
    errorMap: () => ({ message: "La situation familiale est obligatoire" })
  }),
  matrimonial_regime: z.enum(['communaute_reduite_acquets', 'separation_biens', 'communaute_universelle', 'participation_acquets'], {
    errorMap: () => ({ message: "Le régime matrimonial est obligatoire" })
  }),

  // Statut professionnel (optionnel)
  professional_status: z.enum(['independant', 'entrepreneur', 'salarie']).optional().or(z.literal("")),
  profession: z.string().trim().max(100, "La profession doit faire moins de 100 caractères").optional().or(z.literal("")),
  professional_fund: z.string().trim().max(100, "La caisse professionnelle doit faire moins de 100 caractères").optional().or(z.literal("")),

  // Besoin principal (optionnel)
  main_need: z.enum(['sante', 'prevoyance', 'retraite', 'epargne', 'assurance_vie', 'protection_juridique', 'mutuelle', 'prevoyance_entreprise', 'autre']).optional().or(z.literal("")),
  need_comment: z.string().trim().max(500, "Le commentaire doit faire moins de 500 caractères").optional().or(z.literal("")),

  // Documents (optionnels)
  cni_document_id: z.string().optional().or(z.literal("")),
  rib_document_id: z.string().optional().or(z.literal("")),
  proof_of_address_document_id: z.string().optional().or(z.literal("")),

  // Champs optionnels
  children_count: z.number().int().min(0, "Le nombre d'enfants ne peut pas être négatif"),
  annual_revenue: z.number().min(0, "Le revenu ne peut pas être négatif").optional().nullable(),
  source: z.string(),
  notes: z.string().trim().max(2000, "Les notes doivent faire moins de 2000 caractères").optional().or(z.literal("")),
});

export type LeadFormData = z.infer<typeof leadSchema>;
