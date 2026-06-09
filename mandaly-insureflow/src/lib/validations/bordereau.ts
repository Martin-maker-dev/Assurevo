import { z } from "zod";

// ============================================================================
// Schéma: Génération de bordereau
// ============================================================================

export const generateBordereauSchema = z.object({
  periodStart: z.date({
    required_error: "La date de début est requise",
    invalid_type_error: "La date de début doit être une date valide"
  }),
  periodEnd: z.date({
    required_error: "La date de fin est requise",
    invalid_type_error: "La date de fin doit être une date valide"
  })
}).refine(
  (data) => data.periodEnd >= data.periodStart,
  {
    message: "La date de fin doit être après ou égale à la date de début",
    path: ["periodEnd"]
  }
);

export type GenerateBordereauFormData = z.infer<typeof generateBordereauSchema>;

// ============================================================================
// Schéma: Upload manuel de bordereau
// ============================================================================

export const uploadBordereauSchema = z.object({
  periodStart: z.date({
    required_error: "La date de début est requise",
    invalid_type_error: "La date de début doit être une date valide"
  }),
  periodEnd: z.date({
    required_error: "La date de fin est requise",
    invalid_type_error: "La date de fin doit être une date valide"
  }),
  status: z.enum(["en_attente", "payee"], {
    required_error: "Le statut est requis",
    invalid_type_error: "Le statut doit être 'en_attente' ou 'payee'"
  }),
  totalAmount: z.number({
    required_error: "Le montant total est requis",
    invalid_type_error: "Le montant doit être un nombre"
  }).positive({
    message: "Le montant doit être positif"
  }).multipleOf(0.01, {
    message: "Le montant doit avoir au maximum 2 décimales"
  }),
  file: z.instanceof(File, {
    message: "Un fichier PDF est requis"
  })
    .refine(
      (file) => file.type === "application/pdf",
      {
        message: "Le fichier doit être un PDF"
      }
    )
    .refine(
      (file) => file.size <= 10 * 1024 * 1024, // 10MB
      {
        message: "Le fichier ne doit pas dépasser 10MB"
      }
    )
}).refine(
  (data) => data.periodEnd >= data.periodStart,
  {
    message: "La date de fin doit être après ou égale à la date de début",
    path: ["periodEnd"]
  }
);

export type UploadBordereauFormData = z.infer<typeof uploadBordereauSchema>;

// ============================================================================
// Schéma: Mise à jour du statut d'un bordereau
// ============================================================================

export const updateBordereauStatusSchema = z.object({
  status: z.enum(["en_attente", "payee"], {
    required_error: "Le statut est requis",
    invalid_type_error: "Le statut doit être 'en_attente' ou 'payee'"
  }),
  paymentDate: z.date({
    invalid_type_error: "La date de paiement doit être une date valide"
  }).optional()
}).refine(
  (data) => {
    // Si le statut est "payee", la date de paiement est requise
    if (data.status === "payee" && !data.paymentDate) {
      return false;
    }
    return true;
  },
  {
    message: "La date de paiement est requise lorsque le statut est 'payée'",
    path: ["paymentDate"]
  }
);

export type UpdateBordereauStatusFormData = z.infer<typeof updateBordereauStatusSchema>;

// ============================================================================
// Schéma: Filtres de bordereaux
// ============================================================================

export const bordereauFiltersSchema = z.object({
  periodStart: z.date().optional(),
  periodEnd: z.date().optional(),
  status: z.enum(["en_attente", "payee"]).optional(),
  companyId: z.string().uuid().optional()
}).refine(
  (data) => {
    // Si les deux dates sont définies, vérifier que periodEnd >= periodStart
    if (data.periodStart && data.periodEnd) {
      return data.periodEnd >= data.periodStart;
    }
    return true;
  },
  {
    message: "La date de fin doit être après ou égale à la date de début",
    path: ["periodEnd"]
  }
);

export type BordereauFiltersData = z.infer<typeof bordereauFiltersSchema>;

// ============================================================================
// Types pour les données de bordereau (depuis Supabase)
// ============================================================================

export interface Bordereau {
  id: string;
  bordereau_number: string;
  owner_id: string;
  company_id: string | null;
  period_start: string;
  period_end: string;
  total_commission: number;
  status: "en_attente" | "payee";
  payment_date: string | null;
  pdf_url: string | null;
  is_manual: boolean;
  created_at: string;
  updated_at: string;
}

export interface BordereauLineItem {
  id: string;
  bordereau_id: string;
  contract_id: string | null;
  date_signature: string | null;
  date_effet: string | null;
  police_number: string | null;
  company_name: string | null;
  client_name: string | null;
  base_ht: number | null;
  base_ht_annuelle: number | null;
  commission_rate: number | null;
  commission_amount: number | null;
  created_at: string;
}

export interface BordereauWithRelations extends Bordereau {
  company?: {
    id: string;
    name: string;
    logo_url: string | null;
  } | null;
  line_items?: BordereauLineItem[];
}

// ============================================================================
// Constantes
// ============================================================================

export const BORDEREAU_STATUS_LABELS: Record<Bordereau["status"], string> = {
  en_attente: "En attente",
  payee: "Payée"
};

export const BORDEREAU_STATUS_COLORS: Record<Bordereau["status"], string> = {
  en_attente: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  payee: "bg-green-500/10 text-green-500 border-green-500/20"
};
